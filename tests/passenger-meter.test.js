'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const meter=require('../passenger-meter'),cockpit=require('../driver-cockpit'),headway=require('../driver-headway');
const now=Date.parse('2099-01-01T12:00:00+09:00');
const read=vehicle=>meter.model(vehicle,now,now);
for(let n=0;n<=61;n++){
  const r=read({passengerCount:n});
  assert.equal(r.kind,'count');
  assert.equal(r.count,n);
  assert.equal(r.label,n+'명');
  assert.equal(r.fills.length,5);
  assert.equal(r.fills.reduce((a,b)=>a+b,0),10*Math.min(n,50));
  assert(r.fills.every((v,i)=>v>=0&&v<=100&&(!i||v===0||r.fills[i-1]===100)));
}
assert.deepEqual(read({passengerCount:'27'}).fills,[100,100,70,0,0]);
assert.match(read({passengerCount:57}).description,/기준 초과 7명/);
for(const bad of [false,true,-1,'',null,'-1',NaN,2.99,'10.1','1e1',[],{},Infinity,' ',undefined]){
  assert.equal(read({passengerCount:bad}).count,null);
}
assert.equal(read({passengerCount:8,passengerCountAt:now-60000}).count,8);
for(const at of [now+1,now-60001,null,'','bogus',0]){
  assert.equal(read({passengerCount:8,passengerCountAt:at}).kind,'stale');
}
assert.equal(meter.model({passengerCount:20},now).count,null,'no timestamp inferred');
for(const v of [{fresh:false},{positionDisagreement:true},{passengerAmbiguous:true},{error:'DELAY'}]){
  assert.equal(read({...v,passengerCount:13,crowded:3}).count,null);
}
for(const [i,label] of ['여유','보통','혼잡','매우혼잡'].entries()){
  const r=read({crowded:i+1});
  assert.equal(r.kind,'grade');
  assert.equal(r.label,label);
  assert.equal(r.count,null);
  assert.deepEqual(r.fills,[]);
}
assert.equal(read({crowded:2,passengerCount:4,passengerCountAt:now-60001}).kind,'grade');
assert.equal(read({crowded:1,fetchedAt:now-60001}).kind,'stale');
assert.equal(read({crowded:0}).kind,'unknown');
const totals={initial:22,boarded:12,alighted:7,at:now,verified:true};
assert.equal(read({passengerTotals:totals}).count,27);
assert.equal(read({passengerTotals:totals}).count,27,'repeating a snapshot never boards again');
assert.equal(read({passengerTotals:{...totals,alighted:20}}).count,14);
for(const patch of [{verified:false},{initial:undefined},{alighted:35},{boarded:0.5},{at:now-60001}]){
  assert.equal(read({passengerTotals:{...totals,...patch}}).count,null);
}
// Same-direction phone and public observations, entirely synthetic.
const scope={route:'5',date:'2099-01-01',running:true,vehicleId:'OWN'};
const route={stops:Array.from({length:15},(_,i)=>({order:i+1,name:'정류장'+i,direction:i<11?'OUT':'BACK'}))};
const nav={configured:true,matchedIndex:5};
const gps={route:scope.route,date:scope.date,vehicleId:'SYN',accuracyM:2,running:true,matchedStopOrder:8,recordedAt:new Date(now).toISOString()};
const ref={route:scope.route,date:scope.date,vehicleId:'SYN',matchedStopOrder:8,source:'GYEONGGI_BUS_LOCATION_V2',positionBasis:'PROVIDER_STOP_REFERENCE',stateCd:1,fetchedAt:now,crowded:3};
function driver(positions,refs,at=now,state={}){
  const fleet={route:scope.route,date:scope.date,positions,crossCheck:{fleet:refs}};
  const peers=cockpit.ringPeers(route,fleet,nav,scope,at);
  return headway.model('front',{},fleet,peers,{now:at,...state}).passengers;
}
assert.equal(driver([gps],[ref]).kind,'grade');
assert.equal(driver([gps],[{...ref,passengerCount:27}]).count,27);
assert.equal(driver([{...gps,passengerCount:21}],[ref]).count,21);
assert.equal(driver([{...gps,passengerCount:21}],[{...ref,passengerCount:27}]).count,null,'conflicting counts');
assert.equal(driver([gps],[{...ref,passengerCount:27,matchedStopOrder:11}]).count,null,'conflicting positions');
assert.equal(driver([gps],[{...ref,passengerCount:27},ref]).count,null,'duplicate reference');
assert.equal(driver([gps],[{...ref,passengerCount:27},{...ref,vehicleId:'SYN2'}]).count,null,'same stop');
assert.equal(driver([gps],[{...ref,passengerCount:27,route:'23'}]).count,null,'other route');
assert.equal(driver([gps],[{...ref,passengerCount:27,fetchedAt:now-60001}]).count,null,'newer phone cannot renew provider count');
assert.equal(driver([],[{...ref,passengerCount:27}],now+60001).count,null);
assert.equal(driver([],[{...ref,passengerCount:27}],now,{observationsAvailable:true,vehicleId:'OWN',observations:{OWN:{leg:'OUT',order:6},OTHER:{leg:'OUT',order:6}}}).count,null);
// Verify presentation without remote feeds or a browser dependency.
function element(tag){
  return {tag,children:[],dataset:{},style:{},attributes:{},classList:{add(){}},
    setAttribute(k,v){this.attributes[k]=v;},append(...items){this.children.push(...items);}};
}
const doc={createElement:element,createElementNS:(ns,tag)=>element(tag)};
const gauge=meter.render(doc,{passengerCount:27},now,now);
assert.equal(gauge.children[0].children.length,5);
assert.equal(gauge.children[0].children[2].children[1].style.clipPath,'inset(30% 0 0 0)');
assert.match(gauge.attributes['aria-label'],/27명/);
assert.equal(meter.render(doc,{crowded:3},now,now).children.length,1);
// Reuse one driver card to make sure transitions also invalidate its render cache.
const host={...element('section'),ownerDocument:doc,replaceChildren(){this.children=[];}};
function card(changes){
  const peer={side:'front',rank:1,vehicle:'TEST',observedAt:now,age:0,fresh:true,stopGap:2,...changes};
  const m=headway.model('front',{},{},changes?[peer]:[],{now});
  headway.render(host,[m]);
  const meta=host.children[0].children.find(x=>x.className==='headway-meta');
  const reading=meta.children.find(x=>x.dataset.kind);
  assert(reading);
  assert.equal(reading.children[0].children.length,5);
  return reading;
}
for(const [input,kind] of [
  [{crowded:3},'grade'],[{passengerCount:7,fresh:false,age:95},'stale'],
  [{referenceOnly:true,fresh:false,crowded:2,age:3},'stale'],
  [{passengerCount:11,passengerCountAt:now-60001},'stale'],
  [{passengerCount:31,uncertainOrder:true},'unknown'],
  [{passengerCount:31,positionDisagreement:true},'unknown'],
  [{passengerCount:-1},'invalid'],[null,'unknown']
]){
  const live=card({passengerCount:27});
  assert.deepEqual(live.children[0].children.map(s=>s.attributes['data-fill']),['100','100','70','0','0']);
  const fallback=card(input),[people,label]=fallback.children;
  assert.equal(fallback.dataset.kind,kind);
  assert.match(people.className,/bus70-unmeasured/);
  assert(!people.className.includes('passenger-meter'));
  assert.doesNotMatch(label.textContent,/\d/);
  if(kind==='grade')assert.match(fallback.attributes['aria-label'],/혼잡 등급 혼잡 · 탑승 인원 미확인/);
  for(const [index,icon] of people.children.entries()){
    assert.equal(icon.attributes['data-fill'],undefined);
    assert.equal(icon.children.length,1);
    const active=kind==='grade'&&index<4;
    assert.equal(icon.children[0].attributes.fill,active?'currentColor':'none');
    if(!active)assert(icon.children[0].attributes.stroke);
  }
  const zero=card({passengerCount:0});
  assert.equal(zero.children[1].textContent,'0명');
  assert(zero.children[0].children.every(s=>s.attributes['data-fill']==='0'));
}
for(const file of ['index.html','sw.js']){
  const src=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  for(const asset of ['passenger-meter.js','passenger-meter.css','driver-headway.js','driver-cockpit.js','driver-viewport.css']){
    const version=asset==='driver-cockpit.js'?'8943':'8935';
    assert(src.includes('./'+asset+'?v='+version),file+' missing '+asset);
  }
  if(file==='index.html')assert(src.indexOf('passenger-meter.js')<src.indexOf('driver-headway.js'));
}
console.log('Five-person gauge, verified totals, source age, ambiguities, DOM and versioned driver assets passed');
// Only a fresh, uniquely matched, scoped neighbour may show a name. No ring
// marker or remembered position should retain any part of the driver's name.
const named={vehicleId:'SYN',driverName:'가상앞차',vehicleNo:'합성9901',sequence:2,peerNameVerified:true,peerSide:'front',peerRank:1,peerNameUntil:now+45000,peerStopOrder:8};
function driverIdentity(roster=[named],extra={},at=now){
  const fleet={route:scope.route,date:scope.date,positions:[gps],roster,...extra};
  const peers=cockpit.ringPeers(route,fleet,nav,scope,at);
  assert(!JSON.stringify(peers).includes('가상앞차'));
  return headway.model('front',{},fleet,peers,{now:at});
}
assert.equal(driverIdentity().driverLabel,'가상앞차');
for(const roster of [[],[named,named],[{...named,vehicleId:'UNRELATED'}],[{...named,date:'2099-01-02'}],[{...named,route:'23'}],[{...named,driverName:'000-0000-0000'}],[{...named,driverName:undefined}]]){
  assert.equal(driverIdentity(roster).driverLabel,'기사 미확인');
}
for(const patch of [{peerNameVerified:undefined},{peerNameVerified:'true'},{peerSide:'rear'},{peerRank:2},{peerStopOrder:9},{peerNameUntil:now},{peerNameUntil:now+60001},{peerNameUntil:undefined}]){
  assert.equal(driverIdentity([{...named,...patch}]).driverLabel,'기사 미확인');
}
for(const extra of [{managerView:true},{role:'CENTER'},{updatedAt:now-60001},{positions:[{...gps,sequence:3}]},{positions:[gps,{...gps,vehicleId:'OTHER'}]}]){
  assert.equal(driverIdentity([named],extra).driverLabel,'기사 미확인');
}
assert.equal(driverIdentity([named],{},now+45001).driverLabel,'기사 미확인');
const more=driverIdentity([named,{...named,vehicleId:'OTHER',driverName:'가상후속',vehicleNo:'합성9902',peerRank:2,peerStopOrder:10}],
  {positions:[gps,{...gps,vehicleId:'OTHER',matchedStopOrder:10}]});
assert.equal(more.secondLabel,'앞2 · 9902 · 가상후속');
console.log('Role, date, route, freshness, unique adjacent driver names and privacy checks passed');
