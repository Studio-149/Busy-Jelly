import {authorization} from "./config.ts";
import type {Config,Preferences} from "./config.ts";
import {Projection} from "./project-json.ts";
import type {Shape} from "./project-json.ts";
import {collectSessions,countsShape,parseCounts,sessionShape} from "./model.ts";
export const MAX_BODY=512*1024;
// Stock hardware can spend more time resuming a drain than parsing it
// when redraws are also queued. Still slice parsing and yield for input.
const YIELD_BYTES=8192, PARSE_SLICE=1024, UI_BUDGET_MS=300;
type Send=(url:string,init:RequestInit)=>Promise<Response>;
async function discard(r:Response){try{if(r.body)await r.body.cancel();}catch{/* no body to use */}}
export async function projectResponse(r:Response,shape:Shape,emit?: (value:unknown)=>void, wanted:()=>boolean=()=>true):Promise<unknown>{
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
 let size=0,failure:unknown,obsolete=false,sinceYield=0,lastYield=Date.now();
 // Keep draining finite bodies without buffering them. The playback age check
 // handles a slow response separately; do not poison this runtime solely for
 // taking a long time to read a well-formed response within the byte cap.
 while(true){
  let part:ReadableStreamReadResult<Uint8Array>;
  try{part=await reader.read();}catch{throw Error("OFFLINE");}
  if(part.done){if(part.value!==undefined)throw Error("OFFLINE");break;}
  if(!(part.value instanceof Uint8Array))throw Error("RESTART APP");
  size+=part.value.length;
  if(size>MAX_BODY&&!failure)failure=Error("REPLY TOO LARGE");
  if(!wanted())obsolete=true;
  if(!failure&&!obsolete)try{
   // Native reads can resolve immediately while cached data drains. Yield to
   // the input and redraw timers instead of monopolizing their event loop.
   for(let at=0;at<part.value.length;at+=PARSE_SLICE){
    const piece=part.value.subarray(at,at+PARSE_SLICE);
    parser.feed(piece);sinceYield+=piece.length;
    if(sinceYield>=YIELD_BYTES||Date.now()-lastYield>=UI_BUDGET_MS){
     await new Promise<void>(resolve=>setTimeout(resolve,0));
     sinceYield=0;lastYield=Date.now();
     if(!wanted()){obsolete=true;break;}
    }
   }
  }catch(e){failure=e;}
  if(size>MAX_BODY*2){
   try{await reader.cancel();}catch{/* cancellation is best effort */}
   throw Error("RESTART APP");
  }
 }
 if(obsolete||!wanted())throw Error("OBSOLETE");
 if(length!==null&&Number.isFinite(Number(length))&&Number(length)!==size)throw Error("OFFLINE");
 if(failure)throw Error(failure instanceof Error&&failure.message==="REPLY TOO LARGE"?"REPLY TOO LARGE":"BAD REPLY");
 try{return parser.finish();}catch(e){if(e instanceof Error&&e.message==="REPLY TOO LARGE")throw e;throw Error("BAD REPLY");}
}
export function client(config:Config,installation:string,version:string,send:Send=fetch){
 const headers={Authorization:authorization(config,installation,version),Accept:"application/json","Accept-Encoding":"identity"};
 const get=async(path:"/Items/Counts"|"/Sessions")=>send(config.base+path,{method:"GET",headers,redirect:"manual"});
 return {
  async counts(wanted?:()=>boolean){return parseCounts(await projectResponse(await get("/Items/Counts"),countsShape,undefined,wanted));},
  async sessions(prefs:Preferences,wanted?:()=>boolean){
   const c=collectSessions(prefs,Date.now());
   const root=await projectResponse(await get("/Sessions"),sessionShape(prefs),c.add,wanted);
   if(!Array.isArray(root))throw Error("BAD REPLY");
   const result=c.finish(),observed=Date.now();
   for(const s of result.items)s.observed=observed;
   return result;
  }
 };
}
