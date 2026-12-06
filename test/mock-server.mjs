import http from "node:http";
export function movie(id,name,extra={}){
 return {Id:id,UserName:"Synthetic viewer",DeviceName:"Synthetic TV",NowPlayingItem:{Id:"media-"+id,Name:name,Type:"Movie",RunTimeTicks:72000000000},PlayState:{IsPaused:false,PositionTicks:1200000000,PlayMethod:"DirectPlay"},...extra};
}
export const counts={MovieCount:482,SeriesCount:76,EpisodeCount:3200,SongCount:1800};
export async function fixture(host){
 let sessions=[{Id:"idle"}],offline=false,statsOffline=false,sessionFault=0,sessionDelay=0;
 const requests=[];
 const server=http.createServer((req,res)=>{
  const path=req.url,method=req.method;requests.push({path,method,at:Date.now(),authorized:(req.headers.authorization||"").startsWith('MediaBrowser Token="synthetic-only"')});
  const reply=(status,data)=>res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  if(method!=="GET")return reply(405,{});
  if(!(req.headers.authorization||"").startsWith('MediaBrowser Token="synthetic-only"'))return reply(401,{});
  if(offline)return reply(503,{});
  if(path==="/media/Items/Counts")return reply(statsOffline?503:200,statsOffline?{}:counts);
  if(path==="/media/Sessions"){
   const delay=sessionDelay;sessionDelay=0;
   if(delay)return void setTimeout(()=>reply(200,sessions),delay);
   if(sessionFault){sessionFault--;return reply(503,{});}
   return reply(200,sessions);
  }
  reply(404,{});
 });
 await new Promise((ok,no)=>{server.once("error",no);server.listen(0,host,ok);});
 return {port:server.address().port,requests,change:v=>sessions=v,fail:v=>offline=v,failStats:v=>statsOffline=v,failNextSession:()=>sessionFault++,delayNextSession:ms=>sessionDelay=ms,close:()=>new Promise(r=>server.close(r))};
}
