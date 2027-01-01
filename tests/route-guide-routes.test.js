'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const guide=require('../route-guide');

// Fictional circuits with two name collisions, two non-boarding points, and
// a timing stop distinct from the physical turn. No route data files needed.
function fixture(route='70') {
  const nodes=[],spoken=[];
  const doc={hidden:false,getElementById:id=>nodes.findLast(n=>n.id===id),
    createElement(tag) {
      const node={tag,ownerDocument:doc,append(){},replaceChildren(){},setAttribute(){},removeAttribute(){}};
      nodes.push(node);
      return node;
    }};
  const names=['모의차고지','기점(경유)','같은이름','시간기준','교차로(미정차)','모의역A',
    '복귀교차로(경유)','같은이름','모의차고지'];
  const stops=names.map((name,i)=>({id:'test-'+i,name,order:i+1,number:'',provider:'GYEONGGI_BUS_ROUTE_V2',
    externalStopId:String(9000+i),lat:35+i/1000,lng:127,origin:i===0,terminal:i===5,turnaround:i===5,
    direction:i<=5?'기점→회차':'회차→기점'}));
  const profile={route,stops,stopCount:stops.length,storage:{stopSource:'ROUTE_DB'}};
  const data={route,routeProfile:profile,date:'2030-01-02'};
  const trip={trip:1,startPlace:names[0],turnPlace:names[3],endPlace:names.at(-1),serviceEndType:'ROUND_TRIP'};
  const parent=doc.createElement('main');
  const say=(message,order)=>{spoken.push({order,message});return true;};
  const binding={ready:true,vehicleId:'test-v',dispatchId:'test-d'};
  let now=100000;
  function fix(order,options={},change={}) {
    now+=15000;
    const stop=stops[order-1];
    const crossCheck={source:'GYEONGGI_BUS_LOCATION_V2',available:true,fetchedAt:now,vehicleId:binding.vehicleId,
      dispatchId:binding.dispatchId,date:data.date,stationSeq:order,stationId:stop.externalStopId,
      stopName:stop.name,stateCd:2,...change};
    const fleet={route,date:data.date,requestScope:'same',crossCheck};
    const pick=guide.selectBus(data,fleet,binding,'same',now);
    guide.update(doc,{...data,officialBus:pick.bus},now,'active',say,
      {direction:true,stops:true,trip,conflict:pick.conflict,...options});
  }
  const value=css=>nodes.findLast(n=>n.className===css)?.textContent;
  const show=()=>guide.render(parent,data);
  return {stops,names,trip,profile,data,nodes,spoken,show,fix,value};
}

test('all three depot circuits follow the physical pivot and skip pass-through occurrences',()=>{
  for (const route of ['5','23','70']) {
    const {data,show,nodes,fix,spoken,trip}=fixture(route);
    assert.equal(guide.verified(data),true);
    const before=JSON.stringify(data);
    show();
    assert.ok(nodes.some(n=>n.textContent===route+'번 정류장 안내'));
    assert.ok(nodes.some(n=>n.textContent==='전체 경로 · 정차 6곳 · 미정차 3곳'));
    for(let i=1;i<=9;i++)fix(i);
    assert.deepEqual(spoken.map(v=>v.order),[3,4,6,8,9]);
    assert.match(spoken[0].message,/모의역 에이 방면.*같은이름/);
    assert.match(spoken[2].message,/모의역 에이 방면.*방향 전환/);
    assert.match(spoken[3].message,/회차 후 모의차고지 방면.*같은이름/);
    assert.match(spoken[4].message,/종점은 모의차고지/);
    assert.equal(spoken.some(v=>/경유|미정차|교차로/.test(v.message)),false);
    assert.equal(trip.turnPlace,'시간기준');
    assert.equal(JSON.stringify(data),before);
  }
});

test('return-only trip starts at the marked platform, never the outbound stops',()=>{
  const {trip,fix,show,spoken,value}=fixture();
  Object.assign(trip,{startPlace:'모의역',turnPlace:'',serviceEndType:'RETURN_ONLY'});
  show();fix(2);fix(3);fix(4);
  assert.equal(spoken.length,0);
  assert.match(value('rg-next'),/미확인/);
  fix(6);fix(7);fix(8);
  assert.deepEqual(spoken.map(v=>v.order),[8,9]);
  assert.match(spoken[0].message,/모의차고지 방면/);
});

test('bound reference permits an alternate name, while short service never guides the deadhead',()=>{
  for (const kind of ['UPBOUND_ONLY','UPBOUND_LAST']) {
    const {trip,stops,fix,show,spoken,value}=fixture('5');
    const {lat,lng}=stops[5];
    const alias='모의단축종점';
    Object.assign(trip,{turnPlace:'',endPlace:alias,serviceEndPlace:alias,serviceEndType:kind,
      deadheadDestination:'모의차고지',endLocation:{referenceId:'alternate',lat,lng,place:alias}});
    show();fix(2);fix(3);fix(4);fix(5);fix(6);
    assert.match(value('rg-next'),/다음 정차지 없음/);
    fix(7);fix(8);
    assert.deepEqual(spoken.map(v=>v.order),[4,6]);
    assert.match(spoken.at(-1).message,/종점은 모의역 에이/);
    assert.equal(spoken.some(v=>v.message.includes('모의차고지')),false);
    trip.endLocation.lat+=0.001;
    fix(2);fix(3);
    assert.match(value('rg-current'),/대조 중/);
    assert.equal(spoken.length,2);
  }
});

test('direction-only choice and fresh stop reference checks apply to new circuits',()=>{
  const {fix,spoken,show}=fixture('23');
  const dir={stops:false};
  show();fix(1,dir);fix(2,dir,{stationId:'another-platform'});fix(3,dir);
  assert.equal(spoken.length,0);
  fix(4,dir);fix(6,dir);fix(7,dir);
  assert.deepEqual(spoken.map(v=>v.message),['모의역 에이 방면입니다.','회차 후 모의차고지 방면입니다.']);
});

test('a foreign circuit, malformed pivot, unavailable trip or unverified boundary cannot speak',()=>{
  for (const change of [f=>f.profile.route='5',f=>f.profile.storage.stopSource='PRIVATE_REFERENCE',
      f=>f.stops[0].provider='',f=>f.stops[2].order=9,f=>f.stops[5].turnaround=false,
      f=>f.stops[3].turnaround=true,f=>f.stops[7].direction='기점→회차',
      f=>f.stops[4].effectiveEnd='2029-12-31',f=>f.stops[6].externalStopId='']) {
    const f=fixture();
    change(f);
    assert.equal(guide.verified(f.data),false);
    f.show();f.fix(1);f.fix(2);
    assert.equal(f.spoken.length,0);
  }
  for (const change of [f=>f.trip.startPlace='같은이름',f=>f.trip.serviceEndType='UPBOUND_ONLY',
      f=>f.trip.endPlace='알 수 없음',f=>f.trip.startPlace='']) {
    const f=fixture();
    change(f);
    f.show();f.fix(4);f.fix(6);f.fix(1,{trip:null});f.fix(2,{trip:null});
    assert.equal(f.spoken.length,0);
  }
});
