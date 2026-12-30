'use strict';
// Synthetic field client only. All authority, dates and duration calculations live on the service.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../field-clock.js'),'utf8');

function mount(role='driver',allowed=['IN','TO_WORK']){
  const calls=[],alerts=[],prompts=[];
  let html,panel,buttons,reason;
  const root={contains:e=>e===panel,querySelector:()=>panel,
    set innerHTML(s){
      html=s;
      buttons=Object.fromEntries([...s.matchAll(/<button type="button" value="(\w+)">/g)].map(([,value])=>[value,{value}]));
      reason=s.includes('data-bc-reason')?{value:s.match(/<option value="(\w+)" selected/)?.[1]||''}:null;
      panel={querySelector:()=>reason,querySelectorAll:q=>q==='button'?Object.values(buttons):[]};
    }};
  class KSTMidnight extends Date {static now(){return Date.parse('2099-04-09T15:00:01Z');}}
  const window={confirm:s=>{prompts.push(s);return ctx.accept;}};
  vm.runInNewContext(source,{window,Date:KSTMidnight});
  const clock={events:[],allowed,version:0,summary:{rest:0,presence:null},runs:[]};
  const data={date:'2099-04-10',shift:'A',route:'X',clock,team:[{name:'<가상>',clock}]};
  const ctx={role,data,drafts:{},active:()=>true,accept:true,
    send:async(op,payload)=>{calls.push([op,JSON.parse(JSON.stringify(payload))]);return true;},
    notify:s=>alerts.push(s)};
  const render=()=>window.BusFieldClock.render(root,ctx);
  render();
  return {clock,data,ctx,render,calls,alerts,prompts,get buttons(){return buttons;},get html(){return html;},
    select:v=>{reason.value=v;reason.onchange();}};
}
test('optional commute is separate from attendance and does not override the dispatch date',async()=>{
  const m=mount();
  assert.deepEqual(Object.keys(m.buttons),['IN','TO_WORK']);
  assert.doesNotMatch(m.html,/오늘은/);
  await m.buttons.IN.onclick();
  assert.deepEqual(m.calls,[['record',{event:'IN',reason:'',version:0}]]);
  m.data.date='2099-04-09';m.render();
  assert.match(m.html,/오늘은 2099-04-10/);
  m.ctx.accept=false;await m.buttons.TO_WORK.onclick();
  assert.match(m.prompts[0],/배차일 2099-04-09/);
  assert.equal(m.calls.length,1);
  m.ctx.accept=true;await m.buttons.TO_WORK.onclick();
  assert.deepEqual(m.calls[1],['record',{event:'TO_WORK',reason:'',version:0}]);
});
test('all three explicit vehicle outcomes can end work without inventing other actions',async()=>{
  for(const reason of ['NO_CHARGE','MAINTENANCE','CHARGED']){
    const m=mount('driver',['DRIVE','REST','END']);
    await m.buttons.END.onclick();
    m.select('invalid');await m.buttons.END.onclick();
    assert.equal(m.alerts.length,2);
    m.select(reason);m.render();
    m.ctx.accept=false;await m.buttons.END.onclick();
    assert.equal(m.calls.length,0);
    m.ctx.accept=true;await m.buttons.END.onclick();
    assert.deepEqual(m.calls,[['record',{event:'END',reason,version:0}]]);
    m.clock.version=1;m.render();await m.buttons.END.onclick();
    assert.equal(m.calls.length,1);
  }
});
test('record buttons ignore rapid repeats, stale views, blocked actions and disallowed scopes',async()=>{
  const m=mount('driver',['STOP','constructor','bogus']);
  const b=m.buttons.STOP;
  assert.deepEqual(Object.keys(m.buttons),['STOP']);
  await Promise.all([b.onclick(),b.onclick()]);
  m.render();await b.onclick();
  m.buttons.STOP.value='END';await m.buttons.STOP.onclick();
  m.ctx.active=()=>false;m.buttons.STOP.value='STOP';await m.buttons.STOP.onclick();
  assert.equal(m.calls.length,1);
  m.clock.version=null;m.render();
  assert.deepEqual(Object.keys(m.buttons),[]);
});
test('show KST dates, exact duration beyond midnight, unrecorded times and escaped run data',()=>{
  const m=mount('driver',['HOME']);
  m.clock.events=[{event:'END',at:'2099-04-10 01:15:05',reason:'MAINTENANCE'}];
  m.clock.summary.work=25*3600+67;
  m.clock.runs=[{seq:'<synthetic>',trip:1,start:'2099-04-09 23:59:59',end:null}];
  m.render();
  assert.match(m.html,/업무 종료 · 정비 입고/);
  assert.match(m.html,/2099-04-10 01:15:05/);
  assert.match(m.html,/2099-04-09 23:59:59/);
  assert.match(m.html,/&lt;synthetic&gt;/);
  assert.match(m.html,/미기록/);
  assert.match(m.html,/25:01:07/);
  assert.match(m.html,/00:00:00/);
  assert.match(m.html,/—/);
});
test('only supervisors see staff projections, without commute entries or controls',()=>{
  for(const role of ['manager','master','center','unknown']){
    const m=mount(role);
    m.clock.events=[{event:'TO_WORK',at:'sensitive1'},{event:'IN',at:'attended'},{event:'HOME',at:'sensitive2'}];
    m.clock.summary.commuteIn=3599;m.render();
    assert.doesNotMatch(m.html,/sensitive|출근길|귀가|00:59:59|<button|<가상>/);
    if(['manager','master'].includes(role)){
      assert.match(m.html,/&lt;가상&gt;/);
      assert.match(m.html,/attended/);
    }else assert.doesNotMatch(m.html,/가상|attended/);
  }
});
