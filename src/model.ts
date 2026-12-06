import {playingCategory} from "./library.ts";
import {obj} from "./config.ts";
import type {Preferences} from "./config.ts";
import type {Shape} from "./project-json.ts";
export type Counts={movies:number|null;series:number|null;episodes:number|null;songs:number|null};
export type Session={id:string;mediaId:string;title:string;series?:string;episode?:string;kind:string;user:string;device:string;paused:boolean|null;method:string;position:number|null;duration:number|null;live:boolean;observed:number};
export type SessionList={items:Session[];total:number;playing:number};
export const countsShape:Shape={MovieCount:true,SeriesCount:true,EpisodeCount:true,SongCount:true};
export function sessionShape(p:Preferences):Shape {
 const media:{[key:string]:Shape}={Id:true,Type:true,RunTimeTicks:true,ParentIndexNumber:true,IndexNumber:true};
 if(p.titles){media.Name=true;media.SeriesName=true;media.Artists=[true];}
 const session:{[key:string]:Shape}={Id:true,NowPlayingItem:media,PlayState:{IsPaused:true,PositionTicks:true,PlayMethod:true}};
 if(p.users)session.UserName=true;
 if(p.devices){session.DeviceName=true;session.Client=true;}
 return [session];
}
const count=(n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0?n:null;
const seconds=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER?n/10000000:null;
function text(v:unknown,max=256):string{
 if(typeof v!=="string")return "";
 const cleaned=v.replace(/[\x00-\x1f\x7f]/g," ").replace(/ +/g," ").trim();
 return cleaned.length>max?cleaned.slice(0,max-3)+"...":cleaned;
}
export function parseCounts(raw:unknown):Counts {
 if(raw===null||typeof raw!=="object"||Array.isArray(raw))throw Error("BAD REPLY");
 const r=obj(raw),result={movies:count(r.MovieCount),series:count(r.SeriesCount),episodes:count(r.EpisodeCount),songs:count(r.SongCount)};
 if(Object.values(result).every(v=>v===null))throw Error("BAD REPLY");
 return result;
}
export function parseSession(raw:unknown,p:Preferences,now:number):Session|null {
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("BAD REPLY");
 const r=obj(raw),item=r.NowPlayingItem;
 if(!text(r.Id,128))throw Error("BAD REPLY");
 if(item===undefined||item===null)return null;
 if(typeof item!=="object"||Array.isArray(item))throw Error("BAD REPLY");
 const i=obj(item),s=obj(r.PlayState),id=text(r.Id,128),mediaId=text(i.Id,128);
 if(!id||(!mediaId&&!i.Type&&!i.Name))throw Error("BAD REPLY");
 const type=text(i.Type,24);
 const kind=type==="Episode"?"EPISODE":type==="Audio"?"MUSIC":type==="Movie"?"MOVIE":type==="TvChannel"||type==="LiveTvProgram"||type==="Channel"?"LIVE":"MEDIA";
 const name=p.titles?text(i.Name):"";
 const season=count(i.ParentIndexNumber),ep=count(i.IndexNumber);
 const episode=season!==null&&ep!==null?"S"+season+"E"+ep:"";
 const artist=p.titles&&Array.isArray(i.Artists)?text(i.Artists[0],96):"";
 const title=p.titles?text([kind==="EPISODE"?text(i.SeriesName,128):artist,kind==="EPISODE"?episode:"",name].filter(Boolean).join(" - "))||kind:kind+" PLAYBACK";
 const series=p.titles&&kind==="EPISODE"?text(i.SeriesName,128):"";
 const episodeLine=series?text([episode,name].filter(Boolean).join(" "),256):"";
 const method=s.PlayMethod==="DirectPlay"?"DIRECT PLAY":s.PlayMethod==="DirectStream"?"DIRECT STREAM":s.PlayMethod==="Transcode"?"TRANSCODING":"METHOD UNKNOWN";
 const duration=seconds(i.RunTimeTicks),position=seconds(s.PositionTicks);
 return {id,mediaId,title,series,episode:episodeLine,kind,user:p.users?text(r.UserName,64):"",device:p.devices?text(r.DeviceName,64)||text(r.Client,64):"",paused:typeof s.IsPaused==="boolean"?s.IsPaused:null,method,position:position===null?null:duration&&duration>0?Math.min(position,duration):position,duration:duration&&duration>0?duration:null,live:kind==="LIVE",observed:now};
}
export function collectSessions(p:Preferences,now:number){
 const items:Session[]=[],seen:string[]=[];let playing=0;
 return {add(raw:unknown){
  const s=parseSession(raw,p,now);if(!s||seen.includes(s.id))return;
  if(seen.length>=128)throw Error("REPLY TOO LARGE");
  if(s.paused===false)playing|=playingCategory(s.kind);
  seen.push(s.id);items.push(s);items.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);if(items.length>12)items.pop();
 },finish():SessionList{return {items,total:seen.length,playing};}};
}
export function progress(s:Session,now:number,fresh:boolean):number|null{
 if(s.position===null)return null;
 const n=s.position+(fresh&&s.paused===false?Math.max(0,now-s.observed)/1000:0);
 return s.duration===null?n:Math.min(s.duration,n);
}
export function select(items:Session[],previous:string):string{
 return items.some(s=>s.id===previous)?previous:items[0]?.id??"";
}
export function move(items:Session[],selected:string,delta:number):string{
 if(!items.length)return "";
 const i=Math.max(0,items.findIndex(s=>s.id===selected));return items[((i+delta)%items.length+items.length)%items.length].id;
}
