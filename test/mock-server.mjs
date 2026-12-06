import http from "node:http";
export function movie(id,name,extra={}){
 return {Id:id,UserName:"Synthetic viewer",DeviceName:"Synthetic TV",NowPlayingItem:{Id:"media-"+id,Name:name,Type:"Movie",RunTimeTicks:72000000000},PlayState:{IsPaused:false,PositionTicks:1200000000,PlayMethod:"DirectPlay"},...extra};
}
export const counts={MovieCount:482,SeriesCount:76,EpisodeCount:3200,SongCount:1800};
export async function fixture(host){
 let sessions=[{Id:"idle"}],offline=false,statsOffline=false,sessionFault=0,sessionStream=0,oversized=false;
 const requests=[];
 const server=http.createServer((req,res)=>{
  const path=req.url,method=req.method;requests.push({path,method,at:Date.now(),authorized:(req.headers.authorization||"").startsWith('MediaBrowser Token="synthetic-only"')});
  const reply=(status,data)=>res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  if(method!=="GET")return reply(405,{});
  if(!(req.headers.authorization||"").startsWith('MediaBrowser Token="synthetic-only"'))return reply(401,{});
  if(offline)return reply(503,{});
  if(path==="/media/Items/Counts")return reply(statsOffline?503:200,statsOffline?{}:counts);
  if(path==="/media/Sessions"){
   if(oversized){
    oversized=false;
    res.writeHead(200,{"Content-Type":"application/json"});
    res.write("[");
    // A reply with no Content-Length, larger than the stock transport's
    // spare buffer. Padding keeps the sample valid JSON and anonymous.
    const padding=Buffer.alloc(32*1024,32);
    for(let i=0;i<36;i++)res.write(padding);
    res.end("]");return;
   }
   if(sessionStream){
    const duration=sessionStream;sessionStream=0;
    const body=JSON.stringify(sessions),blocks=11;
    res.writeHead(200,{"Content-Type":"application/json"});
    let i=0,timer;
    res.once("close",()=>clearTimeout(timer));
    const send=()=>{
     const chunk=body.slice(Math.floor(i*body.length/blocks),Math.floor((i+1)*body.length/blocks));
     if(++i===blocks){res.end(chunk);return;}
     res.write(chunk);
     timer=setTimeout(send,duration/(blocks-1));
    };
    send();return;
   }
   if(sessionFault){sessionFault--;return reply(503,{});}
   return reply(200,sessions);
  }
  reply(404,{});
 });
 await new Promise((ok,no)=>{server.once("error",no);server.listen(0,host,ok);});
 return {port:server.address().port,requests,change:v=>sessions=v,fail:v=>offline=v,failStats:v=>statsOffline=v,failNextSession:()=>sessionFault++,streamNextSession:ms=>sessionStream=ms,oversizeNextSession:()=>oversized=true,close:()=>new Promise(r=>server.close(r))};
}
