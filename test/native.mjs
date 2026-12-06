import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm,readFile} from "node:fs/promises";
import {tmpdir,networkInterfaces} from "node:os";
import {join,resolve} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {setTimeout as wait} from "node:timers/promises";
import {pathToFileURL} from "node:url";
import {fixture,movie} from "./mock-server.mjs";
import {render} from "../src/display.ts";
import {displayText} from "../src/marquee.ts";

const emu=process.env.BUSY_EMULATOR_DIR;
assert.ok(emu,"Set BUSY_EMULATOR_DIR to an official emulator checkout");
const host=process.env.JELLY_FIXTURE_HOST||Object.values(networkInterfaces()).flat().find(x=>x.family==="IPv4"&&!x.internal)?.address;
assert.ok(host,"Set JELLY_FIXTURE_HOST to this host's non-loopback test IPv4 address");
const {startServer}=await import(pathToFileURL(join(emu,"packages/server/server.mjs")));
const {encodeScreenPng}=await import(pathToFileURL(join(emu,"packages/server/capture/png.mjs")));
const exec=promisify(execFile),id="dev.studio149.busyjelly",archive=resolve("dist",id+".tgz");
const out=resolve(process.env.BUSY_TEST_OUT||".busy-test/native");
await mkdir(out,{recursive:true});
const data=await mkdtemp(join(tmpdir(),"busy-jelly-native-")),f=await fixture(host);
let s;const checks=[];
const check=(condition,label)=>{assert.ok(condition,label);checks.push(label);console.log("PASS",label);};
const base={kind:"message",title:"BUSY JELLY",status:"SETUP",badge:"",rows:[],footer:"",total:0,index:1,available:0,offset:0,privateMode:false};
function bitmap(el){
 const l=el.data.split("\n"),[w,h,n]=l[1].split(" ").map(Number),colors=new Map();
 for(const row of l.slice(2,2+n)){
  const [ch,,hex]=row.split(" ");
  colors.set(ch,Buffer.from([parseInt(hex.slice(5,7),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(1,3),16)]));
 }
 return Buffer.concat(l.slice(2+n,2+n+h).flatMap(row=>Array.from(row).map(ch=>colors.get(ch))));
}
function frontOf(scene){
 const elements=render({...base,...scene});
 return Buffer.concat(["front-top","front-bottom"].map(id=>bitmap(elements.find(x=>x.id===id))));
}
const library=frontOf({kind:"library",title:"LIBRARY",counts:{movies:482,series:76,episodes:3200,songs:1800}});
const sample={id:"a",mediaId:"media-a",title:"",kind:"MOVIE",user:"",device:"",paused:false,method:"DIRECT PLAY",position:120,duration:7200,live:false,observed:0};
const topFor=(title,offset=0)=>frontOf({kind:"playing",title:displayText(title),offset,session:sample,position:120}).subarray(0,72*8*3);
try{
 s=await startServer({dataDir:data,port:0,firmware:"1.5.1",allowLocal:[f.port]});
 const req=async(path,method="GET",body)=>{
  const response=await fetch(s.url+path,{method,signal:AbortSignal.timeout(6000),...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
  assert.ok(response.ok,method+" "+path+" "+response.status);return response;
 };
 const cli=(...a)=>exec(process.execPath,[resolve("node_modules/@busy-app/cli/dist/index.js"),...a,"--addr",new URL(s.url).host],{timeout:45000});
 const screen=async(d=0)=>Buffer.from(await(await req("/api/screen?display="+d)).text(),"base64");
 const top=async()=> (await screen()).subarray(0,72*8*3);
 async function shot(n){for(const [i,d] of ["front","back"].entries())await writeFile(join(out,n+"-"+d+".png"),encodeScreenPng(d,await screen(i)));}
 async function key(k,n=1){for(let i=0;i<n;i++){await req("/api/input?key="+k,"POST");await wait(180);}await wait(300);}
 async function until(fn,ms=16000){const t=Date.now()+ms;while(Date.now()<t){if(await fn())return true;await wait(100);}return false;}
 async function setting(values){
  const u="/api/apps/settings?app_id="+id,v=await(await req(u)).json();
  const path=encodeURIComponent("/ext/user_assets/"+id+"/appmeta/settings.json");
  const schema=await(await req("/api/storage/read?path="+path)).json();
  const apply=(fields,current)=>Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.type==="group"?apply(f.fields,current[k]??{}):values[k]??current[k]??f.default]));
  const merged=apply(schema.fields,v.values);
  await req(u,"PUT",{version:v.version,values:merged});
 }
 check((await(await req("/api/version")).json()).api_semver==="27.16.0","stock firmware/API");
 const prior=process.env.BUSY_TEST_PREVIOUS_ARCHIVE;
 if(prior){
  const legacy={address:"http://"+host+":"+f.port+"/media",api_key:"synthetic-only",plain_http:true,show_titles:false,auto_cycle:false};
  await cli("app","install",prior);
  await setting(legacy);
  await cli("app","install",archive);
  const beforeMigration=await(await req("/api/apps/settings?app_id="+id)).json();
  check(beforeMigration.values.address===legacy.address&&beforeMigration.values.connection===undefined,"firmware retains the flat preview settings until Settings is saved");
  await setting(legacy);
  const {connection,privacy,playback}=await(await req("/api/apps/settings?app_id="+id)).json().then(x=>x.values);
  check(connection.address===legacy.address&&connection.api_key===legacy.api_key&&connection.plain_http&&privacy.show_titles===false&&playback.auto_cycle===false,"explicit preview migration preserves connection and existing privacy preferences");
  await setting({address:"",api_key:"",show_titles:true});
 }else await cli("app","install",archive);
 await cli("app","run",id);
 check(await until(async()=> (await screen()).equals(frontOf({status:"SETUP"}))),"blank setup renders");
 check(f.requests.length===0,"blank settings make no remote request");await shot("01-setup");
 const input={address:"http://"+host+":"+f.port+"/media/web/index.html",api_key:"synthetic-only",plain_http:true,auto_cycle:false};
 await setting({...input,api_key:"invalid"});await key("start");
 check(await until(async()=> (await screen()).equals(frontOf({status:"AUTH FAILED"}))),"invalid API key is actionable");
 const startupFrames=[0,1,2].map(mascot=>frontOf({status:"CONNECTING",mascot}));
 const rearSprite=(pixels)=>Buffer.concat(Array.from({length:22},(_,y)=>pixels.subarray((y+45)*80+61,(y+45)*80+71)));
 await setting(input);f.streamNextSession(3400);await key("start");
 const startupSeen=new Set(),rearSeen=new Set();
 check(await until(async()=>{
  const front=await screen(),phase=startupFrames.findIndex(frame=>front.equals(frame));
  if(phase<0)return false;
  const rear=await screen(1),sprite=rearSprite(rear);
  if(!startupSeen.has(phase)){
   startupSeen.add(phase);
   await writeFile(join(out,"startup-"+phase+"-front.png"),encodeScreenPng("front",front));
   await writeFile(join(out,"startup-"+phase+"-back.png"),encodeScreenPng("back",rear));
  }
  if(sprite.some(Boolean))rearSeen.add(sprite.toString("hex"));
  return startupSeen.size>=2&&rearSeen.size>=2;
 },8500),"connecting animates the launcher mascot on both native displays");
 check(await until(async()=> (await screen()).equals(library)),"read-only setup recovers to library totals");
 check(!(rearSprite(await screen(1))).some(Boolean),"rear mascot clears when data arrives");await shot("02-library");
 const long="THE LONG ROAD TO A DISTANT HARBOR";
 const queue=Array.from({length:160},(_,i)=>({Id:String(i),Ignored:"x".repeat(220)}));
 f.change([movie("a",long,{NowPlayingQueue:queue}),movie("b","Dawn")]);
 check(await until(async()=> (await top()).equals(topFor(long))),"large nested session reply switches to Now Playing");
 check(await until(async()=>{const t=await top();return [1,2,3,4,5,6,7,8].some(o=>t.equals(topFor(long,o)));},10000),"long title scrolls at native size");await shot("03-playing");
 const band=(b)=>b.subarray(72*8*3,72*15*3);
 const cue=(i)=>band(frontOf({kind:"playing",title:"",session:sample,position:120,streamChange:"STREAM "+i+"/2"}));
 await key("up");
 check(await until(async()=> {const img=await screen();return img.subarray(0,72*8*3).equals(topFor("Dawn"))&&band(img).equals(cue(2));}),"wheel selects the next stream and confirms its index on the front");await shot("04-second");
 const freshDawn=(img)=>img.subarray(0,72*8*3).equals(topFor("Dawn"));
 const dimSample=Array.from({length:20},(_,i)=>band(frontOf({kind:"playing",title:"DAWN",session:sample,position:120+2*i,total:2,available:2,index:2,refreshing:true})));
 await until(async()=>{const img=await screen();return freshDawn(img)&&!band(img).equals(cue(2));});
 f.failNextSession();
 check(await until(async()=>{const img=await screen();return freshDawn(img)&&dimSample.some(b=>band(img).equals(b));}),"fixture reports a transient stream update");
 await key("down");
 check(await until(async()=>band(await screen()).equals(cue(1)),1800),"wheel switch works during a brief session retry");await shot("04b-wheel-during-retry");
 await key("ok");
 check(await until(async()=> (await top()).equals(topFor("PRIVATE"))),"quick privacy replaces media title");await shot("05-private");
 await cli("app","stop",id);await cli("app","run",id);
 check(await until(async()=> (await top()).equals(topFor("PRIVATE"))),"privacy survives app restart");
 await key("ok");
 check(await until(async()=> (await top()).equals(topFor(long))),"disable privacy restores title from fresh response");
 f.change([{Id:"idle"}]);
 check(await until(async()=> (await screen()).equals(library)),"fresh empty playback returns to library");
 f.fail(true);
 check(await until(async()=> (await screen()).equals(frontOf({status:"OFFLINE"}))),"unreachable server does not report idle");await shot("06-offline");
 await key("ok");
 f.change([movie("recovered","SHOULD NOT APPEAR")]);
 f.fail(false);await key("start");
 check(await until(async()=> (await top()).equals(topFor("PRIVATE"))),"OK while offline keeps titles private when playback reconnects");
 await key("ok");
 check(await until(async()=> (await top()).equals(topFor("SHOULD NOT APPEAR"))),"only an explicit second OK restores titles");
 f.change([{Id:"idle"}]);
 check(await until(async()=> (await screen()).equals(library)),"read-only refresh recovers");
 const realCounts={movies:482,series:76,episodes:3200,songs:1800};
 const layout=(mask,playing=0,title="LIBRARY",refreshing=false)=>frontOf({kind:"library",title,libraryMask:mask,playingMask:playing,counts:realCounts,refreshing});
 await setting({library_series:false,library_songs:false});
 check(await until(async()=> (await screen()).equals(layout(5)),24000),"two selected categories fill equal native columns");await shot("07-library-two");
 await setting({library_songs:true});
 check(await until(async()=> (await screen()).equals(layout(13)),24000),"three selected categories fill equal native columns");await shot("08-library-three");
 await setting({library_movies:false,library_songs:false});
 check(await until(async()=> (await screen()).equals(layout(4)),24000),"one selected category fills native width");await shot("09-library-one");
 await cli("app","stop",id);await cli("app","run",id);
 check(await until(async()=> (await screen()).equals(layout(4))),"web library selections persist across native restart");
 const series="HARBOR DAYS",episode="S2E3 THE OLD GARDEN";
 const episodeSession={...sample,kind:"EPISODE",series,episode};
 const tv=frontOf({kind:"playing",title:series,episode,session:episodeSession,position:120});
 f.change([movie("episode","The Old Garden",{NowPlayingItem:{Id:"episode",Type:"Episode",SeriesName:"Harbor Days",Name:"The Old Garden",ParentIndexNumber:2,IndexNumber:3,RunTimeTicks:72000000000},PlayState:{IsPaused:false,PositionTicks:1200000000,PlayMethod:"DirectPlay"}})]);
 check(await until(async()=> (await top()).equals(tv.subarray(0,72*8*3))),"automatic mode shows series name on a dedicated top row");
 const timeBand=(f)=>Buffer.concat(Array.from({length:8},(_,r)=>f.subarray(((8+r)*72+51)*3,((8+r)*72+71)*3)));
 const episodeBand=(f)=>Buffer.concat(Array.from({length:6},(_,r)=>f.subarray((8+r)*72*3,((8+r)*72+49)*3)));
 const times=Array.from({length:25},(_,i)=>timeBand(frontOf({kind:"playing",title:series,episode,session:episodeSession,position:120+i*2})));
 const titles=Array.from({length:66},(_,episodeOffset)=>episodeBand(frontOf({kind:"playing",title:series,episode,episodeOffset,session:episodeSession,position:120})));
 check(await until(async()=>{const f=await screen();return times.some(x=>x.equals(timeBand(f)))&&titles.some(x=>x.equals(episodeBand(f)));}),"episode row includes remaining time and the progress rail");await shot("08-tv-episode");
 await key("start");
 check(await until(async()=> (await screen()).equals(layout(4,2,"LIBRARY VIEW"))),"Temporary Library View lights the episode count when Series is hidden");await shot("09-pinned-active");
 f.failNextSession();
 check(await until(async()=> (await screen()).equals(layout(4,2,"LIBRARY VIEW",true))),"temporary loss dims the episode count in place");
 check(await until(async()=> (await screen()).equals(layout(4,2,"LIBRARY VIEW"))),"fresh episode reply restores the bright episode count");

 await key("start");
 check(await until(async()=> (await top()).equals(tv.subarray(0,72*8*3))),"Start returns from temporary Library View to Now Playing");
 const tvTop=tv.subarray(0,72*8*3);
 check(tvTop.subarray(72*7*3).every(x=>x===0),"front has no purple separator below the title");
 const shortMovie=movie("movie","SUNDAY FILM",{PlayState:{IsPaused:false,PositionTicks:36000000000,PlayMethod:"DirectPlay"}});
 f.change([shortMovie]);
 check(await until(async()=> (await top()).equals(topFor("SUNDAY FILM"))),"movie begins playing");
 f.failNextSession();
 const recoveryFront=Array.from({length:25},(_,i)=>frontOf({kind:"playing",title:"SUNDAY FILM",session:sample,position:3600+i*2,refreshing:true}));
 check(await until(async()=>{const now=await screen();return recoveryFront.some(frame=>frame.equals(now));}),"transient error retains the current title with an unconfirmed play state");

 const movieRail=(f)=>f.subarray(72*15*3);
 check(movieRail(await screen()).some(x=>x!==0),"one progress rail remains during a retry");
 check(await until(async()=>{const now=await screen();return now.subarray(0,72*8*3).equals(topFor("SUNDAY FILM"))&&!recoveryFront.some(x=>x.equals(now));},9000),"successful retry restores the play icon");
 f.streamNextSession(21200);
 // Response headers and chunks start promptly, but their transfer runs beyond
 // the old 18-second cutoff. Use new media so the recovered frame proves that
 // the late response was accepted, not a held or cached playback view.
 f.change([movie("next","NEXT FILM",{NowPlayingQueue:queue})]);
 const restartApp=frontOf({status:"RESTART APP"});
 let restartSeen=false;
 check(await until(async()=>{const now=await screen();restartSeen||=now.equals(restartApp);return recoveryFront.some(x=>x.equals(now));},24000),"a slow body does not replace playback with STREAM STALE");
 check(await until(async()=>{const now=await screen();restartSeen||=now.equals(restartApp);return now.subarray(0,72*8*3).equals(topFor("NEXT FILM"));},15000)&&!restartSeen,"body streaming beyond 18 seconds recovers without restart");
 f.oversizeNextSession();
 f.change([movie("after-large","AFTER LARGE")]);
 const tooLarge=frontOf({status:"REPLY TOO LARGE"});
 check(await until(async()=> (await screen()).equals(tooLarge),42000),"oversized streamed response gets a clear warning without a runtime crash");
 await shot("12-oversized-reply");
 check(await until(async()=> (await top()).equals(topFor("AFTER LARGE")),43000),"after an oversized stream, normal playback returns automatically without relaunch");
 await key("ok");
 check(await until(async()=> (await top()).equals(topFor("PRIVATE"))),"quick privacy hides both episode and series titles");
 // Test the stock rear renderer with both names enabled, not just its JSON.
 await setting({show_users:true,show_devices:true});
 await key("ok"); // privacy back off, one press, not an options selection
 f.change([movie("identities","REAR CHECK",{UserName:"W".repeat(38),DeviceName:"Living Room TV"})]);
 check(await until(async()=> (await top()).equals(topFor("REAR CHECK"))),"one OK exits Quick Privacy without opening a settings screen");
 const rearBands=(b,from,to)=>{
  const width=160,r=[];
  for(let y=from;y<to;y++)for(let x=3;x<148;x++){
   const i=y*width+x;
   if(((b[i>>1]>>((i&1)*4))&15)>5)r.push(x);
  }
  return r;
 };
 check(await until(async()=>{
  const back=await screen(1),user=rearBands(back,56,63),device=rearBands(back,65,72);
  return user.length>100&&device.length>25&&Math.max(...user)<144&&Math.max(...device)<144;
 },25000),"wide username and device fit as separate native rows");await shot("10-rear-identities");
 await key("ok");
 check(await until(async()=>{
  const back=await screen(1);
  return (await top()).equals(topFor("PRIVATE"))&&rearBands(back,57,72).length===0;
 }),"one OK clears both native identity rows");await shot("11-private-identities");
 // Test the actual HTTP request stream, not just visible layouts. Force
 // each allowed route to refresh and prove the other is still quiet.
 const calls=(path)=>f.requests.filter(r=>r.path==="/media/"+path).length;
 await setting({display_mode:"library",library_movies:true,library_series:true,library_episodes:true,library_songs:true});
 check(await until(async()=> (await screen()).equals(frontOf({status:"PRIVATE"})),28000),"Library Only honors privacy without monitoring playback");
 await key("ok");
 check(await until(async()=> (await screen()).equals(library),24000),"Library Only gets totals with active media but no playback highlight");
 const librarySessions=calls("Sessions"),libraryCounts=calls("Items/Counts");
 await key("start");
 check(await until(()=>calls("Items/Counts")>libraryCounts,18000),"Library Only Start refreshes counts");
 await wait(4500);
 check(calls("Sessions")===librarySessions,"Library Only makes zero session requests");
 await setting({library_movies:false,library_series:false,library_episodes:false,library_songs:false});
 check(await until(async()=> (await screen()).equals(frontOf({status:"TOTALS OFF"})),28000),"all four tiles off is explicit in Library Only");
 const noTiles=f.requests.length;
 await key("start");await wait(4500);
 check(f.requests.length===noTiles,"refresh with all four tiles off makes no Jellyfin requests");
 await setting({library_movies:true,library_series:true,library_episodes:true,library_songs:true});
 check(await until(async()=> (await screen()).equals(library),28000),"turning tiles back on restores the library");

 await setting({display_mode:"playing"});
 check(await until(async()=> (await top()).equals(topFor("REAR CHECK")),28000),"Now Playing Only displays active playback");
 const playerCounts=calls("Items/Counts"),playerSessions=calls("Sessions");
 f.change([{Id:"idle"}]);
 check(await until(async()=> (await screen()).equals(frontOf({status:"NO PLAYBACK"})),20000),"Now Playing Only does not fall back to library when idle");
 const beforeRefresh=calls("Sessions");
 await key("start");
 check(await until(()=>calls("Sessions")>beforeRefresh,18000),"Now Playing Only Start refreshes sessions");
 await wait(4500);
 check(calls("Items/Counts")===playerCounts,"Now Playing Only makes zero count requests");

 await setting({display_mode:"auto"});
 check(await until(async()=> (await screen()).equals(library),28000),"Auto restores the library on idle");
 check(calls("Items/Counts")>playerCounts&&calls("Sessions")>playerSessions,"Auto resumes both read-only endpoints");
 const launcher=async()=>(await(await req("/_emu/state")).json()).running;
 check((await launcher())?.id===id,"app running before Back");
 await key("back");check(await until(async()=>await launcher()===null,12000),"Back terminates native app");
 check(f.requests.every(r=>r.method==="GET"&&["/media/Sessions","/media/Items/Counts"].includes(r.path)),"all remote requests are allowlisted GETs");
 await writeFile(join(out,"report.json"),JSON.stringify({firmware:"1.5.1",checks,packageBytes:(await readFile(archive)).length,fixture:"synthetic",remoteRequests:f.requests.length},null,2)+"\n");
}finally{await s?.stop();await f.close();await rm(data,{recursive:true,force:true});}
