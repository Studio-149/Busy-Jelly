// Small, bounded JSON projection for the stock response.body.getReader() interface.
// Unknown fields are parsed for structure but never retained; root arrays can emit one entry at a time.
export type Shape = true | {[key:string]:Shape} | [Shape];
type Rule=Shape|undefined;
type Frame={kind:"object"|"array";rule:Rule;state:"first"|"key"|"colon"|"value"|"after";key:string;value:Record<string,unknown>|unknown[]|undefined;count:number};
const bad=()=>{throw Error("BAD REPLY");};
const large=()=>{throw Error("REPLY TOO LARGE");};
const whitespace=(b:number)=>b===32||b===10||b===13||b===9;
const hex=(b:number)=>(b>=48&&b<=57)||(b>=65&&b<=70)||(b>=97&&b<=102);
const recordRule=(r:Rule):r is {[key:string]:Shape}=>!!r&&r!==true&&!Array.isArray(r);
function decode(bytes:Uint8Array,n:number):string {
 let s="";
 for(let i=0;i<n;i++){
  const b=bytes[i];let c=b,more=0,min=0;
  if(b>=0xc2&&b<=0xdf){c=b&31;more=1;min=128;}
  else if(b>=0xe0&&b<=0xef){c=b&15;more=2;min=2048;}
  else if(b>=0xf0&&b<=0xf4){c=b&7;more=3;min=65536;}
  else if(b>=128)bad();
  if(i+more>=n)bad();
  for(let k=0;k<more;k++){const next=bytes[++i];if((next&192)!==128)bad();c=(c<<6)|(next&63);}
  if(c<min||c>0x10ffff||(c>=0xd800&&c<=0xdfff))bad();
  if(c>65535){c-=65536;s+=String.fromCharCode(0xd800+(c>>10),0xdc00+(c&1023));}else s+=String.fromCharCode(c);
 }
 return s;
}
export class Projection {
 private root:Shape;
 private emit:((entry:unknown)=>void)|undefined;
 private frames:Frame[]=[];
 private complete=false;
 private result:unknown;
 private mode:"none"|"string"|"literal"="none";
 private token=new Uint8Array(4096);
 private length=0;
 private capture=false;
 private keyToken=false;
 private escaped=false;
 private unicode=0;
 private literal="";
 constructor(root:Shape,emit?: (entry:unknown)=>void){this.root=root;this.emit=emit;}
 private top(){return this.frames[this.frames.length-1];}
 private rule():Rule {
  const f=this.top();if(!f)return this.root;
  if(f.kind==="array")return Array.isArray(f.rule)?f.rule[0]:undefined;
  return recordRule(f.rule)&&Object.prototype.hasOwnProperty.call(f.rule,f.key)?f.rule[f.key]:undefined;
 }
 private wantsValue(){const f=this.top();return f?f.state==="value"||(f.kind==="array"&&f.state==="first"):!this.complete;}
 private attach(value:unknown){
  const f=this.top();
  if(!f){if(this.complete)bad();this.result=value;this.complete=true;return;}
  if(!this.wantsValue())bad();
  if(f.kind==="object"){
   if(f.value&&this.rule()!==undefined)(f.value as Record<string,unknown>)[f.key]=value;
  }else{
   f.count++;
   if(this.frames.length===1&&this.emit){if(f.count>128)large();this.emit(value);}
   else if(Array.isArray(f.value)&&f.value.length<8&&this.rule()!==undefined)f.value.push(value);
  }
  f.state="after";
 }
 private begin(kind:Frame["kind"]){
  if(!this.wantsValue())bad();
  if(this.frames.length>=48)large();
  const r=this.rule();
  const value=r===undefined?undefined:kind==="object"?{}:[];
  this.frames.push({kind,rule:r,state:"first",key:"",value,count:0});
 }
 private end(kind:Frame["kind"]){
  const f=this.top();
  if(!f||f.kind!==kind||(f.state!=="first"&&f.state!=="after"))bad();
  this.frames.pop();this.attach(f.value);
 }
 private put(b:number){if(!this.capture)return;if(this.length>=this.token.length)large();this.token[this.length++]=b;}
 private finishString(){
  const s=this.capture?JSON.parse('"'+decode(this.token,this.length)+'"'):undefined;
  this.mode="none";
  if(this.keyToken){
   const f=this.top();if(!f||f.kind!=="object"||(f.state!=="key"&&f.state!=="first"))bad();
   f.key=typeof s==="string"?s:"";f.state="colon";
  }else this.attach(s);
 }
 private finishLiteral(){
  const t=this.literal;this.literal="";this.mode="none";
  if(t!=="null"&&t!=="true"&&t!=="false"&&!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(t))bad();
  this.attach(this.rule()===undefined?undefined:JSON.parse(t));
 }
 feed(chunk:Uint8Array){
  for(let i=0;i<chunk.length;i++){
   const b=chunk[i];
   if(this.mode==="string"){
    if(this.unicode){if(!hex(b))bad();this.put(b);this.unicode--;continue;}
    if(this.escaped){
     if(b===117)this.unicode=4;
     else if(b!==34&&b!==92&&b!==47&&b!==98&&b!==102&&b!==110&&b!==114&&b!==116)bad();
     this.put(b);this.escaped=false;continue;
    }
    if(b===34){this.finishString();continue;}
    if(b<32)bad();
    if(b===92){this.put(b);this.escaped=true;continue;}
    if(this.capture){this.put(b);continue;}
    // Skip an ordinary span of an ignored string. Delimiters, control
    // characters and escapes still go through the normal state machine.
    while(i+1<chunk.length){
     const n=chunk[i+1];if(n<32||n===34||n===92)break;i++;
    }
    continue;
   }
   if(this.mode==="literal"){
    if(whitespace(b)||b===44||b===93||b===125){this.finishLiteral();i--;continue;}
    if(this.literal.length>=96)large();this.literal+=String.fromCharCode(b);continue;
   }
   if(whitespace(b))continue;
   const f=this.top();
   if(b===123){this.begin("object");continue;}
   if(b===91){this.begin("array");continue;}
   if(b===125){this.end("object");continue;}
   if(b===93){this.end("array");continue;}
   if(b===58){if(!f||f.kind!=="object"||f.state!=="colon")bad();f.state="value";continue;}
   if(b===44){if(!f||f.state!=="after")bad();f.state=f.kind==="object"?"key":"value";continue;}
   if(b===34){
    this.keyToken=!!f&&f.kind==="object"&&(f.state==="first"||f.state==="key");
    if(!this.keyToken&&!this.wantsValue())bad();
    this.capture=this.keyToken?recordRule(f.rule):this.rule()!==undefined;
    this.mode="string";this.length=0;this.escaped=false;this.unicode=0;continue;
   }
   if(!this.wantsValue()||!(b===45||b===116||b===102||b===110||(b>=48&&b<=57)))bad();
   this.mode="literal";this.literal=String.fromCharCode(b);
  }
 }
 finish():unknown {
  if(this.mode==="literal")this.finishLiteral();
  if(this.mode!=="none"||this.frames.length||!this.complete)bad();
  return this.result;
 }
}
