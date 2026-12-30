'use strict';
// Synthetic time punches and in-memory Web Storage only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {webcrypto}=require('node:crypto');
const {setTimeout:sleep}=require('node:timers/promises');
const scripts=['field-clock-queue.js','field-clock.js'].map(file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
const owner='synthetic-test-owner-for-replay';
const scope={date:'2099-04-12',office:'synthetic',route:'Z-9',shift:'A'};
const copy=x=>JSON.parse(JSON.stringify(x));
function load() {
  const map=new Map(), localStorage={
    get length(){return map.size;},key:i=>[...map.keys()][i], getItem:k=>map.get(k)??null,
    setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const window={localStorage,crypto:webcrypto,navigator:{onLine:true},confirm:()=>true,setTimeout};
  class Day extends Date {static now(){return Date.parse('2099-04-11T21:01:23Z');}}
  const context=vm.createContext({window,TextEncoder,TextDecoder,Date:Day});
  for(const script of scripts)vm.runInContext(script,context);
  return {map,window,lib:window.BusFieldQueue};
}
const row=(n,event='IN')=>({id:'req-'+String(n).padStart(32,'0'),at:'2099-04-12 06:01:23',
  payload:{version:n,reason:'',event}});
test('clock packets survive restart encrypted and can only replay for their original account and dispatch scope',async()=>{
  const {lib,map}=load();
  const q=await lib.open(owner,scope);
  await q.save(row(1,'START'));
  await q.save({...row(0),token:'do-not-write'});
  const stored=JSON.stringify([...map]);
  for(const term of [owner,scope.date,scope.route,'START','do-not-write','06:01:23'])assert.equal(stored.includes(term),false);
  const restored=await lib.open(owner,scope);
  assert.deepEqual(copy(restored.items).map(v=>v.payload.event),['IN','START']);
  assert.equal(restored.items[0].token,undefined);
  const outsider=await lib.open(owner+'X',scope);
  assert.equal(outsider.items.length+outsider.others.length,0);
  for(const prop of Object.keys(scope)){
    const other=await lib.open(owner,{...scope,[prop]:'test'});
    assert.equal(other.items.length,0);assert.equal(other.others.length,1);
  }
  restored.remove(row(0).id);
  assert.deepEqual(copy((await lib.open(owner,scope)).items).map(v=>v.payload.event),['START']);
});
test('damaged or renamed ciphertext stays isolated without erasing the original or replaying unverified events',async()=>{
  const {lib,map}=load(),q=await lib.open(owner,scope);
  await q.save(row(0));
  const [key,value]=[...map][0];
  map.set(key.slice(0,-1)+'1',value);
  map.set(key,value.slice(0,-2)+(value.endsWith('ff')?'00':'ff'));
  const restored=await lib.open(owner,scope);
  assert.equal(restored.unreadable,2);
  assert.equal(restored.items.length,0);
  assert.equal(map.size,2);
});
test('queued events project valid next choices only, with a single two-event closeout',()=>{
  const {lib}=load();
  const state={version:0,allowed:['TO_WORK','IN']};
  const chain=['IN','START','DRIVE','STOP','REST','RESUME','END'].map((event,i)=>row(i,event));
  chain[6].payload.finish=true;
  assert.deepEqual(copy(lib.project(state,chain)),{version:8,allowed:['HOME'],conflict:false});
  assert.equal(lib.project(state,chain.slice(1)).conflict,true);
  assert.equal(lib.project(state,[row(0,'END')]).conflict,true);
});
function fixture(env,role='driver',initial={}){
  const {window}=env,calls=[],notices=[];
  let html,panel,buttons,reason,forms,index=0,active=true;
  const root={contains:e=>e===panel,querySelector:()=>panel,
    set innerHTML(s){
      html=s;
      buttons=Object.fromEntries([...s.matchAll(/<button type="button" value="(\w+)">/g)].map(([,value])=>[value,{value}]));
      forms=Array.from(s.matchAll(/<form class="bc-revise" data-bc-id="([^"]*)">/g),([,bcId])=>{
        const inputs={reason:{},token:{},to:{}};
        return {inputs,dataset:{bcId},elements:{namedItem:key=>inputs[key]}};
      });
      reason={value:''};
      panel={querySelector:q=>q==='[data-bc-reason]'?reason:null,
        querySelectorAll:q=>q==='button'?Object.values(buttons):q==='form'?forms:[]};
    }};
  const clock={events:[],summary:{},runs:[],version:0,allowed:['IN'],...initial};
  const data={...scope,clockKey:role==='driver'?owner:undefined,clock,team:[{name:'sample',clock}]};
  const ctx={role,data,drafts:{},active:()=>active,id:()=>row(index++).id,
    send:async(op,payload,id)=>{
      calls.push(copy([op,payload,id]));
      if(ctx.network?.()||ctx.reject)return false;
      if(op==='record'){
        clock.version+=payload.finish?2:1;
        clock.allowed=payload.finish?['HOME']:payload.event==='IN'?['START']:['DRIVE','END'];
      }
      return true;
    },notify:s=>notices.push(s)};
  ctx.redraw=()=>window.BusFieldClock.render(root,ctx);
  ctx.redraw();
  return {ctx,clock,calls,notices,get buttons(){return buttons;},get forms(){return forms;},
    get html(){return html;},select:v=>{reason.value=v;reason.onchange();},close:()=>{active=false;}};
}
async function until(fn) {
  for(let i=0;i<150;i++){if(fn())return;await sleep(10);}
  assert.fail('clock did not settle');
}
test('offline check-in and duty start replay in order with the original timestamps, request IDs and account binding',async()=>{
  const env=load();env.window.navigator.onLine=false;
  const f=fixture(env);
  await until(()=>f.buttons.IN);
  await f.buttons.IN.onclick();await f.buttons.START.onclick();
  assert.equal(f.calls.length,0);assert.equal(env.map.size,2);
  assert.match(f.html,/전송 대기 2건/);
  f.close();env.window.navigator.onLine=true;
  const g=fixture(env);
  await until(()=>g.calls.length===2&&env.map.size===0);
  assert.deepEqual(g.calls.map(v=>[v[1].event,v[1].version,v[2]]),[['IN',0,row(0).id],['START',1,row(1).id]]);
  for(const [,packet] of g.calls){
    assert.equal(packet.clockKey,owner);
    assert.equal(packet.offlineAt,'2099-04-12 06:01:23');
  }
});
test('a lost reply is retained, a definitive refusal is not retried as an approval, and one END closes duty and attendance',async()=>{
  const env=load(), f=fixture(env,'driver',{version:2,allowed:['END']});
  await until(()=>f.buttons.END);
  f.ctx.reject=true;f.select('MAINTENANCE');await f.buttons.END.onclick();
  assert.equal(env.map.size,0);
  f.ctx.reject=false;
  f.ctx.network=()=>{env.window.navigator.onLine=false;return true;};
  f.select('MAINTENANCE');await f.buttons.END.onclick();
  assert.equal(env.map.size,1);assert.match(f.html,/전송 대기 1건/);
  assert.deepEqual(f.calls[1][1],{event:'END',reason:'MAINTENANCE',version:2,finish:true});
  assert.ok(f.buttons.HOME&&!f.buttons.OUT);
  const g=fixture(load(),'driver',{version:2,allowed:['END']});
  await until(()=>g.buttons.END);
  g.select('NO_CHARGE');await g.buttons.END.onclick();
  assert.equal(g.calls.length,1);
  assert.equal(g.clock.version,4);
  assert.ok(g.buttons.HOME&&!g.buttons.OUT);
});
test('correction controls exclude private commutes, submit second-precision KST, show warnings and require a manager decision',async()=>{
  const clock={
    gapSeconds:25323,warnings:['점검 <b>확인</b>'],linkMessage:'연계 <확인>',
    events:[{event:'IN',token:'token-a',at:'2099-04-12 06:01:23'},{event:'HOME',token:'private-token',at:'private-time'}],
    corrections:[{event:'IN',id:'change-1',reason:'<사유>',status:'pending',at:'2099-04-12 06:05:00'}]};
  const f=fixture(load(),'driver',clock);
  await until(()=>f.buttons.IN);
  assert.equal(f.forms.length,1);assert.doesNotMatch(f.html,/private-token/);
  assert.match(f.html,/07:02:03/);assert.match(f.html,/점검 &lt;b&gt;/);assert.match(f.html,/연계 &lt;확인&gt;/);
  const form=f.forms[0], event={preventDefault(){}};
  form.inputs.token.value='token-a';form.inputs.token.onchange();
  assert.equal(form.inputs.to.value,'2099-04-12T06:01:23');
  form.inputs.to.value='2099-04-12T06:01';form.inputs.reason.value=' 수정 ';
  await form.onsubmit(event);
  assert.deepEqual(f.calls[0].slice(0,2),['correct',{token:'token-a',to:'2099-04-12 06:01:00',reason:'수정'}]);
  for(const choice of ['approve','reject']){
    const g=fixture(load(),'manager',clock);
    assert.doesNotMatch(g.html,/private-time|private-token|정정 신청|<사유>/);
    assert.match(g.html,/정정 대기 1건/);
    const review=g.forms[0];review.inputs.reason.value='확인';
    await review.onsubmit(event);
    assert.equal(g.calls.length,0);
    await review.onsubmit({...event,submitter:{value:choice}});
    assert.deepEqual(g.calls[0].slice(0,2),['decide',{id:'change-1',reason:'확인',approve:choice==='approve'}]);
  }
});
test('only explicitly archived unconfirmed entries leave the replay queue, remaining encrypted on their device',async()=>{
  const {lib,map,window}=load(), queue=await lib.open(owner,scope);
  await queue.save(row(1,'START'));await queue.save(row(0));
  const write=window.localStorage.setItem;
  window.localStorage.setItem=()=>{throw Error('full');};
  await assert.rejects(queue.archive(row(0)),/full/);
  assert.equal((await lib.open(owner,scope)).items.length,2);
  window.localStorage.setItem=write;
  await queue.archive(row(1,'START'));
  const restored=await lib.open(owner,scope);
  assert.equal(restored.items.length,1);assert.equal(restored.items[0].payload.event,'IN');
  assert.equal(restored.archived.length,1);assert.equal(restored.archived[0].payload.event,'START');
  assert.equal((await lib.open(owner+'x',scope)).archived.length,0);
  assert.doesNotMatch(JSON.stringify([...map]),/archived|START|synthetic|2099-04-12/);
});
