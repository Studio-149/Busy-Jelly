import {device} from "@shared/device";
import manifest from "./appmeta/manifest.json";
import {configOf,defaults,problem,visible} from "./config.ts";
import type {Config,Problem} from "./config.ts";
import {client} from "./jellyfin.ts";
import {move,progress,select} from "./model.ts";
import type {Counts,SessionList} from "./model.ts";
import {Marquee} from "./marquee.ts";
import {libraryCountRow,shownCategories} from "./library.ts";
import {SESSION_AGE,sessionDelay,sessionRetry,sessionState} from "./session-timing.ts";
import {render} from "./display.ts";
import {mascotFrame} from "./mascot.ts";
import type {Scene} from "./display.ts";

const COUNTS_EVERY=120000,SETTINGS_EVERY=15000;
const COUNTS_AGE=180000;
const setupHelp:Record<Problem,string[]>={
 "SETUP":["Open BAR Web UI > Apps","Choose Busy Jelly settings","Enter server URL and API key","Use Jellyfin Dashboard > API","START to reload and test"],
 "BAD URL":["Use https://host[:port]","Include proxy base if needed","No login, query or fragment","Edit Busy Jelly settings","START to retry"],
 "HTTP LOCKED":["Prefer trusted HTTPS","HTTP is plaintext","Opt in only on trusted LAN","Edit settings in BAR Web UI","START to retry"],
 "AUTH FAILED":["Check dedicated API key","Jellyfin Dashboard > API","Key may have broad access","Revoke unused keys","START to retry"],
 "OFFLINE":["Check Wi-Fi and server URL","Check HTTPS name and chain","No TLS bypass or fallback","START to reload",""],
 "BAD REPLY":["Unexpected server response","Check Jellyfin API version","No playback assumed","START to retry",""],
 "NOT JELLYFIN":["Check final base URL","Include reverse proxy prefix","Redirects are not followed","START to retry",""],
 "REPLY TOO LARGE":["Session reply too large","No partial stream count shown","Check very large queues","START to retry",""],
 "WAIT & RETRY":["Server rate limited request","Waiting before next attempt","START to reload",""],
 "RESTART APP":["Response stream not safe","Polling stopped for this run","BACK then relaunch","Check network/server size",""]
};
function readPrivacy():boolean{
 try{const value=localStorage.getItem("privacy");return value===null?false:value!=="off";}catch{return true;}
}
function installation():string{
 try{
  const existing=localStorage.getItem("installation");
  if(existing&&/^bj-[a-z0-9-]{8,64}$/.test(existing))return existing;
  const id="bj-"+Date.now().toString(36)+"-"+Math.floor(Math.random()*0x100000000).toString(36)+"-"+Math.floor(Math.random()*0x100000000).toString(36);
  localStorage.setItem("installation",id);return id;
 }catch{return "bj-"+Date.now().toString(36)+"-"+Math.floor(Math.random()*0x100000000).toString(36);}
}
function main():void{
 // Remove a numeric timing trace from the temporary bench build.
 try{if(localStorage.getItem("timing-diag")!==null)localStorage.removeItem("timing-diag");}catch{/* not needed for display */}
 let cfg:Config|undefined,remote:ReturnType<typeof client>|undefined;
 let prefs=defaults,privacy=readPrivacy(),autoView=true;
 let sessions:SessionList|undefined,counts:Counts|undefined,selected="",holdUntil=0;
 let sessionAt=0,countsAt=0,failures=0,progressFreeze=0,sessionIssue:Problem|undefined,countsIssue:Problem|undefined,configIssue:Problem|undefined;
 let nextSettings=0,nextSession=0,nextCounts=0,checking=true,busy=false,running=true,restart=false,generation=0;
 let lastPassivePaint=0,openingAt=Date.now();
 let drawing=false,dirty=false,drawRetry=0,ack:Record<string,string>={},audioBusy=false,audioUntil=0,lastScene="";
 let notice="",noticeUntil=0,lastActive:boolean|undefined;
 let streamCue:{pendingUntil:number;shownUntil:number}|undefined;
 const id=installation(),marquee=new Marquee(),episodeMarquee=new Marquee(48);
 const resetMarquees=()=>{marquee.reset();episodeMarquee.reset();};
 const vp=()=>visible(prefs,privacy);
 const sessionStatus=(now:number)=>sessions?sessionState(now-sessionAt,sessions.total>0,sessionIssue):"unavailable";
 const countsFresh=(now:number)=>!!counts&&!countsIssue&&now-countsAt<=COUNTS_AGE;
 function resetData(){
  sessions=undefined;counts=undefined;sessionAt=countsAt=progressFreeze=failures=0;sessionIssue=countsIssue=undefined;
  selected="";holdUntil=0;streamCue=undefined;lastActive=undefined;resetMarquees();lastScene="";ack={};
 }
 function refresh(){
  if(restart){paint();return;}
  generation++;resetData();cfg=undefined;remote=undefined;checking=true;configIssue=undefined;openingAt=Date.now();
  nextSettings=nextSession=nextCounts=0;paint();
 }
 function setPrivacy(){
  privacy=!privacy;generation++;streamCue=undefined;
  try{localStorage.setItem("privacy",privacy?"on":"off");}catch{privacy=true;}
  // Keep only generic fresh playback data during the transition; old names cannot return.
  if(sessions)sessions={...sessions,items:sessions.items.map(s=>({...s,title:"LOADING",series:"",episode:"",user:"",device:""}))};
  counts=undefined;countsAt=0;resetMarquees();lastScene="";ack={};
  nextSession=nextCounts=0;lastActive=undefined;
  if(privacy)stopAudio();
  paint();
 }
 function stopAudio(){
  if(audioBusy||Date.now()<audioUntil)void device.AudioStop({timeout:500}).catch(()=>undefined);
  audioUntil=0;
 }
 function cue(){
  if(!vp().sound||audioBusy||!running)return;
  audioBusy=true;audioUntil=Date.now()+500;
  void device.AudioPlay({application_name:manifest.id,path:"sounds/notice.snd"},{timeout:500}).then(()=>{audioBusy=false;if(!running||!vp().sound)stopAudio();},()=>{audioBusy=false;});
 }
 function notify(s:string){notice=s;noticeUntil=Date.now()+4000;}
 async function poll(){
  if(!running||busy||restart)return;
  const now=Date.now();
  const work=now>=nextSettings?"settings"
   :remote&&cfg&&cfg.mode!=="library"&&now>=nextSession?"sessions"
   :remote&&cfg&&cfg.mode!=="playing"&&vp().totals&&cfg.libraryMask&&now>=nextCounts?"counts":null;
  if(!work)return;
  busy=true;const epoch=generation;
  try{
   if(work==="settings"){
    nextSettings=now+SETTINGS_EVERY;
    const values=await device.AppsSettingsGet({app_id:manifest.id},{timeout:2000});
    if(!running||epoch!==generation)return;
    const next=configOf(values.values);
    const modeChanged=cfg?.mode!==next.mode;
    const changed=!cfg||modeChanged||cfg.base!==next.base||cfg.key!==next.key||JSON.stringify(cfg.prefs)!==JSON.stringify(next.prefs);
    if(changed){
     if(modeChanged)autoView=true;
     generation++;resetData();prefs=next.prefs;
     cfg=next;remote=client(next,id,manifest.version);
     nextSession=nextCounts=0;
     if(!vp().sound)stopAudio();
    }else if(cfg&&cfg.libraryMask!==next.libraryMask){
     if(!cfg.libraryMask&&next.libraryMask)nextCounts=0;
     cfg=next;
    }
    configIssue=undefined;checking=false;
   }else if(remote){
    const c=remote,p=vp(),wanted=()=>running&&epoch===generation;
    if(work==="sessions"){
     const result=await c.sessions(p,wanted);
     if(!running||epoch!==generation)return;
     const active=result.total>0;
     if(lastActive!==undefined&&lastActive!==active){notify(active?"PLAYBACK STARTED":"PLAYBACK ENDED");cue();}
     lastActive=active;sessions=result;sessionAt=Date.now();sessionIssue=undefined;failures=progressFreeze=0;
     selected=select(result.items,selected);nextSession=sessionAt+sessionDelay(sessionAt-now);
    }else{
     const result=await c.counts(wanted);
     if(!running||epoch!==generation)return;
     counts=result;countsAt=Date.now();countsIssue=undefined;nextCounts=countsAt+COUNTS_EVERY;
    }
   }
  }catch(e){
   if(!running||epoch!==generation)return;
   const why=problem(e),backoff=why==="AUTH FAILED"||why==="WAIT & RETRY"||why==="REPLY TOO LARGE"?30000:8000;
   if(work==="settings"){
    configIssue=why;checking=false;cfg=undefined;remote=undefined;generation++;resetData();
    nextSettings=Date.now()+SETTINGS_EVERY;stopAudio();
   }else if(work==="sessions"){
    progressFreeze||=Date.now();sessionIssue=why;nextSession=Date.now()+sessionRetry(why,++failures);
   }
   else{countsIssue=why;nextCounts=Date.now()+backoff;}
   if(why==="AUTH FAILED"||why==="WAIT & RETRY"){
    sessionIssue=countsIssue=why;nextSession=nextCounts=Date.now()+backoff;lastActive=undefined;
   }
   if(why==="RESTART APP"){restart=true;sessionIssue=why;countsIssue=why;lastActive=undefined;}
  }finally{busy=false;if(running)paint();}
 }
 function changeStream(delta:number,now:number){
  // The last confirmed active list remains usable during a brief update.
  if(!sessions||sessionStatus(now)==="unavailable"||sessions.items.length<2||!delta)return;
  const target=move(sessions.items,selected,delta);
  if(target===selected)return;
  selected=target;holdUntil=now+30000;streamCue={pendingUntil:now+5000,shownUntil:0};resetMarquees();
 }
 function makeScene(now:number):Scene{
  const p=vp(),state=sessionStatus(now),fresh=state==="fresh",recovering=state==="recovering",cf=countsFresh(now),items=sessions?.items??[],total=state!=="unavailable"?(sessions?.total??0):0;
  const base:Scene={kind:"message",title:"BUSY JELLY",status:"CONNECT",badge:privacy?"PRIVATE":"",rows:[],footer:"START RETRY",total,available:items.length,index:1,offset:0,privateMode:privacy};
  const s=items.find(x=>x.id===selected);
  if(!cfg||checking){
   const why=configIssue??"SETUP";
   return {...base,title:"BUSY JELLY",status:checking?"CHECKING":why,mascot:checking?mascotFrame(now-openingAt):undefined,rows:checking?["Reading native settings","No remote changes"]:setupHelp[why],footer:"START RETRY / BACK"};
  }
  const tiles=cfg.libraryMask;
  if(cfg.mode==="library"){
   const footer=restart?"BACK TO EXIT":"START REFRESH / OK PRIVACY";
   if(!p.totals||!tiles)return {...base,status:privacy?"PRIVATE":"TOTALS OFF",rows:[privacy?"Library totals hidden":"No library tiles enabled","Playback not monitored"],footer};
   if(!cf)return {...base,title:"LIBRARY",status:countsIssue??"LOADING STATS",mascot:!counts&&!countsIssue?mascotFrame(now-openingAt):undefined,rows:countsIssue?(setupHelp[countsIssue]??["Counts unavailable"]):["Waiting for library counts"],footer};
   return {...base,kind:"library",title:"LIBRARY ONLY",badge:"TOTALS",counts,libraryMask:tiles,rows:
    shownCategories(tiles).map(v=>libraryCountRow(v.label,v.short,counts?.[v.key])),footer};
  }
  if(state==="unavailable"){
   const why=sessionIssue??(sessions?"STREAM STALE":"CONNECTING");
   return {...base,title:"BUSY JELLY",status:why,mascot:why==="CONNECTING"?mascotFrame(now-openingAt):undefined,badge:privacy?"PRIVATE":"",rows:sessionIssue?setupHelp[sessionIssue]:["Waiting for fresh sessions","No idle state assumed"],footer:restart?"BACK TO EXIT":"START TO RETRY"};
  }
  if((cfg.mode==="playing"||autoView)&&s){
   const episode=p.titles&&s.series?s.episode??"":"";
   const title=p.titles?(episode?s.series!:s.title):privacy?"PRIVATE":"MEDIA";
   const identity=s.id+"\n"+s.mediaId;
   marquee.sync(identity,title,p.scroll,now);episodeMarquee.sync(identity,episode,p.scroll,now);
   if(fresh&&p.cycle&&items.length>1&&now>=holdUntil&&marquee.ready(now)&&(!episode||episodeMarquee.ready(now))){
    selected=move(items,selected,1);resetMarquees();
    return makeScene(now);
   }
   const hasCue=!!streamCue&&items.length>1&&now<(streamCue.shownUntil||streamCue.pendingUntil);
   if(!drawing){marquee.advance(now);if(episode&&!hasCue)episodeMarquee.advance(now);}
   const itemIndex=Math.max(0,items.findIndex(x=>x.id===selected))+1;
   const estimated=progress(s,recovering?Math.min(progressFreeze||now,sessionAt+SESSION_AGE):now,true),position=estimated===null?null:s.paused===false?Math.floor(estimated/2)*2:Math.floor(estimated);
   const badge=privacy?"PRIVATE":total>items.length?itemIndex+"/"+items.length+"+":itemIndex+"/"+total;
   return {...base,kind:"playing",title:marquee.title,offset:marquee.offset,episode:episode?episodeMarquee.title:"",episodeOffset:episodeMarquee.offset,refreshing:recovering,session:{...s,user:p.users?s.user:"",device:p.devices?s.device:""},position,badge,index:itemIndex,streamChange:hasCue?"STREAM "+itemIndex+"/"+items.length+(total>items.length?"+":""):undefined,
    footer:now<noticeUntil?notice:total>items.length?total+" STREAMS / "+items.length+" SHOWN":total>1?"TURN STREAM / OK PRIVACY":cfg.mode==="playing"?"START REFRESH / OK PRIVACY":"START LIBRARY / OK PRIVACY"};
  }
  resetMarquees();
  if(cfg.mode==="playing")return {...base,status:"NO PLAYBACK",rows:["Watching for active streams","Library is off in Setup"],footer:"START REFRESH / OK PRIVACY"};
  const label=recovering?"UPDATING":total===1?"1 ACTIVE":total>1?total+" ACTIVE":"IDLE";
  if(!p.totals||!tiles)return {...base,kind:"message",title:"BUSY JELLY",status:privacy?"PRIVATE":label,badge:label,rows:[privacy?"LIBRARY TOTALS HIDDEN":"NO LIBRARY TILES",label],footer:"START AUTO / OK PRIVACY"};
  if(!cf)return {...base,kind:"message",title:"LIBRARY",status:countsIssue?"STATS STALE":"LOADING STATS",badge:label,rows:[label,countsIssue?"Counts unavailable":"Waiting for library counts"],footer:"START AUTO / OK PRIVACY"};
  return {...base,kind:"library",title:autoView?"LIBRARY":"LIBRARY VIEW",status:label,badge:label,counts,libraryMask:tiles,playingMask:sessions?.playing??0,refreshing:recovering,rows:
   shownCategories(tiles).map(v=>libraryCountRow(v.label,v.short,counts?.[v.key])),
   footer:now<noticeUntil?notice:autoView?"AUTO / OK PRIVACY":"START AUTO / OK PRIVACY"};
 }
 function paint(){
  if(!running)return;
  if(drawing){dirty=true;return;}
  if(Date.now()<drawRetry)return;
  const scene=makeScene(Date.now());
  const fingerprint=JSON.stringify({...scene,session:scene.session?{title:scene.session.title,user:scene.session.user,device:scene.session.device,paused:scene.session.paused,method:scene.session.method,duration:scene.session.duration,live:scene.session.live}:undefined});
  const key=marquee.key,offset=scene.offset,episodeKey=episodeMarquee.key,epoch=generation,cue=streamCue;
  function acknowledge(){
   if(scene.kind!=="playing")return;
   const now=Date.now();marquee.acknowledge(key,offset,now);
   if(scene.streamChange&&cue&&cue===streamCue&&!cue.shownUntil)cue.shownUntil=now+1100;
   if(scene.episode&&!scene.streamChange)episodeMarquee.acknowledge(episodeKey,scene.episodeOffset??0,now);
  }
  if(fingerprint===lastScene&&Object.keys(ack).length){acknowledge();return;}
  const elements=render(scene),next:Record<string,string>={};
  const changed=elements.filter(el=>{const value=el.type==="xpmbitmap"?el.data:JSON.stringify(el);next[el.id]=value;return ack[el.id]!==value;});
  if(!changed.length){lastScene=fingerprint;acknowledge();return;}
  drawing=true;dirty=false;
  void device.DisplayDraw({application_name:manifest.id,priority:50,elements:changed},{timeout:1600}).then(()=>{
   if(epoch===generation){ack=next;lastScene=fingerprint;acknowledge();}
   else{ack={};lastScene="";}
  },()=>{ack={};lastScene="";drawRetry=Date.now()+500;}).then(()=>{
   drawing=false;if(dirty&&running)paint();
  });
 }
 function handle(event:BusyInputEvent){
  if(!running)return;
  const now=Date.now();
  if(event.key==="encoder"){
   if(cfg?.mode==="playing"||(cfg?.mode==="auto"&&autoView))changeStream(event.delta,now);
   paint();return;
  }
  if(event.action!=="short")return;
  if(event.key==="back"){
   running=false;generation++;clearInterval(timer);stopAudio();setTimeout(unbind,0);return;
  }
  if(event.key==="start"){
   if(!cfg||cfg.mode!=="auto"||sessionStatus(now)==="unavailable"){refresh();return;}
   autoView=!autoView;streamCue=undefined;resetMarquees();paint();return;
  }
  if(event.key==="ok"&&cfg&&!checking&&(cfg.mode==="library"||sessionStatus(now)!=="unavailable"))setPrivacy();
 }
 const unbind=listen("input",handle);
 const timer=setInterval(()=>{
  void poll();
  const now=Date.now();
  // Input and completed polls still paint immediately. Throttle only the
  // background marquee/progress timer while the device is fetching.
  if(!busy||now-lastPassivePaint>=650){lastPassivePaint=now;paint();}
 },125);
 paint();void poll();
}
main();
