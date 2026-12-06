// Original deterministic pixel icons and 44.1 kHz 16-bit mono notice cue.
import {mkdirSync,writeFileSync} from "node:fs";
import {dirname} from "node:path";
function bytes(s){return Uint8Array.from(Array.from(s,c=>c.charCodeAt(0)));}

function concat(parts){const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let o=0;for(const p of parts){a.set(p,o);o+=p.length;}return a;}

function u32(n){return Uint8Array.of(n>>>24,n>>>16&255,n>>>8&255,n&255);}

function crc(a){let c=0xffffffff;for(const b of a){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}

function block(type,data){const b=concat([bytes(type),data]);return concat([u32(data.length),b,u32(crc(b))]);}

function zstore(a){const out=[Uint8Array.of(0x78,0x01)];let s1=1,s2=0;for(const b of a){s1=(s1+b)%65521;s2=(s2+s1)%65521;}for(let i=0;i<a.length;i+=65535){const len=Math.min(65535,a.length-i),inv=65535-len;out.push(Uint8Array.of(i+len===a.length?1:0,len&255,len>>>8,inv&255,inv>>>8),a.subarray(i,i+len));}out.push(u32((s2<<16)|s1));return concat(out);}

function png(w,h,p){const data=new Uint8Array(h*(w*4+1));for(let y=0;y<h;y++)data.set(p.subarray(y*w*4,(y+1)*w*4),y*(w*4+1)+1);return concat([Uint8Array.of(137,80,78,71,13,10,26,10),block("IHDR",concat([u32(w),u32(h),Uint8Array.of(8,6,0,0,0)])),block("IDAT",zstore(data)),block("IEND",new Uint8Array())]);}

function pixels(rows,colors){return Uint8Array.from(rows.flatMap(row=>Array.from(row).flatMap(c=>colors[c])));}

function makeAssets(){
 const frontRows=["..PPPP..",".PBBBBP.","PBBBBBBP","PBWBBWBP",".PPPPPP.","..P.P.P.",".B..P.B.","..B.P..."];
 const rearRows=["...PPPPP...","..PBBBBBP..",".PBBBBBBBP.","PBBBBBBBBBP","PBBWBBBWBBP",".PPPPPPPPP.","..B.P.P.B..","..P.B.B.P..",".B..P.P..B.","..P..B..P..","....P.P...."];
 const front=pixels(frontRows,{".":[0,0,0,0],P:[171,128,255,255],B:[91,201,245,255],W:[239,244,255,255]});
 const rear=pixels(rearRows,{".":[0,0,0,0],P:[178,178,178,255],B:[230,230,230,255],W:[255,255,255,255]});
 const w=112,h=64,preview=new Uint8Array(w*h*4);
 for(let i=0;i<w*h;i++)preview.set([17,19,26,255],i*4);
 function paste(src,n,x0,y0,scale){for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;if(src[i+3])for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)preview.set(src.subarray(i,i+4),((y0+y*scale+dy)*w+x0+x*scale+dx)*4);}}
 paste(front,8,7,12,5);paste(rear,11,54,4,5);
 const samples=new Uint8Array(Math.round(.18*44100)*2);
 for(let i=0;i<samples.length/2;i++){const t=i/44100,part=t<.09?0:1,q=t-part*.09,env=Math.min(1,q/.008,Math.max(0,.09-q)/.025),v=Math.round(.18*32767*env*Math.sin(2*Math.PI*(part?783.99:523.25)*q));samples[i*2]=v&255;samples[i*2+1]=v>>8&255;}
 return {"src/appmeta/icon_front_8x8.png":png(8,8,front),"src/appmeta/icon_back_11x11.png":png(11,11,rear),"docs/icon-preview.png":png(w,h,preview),"src/resources/sounds/notice.snd":samples};
}
for(const [path,data] of Object.entries(makeAssets())){mkdirSync(dirname(path),{recursive:true});writeFileSync(path,data);}
