'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../operations-notices.js'),'utf8');

function setup(){
  const elements=new Map(),calls=[],timers=new Map(),requests=[],results=[];
  let serial=0;
  const element=()=>({
    addEventListener(name,fn){this[name]=fn;},
    setAttribute(){},append(){},replaceChildren(){},remove(){},classList:{toggle(){}}
  });
  const document=Object.assign(element(),{
    hidden:false,querySelector:()=>null,
    getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},
    createElement:element
  });
  const user={verified:true,driverId:'mock-1',token:'mock-token',role:''};
  const bridge={
    setOperationsNoticeSession(id){calls.push({bind:id});},
    stopOperationsNotice(){calls.push({stop:true});},
    speakOperationsNotice(value){calls.push(JSON.parse(value));}
  };
  const window={Bus70Android:bridge,crypto:{randomUUID:()=>'mock-notice'}};
  vm.runInNewContext(source,{
    window,document,setInterval(){},clearInterval(){},
    setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial;},
    clearTimeout(id){timers.delete(id);}
  });
  const api=window.Bus70Notices;
  const cfg={
    session:()=>user,canInteract:()=>true,audioBusy:()=>false,
    async api(body){
      requests.push(body);
      return {ok:true,items:[{id:'mock-news',title:'시험',message:'시험 공지',priority:'URGENT',
        receivedAt:'already',expiresAt:new Date(Date.now()+60000).toISOString()}]};
    }
  };
  api.init(cfg);
  const done=state=>results.push(state);
  const play=()=>api.playGuide(user.driverId,'가상 종점 방면입니다.',done);
  const reply=(id,state='DONE')=>window.bus70OperationsNoticeResult(JSON.stringify({requestId:id,state}));
  return {document,api,calls,bridge,user,requests,results,cfg,play,reply,done,timers};
}

test('only a bound, active driver with all foreground speaker methods can play',()=>{
  const {api,calls,bridge,user,play,done,cfg}=setup();
  assert.equal(api.canGuide(user.driverId),false);
  assert.equal(play(),false);
  api.start();
  assert.equal(api.canGuide(user.driverId),true);
  assert.equal(api.playGuide('other','가상',done),false);
  assert.equal(api.playGuide(user.driverId,' ',done),false);
  assert.equal(api.playGuide(user.driverId,'가'.repeat(801),done),false);
  for(const method of Object.keys(bridge)){
    const saved=bridge[method];delete bridge[method];
    assert.equal(api.canGuide(user.driverId),false);
    assert.equal(play(),false);
    bridge[method]=saved;
  }
  user.role='MANAGER';assert.equal(play(),false);user.role='';
  user.token='other-token';assert.equal(play(),false);
  api.start();cfg.audioBusy=()=>true;assert.equal(play(),false);
  assert.equal(calls.some(c=>c.message),false);
});

test('guide callbacks are scoped, complete once, and create no receipt or backlog',()=>{
  const {api,calls,play,reply,results,requests,user}=setup();
  api.start();assert.equal(play(),true);
  const call=calls.at(-1);
  assert.match(call.requestId,/^GUIDE-/);
  assert.deepEqual(Object.keys(call).sort(),['driverId','message','requestId']);
  assert.equal(call.driverId,user.driverId);
  assert.equal(play(),false);
  assert.equal(api.guideBusy(),false);
  reply(call.requestId,'QUEUED');reply('other');
  assert.deepEqual(results,[]);
  reply(call.requestId);reply(call.requestId);
  assert.equal(play(),true);
  const next=calls.at(-1).requestId;
  assert.notEqual(next,call.requestId);
  reply(call.requestId);reply(next,'FAILED');
  assert.deepEqual(results,['DONE','FAILED']);
  assert.deepEqual(requests,[]);
});

test('cancel on pause, warnings, lost binding and logout, ignoring delayed completion',()=>{
  for(const reason of ['pause','warning','busy','switch','reset','stop']){
    const {api,calls,play,reply,results,requests,user,document,cfg}=setup();
    api.start();assert.equal(play(),true);
    const id=calls.at(-1).requestId;
    if(reason==='pause'){document.hidden=true;document.visibilitychange();assert.equal(play(),false);}
    if(reason==='warning')api.interrupt();
    if(reason==='busy'){cfg.audioBusy=()=>true;api.tick();}
    if(reason==='switch'){user.driverId='mock-2';api.tick();assert.equal(play(),false);}
    if(reason==='reset'){api.reset();assert.equal(play(),false);}
    if(reason==='stop')api.stopGuide();
    api.stopGuide();reply(id);
    assert.equal(calls.filter(c=>c.stop).length,1);
    assert.deepEqual(results,['INTERRUPTED']);
    assert.deepEqual(requests,[]);
  }
});

test('urgent notices preempt guides and keep their own playback receipt',async()=>{
  const {api,calls,play,reply,results,requests,document}=setup();
  api.start();await api.poll();assert.equal(play(),true);
  const old=calls.at(-1).requestId;
  document.getElementById('noticeVoice').click();
  assert.equal(calls.at(-2).stop,true);
  const notice=calls.at(-1).requestId;
  assert.match(notice,/^PLAY-/);
  assert.deepEqual(results,['INTERRUPTED']);
  assert.equal(api.guideBusy(),true);
  assert.equal(play(),false);
  api.stopGuide();reply(old);
  assert.equal(calls.at(-1).requestId,notice);
  assert.equal(requests.length,1);
  reply(notice);
  assert.equal(api.guideBusy(),false);
  assert.equal(requests.at(-1).event,'PLAYED');
  assert.deepEqual([...requests.at(-1).ids],['mock-news']);
  assert.equal(play(),true);
});

test('native failure and timeout release the guide ticket for the next request',()=>{
  const {api,calls,play,reply,results,bridge,timers}=setup();
  api.start();
  const speak=bridge.speakOperationsNotice;
  bridge.speakOperationsNotice=()=>{throw new Error('offline');};
  assert.equal(play(),false);
  bridge.speakOperationsNotice=speak;
  assert.equal(play(),true);
  const id=calls.at(-1).requestId;
  const timeout=[...timers.values()].find(t=>t.ms===20000);
  timeout.fn();
  assert.equal(calls.at(-1).stop,true);
  assert.equal(play(),true);
  timeout.fn();reply(id);reply(calls.at(-1).requestId);
  assert.deepEqual(results,['FAILED','DONE']);
});
