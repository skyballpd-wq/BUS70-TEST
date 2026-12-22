'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),install=require('../tap-feedback');
function fixture(){
  const events={},nodes=[],starts=[],stops=[],option={checked:true,addEventListener:(k,f)=>events[k]=f};
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
  const page={height:44,width:95,top:100,left:20};
  const target={closest:sel=>sel.includes('button')?target:null,matches:()=>false,getBoundingClientRect:()=>page};
  const doc={getElementById:()=>option,addEventListener:(key,fn,capture)=>{assert(capture);events[key]=fn;},
    body:{append:n=>nodes.push(n)},createElement:()=>({style:{},setAttribute(){},remove(){nodes.pop();}})};
  class Audio {
    currentTime=0;
    createOscillator(){return {frequency:param,connect(){},start:t=>starts.push(t),stop:t=>stops.push(t)};}
    createGain(){return {gain:param,connect(){}};}
  }
  const w={AudioContext:Audio,document:doc,getComputedStyle:()=>({borderRadius:'10px'}),
    setTimeout:fn=>{events.timer=fn;},clearTimeout(){},addEventListener:(k,f)=>events[k]=f};
  install(w);
  return {w,option,events,doc,nodes,starts,stops,target,press:(extra={})=>events.click({isTrusted:true,target,button:0,...extra})};
}
test('one pulse and one short tone for a click or keyboard activation, including redrawn buttons',()=>{
 const t=fixture();
 t.press();assert.equal(t.nodes[0].style.left,'20px');assert.deepEqual(t.stops,[.08]);
 t.press({detail:0});assert.equal(t.nodes.length,1);assert.equal(t.starts.length,2);
 t.events.timer();assert.equal(t.nodes.length,0);
 t.press();t.events.scroll();assert.equal(t.nodes.length,0);
});
test('drag or cancelled touch, generated click, disabled, hidden, non-button and right click stay silent',()=>{
 const t=fixture();
 assert(!t.events.pointerdown&&!t.events.pointerup&&!t.events.touchend);
 t.press({isTrusted:false});t.press({button:2});t.press({target:null});
 t.doc.hidden=true;t.press();t.doc.hidden=false;
 t.target.matches=()=>true;t.press();t.target.matches=()=>false;
 t.target.closest=()=>t.target;t.press();
 assert.equal(t.nodes.length,0);assert.equal(t.starts.length,0);
});
test('a disabled sound preference and unsupported audio preserve the visual acknowledgement',()=>{
 for(const context of [undefined,class {constructor(){throw Error('unavailable')}}]){
  const t=fixture();t.w.AudioContext=context;t.press();assert.equal(t.nodes.length,1);
 }
 const t=fixture();t.option.checked=false;t.events.change();t.press();
 assert.equal(t.nodes.length,1);assert.equal(t.starts.length,0);
 t.option.checked=true;t.events.change();assert.equal(t.starts.length,1);
});
