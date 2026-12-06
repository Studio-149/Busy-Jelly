import type {device} from "@shared/device";
import type {Counts,Session} from "./model.ts";
import {displayText,titleWidth} from "./marquee.ts";
import {shownCategories} from "./library.ts";
import {Bitmap,center,miniWidth} from "./pixels.ts";
export type Elements=Parameters<typeof device.DisplayDraw>[0]["elements"];
export type Scene={
 kind:"library"|"playing"|"message"|"menu";
 title:string;status:string;badge:string;rows:string[];footer:string;
 counts?:Counts;libraryMask?:number;episode?:string;episodeOffset?:number;total:number;available:number;index:number;
 session?:Session;position?:number|null;offset:number;privateMode:boolean;
};
const white="#FFFFFFFF",grey="#B8B8B8FF",black="#000000FF";
export function shortCount(n:number|null|undefined):string{
 if(n==null)return "--";
 if(n<10000)return String(n);
 if(n<1e6)return (n/1000).toFixed(n<100000?1:0)+"K";
 if(n<1e9)return (n/1e6).toFixed(n<1e7?1:0)+"M";
 return (n/1e9).toFixed(n<1e10?1:0)+"B";
}
function compactCount(n:number|null|undefined):string{
 if(n==null||n<10000)return shortCount(n);
 for(const [unit,scale] of [["Q",1e15],["T",1e12],["B",1e9],["M",1e6],["K",1e3]] as const){
  if(n>=scale){const rounded=Math.floor(n/scale);if(rounded<1000)return String(rounded)+unit;}
 }
 return shortCount(n);
}
export function time(n:number|null|undefined):string{
 if(n==null||!Number.isFinite(n))return "--:--";
 const s=Math.max(0,Math.floor(n)),pad=(v:number)=>v<10?"0"+v:String(v);
 return s>=360000?">99H":s>=3600?Math.floor(s/3600)+"H"+pad(Math.floor(s%3600/60)):Math.floor(s/60)+":"+pad(s%60);
}
function clip(text:string,n=27){const s=displayText(text,256);return s.length>n?s.slice(0,n-3)+"...":s;}
function miniLine(b:Bitmap,text:string,color:number,y=1){const s=clip(text,18);b.text(s,Math.max(1,center(s,b.width)),y,color,true);}
function tile(b:Bitmap,x:number,width:number,label:string,v:string,accent:number,bg:number,reserve=0){
 b.rect(x,0,width-1,7,bg);
 const edge=x+width-2-reserve,valueX=edge-miniWidth(v);
 b.text(label,x+2,1,accent,true,1,x+1,Math.min(x+width-2,valueX-1));
 b.text(v,valueX,1,5,true,1,x+14,edge);
}
function scrollLine(b:Bitmap,title:string,offset:number,width:number,color:number){
 const w=titleWidth(title),x=w<=width?1+Math.floor((width-w)/2):1-offset;
 b.text(title,x,0,color,false,1,1,width+1);
}
function playCue(b:Bitmap){
 b.rect(68,3,1,5,8);b.rect(69,4,1,3,8);b.rect(70,5,1,1,8);
}
export function render(scene:Scene):Elements{
 const a=new Bitmap(72,8),b=new Bitmap(72,8);
 const playing=scene.kind==="playing"&&!!scene.session;
 const library=scene.kind==="library"&&!!scene.counts&&!scene.privateMode;
 let rows=scene.rows,header=scene.title,footer=scene.footer;
 if(playing){
  const s=scene.session!,title=scene.title,offset=scene.offset;
  scrollLine(a,title,offset,70,5);
  a.rect(1,7,70,1,10);
  const state=s.paused===true?"II":s.paused===false?">":"?";
  const episode=scene.privateMode?"":scene.episode;
  if(episode){
   scrollLine(b,episode,scene.episodeOffset??0,48,4);
   const remaining=s.duration!=null&&scene.position!=null?time(Math.max(0,s.duration-scene.position)):"--:--";
   b.text(remaining,71-miniWidth(remaining),1,5,true,1,51,71);
  }else{
   b.text(state,1,1,s.paused===true?7:8,true);
  const idx=scene.total>1?String(scene.index)+"/"+String(scene.available):"";
  b.text(idx,11,1,3,true,1,10,26);
  const elapsed=s.live?"LIVE":time(scene.position),end=s.live?"":time(s.duration);
  b.text(elapsed,Math.max(28,center(elapsed,72)),1,5,true,1,27,51);
  b.text(end,71-miniWidth(end),1,4,true,1,51,71);
  }
  b.rect(1,7,70,1,10);
  if(s.duration!==null&&scene.position!=null)b.rect(1,7,Math.max(0,Math.min(70,Math.floor(scene.position/s.duration*70))),1,s.paused?7:3);
  else if(s.live)b.rect(1,7,5,1,8);
  header=s.paused===true?"PAUSED":s.paused===false?"NOW PLAYING":"PLAYBACK";
  // Native rear text changes by readable pages, not for each front pixel step.
  const at=Math.min(Math.floor(offset/84)*14,Math.max(0,title.length-40));
  const page=title.slice(at,at+40);
  const oneRow=(value:string,x:number)=>value.slice(Math.min(Math.floor(x/60)*10,Math.max(0,value.length-23))).slice(0,23);
  rows=[episode?oneRow(title,offset):page.slice(0,20),episode?oneRow(episode,scene.episodeOffset??0):page.slice(20),s.method, (s.live?"LIVE":time(scene.position)+" / "+time(s.duration)+(s.duration!==null&&scene.position!=null?"  -"+time(Math.max(0,s.duration-scene.position)):"")), [s.user,s.device].filter(Boolean).join(" / ")];
 }else if(library){
  const c=scene.counts!;
  const shown=shownCategories(scene.libraryMask),active=scene.total>0;
  shown.forEach((v,i)=>{
   const lower=i>=2,wide=shown.length===1||(shown.length===3&&lower);
   const x=wide?0:(i%2)*36,reserve=active&&lower&&(wide||x===36)?5:0;
   tile(lower?b:a,x,wide?72:36,wide?v.label:v.short,(reserve&&!wide?compactCount:shortCount)(c[v.key]),v.accent,v.bg,reserve);
  });
  if(active)playCue(b);
  header=scene.title;
 }else{
  miniLine(a,scene.title,scene.kind==="menu"?3:5);
  miniLine(b,scene.status,scene.kind==="message"?7:4);
 }
 const e:Elements=[
 {type:"xpmbitmap",id:"front-top",x:0,y:0,data:a.xpm(),z_index:0},
 {type:"xpmbitmap",id:"front-bottom",x:0,y:8,data:b.xpm(),z_index:0},
 {type:"rectangle",id:"rear-bg",display:"back",x:0,y:0,width:148,height:80,fill:"solid",fill_colors:[black],border_width:0,z_index:0},
 {type:"rectangle",id:"rear-rule",display:"back",x:3,y:16,width:141,height:1,fill:"solid",fill_colors:["#505050FF"],border_width:0,z_index:1},
 {type:"text",id:"rear-head",display:"back",text:clip(header,18),font:"bold",x:3,y:2,align:"top_left",color:white,z_index:2},
 {type:"text",id:"rear-badge",display:"back",text:clip(scene.badge,14)||" ",font:"small",x:144,y:4,align:"top_right",color:grey,z_index:2}
 ];
 for(let i=0;i<5;i++){
  const y=playing?[21,31,39,50,60][i]:[20,30,40,50,60][i];
  e.push({type:"text",id:"rear-row"+i,display:"back",text:clip(rows[i]??"")||" ",font:"small",x:3,y,align:"top_left",color:i===0?white:grey,z_index:2});
 }
 e.push({type:"text",id:"rear-footer",display:"back",text:clip(footer)||" ",font:"small",x:3,y:70,align:"top_left",color:white,z_index:2});
 return e;
}
