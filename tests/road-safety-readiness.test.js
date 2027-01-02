'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readiness,evaluate,notified,cameraAhead}=require('../road-safety');

// Fictional eastbound approach, with a verified point about 100 m ahead.
const when=Date.parse('2031-01-02T08:00:00+09:00');
const route='70-2';
const point={id:'fictional',type:'CAMERA',route,verified:true,source:'synthetic',
  validFrom:'2031-01-02',validThrough:'2031-01-02',lat:35,lng:127.0011,bearing:90,
  stopOrder:6,speedLimit:40};
function run(zone=point,now=when){
  return {active:true,scope:{route,date:'2031-01-02',dispatchId:'test',trip:1},now,
    data:{zones:[zone]},navigation:{configured:true,timestamp:now},stopOrder:5,
    position:{timestamp:now,coords:{latitude:35,longitude:127,accuracy:10,speed:10,heading:90}}};
}
test('counts refer only to verified, applicable roads on the selected route',()=>{
  const data={zones:[point,{...point,id:'s',type:'SCHOOL'},{...point,route:'702'},
    {...point,route:'70'},null,{type:'CAMERA'},{...point,positionBasis:'FACILITY_POINT'}]};
  const {ready,cameraCount,schoolCount}=readiness(data,route,when);
  assert.deepEqual([ready,cameraCount,schoolCount],[true,1,1]);
  assert.equal(readiness(data,'5',when).ready,false);
  for(const override of [{available:false},{diagnostics:{reason:'LOAD_ERROR'}}]){
    const input=run();
    Object.assign(input.data,override);
    assert.equal(readiness(input.data,route,when).ready,false);
    assert.equal(evaluate(input).notify,false);
  }
});
test('rejected and expired source data cannot appear ready or trigger guidance',()=>{
  for(const change of [{verified:false},{verified:'false'},{type:'CCTV'},{source:'  '},{id:''},
    {route:'702'},{positionBasis:'FACILITY_POINT'},{validFrom:'2031-01-03'},
    {validThrough:'2031-01-01'},{validThrough:'2031-02-30'},{lat:null},{lng:200},
    {bearing:360},{bearing:' '},{speedLimit:0},{speedLimit:99.4},{stopOrder:5.5},
    {startMinute:420},{endMinute:510},{startMinute:420,endMinute:1440},
    {startMinute:500,endMinute:500},{startMinute:450.5,endMinute:540}]){
    const input=run({...point,...change});
    const r=readiness(input.data,route,when);
    assert.equal(r.ready,false,JSON.stringify(change));
    assert.equal(r.cameraCount+r.schoolCount,0);
    assert.equal(evaluate(input).warning,null);
    assert.equal(evaluate(input).status,r.message);
  }
});
test('Korean time windows use inclusive opening and exclusive closing, including overnight',()=>{
  for(const [startMinute,endMinute,clock,allowed] of [
    [480,900,'08:00',true],[480,900,'15:00',false],
    [1320,120,'00:00',true],[1320,120,'02:00',false],[1320,120,'23:59',true]
  ]){
    const now=Date.parse('2031-01-02T'+clock+':00+09:00');
    const input=run({...point,startMinute,endMinute},now);
    assert.equal(readiness(input.data,route,now).ready,allowed);
    assert.equal(evaluate(input).notify,allowed);
  }
});
test('camera and school warnings are distinct and never claim live recording',()=>{
  for(const [change,label] of [[{},'전방 교통 단속 카메라'],[{type:'SCHOOL'},'전방 어린이보호구역'],
    [{name:'가상 어린이보호구역 장비'},'전방 어린이보호구역 교통 단속 카메라']]){
    const input=run({...point,...change});
    const first=evaluate(input);
    assert.ok(first.notify&&first.message.startsWith(label));
    assert.match(first.message,/제한속도 40/);
    assert.doesNotMatch(first.message,/촬영|단속 중|가상/);
    notified(first,when);
    assert.equal(evaluate(input,first.state).notify,false);
    input.position.coords.speed=12;
    const urgent=evaluate(input,first.state);
    assert.ok(urgent.notify&&urgent.message.startsWith(label));
    assert.match(urgent.message,/속도를 줄여/);
  }
});
test('missing, stale, off-course and reverse-direction fixes stay silent',()=>{
  assert.equal(evaluate({}).notify,false);
  const input=run();
  for(const patch of [{navigation:null,position:null},{navigation:{configured:true,retained:true}},
    {position:{...input.position,timestamp:when-6001}},{stopOrder:2},{stopOrder:null},
    {active:false},{scope:{}},{now:NaN}]){
    assert.equal(evaluate({...input,...patch}).notify,false);
  }
  for(const coords of [{heading:270},{heading:null},{accuracy:40},{latitude:35.001}]){
    assert.equal(evaluate({...input,position:{timestamp:when,coords:{...input.position.coords,...coords}}}).notify,false);
  }
});

// The URL identifies the accepted source schema. All records and fixes are fictitious.
function approach(meters,seconds,zone={}){
  const z={...point,source:'https://www.data.go.kr/data/15028200/standard.do',
    verifiedAt:'2031-01-01',startMinute:null,endMinute:null,name:'가상 장비',...zone};
  const input=run(z,when+seconds*1000);
  input.navigation.matchSource='GPS';
  input.navigation.trip=input.scope.trip;
  input.data.available=true;
  input.position.coords.longitude=z.lng-meters/(111195*Math.cos(z.lat*Math.PI/180));
  return input;
}
test('advance cue needs distinct approaching fixes and one accepted callback per trip',()=>{
  const check=cameraAhead(),messages=[];
  const speak=message=>{messages.push(message);return messages.length!==1;};
  assert.equal(check(approach(310,0),speak),false);
  assert.equal(check(approach(310,0),speak),false);
  assert.equal(messages.length,0);
  assert.equal(check(approach(290,2),speak),false);
  assert.equal(check(approach(270,4),speak),true);
  assert.deepEqual(messages,['전방 단속 카메라입니다.','전방 단속 카메라입니다.']);
  check(null,speak);
  check({...approach(265,5),active:false},speak);
  assert.equal(check(approach(250,6),speak),false);
  assert.equal(check(approach(230,8),speak),false);
  const trip2=(meters,seconds)=>{
    const input=approach(meters,seconds,{name:'가상 어린이보호구역'});
    input.navigation.trip=input.scope.trip=2;
    return input;
  };
  assert.equal(check(trip2(280,600),speak),false);
  assert.equal(check(trip2(260,602),speak),true);
  assert.deepEqual(messages.slice(2),['전방 어린이 보호구역 단속 카메라입니다.']);
});
test('shared camera IDs and dispatch IDs stay independent across all four routes and replacements',()=>{
  const check=cameraAhead(),received=[];
  const scope={driverId:'virtual-one',vehicleId:'virtual-a'};
  let time=0;
  function fix(route,meters){
    const input=approach(meters,time+=2,{route});
    Object.assign(input.scope,scope,{route});
    input.navigation.matchSource='GPS_GBIS';
    return check(input,message=>{received.push(message);return true;});
  }
  for(const route of ['70-2','70','5','23']){
    assert.equal(fix(route,300),false);
    assert.equal(fix(route,280),true);
    assert.equal(fix(route,260),false);
    assert.equal(fix(route,240),false);
  }
  scope.vehicleId='virtual-b';
  assert.equal(fix('23',300),false);
  scope.driverId='virtual-two';
  assert.equal(fix('23',280),false);
  assert.equal(fix('23',260),true);
  assert.equal(received.length,5);
  const other=cameraAhead(),a=approach(300,0),b=approach(280,2,{route:'70'});
  b.scope.route='70';
  assert.equal(other(a,()=>true),false);
  assert.equal(other(b,()=>true),false);
});
test('unsupported routes, stale trips and conflicting matches never accumulate evidence',()=>{
  const unexpected=()=>assert.fail('invalid or ambiguous route evidence');
  for(const change of [x=>x.navigation.trip=2,x=>x.navigation.matchSource='GBIS',
    x=>x.navigation.conflict=true,x=>x.conflict=true,x=>x.navigation.route='70',x=>x.data.route='70',
    x=>x.scope.route=x.data.zones[0].route='702',x=>x.scope.route=x.data.zones[0].route='OTHER']){
    const check=cameraAhead();
    for(const [meters,time] of [[305,0],[285,2]]){
      const input=approach(meters,time);
      change(input);
      assert.equal(check(input,unexpected),false);
    }
    assert.equal(check(approach(265,4),unexpected),false);
  }
  const changed=cameraAhead();
  assert.equal(changed(approach(300,0),unexpected),false);
  assert.equal(changed(approach(280,2,{bearing:91}),unexpected),false);
});
test('advance cue rejects unqualified locations, conflicting direction, gaps and unsafe timing',()=>{
  const unexpected=()=>assert.fail('no advance cue expected');
  for(const change of [x=>x.active=false,x=>x.navigation.waiting=true,x=>x.navigation.retained=true,
    x=>x.navigation.timestamp--,x=>x.navigation.nearestDistanceM=100,x=>x.now+=6000,
    x=>x.position.coords.accuracy=35,x=>x.position.coords.heading=null,x=>x.position.coords.heading=270,
    x=>x.position.coords.speed=1,x=>x.position.coords.speed=20,x=>x.position.coords.speedAccuracy=5,
    x=>x.position.coords.latitude+=.0005,x=>x.stopOrder=1,x=>x.scope.dispatchId='other',
    x=>x.scope.route='70',x=>x.data.available=false,x=>x.data.zones[0].type='SCHOOL',
    x=>x.data.zones[0].verified=false,x=>x.data.zones[0].source='synthetic',
    x=>x.data.zones[0].verifiedAt='2031-01-03',x=>x.data.zones[0].bearing=0]){
    const check=cameraAhead(),bad=approach(275,2);
    check(approach(295,0),unexpected);
    change(bad);
    check(bad,unexpected);
    check(approach(255,4),unexpected);
  }
  for(const [a,b,delay] of [[260,275,2],[310,330,2],[230,210,2],[310,230,1],[310,280,7],[260,260,1]]){
    const check=cameraAhead();
    check(approach(a,0),unexpected);
    check(approach(b,delay),unexpected);
  }
});
test('a corner chord needs a tight match to the camera axis',()=>{
  for(const lateral of [0,19]){
    const check=cameraAhead();
    const p=(m,t)=>{
      const x=approach(m,t);
      x.navigation.nearestDistanceM=73;
      x.position.coords.latitude+=lateral/111195;
      return x;
    };
    assert.equal(check(p(300,0),()=>true),false);
    assert.equal(check(p(280,2),()=>true),lateral===0);
  }
});
