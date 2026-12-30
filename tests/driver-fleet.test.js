'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {ringPlan,reception,fleetDots}=require('../driver-cockpit');
const now=Date.parse('2099-08-03T10:31:00+09:00'),route='SYN-7',date='2099-08-03';
const scope={running:true,ready:true,vehicleId:'OWN',dispatchId:'D',trip:1,route,date};
const stops=Array.from({length:41},(_,i)=>({name:'시험'+i,order:i+1,direction:i<=20?'OUT':'BACK',turnaround:i===20}));
const path={stops,pivotIndex:20},plan=ringPlan({turnPlace:'시험20'},path);
const nav={configured:true,matchedIndex:10,timestamp:now};
const provider=(vehicleId,matchedStopOrder,changes={})=>({vehicleId,matchedStopOrder,route,date,stateCd:1,
  source:'GYEONGGI_BUS_LOCATION_V2',positionBasis:'PROVIDER_STOP_REFERENCE',fetchedAt:now,...changes});
const phone=(vehicleId,matchedStopOrder,changes={})=>({vehicleId,matchedStopOrder,route,date,trip:2,dispatchId:'D-'+vehicleId,
  running:true,accuracyM:4,recordedAt:new Date(now).toISOString(),...changes});
const feed=(fleet,positions=[])=>({route,date,positions,crossCheck:{available:true,date,route,fleet,source:'GYEONGGI_BUS_LOCATION_V2',fetchedAt:now,vehicleId:'OWN',dispatchId:'D'}});
const paint=(fleet,own=nav,ctx=scope,t=now)=>{
  const {peers}=reception(path,fleet,own,ctx,t);
  return {peers,dots:fleetDots(path,fleet,own,ctx,t,peers,plan,stops)};
};
test('only two peers per side enter the cards, other observed buses from both directions are anonymous',()=>{
  const fleet=feed([provider('OWN',11),provider('A',6),provider('B',7),provider('C',8),provider('D',12),
    provider('E',13),provider('F',14),provider('G',29,{driverName:'가상성명',vehicleNo:'TEST'}),provider('H',29),
    provider('I',11),provider('J',1),provider('K',41)]);
  const original=JSON.stringify(fleet);
  const {peers,dots}=paint(fleet);
  assert.deepEqual(peers.map(p=>[p.side,p.rank,p.order]),[['front',1,12],['front',2,13],['rear',1,8],['rear',2,7]]);
  assert.deepEqual(dots.map(p=>p.order).sort((a,b)=>a-b),[6,11,14,29,29]);
  assert(dots.every(d=>Object.keys(d).sort().join(',')==='angle,order,stopName'));
  assert(dots.find(d=>d.order===29).angle>90);
  assert.equal(JSON.stringify(fleet),original);
});
test('a bus crossing the pivot remains visible once on the opposite leg, not as a former neighbour',()=>{
  const fleet=feed([provider('A',20)]),history=reception(path,fleet,nav,scope,now).history;
  const next=feed([provider('A',24)]),view=reception(path,next,nav,scope,now,history);
  assert.equal(view.peers.length,0);
  assert.deepEqual(fleetDots(path,next,nav,scope,now,view.peers,plan,stops).map(p=>p.order),[24]);
});
test('fresh phone supersedes a duplicate, contradictory positions are withheld',()=>{
  const fleet=feed([provider('A',29),provider('B',29),provider('C',27),provider('C',39),provider('E',29),provider('E',29)],
    [phone('A',30),phone('B',38),phone('D',35),phone('D',32),phone('F',34)]);
  assert.deepEqual(paint(fleet).dots.map(p=>p.order).sort((a,b)=>a-b),[29,30,34]);
});
test('no stale, future, unrelated or idle markers, no use of past responses for the outer ring',()=>{
  const fleet=feed([provider('A',25),provider('B',29,{date:'2099-08-02'}),provider('C',30,{stateCd:5}),
    provider('D',32,{route:'SYN-8'}),provider('X',34,{own:true}),provider('Z',35,{running:false}),provider('OWN',37),
    provider('F',36,{fetchedAt:now+1}),provider('G',38,{fetchedAt:now-60001})],
    [phone('P',32),phone('STOP',31,{running:false}),phone('Q',33,{accuracyM:99}),phone('FUTURE',34,{recordedAt:new Date(now+1).toISOString()})]);
  assert.deepEqual(paint(fleet).dots.map(d=>d.order),[25,32]);
  for(const ms of [45001,60000,60001]){
    assert.equal(paint(feed([provider('A',25)],[phone('P',32)]),{...nav,timestamp:now+ms},scope,now+ms).dots.length,ms>60000?0:1);
  }
  for(const change of [{managerView:true},{role:'ADMIN'},{error:'offline'},{date:'other'},{route:'SYN-9'}])assert.equal(paint({...fleet,...change}).dots.length,0);
  for(const change of [{ready:false},{running:false},{paused:true},{role:'MANAGER'}])assert.equal(paint(fleet,nav,{...scope,...change}).dots.length,0);
  for(const change of [{waiting:true},{retained:true},{timestamp:now-10001},{timestamp:now+1}])assert.equal(paint(fleet,{...nav,...change}).dots.length,0);
  for(const change of [{source:'unverified'},{date:'other'},{route:'other'},{dispatchId:'next'},{vehicleId:'other'},{error:'delay'},{status:'DIFFERENT'},{available:false}]){
    assert.equal(paint({...fleet,positions:[],crossCheck:{...fleet.crossCheck,...change}}).dots.length,0);
  }
  assert.equal(paint({...fleet,positions:[],crossCheck:null,lastCrossCheck:fleet.crossCheck}).dots.length,0);
});
test('opposite leg on a partial trip needs a known pivot, without projecting unserved stops onto the trip',()=>{
  const outbound={stops:stops.slice(0,20)},back={stops:stops.slice(20)};
  const trip=ringPlan({startPlace:'A',endPlace:'B',serviceEndType:'UPBOUND_LAST'},outbound);
  const opposite=ringPlan({startPlace:'B',endPlace:'A',serviceEndType:'RETURN_ONLY'},back);
  const fleet=feed([provider('A',29)]);
  const dot=fleetDots(outbound,fleet,nav,scope,now,[],trip,stops);
  assert.equal(dot.length,1);assert(dot[0].angle>90&&dot[0].angle<270);
  assert.equal(fleetDots(outbound,fleet,nav,scope,now,[],trip,stops.map(p=>({...p,turnaround:false}))).length,0);
  const other=fleetDots(back,feed([provider('A',6)]),nav,scope,now,[],opposite,stops);
  assert.equal(other.length,1);assert(other[0].angle>-90&&other[0].angle<90);
});
