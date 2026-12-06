import {authorization} from "./config.ts";
import type {Config,Preferences} from "./config.ts";
import {Projection} from "./project-json.ts";
import type {Shape} from "./project-json.ts";
import {collectSessions,countsShape,parseCounts,sessionShape} from "./model.ts";
export const MAX_BODY=512*1024;
type Send=(url:string,init:RequestInit)=>Promise<Response>;
async function discard(r:Response){try{if(r.body)await r.body.cancel();}catch{/* no body to use */}}
export async function projectResponse(r:Response,shape:Shape,emit?: (value:unknown)=>void):Promise<unknown>{
 if(r.status!==200){
  await discard(r);
  if(r.status===401||r.status===403)throw Error("AUTH FAILED");
  if(r.status===429)throw Error("WAIT & RETRY");
  if(r.status===404||r.status===405||(r.status>=300&&r.status<400))throw Error("NOT JELLYFIN");
  throw Error("OFFLINE");
 }
 const length=r.headers.get("content-length");
 if(length!==null&&Number(length)>MAX_BODY){await discard(r);throw Error("REPLY TOO LARGE");}
 if(!r.body||typeof r.body.getReader!=="function"){await discard(r);throw Error("RESTART APP");}
 const reader=r.body.getReader(),parser=new Projection(shape,emit);
 let size=0,failure:unknown,started=Date.now();
 // Drain rejected finite replies without buffering. A deadline/huge continuing body
 // cancels the reader and stops subsequent polls until relaunch on this runtime.
 while(true){
  let part:ReadableStreamReadResult<Uint8Array>;
  try{part=await reader.read();}catch{throw Error("OFFLINE");}
  if(part.done){if(part.value!==undefined)throw Error("OFFLINE");break;}
  if(!(part.value instanceof Uint8Array))throw Error("RESTART APP");
  size+=part.value.length;
  if(size>MAX_BODY&&!failure)failure=Error("REPLY TOO LARGE");
  if(!failure)try{parser.feed(part.value);}catch(e){failure=e;}
  if(size>MAX_BODY*2||Date.now()-started>18000){
   try{await reader.cancel();}catch{/* cancellation is best effort */}
   throw Error("RESTART APP");
  }
 }
 if(length!==null&&Number.isFinite(Number(length))&&Number(length)!==size)throw Error("OFFLINE");
 if(failure)throw Error(failure instanceof Error&&failure.message==="REPLY TOO LARGE"?"REPLY TOO LARGE":"BAD REPLY");
 try{return parser.finish();}catch(e){if(e instanceof Error&&e.message==="REPLY TOO LARGE")throw e;throw Error("BAD REPLY");}
}
export function client(config:Config,installation:string,version:string,send:Send=fetch){
 const headers={Authorization:authorization(config,installation,version),Accept:"application/json","Accept-Encoding":"identity"};
 const get=async(path:"/Items/Counts"|"/Sessions")=>send(config.base+path,{method:"GET",headers,redirect:"manual"});
 return {
  async counts(){return parseCounts(await projectResponse(await get("/Items/Counts"),countsShape));},
  async sessions(prefs:Preferences){
   const c=collectSessions(prefs,Date.now());
   const root=await projectResponse(await get("/Sessions"),sessionShape(prefs),c.add);
   if(!Array.isArray(root))throw Error("BAD REPLY");
   const result=c.finish(),observed=Date.now();
   for(const s of result.items)s.observed=observed;
   return result;
  }
 };
}
