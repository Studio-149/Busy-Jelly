import {device} from "@shared/device";
import manifest from "./appmeta/manifest.json";
import {configOf,defaults,problem,visible} from "./config.ts";
import type {Config,Problem} from "./config.ts";
import {client} from "./jellyfin.ts";
import {move,progress,select} from "./model.ts";
import type {Counts,SessionList} from "./model.ts";
import {Marquee} from "./marquee.ts";
import {categories,allCategories,libraryMask,shownCategories} from "./library.ts";
import {render} from "./display.ts";
import type {Scene} from "./display.ts";

const SESSION_EVERY=6000,COUNTS_EVERY=120000,SETTINGS_EVERY=15000;
const SESSION_AGE=18000,COUNTS_AGE=180000;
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
 let cfg:Config|undefined,remote:ReturnType<typeof client>|undefined;
 let prefs=defaults,privacy=readPrivacy(),autoView=true,view:"home"|"menu"|"tiles"|"help"="home",menu=0,tileIndex=0,tiles=allCategories;
 try{tiles=libraryMask(localStorage.getItem("libraryCategories"));}catch{tiles=allCategories;}
 let sessions:SessionList|undefined,counts:Counts|undefined,selected="",holdUntil=0;
 let sessionAt=0,countsAt=0,sessionIssue:Problem|undefined,countsIssue:Problem|undefined,configIssue:Problem|undefined;
 let nextSettings=0,nextSession=0,nextCounts=0,checking=true,busy=false,running=true,restart=false,generation=0;
 let drawing=false,dirty=false,drawRetry=0,ack:Record<string,string>={},audioBusy=false,audioUntil=0,lastScene="";
 let notice="",noticeUntil=0,lastActive:boolean|undefined;
 const id=installation(),marquee=new Marquee(),episodeMarquee=new Marquee(48);
 const resetMarquees=()=>{marquee.reset();episodeMarquee.reset();};
 const mode=()=>autoView?"AUTO NOW PLAYING":"LIBRARY PINNED";
 const tileText=(i:number)=>categories[i].label+(tiles&(1<<i)?" ON":" OFF");
 const options=()=>[privacy?"PRIVACY OFF":"PRIVACY ON",autoView?"PIN LIBRARY":"USE AUTO","LIBRARY TILES","SETUP HELP"];
 const vp=()=>visible(prefs,privacy);
 const sessionFresh=(now:number)=>!!sessions&&!sessionIssue&&now-sessionAt<=SESSION_AGE;
 const countsFresh=(now:number)=>!!counts&&!countsIssue&&now-countsAt<=COUNTS_AGE;
 function resetData(){
  sessions=undefined;counts=undefined;sessionAt=countsAt=0;sessionIssue=countsIssue=undefined;
  selected="";holdUntil=0;lastActive=undefined;resetMarquees();lastScene="";ack={};
 }
 function refresh(){
  if(restart){view="help";paint();return;}
  generation++;resetData();cfg=undefined;remote=undefined;checking=true;configIssue=undefined;
  nextSettings=nextSession=nextCounts=0;view="home";paint();
 }
 function setPrivacy(){
  privacy=!privacy;generation++;
  try{localStorage.setItem("privacy",privacy?"on":"off");}catch{privacy=true;}
  // Keep only generic fresh playback data during the transition; old names cannot return.
  if(sessions)sessions={total:sessions.total,items:sessions.items.map(s=>({...s,title:"LOADING",series:"",episode:"",user:"",device:""}))};
  counts=undefined;countsAt=0;resetMarquees();lastScene="";ack={};
  nextSession=nextCounts=0;lastActive=undefined;
  if(privacy)stopAudio();
  view="home";paint();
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
  const work=now>=nextSettings?"settings":remote&&now>=nextSession?"sessions":remote&&vp().totals&&now>=nextCounts?"counts":null;
  if(!work)return;
  busy=true;const epoch=generation;
  try{
   if(work==="settings"){
    nextSettings=now+SETTINGS_EVERY;
    const values=await device.AppsSettingsGet({app_id:manifest.id},{timeout:2000});
    if(!running||epoch!==generation)return;
    const next=configOf(values.values);
    const changed=!cfg||cfg.base!==next.base||cfg.key!==next.key||JSON.stringify(cfg.prefs)!==JSON.stringify(next.prefs);
    if(changed){
     generation++;resetData();prefs=next.prefs;autoView=prefs.auto;
     cfg=next;remote=client(next,id,manifest.version);
     nextSession=nextCounts=0;
     if(!vp().sound)stopAudio();
    }
    configIssue=undefined;checking=false;
   }else if(remote){
    const c=remote,p=vp(),wanted=()=>running&&epoch===generation;
    if(work==="sessions"){
     const result=await c.sessions(p,wanted);
     if(!running||epoch!==generation)return;
     const active=result.total>0;
     if(lastActive!==undefined&&lastActive!==active){notify(active?"PLAYBACK STARTED":"PLAYBACK ENDED");cue();}
     lastActive=active;sessions=result;sessionAt=Date.now();sessionIssue=undefined;
     selected=select(result.items,selected);nextSession=sessionAt+SESSION_EVERY;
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
   }else if(work==="sessions"){sessionIssue=why;nextSession=Date.now()+backoff;lastActive=undefined;}
   else{countsIssue=why;nextCounts=Date.now()+backoff;}
   if(why==="AUTH FAILED"||why==="WAIT & RETRY"){
    sessionIssue=countsIssue=why;nextSession=nextCounts=Date.now()+backoff;lastActive=undefined;
   }
   if(why==="RESTART APP"){restart=true;sessionIssue=why;countsIssue=why;lastActive=undefined;}
  }finally{busy=false;if(running)paint();}
 }
 function changeStream(delta:number,now:number){
  if(!sessions||!sessionFresh(now)||!sessions.items.length)return;
  selected=move(sessions.items,selected,delta);holdUntil=now+30000;resetMarquees();
 }
 function makeScene(now:number):Scene{
  const p=vp(),fresh=sessionFresh(now),cf=countsFresh(now),items=sessions?.items??[],total=fresh?(sessions?.total??0):0;
  const base:Scene={kind:"message",title:"BUSY JELLY",status:"CONNECT",badge:privacy?"PRIVATE":"",rows:[],footer:"START RETRY",total,available:items.length,index:1,offset:0,privateMode:privacy};
  const s=items.find(x=>x.id===selected);
  if(view==="menu"){
   const o=options();
   return {...base,kind:"menu",title:"OPTIONS",status:o[menu],badge:mode(),rows:o.map((x,i)=>(i===menu?"> ":"  ")+x),footer:"TURN / OK / BACK"};
  }
  if(view==="tiles"){
   return {...base,kind:"menu",title:"LIBRARY TILES",status:tileText(tileIndex),badge:"",rows:categories.map((_,i)=>(i===tileIndex?"> ":"  ")+tileText(i)),footer:now<noticeUntil?notice:"OK TOGGLE / BACK"};
  }
  if(view==="help"||!cfg||checking){
   const why=configIssue??"SETUP";
   return {...base,title:"BUSY JELLY",status:checking?"CHECKING":why,rows:checking?["Reading native settings","No remote changes"]:setupHelp[why],footer:"START RETRY / BACK"};
  }
  if(!fresh){
   const why=sessionIssue??(sessions?"STREAM STALE":"CONNECTING");
   return {...base,title:"BUSY JELLY",status:why,badge:privacy?"PRIVATE":"",rows:sessionIssue?setupHelp[sessionIssue]:["Waiting for fresh sessions","No idle state assumed"],footer:"START REFRESH / OK"};
  }
  if(autoView&&s){
   const episode=p.titles&&s.series?s.episode??"":"";
   const title=p.titles?(episode?s.series!:s.title):privacy?"PRIVATE":"MEDIA";
   const identity=s.id+"\n"+s.mediaId;
   marquee.sync(identity,title,p.scroll,now);episodeMarquee.sync(identity,episode,p.scroll,now);
   if(p.cycle&&items.length>1&&now>=holdUntil&&marquee.ready(now)&&(!episode||episodeMarquee.ready(now))){
    selected=move(items,selected,1);resetMarquees();
    return makeScene(now);
   }
   if(!drawing){marquee.advance(now);if(episode)episodeMarquee.advance(now);}
   const itemIndex=Math.max(0,items.findIndex(x=>x.id===selected))+1;
   const estimated=progress(s,now,true),position=estimated===null?null:s.paused===false?Math.floor(estimated/2)*2:Math.floor(estimated);
   const badge=privacy?"PRIVATE":total>items.length?itemIndex+"/"+items.length+"+":itemIndex+"/"+total;
   return {...base,kind:"playing",title:marquee.title,offset:marquee.offset,episode:episode?episodeMarquee.title:"",episodeOffset:episodeMarquee.offset,session:{...s,user:p.users?s.user:"",device:p.devices?s.device:""},position,badge,index:itemIndex,
    footer:now<noticeUntil?notice:total>items.length?total+" STREAMS / "+items.length+" SHOWN":total>1?"TURN STREAM / OK":"START LIBRARY / OK"};
  }
  resetMarquees();
  const label=total===1?"1 ACTIVE":total>1?total+" ACTIVE":"IDLE";
  if(!p.totals)return {...base,kind:"message",title:"BUSY JELLY",status:privacy?"PRIVATE":label,badge:label,rows:["LIBRARY TOTALS HIDDEN",label],footer:"START AUTO / OK"};
  if(!cf)return {...base,kind:"message",title:"LIBRARY",status:countsIssue?"STATS STALE":"LOADING STATS",badge:label,rows:[label,countsIssue?"Counts unavailable":"Waiting for library counts"],footer:"OK OPTIONS"};
  const exact=(n:number|null|undefined)=>n==null?"--":String(n).replace(/\B(?=(\d{3})+(?!\d))/g,",");
  return {...base,kind:"library",title:autoView?"LIBRARY":"LIBRARY PINNED",status:label,badge:label,counts,libraryMask:tiles,rows:
   shownCategories(tiles).map(v=>v.label+"      "+exact(counts?.[v.key])),
   footer:now<noticeUntil?notice:autoView?"AUTO / OK OPTIONS":"START AUTO / OK OPTIONS"};
 }
 function paint(){
  if(!running)return;
  if(drawing){dirty=true;return;}
  if(Date.now()<drawRetry)return;
  const scene=makeScene(Date.now());
  const fingerprint=JSON.stringify({...scene,session:scene.session?{title:scene.session.title,user:scene.session.user,device:scene.session.device,paused:scene.session.paused,method:scene.session.method,duration:scene.session.duration,live:scene.session.live}:undefined});
  const key=marquee.key,offset=scene.offset,episodeKey=episodeMarquee.key,epoch=generation;
  function acknowledge(){
   if(scene.kind!=="playing")return;
   const now=Date.now();marquee.acknowledge(key,offset,now);
   if(scene.episode)episodeMarquee.acknowledge(episodeKey,scene.episodeOffset??0,now);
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
   if(view==="menu"){menu=((menu+event.delta)%4+4)%4;}
   else if(view==="tiles"){tileIndex=((tileIndex+event.delta)%4+4)%4;}
   else if(view==="home"&&autoView)changeStream(event.delta,now);
   paint();return;
  }
  if(event.action!=="short")return;
  if(event.key==="back"){
   if(view!=="home"){view=view==="tiles"?"menu":"home";paint();return;}
   running=false;generation++;clearInterval(timer);stopAudio();setTimeout(unbind,0);return;
  }
  if(event.key==="start"){
   if(view==="help"||!cfg||!sessionFresh(now)){refresh();return;}
   if(view==="menu"||view==="tiles"){view="home";paint();return;}
   autoView=!autoView;resetMarquees();paint();return;
  }
  if(event.key==="ok"){
   if(view==="help"||!cfg){refresh();return;}
   if(view==="tiles"){
    const next=tiles^(1<<tileIndex);
    if(!next){notify("KEEP ONE TILE");paint();return;}
    try{localStorage.setItem("libraryCategories",String(next));tiles=next;noticeUntil=0;}
    catch{notify("COULD NOT SAVE");}
    paint();return;
   }
   if(view==="home"){view="menu";menu=0;}
   else if(menu===0){setPrivacy();return;}
   else if(menu===1){autoView=!autoView;view="home";resetMarquees();}
   else if(menu===2){view="tiles";tileIndex=0;noticeUntil=0;}
   else view="help";
   paint();
  }
 }
 const unbind=listen("input",handle);
 const timer=setInterval(()=>{void poll();paint();},125);
 paint();void poll();
}
main();
