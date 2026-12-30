'use strict';
// In-memory, synthetic fixtures. Authorization is enforced again by the service.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../field-office.js'),'utf8');

function mount(role){
  const calls=[],messages=[],confirmations=[];
  const data={role,date:'2099-01-08',shift:'B',route:'X',office:'가상',targetOffice:'시험',
    vehicles:['9001','9002'],loanVehicles:['9001'],freeVehicles:['9003'],
    parking:{location:'시험 <주차장>',effective:'2099-01-01',vehicles:[{vehicle:'9001',parked:false}]},
    cases:[{id:'abc',source:'가상',target:'시험',route:'X',kind:'loan',status:'approved',seq:1,trip:2,
      vehicle:'9001',offerVehicle:'9003',version:4,actions:['comment','ack','offer','bogus'],
      history:[{action:'open',role:'manager',name:'가상 소장',text:'<요청 메모>',at:'10:00'}]}]};
  const window={confirm:s=>{confirmations.push(s);return ctx.confirm;}};
  vm.runInNewContext(source,{window});
  let panel,forms,html;
  const root={ownerDocument:{activeElement:null},contains:el=>el===panel,
    set innerHTML(s){
      html=s;forms={};
      for(const match of s.matchAll(/<form data-(park|case|open)(?:="(\d+)")?>/g)){
        const [,key,index]=match;
        forms[key]={dataset:{[key]:index||''},
          fill(name,value){this.onchange({type:'change',target:{name,value}});},
          submit(value){return this.onsubmit({preventDefault(){},submitter:{value}});}};
      }
      panel={querySelectorAll:q=>q==='form'?Object.values(forms):[]};
    },querySelector:()=>panel};
  const ctx={role,data,drafts:{},confirm:true,online:true,active:()=>true,
    notify:s=>messages.push(s),redraw:()=>window.BusFieldOffice.render(root,ctx),
    send:async(op,payload)=>{calls.push([op,JSON.parse(JSON.stringify(payload))]);return ctx.online;}};
  ctx.redraw();
  return {ctx,data,calls,messages,confirmations,get forms(){return forms;},get html(){return html;}};
}

test('driver sees only vehicle actions and confirms a parking record once',async()=>{
  const m=mount('driver');
  assert.match(m.html,/시험 &lt;주차장&gt;/);
  assert.doesNotMatch(m.html,/가상 소장|요청 메모|data-open|value="(comment|offer|bogus)"/);
  assert.match(m.html,/value="ack"/);
  m.ctx.confirm=false;
  m.forms.park.fill('text',' 모의 메모 ');
  await m.forms.park.submit('park');
  assert.equal(m.calls.length,0);
  m.ctx.confirm=true;
  await m.forms.park.submit('park');
  assert.deepEqual(m.calls,[['park',{vehicle:'9001',note:'모의 메모'}]]);
  m.data.parking.vehicles[0].parked=true;
  m.ctx.redraw();
  assert.equal(m.forms.park,undefined);
  await m.forms.case.submit('comment');
  await m.forms.case.submit('ack');
  assert.deepEqual(m.calls.slice(1),[['case',{action:'ack',caseId:'abc',version:4}]]);
  assert.match(m.confirmations.at(-1),/9001호 · 대차 9003호/);
});

test('staff shares only the projected actions, master is read only and missing scope offers no request',()=>{
  const m=mount('master');
  assert.deepEqual(Object.keys(m.forms),[]);
  assert.match(m.html,/&lt;요청 메모&gt;/);
  const s=mount('center');
  assert.doesNotMatch(s.html,/data-park|value="(loan|dispatch|ack|bogus)"/);
  assert.match(s.html,/value="maintenance"/);
  s.data.targetOffice=null;s.data.parking=null;s.ctx.redraw();
  assert.doesNotMatch(s.html,/data-open|야간 차박/);
});

test('loan request requires an assigned source vehicle and trip, without destination or account overrides',async()=>{
  const m=mount('manager');
  m.forms.open.fill('vehicle','9002');
  m.forms.open.fill('kind','loan');
  m.forms.open.fill('text','모의 대차');
  await m.forms.open.submit('open');
  m.forms.open.fill('vehicle','9001');
  await m.forms.open.submit('open');
  m.forms.open.fill('trip','21');
  await m.forms.open.submit('open');
  assert.equal(m.calls.length,0);
  assert.equal(m.messages.length,3);
  m.forms.open.fill('trip','2');
  await m.forms.open.submit('open');
  assert.deepEqual(m.calls,[['case',{action:'open',kind:'loan',vehicle:'9001',text:'모의 대차',trip:2}]]);
});

test('support staff cannot send a stale form or non-fleet offer and only submits selected action',async()=>{
  const m=mount('manager');
  const old=m.forms.case;
  m.data.cases[0].version=7;
  m.ctx.redraw();
  await old.submit('offer');
  await m.forms.case.submit('ack');
  m.forms.case.fill('offerVehicle','9009');
  await m.forms.case.submit('offer');
  await m.forms.case.submit('comment');
  assert.equal(m.calls.length,0);
  assert.equal(m.messages.length,2);
  m.forms.case.fill('offerVehicle','9003');
  await m.forms.case.submit('offer');
  m.forms.case.fill('text','확인');
  await m.forms.case.submit('comment');
  assert.deepEqual(m.calls,[
    ['case',{caseId:'abc',version:7,action:'offer',offerVehicle:'9003'}],
    ['case',{caseId:'abc',version:7,action:'comment',text:'확인'}]]);
});

test('failed write keeps an escaped draft and successful retry clears it',async()=>{
  const m=mount('center');
  m.ctx.online=false;
  m.forms.open.fill('text','</textarea><b>정비 요청</b>');
  m.forms.open.fill('vehicle','9002');
  await m.forms.open.submit('open');
  m.ctx.redraw();
  assert.match(m.html,/&lt;\/textarea&gt;&lt;b&gt;정비 요청/);
  m.ctx.online=true;
  await m.forms.open.submit('open');
  assert.deepEqual(m.calls[0],m.calls[1]);
  assert.equal(m.calls[1][1].kind,'maintenance');
  assert.doesNotMatch(m.html,/정비 요청/);
});

test('parking respects the service day flag and maintenance shows only projected inspection items',()=>{
  const m=mount('driver');
  m.data.parking.canConfirm=false;
  m.ctx.redraw();
  assert.equal(m.forms.park,undefined);
  const s=mount('center');
  s.data.cases[0].inspection={status:'working',defects:[1,10],note:'내부 한정'};
  s.ctx.redraw();
  assert.match(s.html,/일일점검 · 정비 중 · 제동장치, 카메라/);
  assert.doesNotMatch(s.html,/내부 한정/);
});
