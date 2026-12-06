import test from "node:test";
import assert from "node:assert/strict";
import {configOf,authorization,visible,defaults} from "../src/config.ts";
import {Projection} from "../src/project-json.ts";
import {client,projectResponse,MAX_BODY} from "../src/jellyfin.ts";
import {collectSessions,countsShape,sessionShape,parseCounts,parseSession,progress,select,move} from "../src/model.ts";
import {Marquee,displayText,titleWidth} from "../src/marquee.ts";
import {render,shortCount,time} from "../src/display.ts";
const enc=new TextEncoder(), base={address:"https://Media.Example:9443/jellyfin/web/index.html",api_key:"synthetic-Key"};
const configure=(connection)=>configOf({connection});
const cfg=configure(base);
const entry=(id="a",name="A Film",extra={})=>({Id:id,UserName:"Fixture viewer",DeviceName:"Fixture TV",NowPlayingItem:{Id:"media-"+id,Name:name,Type:"Movie",RunTimeTicks:72000000000},PlayState:{IsPaused:false,PositionTicks:1200000000,PlayMethod:"DirectPlay"},...extra});
const bytes=s=>enc.encode(s);
function chunks(data,step=7){const b=typeof data==="string"?bytes(data):data;let i=0;return new ReadableStream({pull(controller){if(i===b.length){controller.close();return;}controller.enqueue(b.subarray(i,i+step));i=Math.min(b.length,i+step);}});}
async function sessions(data,p=defaults,step=7){
 const c=collectSessions(p,1000);
 const result=await projectResponse(new Response(chunks(JSON.stringify(data),step)),sessionShape(p),c.add);
 assert.ok(Array.isArray(result));return c.finish();
}
test("normalize base path and use modern header without credentials in URL",()=>{
 assert.equal(cfg.base,"https://media.example:9443/jellyfin");
 assert.match(authorization(cfg,"bj-test","0.1.0"),/^MediaBrowser Token="synthetic-Key", Client="Busy%20Jelly", Device="BUSY%20Bar"/);
 assert.equal(configure({address:"http://192.168.10.2:8096/",api_key:"test",plain_http:true}).base,"http://192.168.10.2:8096");
});
test("reject malformed URLs, insecure HTTP without consent, and absent keys",()=>{
 for(const address of ["ftp://media","https://user:pass@media","https://media/a/../b","https://media/%2f","https://media#fragment","https://media?key=x","https://localhost","https://127.0.0.1","https://0x7f000001","https://127.1","https://999.1.1.1","https://media:65536","https://media//api"]){
  assert.throws(()=>configure({...base,address}),/BAD URL/,address);
 }
 assert.throws(()=>configure({...base,address:"http://media"}),/HTTP LOCKED/);
 assert.throws(()=>configOf({}),/SETUP/);
 assert.throws(()=>configure({...base,api_key:"abc\r\nOther: x"}),/AUTH FAILED/);
});
test("count fields distinguish real zero from unknown; reject non-Jellyfin objects",()=>{
 assert.deepEqual(parseCounts({MovieCount:0,SeriesCount:12,EpisodeCount:-1}),{movies:0,series:12,episodes:null,songs:null});
 assert.throws(()=>parseCounts({ok:true}),/BAD REPLY/);
});
test("stream projector decodes split UTF-8/escapes and skips large nested metadata",async()=>{
 const title='Café – İstanbul "Beyond" / 🌙';
 const result=await sessions([entry("a",title,{NowPlayingQueue:Array.from({length:200},(_,i)=>({Id:String(i),Ignored:"x".repeat(190)}))})],defaults,3);
 assert.equal(result.total,1);assert.equal(result.items[0].title,title);
 assert.equal(result.items[0].user,"");assert.equal(result.items[0].device,"");
});
test("projection ignores unknown keys and deeply nested payload",()=>{
 const p=new Projection(countsShape);
 p.feed(bytes('{"MovieCount":12,"SongCount":0,"extra":{"A":["\\u0041",true,null,{"nested":-1.2e3}]}}'));
 assert.deepEqual(p.finish(),{MovieCount:12,SongCount:0});
});
test("malformed/truncated JSON is not idle",async()=>{
 for(const bad of ['[{}','[{},]','[{"Id":"x" "NowPlayingItem":null}]','[{"Id":"x","z":"\\q"}]','[] []','[null]','[{}]']){
  await assert.rejects(async()=>{const c=collectSessions(defaults,0);await projectResponse(new Response(chunks(bad)),sessionShape(defaults),c.add);},/BAD REPLY/,bad);
 }
 assert.throws(()=>parseSession({Id:"x",NowPlayingItem:"bad"},defaults,0),/BAD REPLY/);
});
test("idle, episode, music, paused, seek, live and unknown playback",async()=>{
 const episode=entry("b","The Hidden Garden",{NowPlayingItem:{Id:"ep",Type:"Episode",SeriesName:"Harbor",Name:"The Hidden Garden",ParentIndexNumber:2,IndexNumber:3,RunTimeTicks:30000000000},PlayState:{IsPaused:true,PositionTicks:1200000000,PlayMethod:"Transcode"}});
 const music=entry("c","Dawn",{NowPlayingItem:{Id:"song",Type:"Audio",Name:"Dawn",Artists:["Studio Orchestra"]},PlayState:{IsPaused:false,PositionTicks:100000000}});
 const live=entry("d","Channel",{NowPlayingItem:{Id:"tv",Type:"TvChannel",Name:"Channel"},PlayState:{IsPaused:false}});
 const result=await sessions([{Id:"idle",NowViewingItem:{Name:"Menu"}},episode,music,live]);
 assert.equal(result.total,3);
 assert.equal(result.items[0].title,"Harbor - S2E3 - The Hidden Garden");
 assert.equal(result.items[0].series,"Harbor");
 assert.equal(result.items[0].episode,"S2E3 The Hidden Garden");
 assert.equal(result.items[0].method,"TRANSCODING");
 assert.equal(result.items[0].paused,true);assert.equal(progress(result.items[0],11000,true),120);
 assert.equal(result.items[1].title,"Studio Orchestra - Dawn");assert.equal(progress(result.items[1],11000,true),20);
 assert.equal(result.items[2].live,true);assert.equal(result.items[2].duration,null);
 assert.equal(progress(result.items[2],11000,true),null);
 assert.equal((await sessions([{Id:"idle"}])).total,0);
});
test("stable stream order, deduplication, cap with exact total, and manual selection",async()=>{
 const data=Array.from({length:17},(_,i)=>entry(String(i).padStart(2,"0"))).reverse();
 const a=await sessions([...data,data[0]]);
 assert.equal(a.total,17);assert.equal(a.items.length,12);assert.equal(a.items[0].id,"00");
 assert.equal(select(a.items,"07"),"07");assert.equal(move(a.items,"07",1),"08");assert.equal(move(a.items,"00",-1),"11");
 assert.equal(select(a.items,"gone"),"00");
});
test("privacy excludes fields during projection and redacts both personal identifiers",async()=>{
 const p=visible({...defaults,users:true,devices:true},true);
 const a=await sessions([entry("a","Private title")],p,1);
 assert.equal(a.items[0].title,"MOVIE PLAYBACK");assert.equal(a.items[0].user,"");assert.equal(a.items[0].device,"");
 assert.equal(p.totals,false);assert.equal(p.sound,false);
 const b=await sessions([entry()],{...defaults,users:true,devices:true});
 assert.equal(b.items[0].user,"Fixture viewer");assert.equal(b.items[0].device,"Fixture TV");
});
test("only GET requests to the configured two endpoints; no redirect or URL token",async()=>{
 const calls=[];const c=client(cfg,"bj-fixture","0.1.0",async(url,init)=>{
  calls.push([url,init]);return url.endsWith("/Sessions")?new Response(JSON.stringify([entry()])):new Response('{"MovieCount":12}');
 });
 assert.equal((await c.sessions(defaults)).total,1);assert.equal((await c.counts()).movies,12);
 assert.deepEqual(calls.map(x=>x[0]),[cfg.base+"/Sessions",cfg.base+"/Items/Counts"]);
 for(const [url,i] of calls){assert.equal(i.method,"GET");assert.equal(i.redirect,"manual");assert.ok(!url.includes(cfg.key));assert.match(i.headers.Authorization,/Token="synthetic-Key"/);}
});
test("reject authentication failure, redirect, incompatible and rate limited replies",async()=>{
 for(const [status,pattern] of [[401,/AUTH FAILED/],[403,/AUTH FAILED/],[302,/NOT JELLYFIN/],[404,/NOT JELLYFIN/],[429,/WAIT & RETRY/],[500,/OFFLINE/]]){
  await assert.rejects(projectResponse(new Response("{}",{status}),countsShape),pattern);
 }
});
test("bounded response cap for content length and chunked responses",async()=>{
 await assert.rejects(projectResponse(new Response("{}",{headers:{"content-length":String(MAX_BODY+1)}}),countsShape),/REPLY TOO LARGE/);
 const stream=new Response(chunks('{"MovieCount":1,"unused":"'+"x".repeat(MAX_BODY)+'"}',8192));
 await assert.rejects(projectResponse(stream,countsShape),/REPLY TOO LARGE/);
});
test("exact-limit JSON works across page boundaries; oversized input takes precedence",async()=>{
 const base='{"MovieCount":12,"unused":""}';
 const at=base.indexOf('""')+1;
 const exact=base.slice(0,at)+"x".repeat(MAX_BODY-base.length)+base.slice(at);
 const valid=await projectResponse(new Response(chunks(exact,509)),countsShape);
 assert.equal(valid.MovieCount,12);
 const malformed='!'+" ".repeat(MAX_BODY);
 await assert.rejects(projectResponse(new Response(chunks(malformed,2048)),countsShape),/REPLY TOO LARGE/);
});
test("marquee waits for displayed pixels and end hold, keeps phase on same title",()=>{
 const m=new Marquee(),title="A very long film title that must complete its scroll";
 m.sync("one",title,true,0);const key=m.key;m.advance(5000);assert.equal(m.offset,0);
 m.acknowledge(key,0,0);m.advance(1100);assert.equal(m.offset,1);
 m.sync("one",title,true,1200);assert.equal(m.offset,1);
 m.advance(8000);assert.equal(m.offset,1);assert.equal(m.ready(8000),false);
 let now=1200;
 const max=titleWidth(displayText(title))-70;
 while(m.offset<max){m.acknowledge(key,m.offset,now);now+=200;m.advance(now,1);}
 m.acknowledge(key,m.offset,now);assert.equal(m.ready(now),false);assert.equal(m.ready(now+1500),true);
 m.sync("two","Short",true,now);assert.equal(m.offset,0);assert.equal(m.ready(now+8000),false);
 m.acknowledge(m.key,0,now);assert.equal(m.ready(now+8000),true);
 m.sync("two",title,false,now);assert.match(m.title,/\.\.\.$/);assert.ok(titleWidth(m.title)<=70);
});
test("original glyph fallback, bounded text and native bitmap dimensions",()=>{
 assert.equal(displayText("İstanbul café"),"ISTANBUL CAFE");
 assert.equal(displayText("Night 🌙"),"NIGHT ?");
 assert.ok(displayText("a".repeat(300)).endsWith("..."));
 const scene={kind:"library",title:"LIBRARY",status:"IDLE",badge:"IDLE",rows:[],footer:"OK",total:0,index:1,available:0,offset:0,privateMode:false,counts:{movies:482,series:76,episodes:3200,songs:1800}};
 const e=render(scene);
 for(const id of ["front-top","front-bottom"]){
  const el=e.find(x=>x.id===id);const lines=el.data.split("\n");
  const [w,h,n]=lines[1].split(" ").map(Number);
  assert.deepEqual([w,h],[72,8]);
  assert.equal(lines.length,2+n+h);
  for(const row of lines.slice(2+n))assert.equal(row.length,w);
 }
 assert.equal(shortCount(10000),"10.0K");assert.equal(time(3600),"1H00");
});

test("front scroll steps stay bounded and expose the last pixel, rear pages show the end",()=>{
 const title="THE VERY LONG JOURNEY TO THE OBSERVATORY BEYOND THE NORTHERN LIGHTS";
 const m=new Marquee();m.sync("one",title,true,0);m.acknowledge(m.key,0,0);
 m.advance(1100,4);assert.equal(m.offset,4);const max=titleWidth(title)-70;
 for(let t=1200;m.offset<max;t+=200){m.acknowledge(m.key,m.offset,t);m.advance(t+100,4);}
 assert.equal(m.offset,max);
 const scene={kind:"playing",title,status:"",badge:"",rows:[],footer:"",total:1,index:1,available:1,offset:max,privateMode:false,session:{id:"a",mediaId:"x",title,kind:"MOVIE",user:"",device:"",paused:false,method:"DIRECT PLAY",position:17,duration:180,live:false,observed:0},position:16};
 const e=render(scene);assert.match(e.find(x=>x.id==="rear-row1").text,/NORTHERN LIGHTS/);
});

test("slow acknowledged displays advance more pixels without queuing frames",()=>{
 const m=new Marquee();m.sync("one","A title that is much longer than the width of the display",true,0);
 m.acknowledge(m.key,0,0);m.advance(1100);assert.equal(m.offset,1);
 m.acknowledge(m.key,1,2550);m.advance(2645);assert.equal(m.offset,13);
 m.advance(8000);assert.equal(m.offset,13);
});

test("large immediately ready reads yield to input timers without changing projection",async()=>{
 const payload=JSON.stringify([{...entry("a","Test title"),ignored:"x".repeat(22000)}]);
 let timerObserved=false;const timer=setTimeout(()=>{timerObserved=true;},0);
 try { const result=await sessions(JSON.parse(payload),defaults,4096);
  assert.equal(timerObserved,true);assert.equal(result.items[0].title,"Test title");
 } finally {clearTimeout(timer);}
 await assert.rejects(async()=>projectResponse(new Response(chunks('[{"Id":"x","ignored":"text\\q"}]',2)),sessionShape(defaults)),/BAD REPLY/);
});

test("obsolete private projections drain without emitting old identities",async()=>{
 let current=true, emitted=0;const timer=setTimeout(()=>{current=false;},0);
 const payload=JSON.stringify([{ignored:"x".repeat(22000),...entry("a","Old title")}]);
 try {await assert.rejects(projectResponse(new Response(chunks(payload,4096)),sessionShape(defaults),()=>{emitted++;},()=>current),/OBSOLETE/);
 assert.equal(emitted,0);}finally{clearTimeout(timer);}
});


test("web library toggles keep order, default on, and allow all tiles off",async()=>{
 const {libraryMask,shownCategories}=await import("../src/library.ts");
 assert.deepEqual(shownCategories(libraryMask({library_series:false,library_songs:false})).map(x=>x.key),["movies","episodes"]);
 assert.equal(libraryMask({}),15);
 assert.equal(libraryMask({library_movies:false,library_series:false,library_episodes:false,library_songs:false}),0);
});


test("library formats all four layouts and keeps exact rear totals",async()=>{
 const {libraryLayout,fitCount,libraryCountRow}=await import("../src/library.ts");
 assert.deepEqual(libraryLayout(8).map(({x,width,lower})=>[x,width,lower]),[[0,72,false]]);
 assert.deepEqual(libraryLayout(9).map(({x,width,lower})=>[x,width,lower]),[[0,36,false],[36,36,false]]);
 assert.deepEqual(libraryLayout(13).map(({x,width,lower})=>[x,width,lower]),[[0,24,false],[24,24,false],[48,24,false]]);
 assert.deepEqual(libraryLayout().map(({x,width,lower})=>[x,width,lower]),[[0,36,false],[36,36,false],[0,36,true],[36,36,true]]);
 for(const n of [0,99,100,999,9999])assert.equal(fitCount(n,4),String(n));
 assert.equal(fitCount(null,4),"--");
 assert.equal(fitCount(12000,4),"12K");
 assert.equal(fitCount(1234000,4),"1.2M");
 assert.equal(fitCount(999999999,4),"999M");
 assert.match(libraryCountRow("EPISODES","EP",Number.MAX_SAFE_INTEGER),/9,007,199,254,740,991$/);
 assert.ok(libraryCountRow("EPISODES","EP",Number.MAX_SAFE_INTEGER).length<=27);
});
test("playback follows its category with a TV fallback, not an unrelated tile",async()=>{
 const {playingCategory,visiblePlaying}=await import("../src/library.ts");
 const both=playingCategory("MOVIE")|playingCategory("MUSIC");
 assert.equal(visiblePlaying(15,both),9);
 assert.equal(visiblePlaying(7,both),1);
 assert.equal(visiblePlaying(15,playingCategory("EPISODE")),2);
 assert.equal(visiblePlaying(13,playingCategory("EPISODE")),4);
 assert.equal(visiblePlaying(1,playingCategory("EPISODE")),0);
 assert.equal(playingCategory("LIVE"),0);
});

test("movie and music cues occupy their own tile; a paused episode has no play cue",async()=>{
 const movie=entry("a"),song=entry("b","Dawn",{NowPlayingItem:{Id:"song",Type:"Audio",Name:"Dawn"}});
 const episode=entry("c","Chapter",{NowPlayingItem:{Id:"chapter",Type:"Episode",SeriesName:"Show",Name:"Chapter"},PlayState:{IsPaused:true}});
 const {playing}=await sessions([movie,song,episode]);
 assert.equal(playing,9);
 const scene={kind:"library",title:"LIBRARY ONLY",status:"3 ACTIVE",badge:"3 ACTIVE",rows:[],footer:"START AUTO",total:3,index:1,available:3,offset:0,privateMode:false,playingMask:playing,counts:{movies:123,series:456,episodes:789,songs:321}};
 const image=render(scene).slice(0,2).map(x=>x.data.split("\n").slice(-8));
 assert.ok(image[0].some(row=>row.slice(14,35).includes("8")));
 assert.ok(image[1].some(row=>row.slice(50,71).includes("8")));
 assert.ok(image[0].every(row=>!row.slice(50,71).includes("8")));
 assert.ok(image[1].every(row=>!row.slice(14,35).includes("8")));
});

test("playback retries are bounded, retain only recent active state, and never mask hard failures",async()=>{
 const {sessionDelay,sessionRetry,sessionState}=await import("../src/session-timing.ts");
 assert.deepEqual([15,3999,12000,27000].map(sessionDelay),[3000,3999,5000,3000]);
 assert.deepEqual([1,2,3,4].map(n=>sessionRetry("OFFLINE",n)),[2500,5000,7500,8000]);
 assert.equal(sessionRetry("WAIT & RETRY",1),30000);
 assert.equal(sessionState(18000,true),"fresh");
 assert.equal(sessionState(18001,true),"recovering");
 assert.equal(sessionState(36001,true),"unavailable");
 assert.equal(sessionState(3200,true,"OFFLINE"),"recovering");
 assert.equal(sessionState(3200,false,"OFFLINE"),"unavailable");
 for(const issue of ["AUTH FAILED","NOT JELLYFIN","REPLY TOO LARGE","WAIT & RETRY","RESTART APP"])
  assert.equal(sessionState(3200,true,issue),"unavailable");
});

test("active and late library cues re-color only digits in all four layouts",()=>{
 const scene={kind:"library",title:"LIBRARY ONLY",status:"1 ACTIVE",badge:"1 ACTIVE",rows:[],footer:"",total:1,index:1,available:1,offset:0,privateMode:false,playingMask:1,counts:{movies:482,series:76,episodes:3200,songs:1800}};
 const pixels=(s)=>render(s).slice(0,2).map(e=>e.data.split("\n").slice(-8).join("")).join("");
 for(const libraryMask of [1,3,7,15]){
  const idle=pixels({...scene,libraryMask,playingMask:0}),bright=pixels({...scene,libraryMask}),dim=pixels({...scene,libraryMask,refreshing:true});
  const changes=[...idle].flatMap((c,i)=>c!==bright[i]||c!==dim[i]?[i]:[]);
  assert.ok(changes.length>9);
  assert.ok(changes.every(i=>idle[i]==="5"&&bright[i]==="8"&&dim[i]==="F"));
  assert.ok(changes.every(i=>libraryMask===15?i<576&&i%72>=14&&i%72<34:i>=576));
 }
});

test("rear identity rows fit by pixels and private scenes redact both",async()=>{
 const {rearWidth,rearFit,REAR_ROW_WIDTH}=await import("../src/rear.ts");
 assert.equal(rearWidth("W I"),10);
 assert.equal(rearFit("User Alex"),"USER ALEX");
 const name="W".repeat(38);
 const session={id:"a",mediaId:"e",title:"GARDEN",series:"A SERIES",episode:"S2E3 THE GARDEN",kind:"EPISODE",user:name,device:"Living Room TV",paused:false,method:"DIRECT PLAY",position:120,duration:1800,live:false,observed:0};
 const scene={kind:"playing",title:"A SERIES",episode:session.episode,status:"",badge:"1/1",rows:[],footer:"START LIBRARY / OK PRIVACY",total:1,index:1,available:1,offset:0,privateMode:false,session,position:120};
 const user=(s)=>render(s).find(e=>e.id==="rear-row4");
 const device=(s)=>render(s).find(e=>e.id==="rear-row5");
 assert.match(user(scene).text,/^USER W+\.\.\.$/);
 assert.ok(rearWidth(user(scene).text)<=REAR_ROW_WIDTH);
 assert.equal(device(scene).text,"DEVICE LIVING ROOM TV");
 assert.equal(device(scene).y-user(scene).y,9);
 assert.equal(user({...scene,session:{...session,user:""}}).text,"DEVICE LIVING ROOM TV");
 assert.equal(user({...scene,privateMode:true}).text," ");
 assert.equal(device({...scene,privateMode:true}).text," ");
});
