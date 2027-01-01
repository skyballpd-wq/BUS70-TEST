'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const guide = require('../route-guide');

function mock() {
  const nodes = [];
  const doc = {
    hidden:false,
    getElementById:id=>nodes.findLast(n=>n.id===id),
    createElement(tag) {
      const n = {tag,ownerDocument:doc,attributes:{},children:[],
        append(child) { this.children.push(child); },
        replaceChildren() { this.children = []; },
        setAttribute(k,v) { this.attributes[k] = v; },
        removeAttribute(k) { delete this.attributes[k]; }};
      nodes.push(n);
      return n;
    }
  };
  const parent = doc.createElement('main');
  const stops = ['가상차고지','가상역','가상역2번출구','가상회차','교차로(미정차)','가상역3번출구A','가상역','가상차고지']
    .map((name,i)=>({name,order:i+1,externalStopId:String(9000+i),seoul:i>=1&&i<=6,
      skip:i===4,turnaround:i===3,number:i===6?'15346':i===1?'15347':i===4?'':String(91000+i)}));
  const d = {route:'70-2',date:'2030-01-01',guide42:{verified:true,stops,linePoints:42}};
  const spoken = [], speak = m=>(spoken.push(m), true);
  let now=100000;
  function fix(order, options={}) {
    now += options.step ?? 5000;
    const s = stops[order-1];
    d[d.personalShared?'personalBus':'officialBus'] = {stationId:s?.externalStopId,stationSeq:order,
      stationName:s?.name,source:'GBIS',available:true,stateCd:2,fetchedAt:now,...options.change};
    guide.update(doc,d,now,options.scope ?? 'one',options.mute ? null : speak);
  }
  const show = ()=>guide.render(parent,d);
  const value = css=>nodes.findLast(n=>n.className===css)?.textContent;
  return {d,stops,nodes,spoken,show,fix,doc,speak,value};
}

test('only 70-2. Seoul and full ordered departures show opposite pairs, temporary, skip, ARS and route shape count',()=>{
  const {show,d,nodes,stops,fix,value} = mock();
  d.route='702';show();assert.equal(nodes.length,1);
  d.route='70-2';stops[1].seoulName='가상역앞';show();
  const summaries=nodes.filter(n=>n.tag==='summary').map(n=>n.textContent);
  assert.deepEqual(summaries,['서울 구간 · 정차 5곳 · 미정차 1곳','전체 경로 · 정차 7곳 · 미정차 1곳']);
  assert.ok(nodes.some(n=>n.textContent?.includes('경로점 42개')));
  const items=nodes.filter(n=>n.tag==='li');
  assert.match(items[0].textContent,/15-347.*서울 표기 가상역앞/);
  assert.doesNotMatch(items[0].textContent,/임시/);
  assert.match(items[5].textContent,/15-346.*임시/);
  assert.match(value('rg-temporary'),/약 100m/);
  fix(3);
  assert.match(value('rg-next'),/가상회차.*회차 기준/);
  fix(4);
  assert.match(value('rg-next'),/가상차고지 방면.*출구A/);
  fix(5,{change:{stateCd:0}});
  assert.match(value('rg-current'),/미정차/);
  assert.equal(items.filter(n=>n.attributes['aria-current']==='step').length,2);
  fix(8);assert.match(value('rg-next'),/다음 정차지 없음/);
});

test('departure requires fresh forward evidence and skips nonstops without repeating after rerender',()=>{
  const {show,fix,spoken} = mock();
  show();fix(2);fix(2);fix(3,{change:{stateCd:1}});
  assert.equal(spoken.length,0);
  fix(3);assert.match(spoken[0],/회차 기준 정류장.*가상회차/);
  show();fix(3);fix(4);fix(5,{change:{stateCd:0}});
  assert.equal(spoken.length,2);assert.match(spoken[1],/출구 에이/);
  fix(6);fix(7);fix(8);assert.equal(spoken.length,4);
  assert.match(spoken[2],/임시 이전/);assert.match(spoken[3],/종점/);
  assert.ok(!spoken.some(m=>/교차로|미정차/.test(m)));
});

test('a stale, out-of-order, mismatched, unsupported or missing fix cannot drive voice or leave a stale next name',()=>{
  for(const change of [{stationId:'other'},{stationSeq:9},{stationName:'other'},{fetchedAt:9999},
    {fetchedAt:109999+2},{available:false},{stateCd:4},{source:'GPS'},{stationSeq:1.2}]) {
    const {show,fix,value,spoken}=mock();show();fix(1);fix(2,{change});
    assert.match(value('rg-next'),/미확인/);fix(3);assert.equal(spoken.length,0);
  }
  const {show,fix,spoken}=mock();
  show();fix(1);fix(2,{step:0});fix(3,{step:99000});fix(7);fix(5);
  assert.equal(spoken.length,0);
});

test('same personal or official binding only. Switching scope, hiding the page or disabling resets progression',()=>{
  const {show,fix,spoken,d,doc}=mock();
  d.personalShared=true;show();fix(1);fix(2,{scope:'two'});fix(3,{scope:'two'});
  assert.equal(spoken.length,1);
  doc.hidden=true;fix(4,{scope:'two'});doc.hidden=false;fix(5,{scope:'two'});
  fix(6,{scope:'two',mute:true});fix(7,{scope:'two'});
  assert.equal(spoken.length,1);
});

test('missing sequence, missing pivot and unverified feeds never speak. An expired relocation is not shown',()=>{
  for(const modify of [m=>{m.d.guide42.verified=false;},m=>{m.stops[2].order=9;},m=>{m.stops[3].turnaround=false;},
    m=>{m.stops[1].turnaround=true;},m=>{m.stops[2].externalStopId='';},m=>{m.stops[4].skip=false;}]) {
    const m=mock();modify(m);m.show();m.fix(1);m.fix(2);
    assert.equal(m.spoken.length,0);assert.match(m.value('rg-status'),/대기/);
  }
  const m=mock();m.d.date='2033-01-01';m.show();m.fix(5);m.fix(6);
  assert.equal(m.value('rg-temporary'),undefined);assert.doesNotMatch(m.spoken[0],/임시/);
});

test('ordinary minute polling can progress despite intervening display ticks, but never speaks an old first observation',()=>{
  const {show,fix,spoken,doc,d,speak} = mock();
  show();fix(1);
  guide.update(doc,d,157000,'one',speak);
  assert.equal(spoken.length,0);
  fix(2,{step:62000});assert.equal(spoken.length,1);
  fix(3,{step:71000,change:{fetchedAt:187000}});assert.equal(spoken.length,1);
  fix(4);assert.equal(spoken.length,1);
});

test('a reassignment, a same-time conflicting observation or an unsuccessful callback never triggers delayed speech',()=>{
  const {show,fix,spoken,doc,d,speak,value} = mock();
  show();fix(1);fix(2,{step:0});assert.match(value('rg-next'),/미확인/);
  fix(2);d.personalShared=true;fix(3);assert.equal(spoken.length,0);
  d.personalBus={...d.personalBus,stationSeq:4,stationId:'9003',stationName:'가상회차',fetchedAt:120000};
  guide.update(doc,d,120000,'one',()=>false);
  guide.update(doc,d,122000,'one',speak);
  assert.equal(spoken.length,0);
});


function guideSources(){
  const {d,stops}=mock(),now=200000,requestScope='mock-current';
  const binding={ready:true,dispatchId:'mock-plan',vehicleId:'mock-own'};
  function report(order,age=0){
    const point=stops[order-1];
    return {available:true,source:'GBIS',fetchedAt:now-age,stateCd:2,
      stationSeq:order,stationId:point.externalStopId,stationName:point.name};
  }
  d.officialBus=report(2,15000);
  const row={own:true,vehicleId:binding.vehicleId,route:d.route,date:d.date,stateCd:2,
    matchedStopOrder:3,source:'GYEONGGI_BUS_LOCATION_V2',positionBasis:'PROVIDER_STOP_REFERENCE',fetchedAt:now};
  const ref={...report(3),source:row.source,dispatchId:binding.dispatchId,vehicleId:binding.vehicleId,
    status:'AGREE',date:d.date,stopName:stops[2].name,fleet:[row]};
  const fleet={requestScope,route:d.route,date:d.date,crossCheck:ref};
  return {d,now,binding,ref,row,fleet,report,pick:()=>guide.selectBus(d,fleet,binding,requestScope,now)};
}

test('guide uses freshest bound GBIS occurrence without changing query time or sharing roster fields',()=>{
  const {pick,report,d,now,ref,row}=guideSources();
  assert.deepEqual(pick(),{bus:report(3),conflict:false});
  assert.equal(pick().bus.fetchedAt,now);
  ref.fetchedAt=row.fetchedAt=now-6000;
  d.officialBus=report(4);
  assert.deepEqual(pick().bus,report(4));
  d.personalShared=true;
  assert.equal(pick().bus,null);
  d.personalBus=report(1,20000);
  ref.status='DIFFERENT';
  assert.deepEqual(pick(),{bus:report(1,20000),conflict:false});
});

test('unrelated, old and unavailable fleet rows never replace the scheduled observation',()=>{
  for (const change of [x=>x.fleet.requestScope='previous',x=>x.fleet.route='702',
    x=>x.fleet.date='2030-01-02',x=>x.fleet.error='timeout',x=>x.fleet.managerView=true,
    x=>x.ref.retained=true,x=>x.ref.available=false,x=>x.ref.error='pending',x=>x.ref.fetchedAt=x.now-60001]){
    const x=guideSources();change(x);assert.deepEqual(x.pick(),{bus:x.d.officialBus,conflict:false});
  }
  const x=guideSources();x.d.officialBus.fetchedAt=x.now-90001;x.fleet.crossCheck=null;
  assert.equal(x.pick().bus,null);
});

test('current contradictory or malformed reports suppress guidance rather than guessing a direction',()=>{
  for(const change of [x=>x.ref.stationId='different',x=>x.ref.status='DIFFERENT',
    x=>x.ref.dispatchId='other',x=>x.ref.vehicleId='other',x=>x.ref.fetchedAt++,
    x=>x.ref.stopName='가상다른역',x=>x.ref.stationSeq='3',x=>x.ref.source='GPS',
    x=>x.row.matchedStopOrder=4,x=>x.ref.fleet.push({...x.row}),
    x=>x.d.officialBus=x.report(4,3000),x=>x.d.officialBus=x.report(2),
    x=>x.d.officialBus.stationId='other',x=>x.d.officialBus.stateCd=3]){
    const x=guideSources();change(x);assert.deepEqual(x.pick(),{bus:null,conflict:true});
  }
});

test('station and direction are independent, with a single return announcement on pivot departure',()=>{
  for(const flags of [{stops:true,direction:true},{stops:true,direction:false},{stops:false,direction:true}]){
    const {d,stops,show,doc,speak,spoken}=mock();show();
    const feed=(i,code=2)=>{
      const s=stops[i-1],t=(d.officialBus?.fetchedAt||100000)+7000;
      d.officialBus={stationSeq:i,stationId:s.externalStopId,stateCd:code,available:true,source:'GBIS',fetchedAt:t};
      guide.update(doc,d,t,'one',speak,flags);
    };
    feed(1);feed(2);feed(2);feed(3);feed(4,1);
    assert.equal(spoken.length,flags.stops?2:1);
    assert.equal(spoken[0].includes('가상회차 방면'),flags.direction);
    assert.equal(spoken[0].includes('다음 정류장'),flags.stops);
    feed(4);feed(4);feed(5);
    assert.equal(spoken.filter(x=>x.includes('회차 후 가상차고지 방면')).length,flags.direction?1:0);
    assert.equal(spoken.some(x=>x.includes('출구 에이')),flags.stops);
    assert.equal(spoken.some(x=>x.includes('교차로')),false);
  }
});

test('live GPS progress uses the verified occurrence on short courses and rejects stale or unbound fixes',()=>{
  function run(modify){
    const {d,stops,doc,show,speak,spoken}=mock();show();
    const path={stops:stops.slice(1).map(s=>({...s,provider:'GYEONGGI_BUS_ROUTE_V2'}))};
    for(const j of [0,1,2]){
      const t=100000+j*7000;
      const nav={configured:true,matchSource:'GPS',path,matchedIndex:0,nearestDistanceM:10,trip:1,
        fraction:.2+j*.12,matchedMeters:50+j*35,timestamp:t,returnConfirmed:false};
      const gps={nav,position:{timestamp:t,coords:{accuracy:8,speed:5}},trip:1,date:d.date};
      modify?.(gps,d);
      guide.update(doc,d,t,'live',speak,{gps,direction:true,stops:true});
    }
    return spoken;
  }
  const m=run();assert.equal(m.length,1);assert.match(m[0],/가상회차 방면.*가상역2번출구/);
  for(const edit of [g=>g.nav.retained=true,g=>g.nav.waiting=true,g=>g.nav.trip=2,g=>g.nav.timestamp-=60000,
    g=>g.nav.path.stops[0].externalStopId='foreign',g=>g.position.coords.accuracy=40,
    g=>g.position.coords.speed=0,g=>g.nav.returnConfirmed=true,(g,d)=>d.personalShared=true,
    (g,d)=>d.officialBus={stationSeq:4,stationId:d.guide42.stops[3].externalStopId,stateCd:2,available:true,
      source:'GBIS',fetchedAt:g.nav.timestamp}])assert.deepEqual(run(edit),[]);
});

test('passing a non-stop can cue the next boarding stop when a pivot report is missing',()=>{
  const {show,fix,spoken}=mock();
  show();fix(3);fix(5);fix(5);
  assert.equal(spoken.length,1);
  assert.match(spoken[0],/가상역3번출구 에이/);
  assert.doesNotMatch(spoken[0],/교차로|미정차/);
});
