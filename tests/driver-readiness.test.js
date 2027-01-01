const test = require('node:test');
const assert = require('node:assert/strict');
const {init, review, safeToInteract} = require('../driver-readiness.js');
const now = Date.now();
const assigned = {
  today:true, block:'', coverage:{assignmentReady:true, ready:true}, active:true,
  deviceFixAt:now, position:{timestamp:now, coords:{speed:0}},
  permission:'granted', enabled:true, alerts:true, voice:true
};
const row = (s, field) => review({...assigned,...s}, now).rows.find(r => r.name === field);

test('duty, route coverage, GPS and transmission are independent checks', () => {
  for (const s of [{today:false},{coverage:null},{block:'업무 종료'},{block:'운행 종료'},
    {block:'본인 확정 배차 필요'},{block:'배차·차량 확인 필요'}]) {
    assert.equal(review({...assigned,...s},now).ready,false);
    assert.equal(row(s,'자동기록'),undefined);
  }
  assert.equal(row({coverage:{assignmentReady:true,ready:false}},'오늘 배차').value,'노선 기준점 부족');
  assert.equal(row({pending:2},'자동기록').state,'ok');
  assert.equal(row({pending:2},'기록 전송').state,'check');
  assert.equal(row({syncError:true},'기록 전송').value,'전송 오류');
  assert.equal(row({},'기록 전송'),undefined);
  for (const s of [{active:false},{permission:'denied'},{enabled:false},{deviceFixAt:now-60001}])
    assert.equal(row(s,'자동기록').state,'check');
  for (const deviceFixAt of [undefined, 0, now+1, NaN])
    assert.equal(row({deviceFixAt},'자동기록').state,'unknown');
  assert.equal(row({deviceFixAt:now-60000},'자동기록').state,'ok');
});

test('only a fresh local stop unlocks active duty actions', () => {
  assert.equal(safeToInteract(assigned,now),true);
  assert.equal(safeToInteract(assigned,now+10000),false);
  assert.equal(safeToInteract({...assigned,deviceFixAt:now-1},now),false);
  for (const speed of [undefined, null, NaN, -1, 1, 22]) {
    assert.equal(safeToInteract({...assigned,position:{timestamp:now,coords:{speed}}},now),false);
  }
  assert.equal(safeToInteract({active:false},now),true);
  assert.equal(safeToInteract({active:false,position:{timestamp:now,coords:{speed:4}}},now),false);
});

function mount(state) {
  class Element {
    children=[]; dataset={}; textContent=''; hidden=false;
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(k,v){this[k]=v;}
    querySelector(cls){return this.children.find(c=>c.className===cls.slice(1));}
    focus(){this.focused=true;}
    scrollIntoView(){}
    text(){return this.textContent+this.children.map(e=>e.text()).join(' ');}
  }
  const panel=new Element(), controls={driverReadiness:panel,alertSettings:new Element(),requestNotification:new Element()};
  const events={}, calls=[], user={id:'fake',token:'mock',role:''};
  const doc={createElement:()=>new Element(),getElementById:id=>controls[id],
    addEventListener:(k,f)=>{events[k]=f;},removeEventListener:k=>{delete events[k];}};
  const env={document:doc,navigator:{permissions:{query:async()=>({state:'granted'})},
    geolocation:{watchPosition:()=>calls.push('tracking'),getCurrentPosition:()=>calls.push('locate')}},
    Notification:{permission:'default',requestPermission:()=>calls.push('prompt')},speechSynthesis:{},
    Bus70Android:{capabilities:()=>JSON.stringify({location:false,exactAlarm:false,soundName:'private'}),
      openLocationSettings:()=>calls.push('location'),requestSetup:()=>calls.push('prompt')},
    fetch:()=>calls.push('network')};
  const model={...assigned,active:false,...state};
  const self=init({env, session:()=>user, read:()=>model, canInteract:()=>!model.lock,
    retry:()=>calls.push('retry'),testVoice:()=>calls.push('voice')});
  const button=label=>panel.querySelector('.dr-actions')?.children.find(c=>c.textContent===label);
  return {self,model,env,button,panel,controls,user,calls,events};
}

test('Android permissions can be inspected without a dispatch or automatically requesting anything', async () => {
  const {self,env,panel,button,calls,controls,events}=mount({native:true,android:true,block:'본인 확정 배차 필요',coverage:null});
  await self.refresh();
  assert.match(panel.text(),/정확한 알람 허용 필요/);
  assert.match(panel.text(),/위치 권한 허용 필요/);
  assert.doesNotMatch(panel.text(),/private|mock|fake/);
  assert.equal(button('자동기록 연결 재시도'),undefined);
  await button('다시 점검').onclick();
  await button('알림 설정 보기').onclick();
  assert.equal(controls.requestNotification.focused,true);
  assert.deepEqual(calls,[]);
  await button('위치 설정 열기').onclick();
  assert.deepEqual(calls,['location']);
  env.document.hidden=true; events.visibilitychange();
  env.Bus70Android.capabilities=()=>JSON.stringify({location:true,exactAlarm:true});
  env.document.hidden=false; events.visibilitychange();
  assert.equal(button('위치 설정 열기'),undefined);
  assert.match(panel.text(),/정확한 알람 허용/);
  self.reset();
  assert.deepEqual(events,{});
  assert.equal(panel.hidden,true);
});

test('browser permission is read only and user controls are re-checked at action time', async () => {
  const {self,model,button,panel,calls,env}=mount();
  await self.refresh();
  const retry=button('자동기록 연결 재시도'), testVoice=button('음성 시험');
  model.lock=true;
  await retry.onclick(); await testVoice.onclick();
  model.lock=false; model.position={timestamp:Date.now(),coords:{speed:5}};
  await retry.onclick(); await testVoice.onclick();
  assert.deepEqual(calls,[]);
  model.position=null;
  await retry.onclick();
  await testVoice.onclick();
  self.voice('completed');
  assert.match(panel.text(),/실제로 들렸는지/);
  assert.deepEqual(calls,['retry','voice']);
  model.today=false;
  await retry.onclick();
  assert.equal(button('자동기록 연결 재시도'),undefined);
  env.navigator.permissions.query=async()=>({state:'denied'});
  model.today=true;
  await self.refresh();
  assert.equal(button('자동기록 연결 재시도'),undefined);
  assert.match(panel.text(),/브라우저의 사이트 설정/);
  assert.deepEqual(calls,['retry','voice']);
});

test('logout, session switch and closed panels invalidate async results, tests and actions', async () => {
  const {self,env,panel,user,button,calls,controls}=mount();
  await self.refresh();
  const stale=button('음성 시험');
  user.token='different';
  await stale.onclick();
  assert.deepEqual(calls,[]);
  let done;
  env.navigator.permissions.query=()=>new Promise(resolve=>{done=resolve;});
  const pending=self.refresh();
  self.reset(); done({state:'granted'}); await pending;
  self.voice('completed');
  assert.equal(panel.text(),'');
  user.role='MASTER'; await self.refresh();
  assert.equal(panel.hidden,true);
  user.role=''; controls.alertSettings.hidden=true; await self.refresh();
  assert.equal(panel.hidden,true);
});
