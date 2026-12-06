import type {device} from "@shared/device";
import type {Counts,Session} from "./model.ts";
import {displayText,titleWidth} from "./marquee.ts";
import {Bitmap,center,miniWidth} from "./pixels.ts";
export type Elements=Parameters<typeof device.DisplayDraw>[0]["elements"];
export type Scene={
 kind:"library"|"playing"|"message"|"menu";
 title:string;status:string;badge:string;rows:string[];footer:string;
 counts?:Counts;total:number;available:number;index:number;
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
export function time(n:number|null|undefined):string{
 if(n==null||!Number.isFinite(n))return "--:--";
 const s=Math.max(0,Math.floor(n)),pad=(v:number)=>v<10?"0"+v:String(v);
 return s>=360000?">99H":s>=3600?Math.floor(s/3600)+"H"+pad(Math.floor(s%3600/60)):Math.floor(s/60)+":"+pad(s%60);
}
function clip(text:string,n=27){const s=displayText(text,256);return s.length>n?s.slice(0,n-3)+"...":s;}
function miniLine(b:Bitmap,text:string,color:number,y=1){const s=clip(text,18);b.text(s,Math.max(1,center(s,b.width)),y,color,true);}
function tile(b:Bitmap,x:number,label:string,v:string,accent:number,bg:number){
 b.rect(x,0,35,7,bg);b.text(label,x+2,1,accent,true,1,x+1,x+14);
 b.text(v,x+33-miniWidth(v),1,5,true,1,x+14,x+34);
}
export function render(scene:Scene):Elements{
 const a=new Bitmap(72,8),b=new Bitmap(72,8);
 const playing=scene.kind==="playing"&&!!scene.session;
 const library=scene.kind==="library"&&!!scene.counts&&!scene.privateMode;
 let rows=scene.rows,header=scene.title,footer=scene.footer;
 if(playing){
  const s=scene.session!,title=scene.title,offset=scene.offset;
  const w=titleWidth(title),x=w<=70?Math.floor((72-w)/2):1-offset;
  a.text(title,x,0,5,false,1,1,71);
  a.rect(1,7,70,1,10);
  const state=s.paused===true?"II":s.paused===false?">":"?";
  b.text(state,1,1,s.paused===true?7:8,true);
  const idx=scene.total>1?String(scene.index)+"/"+String(scene.available):"";
  b.text(idx,11,1,3,true,1,10,26);
  const elapsed=s.live?"LIVE":time(scene.position),end=s.live?"":time(s.duration);
  b.text(elapsed,Math.max(28,center(elapsed,72)),1,5,true,1,27,51);
  b.text(end,71-miniWidth(end),1,4,true,1,51,71);
  b.rect(1,7,70,1,10);
  if(s.duration!==null&&scene.position!=null)b.rect(1,7,Math.max(0,Math.min(70,Math.floor(scene.position/s.duration*70))),1,s.paused?7:3);
  else if(s.live)b.rect(1,7,5,1,8);
  header=s.paused===true?"PAUSED":s.paused===false?"NOW PLAYING":"PLAYBACK";
  // Native rear text changes by readable pages, not for each front pixel step.
  const at=Math.min(Math.floor(offset/84)*14,Math.max(0,title.length-40));
  const page=title.slice(at,at+40);
  rows=[page.slice(0,20),page.slice(20),s.method, (s.live?"LIVE":time(scene.position)+" / "+time(s.duration)+(s.duration!==null&&scene.position!=null?"  -"+time(Math.max(0,s.duration-scene.position)):"")), [s.user,s.device].filter(Boolean).join(" / ")];
 }else if(library){
  const c=scene.counts!;
  tile(a,0,"MOV",shortCount(c.movies),3,1);tile(a,36,"TV",shortCount(c.series),4,2);
  tile(b,0,"EP",shortCount(c.episodes),4,2);tile(b,36,"SNG",shortCount(c.songs),3,1);
  // One-pixel cue for live playback when the library is pinned.
  if(scene.total>0)b.rect(70,7,1,1,8);
  header="LIBRARY";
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
