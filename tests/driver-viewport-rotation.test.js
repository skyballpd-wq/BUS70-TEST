const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function phone({scale=1,top=-32,bottom=700,inactive=false}={}){
 const handlers={},frames=[],moves=[];
 const panel={isConnected:true,classList:{contains:()=>inactive},getBoundingClientRect:()=>({top,bottom})};
 const w={innerWidth:390,innerHeight:780,scrollY:32,visualViewport:{scale,addEventListener(){}},document:{querySelector:()=>panel},
  addEventListener:(name,fn)=>(handlers[name]??=[]).push(fn),requestAnimationFrame:fn=>frames.push(fn),scrollTo:pos=>moves.push(pos)};
 vm.runInNewContext(fs.readFileSync('driver-viewport.js','utf8'),{window:w});
 return {w,moves,rotate(){w.innerWidth=780;w.innerHeight=390;handlers.resize.forEach(fn=>fn());while(frames.length)frames.shift()();}};
}
const live=phone();live.rotate();assert.equal(live.moves.length,1);assert.equal(live.moves[0].left,0,'rotation must clear retained horizontal offset');assert.equal(live.moves[0].top,0);
for(const state of [{scale:1.5},{bottom:-10},{inactive:true}]){const p=phone(state);p.rotate();assert.equal(p.moves.length,0,'zoomed view and records must retain the user position');}
console.log('rotation restores both axes without undoing zoom or jumping from records');
