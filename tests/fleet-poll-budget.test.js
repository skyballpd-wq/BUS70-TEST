const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),start=html.indexOf('  function pollDriverLiveFleetIfNeeded()'),end=html.indexOf('  async function maybeShareDriverLiveLocation',start);
let calls=0,now=20000,scope='A';
const c={Date:{now:()=>now},liveFleet:{updatedAt:15000,requestScope:'A',error:''},liveLocationRequestInFlight:false,driverLiveRequestScope:()=>scope,loadDriverLiveLocations:()=>calls++};
vm.createContext(c);vm.runInContext(html.slice(start,end),c);
c.pollDriverLiveFleetIfNeeded();assert.equal(calls,0,'fresh upload response replaces duplicate read');
now=31000;c.pollDriverLiveFleetIfNeeded();assert.equal(calls,1,'stationary/no upload still polls');
c.liveLocationRequestInFlight={};c.pollDriverLiveFleetIfNeeded();assert.equal(calls,1,'upload in flight does not double traffic');
c.liveLocationRequestInFlight=false;c.liveFleet.error='offline';c.pollDriverLiveFleetIfNeeded();assert.equal(calls,2,'failed upload resumes retrieval');
c.liveFleet.error='';c.liveFleet.updatedAt=now;scope='B';c.pollDriverLiveFleetIfNeeded();assert.equal(calls,3,'old assignment freshness cannot suppress new assignment read');
console.log('Fleet polling budget: fresh/save-in-flight deduplication; stale, failure and assignment recovery passed.');
scope='A';now=46000;c.liveFleet={startedAt:31000,updatedAt:38000,requestScope:'A',crossCheck:{available:true}};
c.pollDriverLiveFleetIfNeeded();assert.equal(calls,4,'seven seconds of latency should not skip the next poll');
c.liveLocationRequestInFlight={startedAt:32000};c.pollDriverLiveFleetIfNeeded();assert.equal(calls,4);
now=47000;c.pollDriverLiveFleetIfNeeded();assert.equal(calls,5,'one bounded read can recover a slow upload');

// Run the production timers and handlers against a synthetic clock, with no network.
const {test}=require('node:test');
function queueing(){
  const timers=new Map(),pending=[],starts=[];
  let stamp=1800000000000,id=0;
  const date='2099-01-08',run={trip:{trip:1},log:{actualStart:'08:01'}};
  const later=(fn,ms,interval=0)=>{timers.set(++id,{at:stamp+ms,fn,interval});return id;};
  const advance=ms=>{
    const end=stamp+ms;
    for(;;){
      const item=[...timers.entries()].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!item)break;
      const [key,task]=item;stamp=task.at;
      if(task.interval)task.at+=task.interval;else timers.delete(key);
      task.fn();
    }
    stamp=end;
  };
  class Clock extends Date {static now(){return stamp;}}
  const env=vm.createContext({Date:Clock,setTimeout:later,clearTimeout:n=>timers.delete(n),
    setInterval:(fn,ms)=>later(fn,ms,ms),clearInterval:n=>timers.delete(n),
    document:{hidden:false,getElementById:()=>({value:date})},navigator:{onLine:true},
    Bus70Cockpit:require('../driver-cockpit'),authToken:'synthetic',currentDriverId:'SYN',currentRole:'',
    locationTrackingActive:true,normalizedRoute:String,todayLocal:()=>date,
    firstActiveTripIndex:()=>0,driverLiveContext:()=>run,
    lastSchedule:{route:'5',trips:[run.trip],binding:{ready:true,dispatchId:'D',vehicleId:'V',sequence:1}},
    driverAssignmentBinding:data=>data.binding,hasNativeLocationBridge:()=>false,hasNumericValue:Number.isFinite,
    liveFleet:{},liveFleetTimer:0,liveFleetRequestInFlight:false,liveLocationRequestInFlight:false,
    updateDriverLiveDashboard(){},rememberDriverVehicleIdentity(){},
    apiPost:body=>new Promise((resolve,reject)=>{starts.push([stamp-1800000000000,body.operation]);pending.push({resolve,reject});})});
  vm.runInContext(html.slice(html.indexOf('  function clearDriverLiveFleet('),html.indexOf('  function matchingOpenIncidents(')),env);
  env.clearDriverLiveFleet('5',date);env.startDriverFleetTimer();
  const reply=crossCheck=>({ok:true,route:'5',date,sequence:1,crossCheck});
  const finish=async result=>{
    const p=pending.shift();
    if(result instanceof Error)p.reject(result);else p.resolve(reply(result));
    await new Promise(resolve=>setImmediate(resolve));
  };
  return {env,run,advance,starts,finish};
}
const refreshPending={error:'GBIS_REFRESH_PENDING',available:false};
test('a 20s timeout can recover at 23s without replaying GPS writes or duplicating a tick',async()=>{
  const {env,advance,starts,finish}=queueing();
  advance(20000);await finish(Object.assign(Error('slow'),{name:'AbortError'}));
  advance(2999);assert.equal(starts.length,1);advance(1);
  assert.deepEqual(starts,[[0,'driverLiveLocations'],[23000,'driverLiveLocations']]);
  await finish({available:true,fetchedAt:1800000023000});
  advance(14999);assert.equal(starts.length,2);advance(1);assert.equal(starts[2][0],38000);
  env.stopDriverFleetTimer();
});
test('pending read does not refresh observation age, and retries at most once per minute',async()=>{
  const {env,advance,starts,finish}=queueing();
  const at=1800000000000;
  await finish({available:true,fetchedAt:at});advance(15000);
  advance(1000);await finish({...refreshPending,retryAt:at+21000});
  assert.equal(env.liveFleet.crossCheck.fetchedAt,at);
  advance(4999);assert.equal(starts.length,2);advance(1);
  assert.equal(starts[2][0],21000);
  for(let i=0;i<3;i++){await finish(refreshPending);advance(15000);}
  await finish(refreshPending);
  assert.equal(env.liveFleet.crossCheck.error,'GBIS_REFRESH_PENDING');
  assert.deepEqual(starts.map(v=>v[0]),[0,15000,21000,36000,51000,66000]);
  env.stopDriverFleetTimer();
});
test('retry respects active trip, assignment, online state and service limitations',async()=>{
  for(const mutate of [(env,r)=>delete r.log.actualStart,(env,r)=>r.log.actualEnd='09:00',
    (env,r)=>r.trip.trip++,env=>env.authToken='different',env=>env.currentRole='MANAGER',
    env=>env.lastSchedule.binding.vehicleId='other',env=>env.lastSchedule.binding.dispatchId='replaced',
    env=>env.locationTrackingActive=false,env=>env.document.hidden=true,env=>env.navigator.onLine=false,
    env=>env.liveLocationRequestInFlight={startedAt:1800000000100},env=>env.stopDriverFleetTimer()]){
    const {env,run,advance,starts,finish}=queueing();
    await finish(new TypeError('offline'));mutate(env,run);advance(9000);
    assert.equal(starts.length,1);env.stopDriverFleetTimer();
  }
  for(const issue of [Error('HTTP 429'),Error('HTTP 403'),{error:'GBIS_HTTP_429'},{error:'GBIS_DAILY_LIMIT'},
    {...refreshPending,retryAt:1800000099000}]){
    const {env,advance,starts,finish}=queueing();
    await finish(issue);advance(9000);assert.equal(starts.length,1);env.stopDriverFleetTimer();
  }
});
test('newer successful position save cancels the pending retry without altering the regular cadence',async()=>{
  const {env,advance,starts,finish}=queueing();
  await finish(refreshPending);advance(2000);
  const saving=env.maybeShareDriverLiveLocation({timestamp:1800000002000,coords:{}},{},{trip:1});
  await finish({available:true,fetchedAt:1800000002000});await saving;
  advance(11000);assert.deepEqual(starts.map(v=>v[1]),['driverLiveLocations','driverLiveLocationSave']);
  env.stopDriverFleetTimer();
});

test('a busy shared refresh with a later retry deadline waits until that deadline',async()=>{
  const {env,advance,starts,finish}=queueing();
  advance(2000);await finish({...refreshPending,retryAt:1800000011000});
  advance(8999);assert.equal(starts.length,1);advance(1);
  assert.equal(starts[1][0],11000);
  env.stopDriverFleetTimer();
});
