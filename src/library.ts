export const categories=[
 {key:"movies",label:"MOVIES",short:"MOV",bit:1,accent:3,bg:1},
 {key:"series",label:"SERIES",short:"TV",bit:2,accent:4,bg:2},
 {key:"episodes",label:"EPISODES",short:"EP",bit:4,accent:4,bg:2},
 {key:"songs",label:"SONGS",short:"SNG",bit:8,accent:3,bg:1},
] as const;
export const allCategories=15;
export function libraryMask(raw:Record<string,unknown>):number{
 return categories.reduce((mask,{key},i)=>raw["library_"+key]===false?mask:mask|(1<<i),0);
}
export function shownCategories(mask=allCategories){
 return categories.filter((_,i)=>Boolean(mask&(1<<i)));
}
export function libraryLayout(mask=allCategories){
 const shown=shownCategories(mask),grid=shown.length===4;
 const width=72/(grid?2:shown.length||1);
 return shown.map((category,i)=>({category,grid,x:(grid?i%2:i)*width,width,lower:grid&&i>=2}));
}
export function playingCategory(kind:string):number{
 return kind==="MOVIE"?1:kind==="EPISODE"?2:kind==="MUSIC"?8:0;
}
export function visiblePlaying(mask:number,playing:number):number{
 return (playing&mask)|((playing&2)&&!(mask&2)&&(mask&4)?4:0);
}
export function fitCount(n:number|null|undefined,max:number):string{
 if(n==null)return "--";
 const exact=String(n);
 if(exact.length<=max)return exact;
 for(const [suffix,base] of [["Q",1e15],["T",1e12],["B",1e9],["M",1e6],["K",1e3]] as const){
  if(n<base)continue;
  const integer=Math.floor(n/base);
  if(integer>=1000)continue;
  // Truncate instead of letting rounding overflow the next magnitude.
  const fraction=Math.floor(n/(base/10))%10;
  const compact=String(integer)+suffix,decimal=String(integer)+"."+fraction+suffix;
  if(fraction&&decimal.length<=max)return decimal;
  if(compact.length<=max)return compact;
 }
 return ">";
}
export function libraryCountRow(label:string,short:string,n:number|null|undefined):string{
 const count=n==null?"--":String(n).replace(/\B(?=(\d{3})+(?!\d))/g,",");
 return (label.length+1+count.length<=27?label:short)+" "+count;
}
