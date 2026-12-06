import type {device} from "@shared/device";
import type {Counts,Session} from "./model.ts";
import {displayText,titleWidth} from "./marquee.ts";
import {allCategories,fitCount,libraryLayout,visiblePlaying} from "./library.ts";
import {rearFit} from "./rear.ts";
import {Bitmap,center,miniWidth} from "./pixels.ts";
import {mascotRows} from "./mascot.ts";
import type {MascotFrame} from "./mascot.ts";
export type Elements=Parameters<typeof device.DisplayDraw>[0]["elements"];
export type Scene={
 kind:"library"|"playing"|"message";
 title:string;status:string;badge:string;rows:string[];footer:string;
 counts?:Counts;libraryMask?:number;playingMask?:number;episode?:string;episodeOffset?:number;total:number;available:number;index:number;
 mascot?:MascotFrame;session?:Session;refreshing?:boolean;streamChange?:string;position?:number|null;offset:number;privateMode:boolean;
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
const countInk=(playing:boolean,dim:boolean)=>playing?(dim?15:8):5;
function gridTile(b:Bitmap,x:number,label:string,n:number|null|undefined,accent:number,bg:number,playing:boolean,dim:boolean){
 const right=x+34,cut=x+14;
 const value=fitCount(n,Math.floor((right-cut+1)/4));
 b.rect(x,0,35,7,bg);
 b.text(label,x+2,1,accent,true,1,x+1,x+13);
 b.text(value,x+34-miniWidth(value),1,countInk(playing,dim),true,1,cut,right);
}
function column(a:Bitmap,b:Bitmap,x:number,width:number,label:string,short:string,n:number|null|undefined,accent:number,bg:number,playing:boolean,dim:boolean){
 a.rect(x,0,width-1,8,bg);b.rect(x,0,width-1,7,bg);
 const labelWidth=width-2,caption=miniWidth(label)<=labelWidth?label:short;
 a.text(caption,x+1+Math.floor((labelWidth-miniWidth(caption))/2),1,accent,true,1,x+1,x+1+labelWidth);
 const inner=width-2,value=fitCount(n,Math.floor((inner+1)/4)),big=titleWidth(value)<=inner;
 const digits=big?titleWidth(value):miniWidth(value);
 b.text(value,x+1+Math.floor((inner-digits)/2),big?0:1,countInk(playing,dim),!big,1,x+1,x+width-1);
}
function scrollLine(b:Bitmap,title:string,offset:number,width:number,color:number){
 const w=titleWidth(title),x=w<=width?1+Math.floor((width-w)/2):1-offset;
 b.text(title,x,0,color,false,1,1,width+1);
}
const frontInk:Record<string,number>={P:3,B:4,W:5};
const rearInk:Record<string,number>={P:6,B:13,W:5};
function drawMascot(bitmap:Bitmap,rear:boolean,frame:MascotFrame,x:number,y:number,size:number){
 const rows=mascotRows(rear,frame),ink=rear?rearInk:frontInk;
 const edge=(index:number)=>Math.round(index*size/rows.length);
 for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
  const color=ink[rows[r][c]];
  if(color!==undefined)bitmap.rect(x+edge(c),y+edge(r),edge(c+1)-edge(c),edge(r+1)-edge(r),color);
 }
}
const rearMascotFrames=[0,1,2].map(frame=>{
 const sprite=new Bitmap(22,22);drawMascot(sprite,true,frame as MascotFrame,0,0,22);return sprite.xpm();
});
const emptyRearMascot=new Bitmap(22,22).xpm();

export function render(scene:Scene):Elements{
 const a=new Bitmap(72,8),b=new Bitmap(72,8);
 const playing=scene.kind==="playing"&&!!scene.session;
 const library=scene.kind==="library"&&!!scene.counts&&!scene.privateMode;
 let rows=scene.rows,header=scene.title,footer=scene.footer,identities=false;
 if(playing){
  const s=scene.session!,title=scene.title,offset=scene.offset;
  scrollLine(a,title,offset,70,5);
  const state=s.paused===true?"II":s.paused===false?">":"?";
  const episode=scene.privateMode?"":scene.episode;
  if(scene.streamChange)miniLine(b,scene.streamChange,4);
  else if(episode){
   scrollLine(b,episode,scene.episodeOffset??0,48,4);
   const remaining=s.duration!=null&&scene.position!=null?time(Math.max(0,s.duration-scene.position)):"--:--";
   b.text(remaining,71-miniWidth(remaining),1,5,true,1,51,71);
  }else{
   b.text(state,1,1,scene.refreshing?12:s.paused===true?7:8,true);
  const idx=scene.total>1?String(scene.index)+"/"+String(scene.available):"";
  b.text(idx,11,1,3,true,1,10,26);
  const elapsed=s.live?"LIVE":time(scene.position),end=s.live?"":time(s.duration);
  b.text(elapsed,Math.max(28,center(elapsed,72)),1,5,true,1,27,51);
  b.text(end,71-miniWidth(end),1,4,true,1,51,71);
  }
  b.rect(1,7,70,1,10);
  if(s.duration!==null&&scene.position!=null)b.rect(1,7,Math.max(0,Math.min(70,Math.floor(scene.position/s.duration*70))),1,scene.refreshing?2:s.paused?7:3);
  else if(s.live&&!scene.refreshing)b.rect(1,7,5,1,8);
  header=scene.refreshing?"UPDATING":s.paused===true?"PAUSED":s.paused===false?"NOW PLAYING":"PLAYBACK";
  // Native rear text changes by readable pages, not for each front pixel step.
  const at=Math.min(Math.floor(offset/84)*14,Math.max(0,title.length-40));
  const page=title.slice(at,at+40);
  const oneRow=(value:string,x:number)=>value.slice(Math.min(Math.floor(x/60)*10,Math.max(0,value.length-23))).slice(0,23);
  rows=[episode?oneRow(title,offset):page.slice(0,20),episode?oneRow(episode,scene.episodeOffset??0):page.slice(20),s.method, (s.live?"LIVE":time(scene.position)+" / "+time(s.duration)+(s.duration!==null&&scene.position!=null?"  -"+time(Math.max(0,s.duration-scene.position)):"")), !scene.privateMode&&s.user?"USER "+s.user:"",!scene.privateMode&&s.device?"DEVICE "+s.device:""];
  identities=!!(rows[4]||rows[5]);
  if(!rows[4]&&rows[5]){rows[4]=rows[5];rows[5]="";}
 }else if(library){
  const c=scene.counts!;
  const mask=scene.libraryMask??allCategories,playing=visiblePlaying(mask,scene.playingMask??0);
  for(const {category:v,grid,x,width,lower} of libraryLayout(mask)){
   const cue=Boolean(playing&v.bit);
   if(grid)gridTile(lower?b:a,x,v.short,c[v.key],v.accent,v.bg,cue,Boolean(scene.refreshing));
   else column(a,b,x,width,v.label,v.short,c[v.key],v.accent,v.bg,cue,Boolean(scene.refreshing));
  }
  header=scene.title;
 }else if(scene.mascot!==undefined){
  // The sprite spans the same 13 rows as both lines of 3x5 text.
  drawMascot(a,false,scene.mascot,4,1,13);
  drawMascot(b,false,scene.mascot,4,-7,13);
  a.text(clip(scene.title,13),22,1,5,true);
  const status=clip(scene.status,13);
  b.text(status,Math.min(22,b.width-1-miniWidth(status)),1,4,true);
 }else{
  miniLine(a,scene.title,5);
  miniLine(b,scene.status,scene.kind==="message"?7:4);
 }
 const e:Elements=[
 {type:"xpmbitmap",id:"front-top",x:0,y:0,data:a.xpm(),z_index:0},
 {type:"xpmbitmap",id:"front-bottom",x:0,y:8,data:b.xpm(),z_index:0},
 {type:"rectangle",id:"rear-bg",display:"back",x:0,y:0,width:148,height:80,fill:"solid",fill_colors:[black],border_width:0,z_index:0},
 {type:"xpmbitmap",id:"rear-mascot",display:"back",x:121,y:45,data:scene.mascot===undefined?emptyRearMascot:rearMascotFrames[scene.mascot],z_index:1},
 {type:"rectangle",id:"rear-rule",display:"back",x:3,y:16,width:141,height:1,fill:"solid",fill_colors:["#505050FF"],border_width:0,z_index:1},
 {type:"text",id:"rear-head",display:"back",text:clip(header,18),font:"bold",x:3,y:2,align:"top_left",color:white,z_index:2},
 {type:"text",id:"rear-badge",display:"back",text:clip(scene.badge,14)||" ",font:"small",x:144,y:4,align:"top_right",color:grey,z_index:2}
 ];
 const rowPositions=identities?[19,28,37,46,55,64]:playing?[21,31,39,50,60,64]:[20,30,40,50,60,64];
 for(let i=0;i<rowPositions.length;i++){
  e.push({type:"text",id:"rear-row"+i,display:"back",text:rearFit(rows[i]??"")||" ",font:"small",x:3,y:rowPositions[i],align:"top_left",color:i===0?white:grey,z_index:2});
 }
 e.push({type:"text",id:"rear-footer",display:"back",text:rearFit(footer)||" ",font:"small",x:3,y:identities?73:70,align:"top_left",color:white,z_index:2});
 return e;
}
