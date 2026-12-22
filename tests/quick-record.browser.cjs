const fs=require('fs'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
(async()=>{
 const browser=await(process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
 try{for(const width of [320,360,412]){
  const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install({time:new Date('2099-01-08T10:10:00+09:00')});
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());if(u.origin!=='https://synthetic.test')return r.abort();
   const file=decodeURIComponent(u.pathname).slice(1)||'index.html';if(file.includes('..')||!fs.existsSync(file))return r.fulfill({status:404,body:''});
   return r.fulfill({contentType:file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'image/png',body:fs.readFileSync(file)});
  });
  await page.goto('https://synthetic.test/');
  await page.evaluate(()=>{
   authToken='SYNTHETIC';currentDriverId='TEST';currentRole='';
   window.recordRequests=[];apiPost=async body=>{if(body.operation==='driverRunLogSave'){recordRequests.push(JSON.parse(JSON.stringify(body)));return new Promise(resolve=>window.resolveRecord=resolve);}return {ok:false,message:'합성 응답'};};
   loadOperationData=async()=>{};resumeDriverLocationIfAllowed=()=>{};refreshCockpitWeather=()=>{};startDriverFleetTimer=()=>{};armDriverAlarms=()=>{};
   openDriverScreen({driverId:'TEST',name:'시험 기사',route:'5',status:'재직'},false,false,'',false);stopDriverLiveTimer();stopDriverFleetTimer();
   document.getElementById('workDate').value='2099-01-08';
   const trips=Array.from({length:7},(_,i)=>({trip:i+1,startTime:i<4?'04:00':i===4?'10:00':'18:00',turnTime:'11:00',endTime:'12:00',startPlace:'합성차고지',turnPlace:'합성회차지',endPlace:'합성차고지',plannedFrontGapMinutes:14}));
   lastSchedule={ok:true,type:'WORK',temporalState:'CURRENT',date:'2099-01-08',route:'5',trips,dispatch:{dispatchId:'TEST-D',seq:1,vehicleId:'TEST-V',scheduleVersion:'TEST-VERSION'},vehicle:{vehicleId:'TEST-V',displayNo:'시험00가0001'},driverContext:{assignmentRouteOverride:true,homeRoute:'70'},routeProfile:{stops:[]},runLogs:trips.slice(0,4).map(t=>({date:'2099-01-08',sequence:1,trip:t.trip,actualStart:'04:00',actualEnd:'06:00'}))};
   followCurrentTrip=true;activeTripIndex=4;locationTrackingActive=true;locationPermissionState='granted';nativeLocationEnabled=true;operationDataLoaded=true;
   lastDriverPosition={timestamp:Date.now(),coords:{latitude:37,longitude:127,accuracy:2,speed:0}};
   liveFleet={requestScope:driverLiveRequestScope(),route:'5',date:'2099-01-08',positions:[],crossCheck:{available:false,error:'GBIS_HTTP_429'}};
   routeNavigationState=()=>({waiting:true,configured:false});renderSchedule(false);
  });
  assert.deepEqual(errors,[]);
  const layout=await page.evaluate(()=>{
   const b=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height};};
   return {safety:[...document.querySelectorAll('#driverRoadSafety button')].map(n=>n.getBoundingClientRect().top),date:b('#driverLiveDate'),clock:b('#driverLiveClock'),head:[...document.querySelector('.cockpit-head').children].map(n=>n.getBoundingClientRect().top),gaps:b('#driverPlannedGaps'),ring:b('#driverTripProgressRing'),actions:b('.quick-run-actions'),box:b('#driverLiveDashboard')};
  });
  assert.equal(layout.safety[0],layout.safety[1],'safety and voice buttons share one row');
  assert(layout.date.bottom>layout.clock.top&&layout.clock.bottom>layout.date.top,'date and time share one row');
  assert(Math.abs(layout.head[0]-layout.head[1])<8,'route and current trip share one row');
  assert(layout.gaps.bottom<layout.ring.top+1,'planned gaps precede progress ring');
  assert(await page.locator('.quick-run-actions').evaluate(n=>n.getBoundingClientRect().top>=document.querySelector('.driver-live-primary').getBoundingClientRect().bottom),'manual record actions follow the live first screen');
  assert.equal(await page.locator('.cockpit-record-details').evaluate(n=>n.open),false);
  if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.locator('#driverLiveDashboard').screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/compact-cockpit-'+width+'.png'});}
  if(!await page.locator('.cockpit-record-details').evaluate(n=>n.open))await page.locator('.cockpit-record-details>summary').click();
  assert.equal(await page.locator('.quick-run-actions button').count(),3);
  assert.equal(await page.locator('.manual-run-tools').count(),0);
  assert.equal(await page.locator('#driverLiveClock').count(),1);
  assert.match(await page.locator('#driverLiveClock').innerText(),/10:10:00/);
  assert.match(await page.locator('#driverLiveDate').innerText(),/1월 8일/);
  assert.equal(await page.locator('#driverLiveDashboard .cockpit-phases').count(),1);
  assert.equal(await page.locator('.schedule-options').evaluate(n=>n.open),false);
  assert.equal(await page.locator('#driverCrossCheckStatus').isVisible(),false);
  assert.equal(await page.locator('#driverWeather').isVisible(),true);
  assert(await page.locator('[data-run-event="DEPART"]').isVisible());
  assert(await page.locator('[data-run-event="DEPART"]').isEnabled());
  assert(await page.locator('[data-run-event="TURN"]').isDisabled());
  assert(await page.locator('.quick-run-actions').evaluate(n=>!n.closest('details')),'direct buttons require no disclosure');
  assert(await page.locator('.quick-run-actions button').first().evaluate(n=>n.getBoundingClientRect().height>=44));
  // Two taps before the response still send exactly one manual event.
  await page.locator('[data-run-event="DEPART"]').evaluate(n=>{n.click();n.click();});
  assert.equal(await page.evaluate(()=>recordRequests.length),1);
  assert.equal(await page.evaluate(()=>recordRequests[0].source),'MANUAL');
  assert.equal(await page.locator('.quick-run-actions button:enabled').count(),0);
  await page.evaluate(()=>resolveRecord({ok:true,recordedAt:'2099-01-08T10:10:00+09:00',recordMode:'수동',status:'운행중',message:'출발 저장 완료'}));
  await page.waitForFunction(()=>!quickRunPending);
  if(!await page.locator('.cockpit-record-details').evaluate(n=>n.open))await page.locator('.cockpit-record-details>summary').click();
  assert(await page.locator('[data-run-event="DEPART"]').isDisabled());
  assert(await page.locator('[data-run-event="TURN"]').isEnabled());
  assert.match(await page.locator('#driverRecordFeedback').innerText(),/출발 저장 완료/);
  assert.match(await page.locator('#driverLiveDashboard .cockpit-phases').innerText(),/수동/);
  assert.match(await page.locator('#driverLiveDashboard .time-deviation.manual').getAttribute('title'),/실제 출발 지연으로 판단하지 않음/);
  assert(!/10분 지연/.test(await page.locator('#driverLiveDashboard').innerText()));
  assert.equal(await page.locator('.phase-actual').first().evaluate(n=>getComputedStyle(n).whiteSpace),'nowrap');
  assert(await page.locator('#driverLiveDashboard').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'card remains within narrow viewport');
  // Failed saves show feedback beside the buttons, without inventing an event.
  await page.locator('[data-run-event="TURN"]').click();
  await page.evaluate(()=>resolveRecord({ok:false,message:'합성 저장 실패'}));await page.waitForFunction(()=>!quickRunPending);
  assert.match(await page.locator('#driverRecordFeedback').innerText(),/합성 저장 실패/);
  assert.equal(await page.evaluate(()=>Boolean(runLogForTrip(lastSchedule,lastSchedule.trips[4]).actualTurn)),false);
  // Details retain diagnostics and secondary phases, not a second start/turn/end table.
  await page.locator('#driverRecordingSummary').click();
  assert(await page.locator('#driverCrossCheckStatus').isVisible());
  assert.match(await page.locator('#driverCrossCheckStatus').innerText(),/429/);
  assert(!/출발\s+10:00/.test(await page.locator('.selected-trip-tools').innerText()));
  await page.locator('.schedule-options>summary').click();
  await page.evaluate(()=>{
   document.getElementById('driverRecordFeedback').replaceChildren();
   lastSchedule.routeProfile.stops=Array.from({length:114},(_,i)=>({id:'SYN-STOP'+i,order:i+1,name:i===0||i===113?'합성차고지':i===57?'합성회차지':'합성정류장'+i,lat:37+i*.001,lng:127,origin:i===0,turnaround:i===57}));
   liveFleet.positions=[78,84,68,64].map((index,i)=>({route:'5',date:'2099-01-08',vehicleId:'SYN-PEER'+i,sequence:i+2,running:true,matchedStopOrder:index+1,recordedAt:new Date(Date.now()).toISOString(),accuracyM:5}));
   routeNavigationState=()=>({trip:5,configured:true,matchedIndex:48,tripProgressPercent:42.5,tripPassedStops:49,tripStopCount:114,previousStop:'가상중앙공원.도서관',nextStop:'가상행정복지센터.대학병원',direction:'회차 방면',path:{stops:[]}});
   lastDriverPosition={timestamp:Date.now(),coords:{latitude:37,longitude:127,accuracy:2,speed:24/3.6}};updateDriverLiveDashboard();
  });
  assert.equal(await page.locator('#driverTripProgressRing .route-tick').count(),114);
  assert.equal(await page.locator('#driverTripProgressRing').getAttribute('aria-valuenow'),'42.5');
  const arrowBefore=await page.locator('#driverTripProgressRing .route-arrow').getAttribute('style');
  const clockBefore=await page.locator('#driverLiveClock').innerText();
  await page.clock.fastForward('00:00:05');
  await page.evaluate(()=>{
   const previous=routeNavigationState;routeNavigationState=(...args)=>({...previous(...args),tripProgressPercent:63,tripPassedStops:72,matchedIndex:71});
   cockpitWeather={available:true,temperature:0,condition:'눈',provider:'기상청',observedAt:'2099-01-08T10:00:00+09:00'};
   updateDriverLiveDashboard();
  });
  assert.equal(await page.locator('#driverTripProgressRing').getAttribute('aria-valuenow'),'63','position updates increase live progress');
  assert.notEqual(await page.locator('#driverTripProgressRing .route-arrow').getAttribute('style'),arrowBefore);
  const clockAfter=await page.locator('#driverLiveClock').innerText(),seconds=text=>text.split(':').reduce((total,value)=>total*60+Number(value),0);
  assert(seconds(clockAfter)-seconds(clockBefore)>=5,'live clock advances with elapsed time across browser speeds');
  assert.match(await page.locator('#driverWeather').innerText(),/0.0°C/);
  assert.equal(await page.locator('#driverWeather .weather-snow').count(),1); assert.match(await page.locator('#driverWeather').innerText(),/눈/);
  assert.equal(await page.locator('#driverWeatherTime').isVisible(),false,'observation explanation is not visible');
  assert.match(await page.locator('#driverWeather').getAttribute('title'),/10:00 관측/);
  assert.equal(await page.locator('.cockpit-gaps').count(),1,'planned minute gaps appear separately from stop-position ring');
  assert.match(await page.locator('#driverPlannedGaps .front .headway-planned').innerText(),/14분/);
  assert.match(await page.locator('#driverPlannedGaps .rear .headway-planned').innerText(),/—분/);
  assert.match(await page.locator('#driverNavNext').innerText(),/가상행정복지센터/);
  assert.equal(await page.locator('#driverTripProgressRing .route-peer.front').count(),2);
  assert.equal(await page.locator('#driverTripProgressRing .route-peer.rear').count(),2);
  assert.doesNotMatch(await page.locator('#driverRingPeers').innerText(),/분|초|대기/);
  assert.equal(await page.locator('#driverRingPeers').evaluate(n=>n.previousElementSibling.className),'driver-live-orbit','compact legend follows the ring stage');
  assert(await page.locator('.orbit-stops').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.locator('#scheduleResult').screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/quick-record-'+width+'.png'});}
  await page.evaluate(()=>{liveFleet.positions[0].running=false;updateDriverLiveDashboard();});
  assert.equal(await page.locator('#driverTripProgressRing .route-peer').count(),3,'completed peer disappears from the full app ring');
  await page.evaluate(()=>selectDriverTrip(5));
  assert.equal(await page.locator('.quick-run-actions').count(),0,'future selection has no record buttons');
  for(const selector of ['#driverLiveClock','#driverLiveDate','#driverWeather','#driverTripProgressRing'])assert.equal(await page.locator(selector).isVisible(),false,'future trip hides '+selector);
  await page.evaluate(()=>selectDriverTrip(0));
  assert.equal(await page.locator('.quick-run-actions').count(),0,'completed selection has no record buttons');
  assert.equal(await page.locator('#driverTripProgressRing').isVisible(),false,'completed result does not repeat completion in a ring');
  assert.equal(await page.locator('.orbit-stops').isVisible(),false);
  assert.equal(await page.locator('.cockpit-target').isVisible(),false);
  assert.equal(await page.locator('.cockpit-gaps').isVisible(),false,'unsaved historical gaps do not occupy the result card');
  for(const selector of ['#driverLiveClock','#driverLiveDate','#driverWeather'])assert.equal(await page.locator(selector).isVisible(),false,'completed trip hides '+selector);
  await page.evaluate(()=>selectDriverTrip(4));
  for(const selector of ['#driverLiveClock','#driverLiveDate','#driverWeather','#driverTripProgressRing'])assert.equal(await page.locator(selector).isVisible(),true,'returning to current trip restores '+selector);
  assert.equal(await page.locator('#driverTripProgressRing').getAttribute('aria-valuenow'),'63');
  // A future service date must stay isolated even when its trip is unfinished.
  await page.evaluate(()=>{lastSchedule.temporalState='FUTURE';lastSchedule.date='2099-01-09';document.getElementById('workDate').value='2099-01-09';renderSchedule(false);});
  assert.equal(await page.locator('#driverLiveDashboard').count(),1,'future date renders its own schedule');
  for(const selector of ['#driverLiveClock','#driverLiveDate','#driverWeather','#driverTripProgressRing'])assert.equal(await page.locator(selector).isVisible(),false,'future date hides '+selector);
  await page.evaluate(()=>{
   lastSchedule.temporalState='PAST';lastSchedule.date='2099-01-07';document.getElementById('workDate').value='2099-01-07';
   lastSchedule.trips[0].startTime='07:00';lastSchedule.trips[0].turnTime='08:30';lastSchedule.trips[0].endTime='10:00';
   Object.assign(lastSchedule.runLogs[0],{date:'2099-01-07',actualStart:'2099-01-07 07:00:10',actualTurn:'2099-01-07 08:19:35',actualEnd:'2099-01-07 09:50:46',startRecordMode:'GPS 자동',turnRecordMode:'GPS 자동',endRecordMode:'GPS 자동'});
   cockpitWeather={available:true,temperature:0,condition:'눈',provider:'기상청',observedAt:'2099-01-08T10:00:00+09:00'};
   selectDriverTrip(0);
  });
  for(const selector of ['#driverLiveClock','#driverLiveDate','#driverWeather','#driverWeatherTime','#driverTripProgressRing'])assert.equal(await page.locator(selector).isVisible(),false,'historical date hides '+selector);
  if(!await page.locator('.cockpit-record-details').evaluate(n=>n.open))await page.locator('.cockpit-record-details>summary').click();
  assert.equal(await page.locator('#driverLiveDashboard .phase-actual').first().innerText(),'07:00:10');
  assert.match(await page.locator('#driverLiveDashboard .time-deviation').first().innerText(),/\+0:10\s*늦음/);
  assert.equal((await page.locator('#driverLiveDashboard').innerText()).match(/운행 완료/g)?.length,1);
  for(const scale of [1,1.5]){
   await page.evaluate(scale=>document.getElementById('scheduleResult').style.zoom=String(scale),scale);
   assert(await page.locator('.orbit-cockpit').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'result card fits at font/layout enlargement '+scale);
   for(const cell of await page.locator('#driverLiveDashboard .phase-actual, #driverLiveDashboard .time-deviation').all()){
    const metrics=await cell.evaluate(n=>({text:n.innerText,width:n.clientWidth,scroll:n.scrollWidth,cell:n.className}));
    if(metrics.scroll>metrics.width+1&&process.env.CONTACT_LAYOUT_OUTPUT)await page.locator('#scheduleResult').screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/record-overflow-'+width+'-'+scale+'.png'});
    assert(metrics.scroll<=metrics.width+1,'time cells do not clip '+width+' scale '+scale+' '+JSON.stringify(metrics));
   }
  }
  await page.evaluate(()=>document.getElementById('scheduleResult').style.zoom='1');
  if(process.env.CONTACT_LAYOUT_OUTPUT)await page.locator('#scheduleResult').screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/trip-result-'+width+'.png'});
  await page.evaluate(()=>{cockpitWeather.observedAt='2099-01-07T10:00:00+09:00';updateDriverLiveDashboard();});
  assert(!/0\.0°C/.test(await page.locator('#driverWeather').textContent()),'old temperature is never presented as current');
  assert.deepEqual(errors,[]);await page.close();
 }console.log('Full app 320/360/412px: direct recording, duplicate tap, provenance, save failure, details and selected-trip isolation passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
