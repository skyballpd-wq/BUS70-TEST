'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),install=require('../tap-feedback');
function fixture(){
  const events={},effects=[],starts=[],stops=[],option={checked:true,addEventListener:(k,f)=>events[k]=f};
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
  const page={height:44,width:95,top:100,left:20};
  const target={
    isConnected:true,closest:sel=>sel.includes('button')?target:null,matches:()=>false,
    getBoundingClientRect:()=>({...page}),contains:node=>node===target,
    animate(frames,options){
      const effect={frames,options,cancel(){this.cancelled=true;}};
      effects.push(effect);return effect;
    }
  };
  const doc={getElementById:()=>option,elementFromPoint:()=>target,
    addEventListener:(key,fn,capture)=>{assert(capture);events[key]=fn;}};
  class Audio {
    currentTime=0;
    createOscillator(){return {frequency:param,connect(){},start:t=>starts.push(t),stop:t=>stops.push(t)};}
    createGain(){return {gain:param,connect(){}};}
    close(){return Promise.resolve();}
  }
  let frame,now=0;
  const w={AudioContext:Audio,document:doc,performance:{now:()=>now},addEventListener:(k,f)=>events[k]=f,
    requestAnimationFrame:fn=>{frame=fn;return 0;},cancelAnimationFrame(){frame=null;}};
  install(w);
  const paint=(delay=16)=>{now+=delay;const fn=frame;frame=null;fn?.();};
  return {w,option,events,doc,effects,starts,stops,target,page,paint,
    press:(extra={})=>events.click({isTrusted:true,target,button:0,...extra})};
}
test('one control-bound acknowledgement and short tone per click or keyboard activation',()=>{
 const t=fixture();
 t.press();assert.deepEqual(t.stops,[.08]);assert.equal(t.effects.length,0);
 t.paint();assert.equal(t.effects.length,1);
 assert.equal(t.effects[0].options.duration,164);
 assert.equal(t.effects[0].options.fill,'none');
 assert.deepEqual(t.effects[0].frames[0],t.effects[0].frames[1]);
 t.press({detail:0});t.paint();
 assert(t.effects[0].cancelled);assert.equal(t.starts.length,2);
 t.effects[0].onfinish();t.events.scroll();assert(t.effects[1].cancelled);
});
test('a redraw, hidden or moved button, modal or busy main thread cannot leave a stale highlight',()=>{
 for(const change of [
   t=>t.target.isConnected=false,t=>t.page.top++,t=>t.page.width=0,t=>t.target.matches=()=>true,
   t=>t.doc.hidden=true,t=>t.doc.elementFromPoint=()=>({}),t=>t.paint(2000),
   t=>t.events.scroll(),t=>t.events.resize(),t=>t.events.visibilitychange(),t=>t.events.pagehide()
 ]){
   const t=fixture();t.press();change(t);t.paint();
   assert.equal(t.effects.length,0,String(change));assert.equal(t.starts.length,1);
 }
});
test('page changes also stop an already painted effect',()=>{
 for(const event of ['scroll','resize','visibilitychange','pagehide']){
  const t=fixture();t.press();t.paint();t.events[event]();
  assert(t.effects[0].cancelled);
 }
});
test('drag or cancelled touch, generated click, disabled, hidden, non-button and right click stay silent',()=>{
 const t=fixture();
 assert(!t.events.pointerdown&&!t.events.pointerup&&!t.events.touchend);
 t.press({isTrusted:false});t.press({button:2});t.press({target:null});
 t.doc.hidden=true;t.press();t.doc.hidden=false;
 t.target.matches=()=>true;t.press();t.target.matches=()=>false;
 t.target.closest=()=>t.target;t.press();t.paint();
 assert.equal(t.effects.length,0);assert.equal(t.starts.length,0);
});
test('a disabled sound preference and unsupported audio preserve the visual acknowledgement',()=>{
 for(const context of [undefined,class {constructor(){throw Error('unavailable')}}]){
  const t=fixture();t.w.AudioContext=context;t.press();t.paint();assert.equal(t.effects.length,1);
 }
 const t=fixture();t.option.checked=false;t.events.change();t.press();t.paint();
 assert.equal(t.effects.length,1);assert.equal(t.starts.length,0);
 t.option.checked=true;t.events.change();assert.equal(t.starts.length,1);
});
test('high contrast uses a system outline, older engines retain audio and CSS pressed state',()=>{
 const t=fixture();t.w.matchMedia=()=>({matches:true});t.press();t.paint();
 assert.match(t.effects[0].frames[0].outline,/Highlight/);
 t.target.animate=undefined;t.press();t.paint();
 assert.equal(t.effects.length,1);assert.equal(t.starts.length,2);
});
