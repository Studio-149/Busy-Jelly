import {libraryMask} from "./library.ts";
export type Problem = "SETUP" | "BAD URL" | "HTTP LOCKED" | "AUTH FAILED" | "OFFLINE" | "BAD REPLY" | "NOT JELLYFIN" | "REPLY TOO LARGE" | "WAIT & RETRY" | "RESTART APP";
export type Preferences = { titles:boolean; users:boolean; devices:boolean; totals:boolean; auto:boolean; scroll:boolean; cycle:boolean; sound:boolean };
export type DisplayMode = "auto" | "playing" | "library";
export type Config = { base:string; key:string; mode:DisplayMode; libraryMask:number; prefs:Preferences };
export const defaults:Preferences={titles:true,users:false,devices:false,totals:true,auto:true,scroll:true,cycle:true,sound:false};
export const obj=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const bool=(v:unknown,d:boolean)=>typeof v==="boolean"?v:d;
export function problem(e:unknown):Problem {
 const m=e instanceof Error?e.message:"";
 switch(m){case "SETUP":case "BAD URL":case "HTTP LOCKED":case "AUTH FAILED":case "BAD REPLY":case "NOT JELLYFIN":case "REPLY TOO LARGE":case "WAIT & RETRY":case "RESTART APP":return m;default:return "OFFLINE";}
}
export function configOf(raw:unknown):Config {
 const v=obj(raw);
 // Firmware can return the flat settings document from a pre-release build until Setup is saved.
 const group=(key:string)=>v[key]===undefined?v:obj(v[key]);
 const connection=group("connection"), privacy=group("privacy"), playback=group("playback");
 const mask=v.library===undefined&&v.show_totals===false?0:libraryMask(group("library"));
 const address=typeof connection.address==="string"?connection.address.trim():"", key=typeof connection.api_key==="string"?connection.api_key.trim():"";
 if(!address||!key)throw Error("SETUP");
 // No URL global in the native runtime. Reject ambiguous host/path, userinfo, escapes and queries.
 const p=/^(https?):\/\/([A-Za-z0-9.-]+)(?::([0-9]{1,5}))?(\/[A-Za-z0-9_.~/-]*)?$/.exec(address);
 if(!p||address.length>180)throw Error("BAD URL");
 const host=p[2].toLowerCase(),port=p[3],path=(p[4]||"").replace(/\/+$/,"");
 if(host==="localhost"||host.endsWith(".localhost")||host==="0.0.0.0"||/^127\./.test(host)||
    !host.split(".").every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))||
    (/^[0-9.]+$/.test(host)&&(!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(host)||host.split(".").some(x=>Number(x)>255)))||
    /^(?:0x[0-9a-f]+|[0-9]+)(?:\.(?:0x[0-9a-f]+|[0-9]+))*$/i.test(host)&&host.split(".").some(x=>x.startsWith("0x"))||
    (port&&(Number(port)<1||Number(port)>65535))||path.includes("//")||path.split("/").some(x=>x==="."||x===".."))throw Error("BAD URL");
 if(p[1]==="http"&&connection.plain_http!==true)throw Error("HTTP LOCKED");
 if(!/^[\x21-\x7e]{1,128}$/.test(key))throw Error("AUTH FAILED");
 const prefix=path.replace(/\/web(?:\/index\.html)?$/,"");
 return {base:p[1]+"://"+host+(port?":"+port:"")+prefix,key,mode:v.display_mode==="playing"||v.display_mode==="library"?v.display_mode:"auto",libraryMask:mask,prefs:{
  titles:bool(privacy.show_titles,true),users:bool(privacy.show_users,false),devices:bool(privacy.show_devices,false),totals:true,
  auto:true,scroll:true,cycle:bool(playback.auto_cycle,true),sound:bool(playback.notification_sounds,false)
 }};
}
export function visible(p:Preferences,privateMode:boolean):Preferences {
 return privateMode?{...p,titles:false,users:false,devices:false,totals:false,sound:false}:p;
}
export function authorization(c:Config,id:string,version:string):string {
 return 'MediaBrowser Token="'+encodeURIComponent(c.key)+'", Client="Busy%20Jelly", Device="BUSY%20Bar", DeviceId="'+encodeURIComponent(id)+'", Version="'+encodeURIComponent(version)+'"';
}
