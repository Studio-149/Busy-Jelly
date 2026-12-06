import {authorization} from "./config.ts";
import type {Config,Preferences} from "./config.ts";
import {Projection} from "./project-json.ts";
import type {Shape} from "./project-json.ts";
import {collectSessions,countsShape,parseCounts,sessionShape} from "./model.ts";
export const MAX_BODY=128*1024;
// Stock hardware can spend more time resuming a drain than parsing it
// when redraws are also queued. Still slice parsing and yield for input.
const PAGE_BYTES=8192, PARSE_SLICE=1024, UI_BUDGET_MS=300;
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
 if(!r.body||typeof r.body.getReader!=="function"){await discard(r);throw Error("RESTART APP");}
 const reader=r.body.getReader(),parser=new Projection(shape,emit);
 let size=0,overflow=length!==null&&Number(length)>MAX_BODY,obsolete=false;
 // Give the native reader continuous demand. Timer yields or detaching its
 // sink mid-transfer can leave the firmware queueing incoming bytes.
 // Keep at most 16 fixed-size pages, regardless of network chunk boundaries.
 const pages:(Uint8Array|undefined)[]=[];
 while(true){
  let part:ReadableStreamReadResult<Uint8Array>;
  try{part=await reader.read();}catch{throw Error("OFFLINE");}
  if(part.done){if(part.value!==undefined)throw Error("OFFLINE");break;}
  if(!(part.value instanceof Uint8Array))throw Error("RESTART APP");
  const prior=size;
  if(!overflow){size+=part.value.length;overflow=size>MAX_BODY;}
  obsolete||=!wanted();
  if(overflow||obsolete){pages.length=0;continue;}
  for(let at=0;at<part.value.length;){
   const index=Math.floor((prior+at)/PAGE_BYTES),offset=(prior+at)%PAGE_BYTES;
   const page=pages[index]??(pages[index]=new Uint8Array(PAGE_BYTES));
   const bytes=Math.min(PAGE_BYTES-offset,part.value.length-at);
   page.set(part.value.subarray(at,at+bytes),offset);at+=bytes;
  }
 }
 if(obsolete||!wanted())throw Error("OBSOLETE");
 if(overflow)throw Error("REPLY TOO LARGE");
 if(length!==null&&Number.isFinite(Number(length))&&Number(length)!==size)throw Error("OFFLINE");
 let sinceYield=0,lastYield=Date.now();
 // Once the transfer ends, cooperative projection cannot delay the network.
 for(let i=0;i<pages.length;i++){
  const page=pages[i]!;pages[i]=undefined;
  const lengthHere=Math.min(PAGE_BYTES,size-i*PAGE_BYTES);
  try{
   for(let at=0;at<lengthHere;at+=PARSE_SLICE){
    const piece=page.subarray(at,Math.min(lengthHere,at+PARSE_SLICE));
    parser.feed(piece);sinceYield+=piece.length;
    if(sinceYield>=PAGE_BYTES||Date.now()-lastYield>=UI_BUDGET_MS){
     await new Promise<void>(resolve=>setTimeout(resolve,0));
     sinceYield=0;lastYield=Date.now();
     if(!wanted())throw Error("OBSOLETE");
    }
   }
  }catch(e){if(e instanceof Error&&["OBSOLETE","REPLY TOO LARGE"].includes(e.message))throw e;throw Error("BAD REPLY");}
 }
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
