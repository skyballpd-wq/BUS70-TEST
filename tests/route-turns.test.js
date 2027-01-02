'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create,observation,supported}=require('../route-turns');

// Fictional northbound approach. Coordinates and identifiers are test-only.
const pivot={id:'synthetic',order:3,from:'903',to:'904',lat:37,lng:127,
  inbound:0,outbound:90,label:'가상사거리',back:false,central:false};
const start=Date.parse('2027-01-03T07:00:00+09:00');
function sample(meters,seconds=0,{age=0,offset=0,coords={},...binding}={}){
  const now=start+seconds*1000;
  return {scope:'d1|1',now,order:3,from:'903',to:'904',back:false,...binding,
    position:{timestamp:now-age,coords:{
      latitude:pivot.lat-meters/111200,
      longitude:pivot.lng+offset/(111200*Math.cos(pivot.lat*Math.PI/180)),
      speed:8,accuracy:6,heading:0,...coords
    }}};
}

test('a confirmed approach announces the turn just once for this assignment and trip',()=>{
  const cue=create([pivot]);
  const first=sample(160);
  assert.equal(cue(first),null);
  assert.equal(cue(first),null);
  const turn=cue(sample(128,4));
  assert.equal(turn?.id,pivot.id);
  assert.match(turn.message,/우회전/);
  assert.doesNotMatch(turn.message,/좌회전|중앙/);
  assert.equal(cue(sample(96,8)),null);
  assert.equal(cue(sample(64,12)),null);
  // A second trip must build its own evidence.
  assert.equal(cue(sample(160,7200,{scope:'d1|2'})),null);
  assert.equal(cue(sample(128,7204,{scope:'d1|2'}))?.id,pivot.id);
});

test('a return-only left turn includes the verified central lane cue',()=>{
  const cue=create([{...pivot,back:true,central:true,outbound:270}]);
  assert.equal(cue(sample(160,0,{back:true})),null);
  const turn=cue(sample(128,4,{back:true}));
  assert.equal(turn?.id,pivot.id);
  assert.match(turn.message,/좌회전/);
  assert.match(turn.message,/중앙/);
  assert.doesNotMatch(turn.message,/우회전/);
});

test('only fresh and accurate fixes on the inbound road can form a pair',()=>{
  for(const [reason,bad] of [
    ['no heading',{coords:{heading:null}}],
    ['absent heading',{coords:{heading:undefined}}],
    ['nonfinite heading',{coords:{heading:NaN}}],
    ['opposite heading',{coords:{heading:180}}],
    ['stale',{age:5100}],
    ['inaccurate',{coords:{accuracy:21}}],
    ['parallel road',{offset:50}]
  ]){
    const firstBad=create([pivot]),lastBad=create([pivot]);
    assert.equal(firstBad(sample(160,0,bad)),null,reason);
    assert.equal(firstBad(sample(128,4)),null,reason);
    assert.equal(lastBad(sample(160)),null,reason);
    assert.equal(lastBad(sample(128,4,bad)),null,reason);
  }
});

test('a different stop pair, route leg or duty cannot borrow earlier evidence',()=>{
  for(const change of [{order:4},{from:'902'},{to:'905'},{back:true},{scope:''},{scope:'other|1'}]){
    const cue=create([pivot]);
    assert.equal(cue(sample(160)),null);
    assert.equal(cue(sample(128,4,change)),null,JSON.stringify(change));
  }
  for(const change of [{order:4},{from:'902'},{to:'905'},{back:true},{scope:''}]){
    const cue=create([pivot]);
    assert.equal(cue(sample(160,0,change)),null);
    assert.equal(cue(sample(128,4,change)),null,JSON.stringify(change));
  }
});

test('receding, stationary and already passed intersections stay silent',()=>{
  for(const [a,b] of [[128,160],[128,128],[-160,-128],[-128,-160]]){
    const cue=create([pivot]);
    assert.equal(cue(sample(a)),null);
    assert.equal(cue(sample(b,4)),null);
  }
  const none=create([]);
  assert.equal(none(sample(160)),null);
  assert.equal(none(sample(128,4)),null);
});

// Keep the mock path shorter than the route. A partial trip's path index
// is not necessarily the route-wide occurrence number.
function routeFix(meters=160,seconds=0){
  const stops=Array.from({length:115},(_,i)=>({order:i+1,name:'가상'+(i+1),externalStopId:String(901+i)}));
  const data={date:'2027-01-03',route:'70-2',guide42:{verified:true,linePoints:784,stops}};
  const {position,scope,now}=sample(meters,seconds);
  const path={stops:stops.slice(1,6).map(s=>({...s,provider:'GYEONGGI_BUS_ROUTE_V2'}))};
  const nav={configured:true,matchedIndex:1,path,trip:2,timestamp:position.timestamp,
    matchSource:'GPS',returnConfirmed:false};
  const gps={nav,position,trip:2,date:data.date};
  return {data,gps,scope,now,read:()=>observation(data,gps,scope,now)};
}

test('verified partial-trip GPS and corroborated fixes use route-wide stop order',()=>{
  const a=routeFix(),b=routeFix(128,4),cue=create([pivot]);
  b.gps.nav.matchSource='GPS_GBIS';
  assert.equal(supported(a.data),true);
  assert.deepEqual(a.read(),{...sample(160),route:'70-2'});
  assert.equal(cue(a.read()),null);
  assert.equal(cue(b.read())?.id,pivot.id);
  b.gps.nav.returnConfirmed=true;
  assert.equal(b.read().back,true);
});

test('unverified, expired, shared or mismatched route profiles cannot authorize a turn',()=>{
  for(const change of [{route:'70'},{personalShared:true},{date:'2027-01-01'},{date:'2027-04-21'}]){
    const f=routeFix();
    Object.assign(f.data,change);
    f.gps.date=f.data.date;
    assert.equal(supported(f.data),false);
    assert.equal(f.read(),null);
  }
  for(const change of [{verified:false},{linePoints:783},{stops:[]}]){
    const f=routeFix();
    Object.assign(f.data.guide42,change);
    assert.equal(f.read(),null);
  }
});

test('path and GPS evidence must match the trip, timestamp and both station occurrences',()=>{
  const f=routeFix();
  assert.equal(observation(f.data,f.gps,'',f.now),null);
  assert.equal(observation(f.data,{...f.gps,date:'2027-01-04'},f.scope,f.now),null);
  for(const change of [{configured:false},{waiting:true},{retained:true},{trip:1},{timestamp:f.now-1},
    {matchSource:'GBIS'},{matchedIndex:-1},{matchedIndex:1.1},{matchedIndex:4},{path:null}]){
    const g=routeFix();
    Object.assign(g.gps.nav,change);
    assert.equal(g.read(),null,JSON.stringify(change));
  }
  for(const i of [1,2])for(const change of [{order:6},{name:'다른 가상정류장'},
    {provider:'UNKNOWN'},{externalStopId:'000'}]){
    const g=routeFix();
    Object.assign(g.gps.nav.path.stops[i],change);
    assert.equal(g.read(),null,JSON.stringify(change));
  }
});

test('busy audio is retried on fresh movement only, never queued for a late approach',()=>{
  const cue=create([pivot]),attempts=[];
  let available=false;
  const speak=message=>{attempts.push(message);return available;};
  assert.equal(cue(routeFix().read(),speak),null);
  const second=routeFix(128,4).read();
  assert.equal(cue(second,speak),null);
  assert.equal(attempts.length,1);
  available=true;
  assert.equal(cue(second,speak),null);
  assert.equal(attempts.length,1);
  assert.equal(cue(routeFix(96,8).read(),speak)?.id,pivot.id);
  assert.equal(attempts.length,2);
  assert.equal(cue(routeFix(72,11).read(),speak),null);
  assert.equal(attempts.length,2);
  const missed=create([pivot]);
  missed(sample(160),speak);
  missed(sample(128,4),()=>false);
  assert.equal(missed(sample(90,8,{age:5100}),speak),null);
  assert.equal(missed(sample(50,12),speak),null);
  assert.equal(attempts.length,2);
});

test('a stale pair, future point, missing observation or implausible jump breaks continuity',()=>{
  for(const next of [sample(128,7),sample(128,4,{age:-1}),sample(80,1)]){
    const cue=create([pivot]);
    cue(sample(160));
    assert.equal(cue(next),null);
  }
  const cue=create([pivot]);
  cue(sample(160));
  assert.equal(cue(null),null);
  assert.equal(cue(sample(128,4)),null);
});

test('an intervening stop is explicitly announced only while it remains ahead',()=>{
  const before={...pivot,before:100};
  const cue=create([before]);
  cue(sample(200));
  assert.match(cue(sample(168,4)).message,/정류장.*지나.*우회전/);
  const late=create([before]);
  late(sample(160));
  assert.equal(late(sample(128,4)),null);
});

test('route-specific maneuver cannot fire on a shared approach with a different exit',()=>{
  const cue=create([{...pivot,route:'23',exit:'905'}]);
  const fix=(m,t,route,exit)=>sample(m,t,{route,exit});
  for(const [route,exit] of [['70','905'],['23','906'],['23',undefined],[undefined,'905']]){
    assert.equal(cue(fix(160,0,route,exit)),null);
    assert.equal(cue(fix(128,4,route,exit)),null);
  }
  assert.equal(cue(fix(160,8,'23','905')),null);
  assert.match(cue(fix(128,12,'23','905')).message,/우회전/);
});

test('location-only points never announce straight, a lane, or a turn',()=>{
  const cue=create([{...pivot,route:'5',outbound:null}]);
  cue(sample(160,0,{route:'5'}));
  const result=cue(sample(128,4,{route:'5'}));
  assert.equal(result.message,'전방 가상사거리입니다.');
  assert.equal(cue(sample(96,8,{route:'5'})),null);
});
