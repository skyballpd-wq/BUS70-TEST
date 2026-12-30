'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const policy=require('../field-sources');
const date='2030-01-15',route='99-2',id='demo-1';
function row(shift='A'){
  return {ok:true,driverId:id,type:'WORK',date,route,personalShared:true,scheduleSource:'DRIVER_SHARED',readOnly:true,
    sharedVersion:3,verificationStatus:'shared',dispatch:{seq:4,vehicleNo:'9901',route,date,shift},vehicle:{no:'9901',route},
    leaveContext:{available:true,shift,date},trips:[{trip:1,sequence:4,startTime:'22:53',turnTime:'23:55',endTime:'01:10'}]};
}
test('only the same driver on the selected day with a read-only complete row',()=>{
  for(const shift of ['A','B']){
    const v=row(shift);assert.ok(policy.valid(v,id,date));assert.ok(policy.valid({...v,verificationStatus:'matched'},id,date));
    assert.ok(!policy.valid(v,id+'2',date));assert.ok(!policy.valid(v,id,'2030-01-16'));
    for(const change of [
      {readOnly:false},{dispatch:{...v.dispatch,dispatchId:'assignment'}},{vehicle:{...v.vehicle,route:'992'}},
      {verificationStatus:'conflict'},{leaveContext:{...v.leaveContext,personalLeave:{}}},
      {leaveContext:{...v.leaveContext,groupStatus:'REST'}},{leaveContext:{...v.leaveContext,shift:''}},
      {trips:[{...v.trips[0],turnTime:''}]},{trips:[{...v.trips[0],turnTime:'01:12'}]},
      {trips:[{...v.trips[0],endTime:'24:10'}]},{trips:[...v.trips,...v.trips]}
    ])assert.equal(policy.valid({...v,...change},id,date),false);
  }
});
test('GBIS only, no future, stale, unavailable or unbound observations',()=>{
  const data={source:'GBIS',available:true,stationSeq:9,stationId:'900',stationName:'가상정류소',fetchedAt:120000};
  assert.match(policy.station(data,124000),/가상정류소.*4초/);
  for(const t of [119999,210001])assert.match(policy.station(data,t),/미확인/);
  for(const p of [{available:false},{source:'APP_GPS'},{stationSeq:0},{stationId:''}])assert.match(policy.station({...data,...p},121000),/미확인/);
  assert.doesNotMatch(policy.station(data,210001),/가상정류소/);
});
test('only signed-in role summaries distinguish confirmed, mismatched and provisional sources',()=>{
  assert.equal(policy.policy({role:'guest'}),'');
  assert.match(policy.policy({role:'center'}),/정비/);
  assert.match(policy.policy({role:'manager',plan:{ledger:true}}),/확정 원장/);
  assert.match(policy.policy({role:'driver',plan:{status:'shared'}}),/기사 공유/);
  assert.match(policy.policy({role:'driver',plan:{ledger:true,status:'conflict'}}),/대조 필요/);
});
test('shared view renders only its three planned times and explicit controls',()=>{
  const map={},nodes=[];
  const doc={getElementById:id=>map[id],createElement:tag=>{const n={ownerDocument:doc,tag,dataset:{},classList:{toggle(){}},set id(key){map[key]=this;},append(){},setAttribute(){},closest:()=>({querySelectorAll:()=>[]})};nodes.push(n);return n;}};
  let spoken='';
  policy.render(doc.createElement('main'),row(),date,{read:t=>spoken=t});
  assert.deepEqual(nodes.filter(n=>n.tag==='button').map(n=>n.textContent),['듣기','다시 조회','알림 설정']);
  assert.ok(nodes.some(n=>n.textContent==='익일 01:10'));nodes.find(n=>n.textContent==='듣기').onclick();
  assert.match(spoken,/다음 날 1시 10분/);
});
test('shared path is isolated from device tracking, confirmation and log writes',()=>{
  const src=fs.readFileSync(require.resolve('../index.html'),'utf8');
  for(const name of ['syncNativeSchedule','loadDriverLiveLocations','toggleDriverLocationTracking','maybeShareDriverLiveLocation','saveRunEvent','automaticRunEvent','confirmMySchedule']){
    const start=src.indexOf('function '+name+'(');assert.ok(start>0);
    assert.match(src.slice(start,start+170),/personalShared\)return false/);
  }
  const route=new Function('return '+src.slice(src.indexOf('function normalizedRoute('),src.indexOf('function routeBrand(')))();
  assert.equal(route('99-2번'),'99-2');assert.notEqual(route('99-2'),route('992'));
  const sw=fs.readFileSync(require.resolve('../sw.js'),'utf8');
  for(const name of ['field-voice','field-sources','field-hub','driver-signup']){
    const part=src.match(new RegExp(name+'\\.js\\?v=\\d+'))[0];assert.ok(sw.includes(part));
  }
});
