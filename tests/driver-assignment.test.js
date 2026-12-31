'use strict';
// Use the actual schedule, API and fleet handlers with fictional in-memory replies.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {test}=require('node:test');
const html=fs.readFileSync('index.html','utf8'),date='2099-01-08';
function section(start,end){
  const i=html.indexOf(start),j=html.indexOf(end,i);
  assert(i>=0&&j>i,start);return html.slice(i,j);
}
const source=[
  section('  const apiReadFlights=', '  function clearLocalAuth('),
  section('  function driverAssignmentBinding(', '  function trackingCoverage('),
  section('  function scheduleForRequestedDate(', '  function resetScheduleView('),
  section('  function normalizeScheduleTrips(', '  async function fireDriverAlert('),
  section('  function clearDriverLiveFleet(', '  function matchingOpenIncidents('),
  section('  async function loadMySchedule(', '  document.getElementById("requestNotification").addEventListener'),
  // Stop just before DOM construction. The browser suite exercises the painted cards.
  section('  function renderSchedule(', '    renderTripPicker(root,data);')+'}'
].join('\n');
function fixture(){
  const pending=[],node={value:date,replaceChildren(){}},noop=()=>{};
  const env=vm.createContext({
    document:{getElementById:()=>node},todayLocal:()=>date,API_URL:'https://synthetic.invalid',
    API_TIMEOUT_MS:1000,performance:{now:()=>1},authToken:'SYN',currentDriverId:'SYN-DRIVER',currentRole:'',
    apiFetch:(_,opts)=>new Promise((resolve,reject)=>pending.push({body:JSON.parse(opts.body),resolve,reject})),
    lastSchedule:{ok:true,type:'WORK',route:'5',date,trips:[{trip:1,startTime:'09:00'},{trip:2,startTime:'11:00'}],
      dispatch:{dispatchId:'SYN-D',seq:1},vehicle:{vehicleId:'SYN-A'}},
    liveFleet:{},liveFleetTimer:0,liveFleetRequestInFlight:false,liveLocationRequestInFlight:false,
    liveLocationSubmittedAt:0,liveLocationSubmittedPosition:null,hasNumericValue:Number.isFinite,
    followCurrentTrip:true,firstActiveTripIndex:()=>0,scheduleRequestId:0,scheduleFollowToday:false,
    hasNativeLocationBridge:()=>false,stopOutsideAssignment(){},locationTrackingActive:false,normalizedRoute:String,
    resetConfirmation:noop,prepareDriverLocationPoints:noop,overlayGpsEvents:noop,applyRouteBrand:noop,el:noop,
    rememberDriverVehicleIdentity:noop,updateDriverLiveDashboard:noop,console:{error:e=>{throw e;}}
  });
  vm.runInContext(source,env);
  const reply=(name='가상이전')=>({ok:true,route:'5',date,sequence:1,
    crossCheck:{available:true,date,dispatchId:env.lastSchedule.dispatch.dispatchId,
      vehicleId:env.lastSchedule.vehicle.vehicleId,fleet:[{vehicleId:'SYN-PEER'}]},
    roster:[{driverName:name,peerNameVerified:true,vehicleId:'SYN-PEER'}]});
  env.applyDriverLiveFleet(reply());
  env.headwayState={neighbours:{front:'SYN-PEER'}};
  return {env,pending,reply};
}
function empty(env){
  assert(!env.liveFleet.roster&&!env.liveFleet.lastCrossCheck&&!env.liveFleet.crossCheck);
  assert.equal(env.liveFleet.positions.length,0);
  assert.equal(Object.keys(env.headwayState).length,0);
}
test('silent refresh detects a vehicle-only change, before another fleet reply',async()=>{
  const {env,pending}=fixture();
  const updated=env.loadMySchedule(true);
  assert.equal(pending[0].body.action,'session');
  pending[0].resolve({ok:true,driver:{driverId:env.currentDriverId},schedule:{...env.lastSchedule,vehicle:{vehicleId:'SYN-B'}}});
  await updated;
  assert.equal(env.lastSchedule.vehicle.vehicleId,'SYN-B');
  empty(env);
});
test('a matching redraw retains data, a new scope invalidates all prior peers',()=>{
  for(const change of [c=>c.lastSchedule.dispatch.dispatchId='SYN-NEW',c=>c.lastSchedule.dispatch.seq++,
    c=>c.firstActiveTripIndex=()=>1,c=>c.currentRole='MANAGER',c=>c.authToken='SYN-NEW',
    c=>c.currentDriverId='SYN-OTHER',c=>delete c.liveFleet.requestScope,c=>c.lastSchedule.route='23']){
    const {env}=fixture();env.renderSchedule();
    assert.equal(env.liveFleet.roster[0].driverName,'가상이전');
    change(env);env.renderSchedule();empty(env);
  }
});
test('late reads, errors and position receipts cannot overwrite a replacement response',async()=>{
  for(const fail of [false,true]){
    const {env,pending,reply}=fixture(),old=reply();
    const prior=env.loadDriverLiveLocations();
    await env.loadDriverLiveLocations();
    assert.equal(pending.length,1,'one read per active assignment');
    const gps=env.maybeShareDriverLiveLocation({timestamp:Date.now(),coords:{}},{},{trip:1});
    env.lastSchedule.vehicle.vehicleId='SYN-B';env.renderSchedule();empty(env);
    const current=env.loadDriverLiveLocations();
    assert.equal(pending.length,3,'new assignment cannot join an older HTTP request');
    assert.deepEqual(pending[0].body,pending[2].body,'scope information remains local');
    pending[2].resolve(reply('가상신규'));await current;
    for(const request of pending.slice(0,2))fail?request.reject(Error('offline')):request.resolve(old);
    await Promise.all([prior,gps]);
    assert.equal(env.liveFleet.roster[0].driverName,'가상신규');
    assert.equal(env.liveFleet.error,'');
    env.stopDriverFleetTimer();empty(env);
  }
});
test('a named server reply must match the displayed assignment',()=>{
  for(const change of [r=>r.crossCheck.vehicleId='SYN-OTHER',r=>r.crossCheck.dispatchId='SYN-OTHER',
    r=>r.sequence++,r=>delete r.crossCheck,r=>delete r.crossCheck.dispatchId,r=>r.crossCheck.date='2099-01-07']){
    const {env,reply}=fixture(),result=reply();
    change(result);env.applyDriverLiveFleet(result);empty(env);
  }
});

test('late fleet read errors and old data cannot erase a newer successful upload',async()=>{
  for(const fail of [true,false]){
    const {env,pending,reply}=fixture(),prior=env.loadDriverLiveLocations(true);
    const gps=env.maybeShareDriverLiveLocation({timestamp:Date.now(),coords:{}},{},{trip:1});
    assert.equal(pending.length,2);
    pending[1].resolve(reply('합성현재'));await gps;
    if(fail)pending[0].reject(Error('offline'));else pending[0].resolve(reply('합성과거'));
    await prior;
    assert.equal(env.liveFleet.roster[0].driverName,'합성현재');
    assert.equal(env.liveFleet.error,'');
  }
});
test('a delayed upload error leaves the new read intact; a binding rejection clears the view',async()=>{
  for(const revoked of [true,false]){
    const {env,pending,reply}=fixture();
    const gps=env.maybeShareDriverLiveLocation({timestamp:Date.now(),coords:{}},{},{trip:1});
    const current=env.loadDriverLiveLocations(true);
    pending[1].resolve(reply('합성현재'));await current;
    env.stopDriverLocationTracking=env.updateLocationPanel=()=>{};
    if(revoked)pending[0].resolve({ok:false,error:'DISPATCH_MISMATCH'});else pending[0].reject(Error('offline'));
    await gps;
    if(revoked)empty(env);
    else {assert.equal(env.liveFleet.roster[0].driverName,'합성현재');assert.equal(env.liveFleet.error,'');}
  }
});
test('a slower provider snapshot in a new response cannot displace the latest fix',()=>{
  const {env,reply}=fixture();
  const newest=reply('합성현재'),old=reply('합성과거');
  newest.crossCheck.fetchedAt=Date.now()-2000;old.crossCheck.fetchedAt=Date.now()-18000;
  env.applyDriverLiveFleet(newest);env.applyDriverLiveFleet(old);
  assert.equal(env.liveFleet.crossCheck.fetchedAt,newest.crossCheck.fetchedAt);
  assert.equal(env.liveFleet.roster[0].driverName,'합성현재');
});

test('a later provider report is display-only and needs the same confirmed leg, vehicle and assignment',()=>{
  const cockpit=require('../driver-cockpit.js'),now=1800000000000;
  const path={pivotIndex:6,turnIndex:6,stops:Array.from({length:12},(_,i)=>({order:i+1,externalStopId:'ID'+i,name:'가상'+i}))};
  const scope={route:'5',date,vehicleId:'own',dispatchId:'active',ready:true,running:true,trip:1};
  const nav={retained:true,matchedIndex:2,timestamp:now-24000};
  const row={date,route:'5',vehicleId:'own',own:true,stateCd:1,source:'GYEONGGI_BUS_LOCATION_V2',
    positionBasis:'PROVIDER_STOP_REFERENCE',fetchedAt:now,matchedStopOrder:4};
  const fleet={date,route:'5',crossCheck:{...row,dispatchId:'active',stationSeq:4,stationId:'ID3',available:true,
    fleet:[row,{...row,vehicleId:'other',own:false,matchedStopOrder:5,crowded:2}]}};
  const view=cockpit.reception(path,fleet,nav,scope,now);
  assert.equal(view.ref.index,3);assert.equal(view.peers.length,1);
  assert.equal(view.peers[0].fresh,false);assert.equal(view.peers[0].crowded,null);
  for(const change of [f=>f.dispatchId='old',f=>f.vehicleId='other',f=>f.fleet.push({...row}),f=>f.stationId='ID8',
    f=>f.fetchedAt++,f=>f.status='DIFFERENT',f=>f.fleet[0].stateCd=3,
    f=>{f.stationId='ID7';f.stationSeq=f.fleet[0].matchedStopOrder=8;}]){
    const copy=JSON.parse(JSON.stringify(fleet));change(copy.crossCheck);
    assert.equal(cockpit.reception(path,copy,nav,scope,now).ref,null);
  }
  assert.equal(cockpit.reception(path,fleet,{},scope,now).ref,null);
  assert.equal(cockpit.reception(path,fleet,nav,scope,now+60001).ref,null);
  assert.equal(cockpit.reception(path,{},nav,scope,now+180001,view.history).peers.length,0);
  assert.equal(cockpit.reception(path,{},nav,{...scope,trip:2},now+100,view.history).peers.length,0);
});

test('a partial success keeps the missing side as history only, without refreshing its timestamp',()=>{
  const cockpit=require('../driver-cockpit.js'),now=1800000000000;
  const path={pivotIndex:8,turnIndex:8,stops:Array.from({length:12},(_,i)=>({order:i+1,name:'가상'+i}))};
  const scope={route:'5',date,vehicleId:'own',dispatchId:'active',ready:true,running:true,trip:1};
  const nav={configured:true,matchedIndex:4,timestamp:now};
  const report=(at,front=true)=>{
    const common={date,route:'5',source:'GYEONGGI_BUS_LOCATION_V2',fetchedAt:at};
    const row=(vehicleId,matchedStopOrder)=>({...common,vehicleId,matchedStopOrder,stateCd:1,own:vehicleId==='own',
      positionBasis:'PROVIDER_STOP_REFERENCE',crowded:3});
    return {date,route:'5',crossCheck:{...common,dispatchId:'active',vehicleId:'own',available:true,
      fleet:[row('own',5),row('behind',3),...(front?[row('ahead',7)]:[])]}};
  };
  const initial=cockpit.reception(path,report(now),nav,scope,now);
  const partial=report(now+30000,false);
  const held=cockpit.reception(path,partial,nav,scope,now+30000,initial.history);
  const front=v=>v.peers.find(p=>p.side==='front');
  assert.equal(front(held)?.historical,true);
  assert.equal(front(held).age,30);assert.equal(front(held).fresh,false);
  assert.equal(front(held).observedAt,now);
  for(const k of ['stopGap','driverName','driverBound','passengerCount','crowded'])assert.equal(front(held)[k],undefined);
  assert.equal(held.peers.find(p=>p.side==='rear').fresh,true);
  assert.equal(front(cockpit.reception(path,report(now+181000,false),nav,scope,now+181000,held.history)),undefined);
  assert.equal(front(cockpit.reception(path,report(now+50000),nav,scope,now+50000,held.history)).fresh,true);
  for(const change of [f=>f.positions=[{vehicleId:'ahead',running:false}],f=>f.crossCheck.dispatchId='other',
    f=>f.crossCheck.status='DIFFERENT',f=>f.crossCheck.fleet.push({...f.crossCheck.fleet[0],own:false,vehicleId:'ahead'})]){
    const f=report(now+30000,false);change(f);
    assert.equal(front(cockpit.reception(path,f,nav,scope,now+30000,initial.history)),undefined);
  }
  for(const overrides of [{paused:true},{trip:2},{turned:true},{vehicleId:'different'},{running:false}])
    assert.equal(front(cockpit.reception(path,partial,nav,{...scope,...overrides},now+30000,initial.history)),undefined);
  assert.equal(front(cockpit.reception(path,partial,{...nav,matchedIndex:6},scope,now+30000,initial.history)),undefined);
});
