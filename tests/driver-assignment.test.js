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
    hasNativeLocationBridge:()=>false,locationTrackingActive:false,normalizedRoute:String,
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
