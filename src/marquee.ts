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
 private cadence=95;
 private width:number;
 constructor(width=70){this.width=width;}
 sync(key:string,title:string,enabled:boolean,now:number){
  const full=displayText(title),value=!enabled&&titleWidth(full)>this.width?full.slice(0,Math.floor((this.width+1)/6)-3)+"...":full,identity=key+"\n"+full+"\n"+(enabled?"1":"0");
  if(identity===this.key)return;
  this.key=identity;this.title=value;this.offset=0;this.max=enabled?Math.max(0,titleWidth(value)-this.width):0;
  this.nextAt=now;this.cadence=95;this.shown=-1;this.complete=false;this.started=now;
 }
 advance(now:number,step=this.pacedStep()){
  if(this.shown!==this.offset||now<this.nextAt||this.max===0)return;
  if(this.offset===this.max){this.complete=true;this.offset=0;}else this.offset=Math.min(this.max,this.offset+Math.max(1,step));
 }
 acknowledge(key:string,offset:number,now:number){
  if(key!==this.key||offset!==this.offset||this.shown===offset)return;
  if(offset>0)this.cadence=Math.min(1800,95+Math.max(0,now-this.nextAt));
  this.shown=offset;this.nextAt=now+(offset===0?1100:offset===this.max?1500:95);
 }
 // About 8 px/s: native acknowledgements slow down under load. Limiting the
 // stride to two glyphs keeps neighboring viewports visibly overlapping.
 private pacedStep(){return Math.max(1,Math.min(12,Math.round(this.cadence/125)));}
 ready(now:number){
  if(now-this.started<8000||this.shown<0)return false;
  return this.max===0||this.complete||(this.shown===this.max&&now>=this.nextAt);
 }
 reset(){this.key="";this.shown=-1;}
}
