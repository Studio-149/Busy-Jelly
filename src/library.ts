export const categories=[
 {key:"movies",label:"MOVIES",short:"MOV",accent:3,bg:1},
 {key:"series",label:"SERIES",short:"TV",accent:4,bg:2},
 {key:"episodes",label:"EPISODES",short:"EP",accent:4,bg:2},
 {key:"songs",label:"SONGS",short:"SNG",accent:3,bg:1},
] as const;
export const allCategories=15;
export function libraryMask(raw:Record<string,unknown>):number{
 return categories.reduce((mask,{key},i)=>raw["library_"+key]===false?mask:mask|(1<<i),0);
}
export function shownCategories(mask=allCategories){
 return categories.filter((_,i)=>Boolean(mask&(1<<i)));
}
