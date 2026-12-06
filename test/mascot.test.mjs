import test from "node:test";
import assert from "node:assert/strict";
import {frontMascot,rearMascot,mascotFrame,mascotRows} from "../src/mascot.ts";
import {render} from "../src/display.ts";

test("the startup mascot keeps the launcher silhouette and moves within its frame",()=>{
 assert.deepEqual(mascotRows(false,0),frontMascot);
 assert.deepEqual(mascotRows(true,0),rearMascot);
 assert.deepEqual([0,649,650,1300,1950,2600].map(mascotFrame),[0,0,1,2,1,0]);
 for(const [rear,size,dome] of [[false,8,5],[true,11,6]]){
  const frames=[0,1,2].map(i=>mascotRows(rear,i));
  for(const rows of frames){
   assert.equal(rows.length,size);
   assert.ok(rows.every(row=>row.length===size));
   assert.deepEqual(rows.slice(0,dome),frames[0].slice(0,dome));
  }
  assert.equal(new Set(frames.map(x=>x.join("/"))).size,3);
 }
});

const base={kind:"message",title:"BUSY JELLY",status:"CHECKING",badge:"",rows:[],footer:"",total:0,index:1,available:0,offset:0,privateMode:false};
const data=(scene,id)=>render(scene).find(x=>x.id===id).data;
test("checking and connecting keep legible status; quiet/error screens clear the rear icon",()=>{
 const startup={...base,mascot:0};
 assert.notEqual(data(startup,"front-bottom"),data({...startup,status:"CONNECTING"},"front-bottom"));
 assert.notEqual(data(startup,"front-bottom"),data({...startup,mascot:2},"front-bottom"));
 assert.notEqual(data(startup,"rear-mascot"),data({...startup,mascot:2},"rear-mascot"));
 const cleared=data({...base,status:"OFFLINE"},"rear-mascot").split("\n");
 assert.equal(cleared[1],"22 22 1 1");
 assert.ok(cleared.slice(3).every(row=>/^0+$/.test(row)));
});

test("the front mascot spans both status lines without encroaching on the text",()=>{
 const top=data({...base,mascot:0},"front-top");
 const bottom=data({...base,mascot:0},"front-bottom");
 const rows=(top.split("\n").slice(-8)).concat(bottom.split("\n").slice(-8));
 const used=(l,r)=>rows.flatMap((row,y)=>/[^0]/.test(row.slice(l,r))?[y]:[]);
 const mascot=used(4,17),label=used(20,72);
 assert.deepEqual([mascot[0],mascot.at(-1)],[1,13]);
 assert.deepEqual([label[0],label.at(-1)],[1,13]);
 assert.deepEqual(used(17,20),[]);
});
