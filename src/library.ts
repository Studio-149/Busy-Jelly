export const categories=[
 {key:"movies",label:"MOVIES",short:"MOV",accent:3,bg:1},
 {key:"series",label:"SERIES",short:"TV",accent:4,bg:2},
 {key:"episodes",label:"EPISODES",short:"EP",accent:4,bg:2},
 {key:"songs",label:"SONGS",short:"SNG",accent:3,bg:1},
] as const;
export const allCategories=15;
export function libraryMask(raw:string|null):number{
 const n=Number(raw);
 return Number.isInteger(n)&&n>=1&&n<=allCategories?n:allCategories;
}
export function shownCategories(mask=allCategories){
 return categories.filter((_,i)=>Boolean(mask&(1<<i)));
}
