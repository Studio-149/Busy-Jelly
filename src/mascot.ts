// Canonical launcher pixel art, shared by the asset generator and the startup UI.
export const frontMascot=["..PPPP..",".PBBBBP.","PBBBBBBP","PBWBBWBP",".PPPPPP.","..P.P.P.",".B..P.B.","..B.P..."];
export const rearMascot=["...PPPPP...","..PBBBBBP..",".PBBBBBBBP.","PBBBBBBBBBP","PBBWBBBWBBP",".PPPPPPPPP.","..B.P.P.B..","..P.B.B.P..",".B..P.P..B.","..P..B..P..","....P.P...."];

// Keep the launcher silhouette and eyes fixed. Only the tentacles move.
const frontSwim=[
 frontMascot,
 [...frontMascot.slice(0,5),".B.P.PB.","..BP.B..","...B..P."],
 [...frontMascot.slice(0,5),"..PBPB..",".B..P.B.","...B.P.."]
];
const rearSwim=[
 rearMascot,
 [...rearMascot.slice(0,6),".B.P.P.P.B.","..B.P.B.B..","...P.B.P...","..B.P.B.P..",".....P....."],
 [...rearMascot.slice(0,6),"..BP.B.PB..","...B.P.B...",".BP.P.B.PB.","..B..P..B..","....B.B...."]
];
const stride=[0,1,2,1] as const;
export type MascotFrame=0|1|2;
export function mascotFrame(elapsed:number):MascotFrame{
 return stride[Math.floor(Math.max(0,elapsed)/650)%stride.length];
}
export const mascotRows=(rear:boolean,frame:MascotFrame)=>(rear?rearSwim:frontSwim)[frame];
