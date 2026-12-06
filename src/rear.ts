import {displayText} from "./marquee.ts";

// Pixel advances for BUSY's native "small" font (firmware 1.5.1).
// Source: lib/lvgl_addons/fonts/lv_font_busy_regular_5.c; no font is bundled.
const charsByWidth=["",""," !',.:I","()-/1;[\\]","\"$*+023456789<=>?JLTVXYZ^_","%&@ABCDEFGHKNOPQRSU","#MW"];
const width:Record<string,number>={};
for(let i=1;i<charsByWidth.length;i++)for(const c of charsByWidth[i])width[c]=i;
const advance=(c:string)=>width[c]??width["?"];
export const REAR_ROW_WIDTH=140; // x=3 through x=142, clear of the system strip.
export function rearWidth(s:string):number{
 let n=0;for(const c of s)n+=advance(c);return n;
}
export function rearFit(s:string,limit=REAR_ROW_WIDTH):string{
 const text=displayText(s,256);
 if(rearWidth(text)<=limit)return text;
 const ellipsis="...",available=limit-rearWidth(ellipsis);
 if(available<0)return "";
 let n=0,i=0;
 for(;i<text.length;i++){n+=advance(text[i]);if(n>available)break;}
 return text.slice(0,i).trimEnd()+ellipsis;
}
