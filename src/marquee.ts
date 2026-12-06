// Acknowledgement-paced marquee: no frame queue and no refresh-induced reset.
export function displayText(input:string,max=256):string{
 const mapped=input.toUpperCase()
  .replace(/[ÀÁÂÃÄÅĀĂĄ]/g,"A").replace(/[ÇĆČ]/g,"C").replace(/[ÐĎ]/g,"D")
  .replace(/[ÈÉÊËĒĖĘ]/g,"E").replace(/[ĞĢ]/g,"G").replace(/[ÌÍÎÏİĪ]/g,"I")
  .replace(/[ŁĹ]/g,"L").replace(/[ÑŃŇ]/g,"N").replace(/[ÒÓÔÕÖØŌŐ]/g,"O")
  .replace(/[ŘŔ]/g,"R").replace(/[ŚŠŞ]/g,"S").replace(/[ŤŢ]/g,"T")
  .replace(/[ÙÚÛÜŪŮŰ]/g,"U").replace(/[ÝŸ]/g,"Y").replace(/[ŽŹŻ]/g,"Z")
  .replace(/Æ/g,"AE").replace(/Œ/g,"OE").replace(/ẞ/g,"SS")
  .replace(/[–—−]/g,"-").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/…/g,"...");
 let result="";
 for(const c of mapped){result+=/^[A-Z0-9 .,:;!?'"&+/\-()[\]#%_=]$/.test(c)?c:"?";if(result.length>max)return result.slice(0,max-3)+"...";}
 return result;
}
export const titleWidth=(title:string)=>Math.max(0,title.length*6-1);
export class Marquee {
 key="";
 title="";
 offset=0;
 private max=0;
 private nextAt=0;
 private shown=-1;
 private complete=false;
 private started=0;
 sync(key:string,title:string,enabled:boolean,now:number){
  const full=displayText(title),value=!enabled&&titleWidth(full)>70?full.slice(0,8)+"...":full,identity=key+"\n"+full+"\n"+(enabled?"1":"0");
  if(identity===this.key)return;
  this.key=identity;this.title=value;this.offset=0;this.max=enabled?Math.max(0,titleWidth(value)-70):0;
  this.nextAt=now;this.shown=-1;this.complete=false;this.started=now;
 }
 advance(now:number){
  if(this.shown!==this.offset||now<this.nextAt||this.max===0)return;
  if(this.offset===this.max){this.complete=true;this.offset=0;}else this.offset++;
 }
 acknowledge(key:string,offset:number,now:number){
  if(key!==this.key||offset!==this.offset||this.shown===offset)return;
  this.shown=offset;this.nextAt=now+(offset===0?1100:offset===this.max?1500:95);
 }
 ready(now:number){
  if(now-this.started<8000||this.shown<0)return false;
  return this.max===0||this.complete||(this.shown===this.max&&now>=this.nextAt);
 }
 reset(){this.key="";this.shown=-1;}
}
