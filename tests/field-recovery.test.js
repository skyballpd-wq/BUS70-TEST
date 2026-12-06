const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const gps=require('../driver-automation'),ui=require('../driver-cockpit'),gap=require('../driver-headway');
const date='2099-03-10',startTime='06:00',t=gps.moment(date,startTime),stops=Array.from({length:101},(_,i)=>({order:i+1,name:'S'+i,id:'s-'+i,direction:i<50?'up':'down',lat:37+i*.002,lng:127})),course={stops,turnIndex:50,pivotIndex:50};
const context={state:'출발 확인 중',trip:{trip:1,plannedFrontGapMinutes:8},log:{}};
function trace(extra={}){
 let state={seenStart:true,startVisitAt:t};
 function tick(seconds,fraction,identity=0,more={}){
 const now=t+seconds*1000,position={coords:{latitude:37+.002*fraction,longitude:127,accuracy:6,speed:9,heading:0},timestamp:now};
 const r=gps.step(state,{date,startTime,points:{start:{...stops[0],radiusM:60}},course,position,now,navigation:{configured:true,timestamp:now,fraction},vehicleIdentityAt:identity,...extra,...more});state=r.state;return r;}
 for(let i=0;i<=5;i++)assert.equal(tick(15+i*5,.7+i*.2).event,null);
 return tick;
}
test('later verified identity recovers measured fix past stop eight',()=>{
 const r=trace()(260,9,t+255000);assert.equal(r.event,'DEPART');assert.equal(r.position.timestamp,t+15000);
});
test('no scheduled backfill, no recovery after timeout or conflict',()=>{
 assert.equal(trace()(260,9).event,null);assert.equal(trace()(650,9,t+640000).event,null);
 const back=trace();back(100,0);assert.equal(back(260,9,t+255000).event,null);
 const tick=trace();assert.equal(tick(80,3,0,{vehicleReference:{status:'DIFFERENT'}}).event,null);
 assert.equal(tick(260,9,t+255000).event,null);
 assert.equal(trace()(260,9,t+255000,{navigation:{configured:true,fraction:9,timestamp:t+260000,returnConfirmed:true}}).event,null);
});
for(const fraction of [19.2,26.8])test('preview '+fraction+'% shows only same direction with no fabricated minutes',()=>{
 const i=Math.floor(fraction),now=t+1500000,nav={configured:true,matchedIndex:i,tripStopCount:101,trip:1,timestamp:now,path:course,fraction};
 assert(ui.peerPreview(context,nav,now));for(const v of [{retained:true},{timestamp:now-11000},{matchedIndex:0},{trip:2}])assert(!ui.peerPreview(context,{...nav,...v},now));
 const scope={route:'77',date,vehicleId:'own',running:true},ref={available:true,fetchedAt:now,fleet:[i+2,i-3,70].map(j=>({route:'77',date,vehicleId:'v'+j,source:'GYEONGGI_BUS_LOCATION_V2',positionBasis:'PROVIDER_STOP_REFERENCE',stateCd:2,matchedStopOrder:j+1,fetchedAt:now}))},fleet={route:'77',date,crossCheck:ref};
 const peers=ui.ringPeers(course,fleet,nav,scope,now);assert.deepEqual(peers.map(p=>p.stopGap),[2,3]);
 scope.running=false;const s=gap.observeFleet(gap.sample({},scope,nav,now),scope,nav,fleet,peers,now);
 const m=gap.model('front',context.trip,fleet,peers,s);assert.equal(m.observedGap,null);assert.match(m.actualLine,/2정류장/);assert.doesNotMatch(m.actualLine,/8분/);
 assert.equal(ui.ringPeers(course,{...fleet,date:'2099-03-09'},nav,{...scope,running:true},now).length,0);
});
test('diagnostics distinguish absence, auth, quota, matched and unmatched fleet',()=>{
 const msg=ref=>ui.peerStatus({crossCheck:ref},{configured:true},{running:false},[],t);
 assert.match(msg(null),/응답 대기/);assert.match(msg({error:'GBIS_HTTP_403'}),/인증/);assert.match(msg({error:'GBIS_HTTP_429'}),/제한/);assert.match(msg({available:false,fleet:[{}]}),/내 차 대조/);assert.match(msg({available:true,fetchedAt:t}),/수신/);
});
test('inline JS compiles and provisional display does not enable voice',()=>{
 const html=fs.readFileSync('index.html','utf8');for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);
 assert.match(html,/scope.running&&roadSafetySelected/);assert.match(html,/running:Boolean\(context.log.actualStart&&!context.log.actualEnd\)/);
});
test('missing cross-check permits recovery only after pending upload',()=>{
 const html=fs.readFileSync('index.html','utf8');let calls=0;
 const env={driverLiveRequestScope:()=>'a',liveFleet:{requestScope:'a',updatedAt:Date.now(),crossCheck:null},liveLocationRequestInFlight:true,loadDriverLiveLocations:()=>calls++};
 vm.runInNewContext(html.slice(html.indexOf('  function pollDriverLiveFleetIfNeeded()'),html.indexOf('  async function maybeShareDriverLiveLocation')),env);
 env.pollDriverLiveFleetIfNeeded();assert.equal(calls,0);env.liveLocationRequestInFlight=false;env.pollDriverLiveFleetIfNeeded();assert.equal(calls,1);
});
