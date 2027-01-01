const fs=require('fs'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
for (const suite of ['./departure-order.test.js','./driver-fleet.test.js','./driver-speech-boost.browser.cjs','./driver-recording-state.browser.cjs','./field-hub.browser.cjs']) {
  require('node:child_process').execFileSync(process.execPath,[require.resolve(suite)],{stdio:'inherit'});
}
(async()=>{
 const browser=await(process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
 try{for(const [width,height] of [[320,568],[360,640],[390,664],[412,780],[432,900],[844,390],[1008,392],[1366,900]]){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'}),errors=[];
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
   apiPost=async()=>({ok:false,message:'합성 응답'});loadOperationData=async()=>{};resumeDriverLocationIfAllowed=()=>{};refreshCockpitWeather=()=>{};startDriverFleetTimer=()=>{};armDriverAlarms=()=>{};
   openDriverScreen({driverId:'TEST',name:'시험 기사',route:'5',status:'재직'},false,false,'',false);stopDriverLiveTimer();stopDriverFleetTimer();
   document.getElementById('workDate').value='2099-01-08';
   const stops=Array.from({length:61},(_,i)=>({id:'S'+i,order:i+1,name:i===0||i===60?'고강공영차고지':i===30?'삼정종합사회복지회관':i===32?'부천테크노파크3단지300동앞':'시험정류장'+i,lat:37+i*.001,lng:127,origin:i===0,turnaround:i===32,direction:i<=32?'OUTBOUND':'RETURN'}));
   const trip={frontSequence:2,rearSequence:3,trip:1,startTime:'10:00',turnTime:'11:00',endTime:'12:00',startPlace:'고강공영차고지',turnPlace:'삼정종합사회복지회관',endPlace:'고강공영차고지',plannedFrontGapMinutes:7,plannedRearGapMinutes:9};
   lastSchedule={ok:true,type:'WORK',temporalState:'CURRENT',date:'2099-01-08',route:'5',trips:[trip,{...trip,trip:2,startTime:'13:00',turnTime:'14:00',endTime:'15:00'}],dispatch:{status:'확정',dispatchId:'TEST-D',seq:1,vehicleId:'TEST-V',scheduleVersion:'TEST-VERSION'},vehicle:{vehicleId:'TEST-V',displayNo:'시험00가0001'},routeProfile:{stops},runLogs:[{date:'2099-01-08',sequence:1,trip:1,actualStart:'10:00:00'}]};
   followCurrentTrip=true;activeTripIndex=0;locationTrackingActive=true;locationPermissionState='granted';nativeLocationEnabled=true;operationDataLoaded=true;
   lastDriverPosition={timestamp:Date.now(),coords:{latitude:37.010,longitude:127,accuracy:2,speed:7}};
   cockpitWeather={available:true,temperature:12.3,condition:'맑음',windMps:2.1,observedAt:new Date(Date.now()).toISOString()};
   const stopsByPeer=[7,9,12,15],route='5',date='2099-01-08';
   const peer=(sequence,index,vehicleNo,driverName,peerSide,peerRank)=>({
    sequence,vehicleId:'TEST-PEER-'+index,vehicleNo,driverName,peerSide,peerRank,
    peerNameVerified:true,peerNameUntil:Date.now()+45000,peerStopOrder:stopsByPeer[index]+1
   });
   liveFleet={requestScope:driverLiveRequestScope(),route,date,roster:[
    peer(2,2,'시험00가9002','시험앞기사','front',1),peer(3,1,'시험00가9003','시험뒷기사','rear',1),
    peer(4,3,'시험00가9004','가상후속','front',2),peer(5,0,'시험00가9001','가상뒤둘','rear',2)
   ],positions:stopsByPeer.map((i,n)=>({route,date,vehicleId:'TEST-PEER-'+n,running:true,matchedStopOrder:i+1,
      recordedAt:new Date(Date.now()).toISOString(),accuracyM:3})),
    crossCheck:{available:true,dispatchId:'TEST-D',vehicleId:'TEST-V',date,
     fleet:stopsByPeer.map((i,n)=>({source:'GYEONGGI_BUS_LOCATION_V2',positionBasis:'PROVIDER_STOP_REFERENCE',
      vehicleId:'TEST-PEER-'+n,route,date,matchedStopOrder:i+1,stateCd:1,crowded:n+1,fetchedAt:Date.now()}))}
   };
   window.matchSyntheticPosition=routeNavigationState;
   routeNavigationState=()=>({configured:true,trip:1,timestamp:Date.now(),matchedIndex:10,tripPassedStops:11,tripStopCount:61,tripProgressPercent:18,previousStop:'성곡중학교.장애인종합복지관',nextStop:'수주도서관.고강선사유적공원',direction:'회차 방면',path:Bus70Automation.course(trip,stops)});
   renderSchedule(false);window.scrollTo(0,0);
  });
  const check=async(label)=>{
   // Layout is driven by ResizeObserver after a render or text-size change.
   await page.evaluate(()=>new Promise(resolve=>{let frames=8;const settle=()=>--frames?requestAnimationFrame(settle):resolve();requestAnimationFrame(settle);}));
   const rects=await page.evaluate(()=>{
    const rect=n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height};};
    const primary=document.querySelector('.driver-live-primary');
    return {viewport:{width:innerWidth,height:innerHeight},ring:rect(document.getElementById('driverTripProgressRing')),primary:rect(primary),essential:[...primary.children].filter(n=>!n.hidden&&getComputedStyle(n).display!=='none').map(n=>({id:n.id||n.className,...rect(n)})),secondary:rect(document.querySelector('.driver-live-secondary')),scrollWidth:document.documentElement.scrollWidth};
   });
   if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/first-screen-'+label.replace(/[^a-z0-9-]/gi,'-')+'.png'});}
   assert(rects.primary.top>=0&&rects.primary.top<=1,label+' starts at the visible top: '+JSON.stringify(rects));
   assert(rects.primary.bottom<=height+1,label+' fits the actual viewport: '+JSON.stringify(rects));
   assert(Math.abs(rects.ring.width/rects.ring.height-(width>=560&&height<=520?1.25:1))<.01,label+' responsive circle/ellipse ratio');
   const minimumRing=width<=350&&height<=600?135:165;
   assert(rects.ring.width>=minimumRing&&rects.ring.height>=minimumRing&&rects.ring.bottom<=height+1,label+' ring remains visible: '+JSON.stringify(rects.ring));
   for(const r of rects.essential){assert(r.bottom<=height+1&&r.top>=-1,label+' essential stays visible: '+JSON.stringify(r));assert(r.left>=-1&&r.right<=width+1,label+' no horizontal overflow: '+JSON.stringify(r));}
   assert(rects.secondary.top>=height-1,label+' secondary work starts below the first screen');
   assert(rects.scrollWidth<=width+1,label+' no page horizontal scroll');
   const glyphSeparation=await page.evaluate(()=>{
    const boxes=node=>{const result=[],walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);while(walker.nextNode()){if(!walker.currentNode.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(walker.currentNode);result.push(...range.getClientRects());}return result;};
    const turn=document.querySelector('#driverRingPoints>.orbit-point.turn'),legend=document.getElementById('driverRingPeers');
    if(!turn||!legend)return true;
    return Math.max(...boxes(turn).map(r=>r.bottom))<=Math.min(...boxes(legend).map(r=>r.top))+1;
   });
   assert(glyphSeparation,label+' turnaround text does not paint over the vehicle legend');
   const points=await page.evaluate(()=>{
    const svg=document.querySelector('#driverTripProgressRing svg');
    // Check painted ticks/markers, including stroke width. The SVG canvas has
    // empty margins and WebKit's bounding box may include overflow descendants.
    const marks=[...svg.querySelectorAll('.route-tick,.route-peer,.route-own,.route-arrow path,.route-group ellipse,.route-group rect')].map(n=>{
     const r=n.getBoundingClientRect(),m=n.getScreenCTM(),style=getComputedStyle(n),pad=style.stroke==='none'?0:parseFloat(style.strokeWidth)*Math.hypot(m.c,m.d)/2;
     return {top:r.top-pad,bottom:r.bottom+pad,visible:r.width>0||r.height>0};
    }).filter(r=>r.visible);
    const paint={top:Math.min(...marks.map(r=>r.top)),bottom:Math.max(...marks.map(r=>r.bottom))};
    return [...document.querySelectorAll('#driverRingPoints>.orbit-point')].map(n=>{
     const r=n.getBoundingClientRect();const children=[...n.children].filter(c=>!c.hidden).map(c=>({c,b:c.getBoundingClientRect()}));
     const childrenFit=children.every(({c,b},i)=>b.left>=r.left-1&&b.right<=r.right+1&&c.scrollWidth<=c.clientWidth+1&&children.slice(i+1).every(({b:q})=>Math.min(b.right,q.right)-Math.max(b.left,q.left)<=1||Math.min(b.bottom,q.bottom)-Math.max(b.top,q.top)<=1));
     return {outside:n.classList.contains('depot')?r.bottom<=paint.top:r.top>=paint.bottom,childrenFit,point:{top:r.top,bottom:r.bottom},paint};
    });
   });
   assert.equal(points.length,2);
   assert(points.every(p=>p.outside&&p.childrenFit),label+' endpoint names/times stay outside all ticks and do not overlap each other: '+JSON.stringify(points));
  };

  const contained=async(label)=>{
   await page.evaluate(()=>new Promise(resolve=>{let frames=8;const settle=()=>--frames?requestAnimationFrame(settle):resolve();requestAnimationFrame(settle);}));
   const result=await page.evaluate(()=>{
    const primary=document.querySelector('.driver-live-primary'),bounds=primary.getBoundingClientRect(),secondary=document.querySelector('.driver-live-secondary').getBoundingClientRect();
    const nodes=[...primary.children].filter(n=>!n.hidden&&getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden').map(n=>({id:n.id||n.className,r:n.getBoundingClientRect()}));
    const outside=nodes.filter(({r})=>r.top<bounds.top-1||r.bottom>bounds.bottom+1||r.left<bounds.left-1||r.right>bounds.right+1).map(n=>n.id);
    const overlaps=[];for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=nodes[i],b=nodes[j];if(Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left)>1&&Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top)>1)overlaps.push([a.id,b.id]);}
    const ring=document.getElementById('driverTripProgressRing').getBoundingClientRect(),center=document.querySelector('.orbit-center'),walker=document.createTreeWalker(center,NodeFilter.SHOW_TEXT),textOutside=[];
    while(walker.nextNode()){const node=walker.currentNode;if(!node.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(node);for(const r of range.getClientRects())if([[r.left,r.top],[r.left,r.bottom],[r.right,r.top],[r.right,r.bottom]].some(([x,y])=>Math.hypot((x-ring.left-ring.width/2)/ring.width,(y-ring.top-ring.height/2)/ring.height)>45.5/120))textOutside.push({text:node.textContent,x:r.left,y:r.top,width:r.width,height:r.height,font:getComputedStyle(node.parentElement).fontSize});}
    return {outside,overlaps,textOutside,geometry:{primary:{height:bounds.height,top:bounds.top},style:primary.style.cssText,nodes:nodes.map(({id,r})=>({id,top:r.top,height:r.height})),ring:{top:ring.top,left:ring.left,width:ring.width,height:ring.height}},secondaryClear:secondary.top>=bounds.bottom-1,horizontal:document.documentElement.scrollWidth<=innerWidth+1};
   });
   if(process.env.CONTACT_LAYOUT_OUTPUT)await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/bounds-'+label.replace(/[^a-z0-9-]/gi,'-')+'.png'});
   assert.deepEqual(result.outside,[],label+' child overflow '+JSON.stringify(result.geometry));assert.deepEqual(result.overlaps,[],label+' live elements overlap');assert.deepEqual(result.textOutside,[],label+' text touches station ticks '+JSON.stringify(result.geometry));assert(result.secondaryClear&&result.horizontal,label+' secondary/page overflow');
  };
  assert.match(await page.locator('[data-phase=start] .k1-layer').innerText(),/실제 10:00:00/);
  assert.match(await page.locator('[data-phase=end] .k1-layer').innerText(),/회차 후 예상/);
  if(width===360){
   const observed=await page.evaluate(()=>{
    const saved=lastSchedule.runLogs;
    try{
     lastSchedule.runLogs=[{...saved[0],route:lastSchedule.route,dispatchId:lastSchedule.dispatch.dispatchId,
       vehicleId:lastSchedule.vehicle.vehicleId,startRecordMode:'GPS 자동',startLatitude:37.003,startLongitude:127,startAccuracyM:4}];
     renderSchedule(false);
     return [document.querySelector('#driverTripTimes [data-phase=start] .k1-layer').textContent,
       document.querySelector('.cockpit-record-details').textContent,lastSchedule.runLogs[0].actualStart];
    }finally{lastSchedule.runLogs=saved;renderSchedule(false);}
   });
   assert.match(observed[0],/관측 10:00:00/);
   assert.match(observed[1],/직선 약 334m/);
   assert.equal(observed[2],'10:00:00');
   assert.match(await page.locator('[data-phase=start] .k1-layer').innerText(),/실제 10:00:00/);
  }
  // Change just the vehicle, then just the dispatch on the same route and day.
  // Do not run the next successful poll until the immediate and late states have been captured.
  const initialNames=['시험앞기사','시험뒷기사','가상후속','가상뒤둘'];
  const replacementNames=['가상앞차','가상뒷차','가상앞둘','가상둘째'];
  for(const vehicleChange of [true,false]){
   const oldNames=vehicleChange?initialNames:replacementNames,newNames=vehicleChange?replacementNames:initialNames;
   const report=await page.evaluate(async({vehicleChange,newNames})=>{
    const snapshot=()=>document.getElementById('driverPlannedGaps').innerHTML;
    const before=snapshot(),originalPost=apiPost;
    const {date,route,positions,crossCheck,roster}=JSON.parse(JSON.stringify(liveFleet));
    const oldReply={ok:true,date,route,sequence:1,positions,crossCheck,roster};
    try{
     let release;
     apiPost=b=>b.operation==='driverLiveLocations'?new Promise(resolve=>{release=resolve;}):originalPost(b);
     const pending=loadDriverLiveLocations();
     if(!release)throw Error('Expected an in-flight fleet request for the original assignment');
     const dispatch={...lastSchedule.dispatch},vehicle={...lastSchedule.vehicle};
     if(vehicleChange){
      dispatch.vehicleId=vehicle.vehicleId='TEST-REPLACEMENT';vehicle.displayNo='시험00가0009';
     }else dispatch.dispatchId='TEST-NEW-DISPATCH';
     lastSchedule={...lastSchedule,dispatch,vehicle};
     renderSchedule(false);
     const immediate=snapshot();
     release(oldReply);await pending;
     const late=snapshot();
     const freshReply={...oldReply,crossCheck:{...crossCheck,dispatchId:dispatch.dispatchId,vehicleId:vehicle.vehicleId},
      roster:roster.map((row,i)=>({...row,driverName:newNames[i],peerNameUntil:Date.now()+45000}))};
     apiPost=async b=>b.operation==='driverLiveLocations'?freshReply:originalPost(b);
     await loadDriverLiveLocations();
     return {before,immediate,late,fresh:snapshot()};
    }finally{apiPost=originalPost;}
   },{vehicleChange,newNames});
   const label=(vehicleChange?'vehicle':'dispatch')+' '+width+'x'+height;
   for(const name of oldNames){
    assert(report.before.includes(name),label+' starts with verified names');
    for(const state of ['immediate','late','fresh'])assert(!report[state].includes(name),label+' old name in '+state);
   }
   for(const state of ['immediate','late'])assert.match(report[state],/기사 미확인/,label+' waits for a matching poll');
   const rendered=await page.locator('#driverPlannedGaps').innerText();
   for(const name of newNames)assert(rendered.includes(name),label+' displays freshly matched names');
  }
  // Every driver card keeps a visible five-person row. Only a measured
  // head count may have data-fill, including a positively measured zero.
  const checkPeople=async(front,rear)=>{
   const rows=await page.locator('#driverPlannedGaps .headway-crowding').evaluateAll(nodes=>nodes.map(n=>{
    const box=n.closest('.headway-card').getBoundingClientRect(),icons=[...n.querySelectorAll('.bus70-people>svg')];
    const inside=element=>{
     const r=element.getBoundingClientRect(),style=getComputedStyle(element);
     return r.width>0&&r.height>0&&r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1&&
      style.visibility==='visible'&&Number(style.opacity)>0;
    };
    const measured=n.dataset.kind==='count',graded=n.dataset.kind==='grade';
    const lit=graded?[0,1,2,4,5][Number(n.dataset.grade)]:0;
    const ink=getComputedStyle(n).color;
    return [n.dataset.kind,icons.length,inside(n)&&n.scrollWidth<=n.clientWidth+1&&icons.every(inside),
     icons.every((i,j)=>measured?i.hasAttribute('data-fill'):i.closest('.bus70-unmeasured')!==null&&
      !i.hasAttribute('data-fill')&&i.children.length===1&&(j<lit?
       getComputedStyle(i.firstElementChild).fill===ink:
       i.firstElementChild.getAttribute('fill')==='none'&&i.firstElementChild.hasAttribute('stroke')))];
   }));
   assert.deepEqual(rows,[[front,5,true,true],[rear,5,true,true]],'passenger rows '+width+'x'+height);
  };
  await checkPeople('grade','grade');
  // Rendering the rest of this route must not cause an application request.
  const overview=await page.evaluate(()=>{
   const original=liveFleet,post=apiPost,clock=Date.now,at=clock(),calls=[];
   const ref=original.crossCheck,anchor=ref.fleet[0];
   const extra=[17,22,28,37,40,43,47,47,53,58].map((matchedStopOrder,i)=>({...anchor,matchedStopOrder,
    fetchedAt:at,vehicleId:'EXTRA-'+i,vehicleNo:'IGNORE',driverName:'비공개시험'}));
   const names=document.getElementById('driverPlannedGaps').innerText;
   try{
    apiPost=async b=>{calls.push(b.operation);return {ok:false};};
    Date.now=()=>at;
    liveFleet={...original,crossCheck:{...ref,route:original.route,source:anchor.source,fetchedAt:at,
     fleet:[...ref.fleet.map(p=>({...p,fetchedAt:at})),...extra]}};
    updateDriverLiveDashboard();updateDriverLiveDashboard();
    const shown=[...document.querySelectorAll('.route-other')];
    const result={calls,extras:shown.length,stacks:shown.filter(n=>n.dataset.count==='2').length,
     primary:document.querySelectorAll('.route-nearest').length,secondary:document.querySelectorAll('.route-second').length,
     anonymous:shown.every(n=>!/EXTRA|IGNORE|비공개시험/.test(n.outerHTML)),
     legend:document.getElementById('driverRingPeers').innerText,same:names===document.getElementById('driverPlannedGaps').innerText};
    Date.now=()=>at+61000;updateDriverLiveDashboard();
    result.expired=document.querySelectorAll('.route-other').length;
    return result;
   }finally{Date.now=clock;apiPost=post;liveFleet=original;headwayState={};updateDriverLiveDashboard();}
  });
  assert.equal(overview.extras,9);assert.equal(overview.stacks,1);
  assert.equal(overview.primary,2);assert.equal(overview.secondary,2);
  assert(overview.anonymous&&overview.same);assert.equal(overview.expired,0);
  assert.match(overview.legend,/앞 2대[\s\S]*뒤 2대[\s\S]*기타 10대/);
  assert.deepEqual(overview.calls,[]);
  // Replay the real matcher after a confirmed departure. No synthetic API request,
  // clock tick or scheduled time may change the trip log during a GPS interruption.
  if([320,360,844,1366].includes(width)){
   const replay=await page.evaluateHandle(()=>{
    const original=routeNavigationState,position=lastDriverPosition,clock=Date.now,at=clock(),fleet=liveFleet;
    const logs=JSON.stringify(lastSchedule.runLogs);
    routeNavigationState=window.matchSyntheticPosition;
    lastDriverPosition={...position,timestamp:at};
    updateDriverLiveDashboard();
    const progress=document.getElementById('driverTripProgressRing').getAttribute('aria-valuenow');
    const paint=seconds=>{Date.now=()=>at+seconds*1000;updateDriverLiveDashboard();};
    paint(11);
    return {progress,expire(){paint(181);},resume(){
     const now=at+185000;
     lastDriverPosition={...position,timestamp:now};
     liveFleet={...fleet,updatedAt:now,positions:fleet.positions.map(p=>({...p,recordedAt:new Date(now).toISOString()})),
      crossCheck:{...fleet.crossCheck,fetchedAt:now,fleet:fleet.crossCheck.fleet.map(p=>({...p,fetchedAt:now}))}};
     paint(185);
     const recovered=Boolean(currentNavigation.configured&&!currentNavigation.retained);
     const markers=document.querySelectorAll('.route-peer:not(.stale)').length;
     Date.now=clock;routeNavigationState=original;lastDriverPosition=position;liveFleet=fleet;
     navigationMemory.clear();headwayState={};updateDriverLiveDashboard();
     return {recovered,markers,unchanged:logs===JSON.stringify(lastSchedule.runLogs)};
    }};
   });
   assert.equal(await page.locator('.route-peer.stale').count(),4,'retain the four last positions as history while awaiting GPS');
   assert.equal(await page.locator('#driverTripProgressRing').getAttribute('aria-valuenow'),await replay.evaluate(r=>r.progress));
   assert.match(await page.locator('.driver-live-primary').innerText(),/마지막|이전 위치|최근 위치/);
   assert.doesNotMatch(await page.locator('#driverPlannedGaps').innerHTML(),/시험앞기사|시험뒷기사|가상후속|가상뒤둘/);
   assert.equal(await page.locator('.stop-number,.passenger-meter').count(),0,'no live distance or count from history');
   await checkPeople('stale','stale');
   await contained('gps-held '+width+'x'+height);
   await replay.evaluate(r=>r.expire());
   assert.equal(await page.locator('.route-peer').count(),0,'the last positions expire even during a long outage');
   assert.deepEqual(await replay.evaluate(r=>r.resume()),{recovered:true,markers:4,unchanged:true});
   await replay.dispose();
   assert.equal(await page.locator('.route-peer:not(.stale)').count(),4,'fresh peers return after recovery');
   await checkPeople('grade','grade');
  }
  if(width===1366){
   assert(await page.locator('#driverPlannedGaps').isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const names=page.locator('#driverPlannedGaps .headway-driver,#driverPlannedGaps .headway-peer2');
   assert.equal(await names.count(),4);
   assert(await names.evaluateAll(nodes=>nodes.every(n=>{
    const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&n.scrollWidth<=n.clientWidth+1;
   })),'all four matched names fit the desktop view');
   if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/driver-desktop-reassigned.png'});}
   assert.deepEqual(errors,[]);await page.close();continue;
  }
  await check('running '+width+'x'+height);
  await contained('running '+width+'x'+height);
  assert.equal(await page.locator('.orbit-point.depot strong').innerText(),'고강차고지');
  assert.equal(await page.locator('.orbit-point.turn strong').innerText(),'삼정복지회관');
  assert.equal(await page.locator('.orbit-point.turn strong').getAttribute('aria-label'),'삼정종합사회복지회관');
  assert.equal(await page.locator('[data-phase=start] .k1-plan').innerText(),'예정 10:00');
  assert.equal(await page.locator('[data-phase=end] .k1-plan').innerText(),'예정 12:00');
  assert.match(await page.locator('#driverTripProgressValue').innerText(),/18%/);
  await page.evaluate(()=>{headwayState.samples=[60,65,55].map(seconds=>({at:Date.now()-60000,seconds}));updateDriverLiveDashboard();});
  assert.match(await page.locator('#driverPlannedGaps .front').innerText(),/예정[\s\S]*7분 · 약7정류장/);
  assert.match(await page.locator('#driverTurnTimes').innerText(),/예정[\s\S]*11:00[\s\S]*예상/);
  assert.equal(await page.locator('#driverTurnTimes .k1-layer').count(),1);
  assert(await page.locator('.cockpit-target').evaluate(n=>n.hidden),'turnaround planned time is not duplicated below the station names');
  assert.match(await page.locator('.physical-turn').innerText(),/테크노파크/);
  await check('comparison '+width+'x'+height);
  await page.evaluate(async()=>{
   apiPost=async b=>b.operation==='noticeFeed'?{ok:true,items:[{id:'SYNTHETIC-NOTICE',kind:'NOTICE',title:'시험 긴급 공지 · 긴 제목도 한 줄 표시',message:'합성 공지 내용',priority:'URGENT',expiresAt:new Date(Date.now()+3600000).toISOString()}]}:{ok:true};
   Bus70Notices.start();await Bus70Notices.poll();
  });
  await check('notice '+width+'x'+height);
  assert.equal(await page.locator('#driverNoticeStrip').isVisible(),true);

  const cardsFit=await page.locator('.headway-card').evaluateAll(cards=>cards.every(card=>{const box=card.getBoundingClientRect();let bottom=box.top;return [...card.children].every(child=>{const r=child.getBoundingClientRect();const okay=child.scrollWidth<=child.clientWidth+1&&r.left>=box.left&&r.right<=box.right+1&&r.top>=bottom-1&&r.bottom<=box.bottom+1;bottom=r.bottom;return okay;});}));
  assert(cardsFit,'headway text stays within each card without overlapping at '+width+'x'+height);
  assert.equal(await page.locator('.route-peer').count(),4);
  assert.match(await page.locator('#driverPlannedGaps .front').innerText(),/9002호/);
  assert.equal(await page.locator('#driverPlannedGaps .front .headway-driver').innerText(),'시험앞기사');
  assert.equal(await page.locator('#driverPlannedGaps .rear .headway-driver').innerText(),'시험뒷기사');
  assert.match(await page.locator('#driverPlannedGaps .front .headway-peer2').textContent(),/앞2 · 9004 · 가상후속/);
  await page.evaluate(()=>{liveFleet.roster[0].driverName='가상교대';updateDriverLiveDashboard();});
  assert.equal(await page.locator('#driverPlannedGaps .front .headway-driver').innerText(),'가상교대');
  await page.evaluate(()=>{delete liveFleet.roster[0].driverName;updateDriverLiveDashboard();});
  assert.equal(await page.locator('#driverPlannedGaps .front .headway-driver').innerText(),'기사 미확인');
  assert.doesNotMatch(await page.locator('#driverPlannedGaps').innerHTML(),/시험앞기사|가상교대/);
  assert.doesNotMatch(await page.locator('.route-peer title').allTextContents().then(t=>t.join(' ')),/시험앞기사|시험뒷기사/);
  assert.match(await page.locator('#driverPlannedGaps .rear').innerText(),/9003호/);
  assert.match(await page.locator('#driverPlannedGaps .front .headway-actual').innerText(),/관측[\s\S]*시간 수집 중/);
  assert.equal(await page.locator('#driverPlannedGaps .front .stop-number').innerText(),'2정류장');
  const load=page.locator('#driverPlannedGaps .front .headway-crowding');
  assert.equal(await load.innerText(),'혼잡','grade is preserved without inferring a number of passengers');
  assert.equal(await load.locator('.passenger-meter').count(),0);
  const colors=new Set();
  for(const [code,label,lit] of [['1','여유',1],[2,'보통',2],['3','혼잡',4],[4,'매우혼잡',5]]){
   await page.evaluate(value=>{liveFleet.crossCheck.fleet[2].crowded=value;updateDriverLiveDashboard();},code);
   assert.equal(await load.innerText(),label);
   assert.equal(await load.locator('svg path[fill="currentColor"]').count(),lit);
   colors.add(await load.evaluate(n=>getComputedStyle(n).color));
   await checkPeople('grade','grade');
  }
  assert.equal(colors.size,4,'each GBIS grade has a distinct colour');
  await page.evaluate(()=>{delete liveFleet.crossCheck.fleet[2].crowded;updateDriverLiveDashboard();});
  assert.equal(await load.innerText(),'혼잡 미수신');
  await checkPeople('unknown','grade');
  await page.evaluate(()=>{liveFleet.crossCheck.fleet[2].crowded=3;});
  await page.evaluate(()=>{liveFleet.crossCheck.fleet[2].passengerCount=27;updateDriverLiveDashboard();});
  assert.equal(await load.innerText(),'27명');
  assert.deepEqual(await load.locator('.passenger-meter svg').evaluateAll(icons=>icons.map(i=>Number(i.dataset.fill))),[100,100,70,0,0]);
  await checkPeople('count','grade');
  await check('passenger-count '+width+'x'+height);
  assert(await load.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=n.closest('.headway-card').getBoundingClientRect().right+1));
  await page.evaluate(()=>{liveFleet.crossCheck.fleet[2].passengerCount=0;updateDriverLiveDashboard();});
  assert.equal(await load.innerText(),'0명','unloading must invalidate the cached card');
  assert.equal(await load.locator('.passenger-meter svg[data-fill="0"]').count(),5);
  await checkPeople('count','grade');
  await page.evaluate(()=>{liveFleet.crossCheck.fleet[2].passengerCount=52;updateDriverLiveDashboard();});
  assert.equal(await load.innerText(),'52명');
  assert.equal(await load.locator('.passenger-meter svg[data-fill="100"]').count(),5);
  assert.equal(await page.locator('.driver-live-primary #driverRingPoints .orbit-point').count(),2);
  assert.equal(await page.locator('.driver-live-primary .quick-run-actions').count(),0);
  assert.equal(await page.locator('.driver-live-primary #roadSafetyEnable').count(),0);
  assert.equal(await page.locator('.driver-live-primary #driverLiveSafety').isVisible(),true);
  if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/first-screen-'+width+'x'+height+'.png'});}
  await page.evaluate(()=>{liveFleet.positions.forEach(p=>p.recordedAt=new Date(Date.now()-90000).toISOString());liveFleet.crossCheck.fleet.forEach(p=>p.fetchedAt=Date.now()-90000);updateDriverLiveDashboard();});
  assert.doesNotMatch(await page.locator('#driverPlannedGaps').innerHTML(),/시험앞기사|시험뒷기사|가상후속/);
  assert.equal(await page.locator('.passenger-meter,.stop-number').count(),0);assert.equal(await page.locator('.route-peer.stale').count(),4);assert.match(await page.locator('#driverPlannedGaps .front .headway-reception').innerText(),/마지막 위치 90초 전/);assert.match(await page.locator('#driverPlannedGaps .front .headway-actual').innerText(),/미수신/);await check('stale '+width+'x'+height);
  await checkPeople('stale','stale');
  assert.equal(await load.innerText(),'혼잡 지연');
  // A feed outage must stay visible and must not turn old values into live data.
  await page.evaluate(()=>{liveFleet={requestScope:driverLiveRequestScope(),route:'5',date:'2099-01-08',roster:[{sequence:2,vehicleId:'TEST-PEER-2',vehicleNo:'시험00가9002',driverName:'시험앞기사'},{sequence:3,vehicleId:'TEST-PEER-1',vehicleNo:'시험00가9003',driverName:'시험뒷기사'}],positions:[],error:'합성 수신 중단'};lastDriverPosition.timestamp=Date.now()-120000;routeNavigationState=()=>({configured:false,reason:'위치·방향 확인 중'});updateDriverLiveDashboard();});
  await check('outage '+width+'x'+height);
  assert.equal(await page.locator('.route-peer').count(),0);
  assert.match(await page.locator('#driverPeerBasis').innerText(),/연결 실패/);
  // Field regressions: one-way final service, missing speed, a long status,
  // orientation change and enlarged text. All values are synthetic.
  await page.evaluate(()=>{
   const trip=lastSchedule.trips[0];Object.assign(trip,{turnPlace:'',turnTime:'',endPlace:'시험산업단지 정류소',endTime:'00:10',serviceEndType:'UPBOUND_LAST',serviceEndPlace:'시험산업단지 정류소',deadheadDestination:'고강공영차고지',endLocation:{lat:37.05,lng:127}});
   lastSchedule.routeProfile.stops[50].name=trip.endPlace;
   lastDriverPosition={timestamp:Date.now(),coords:{latitude:37.049,longitude:127,accuracy:3,speed:null}};
   routeNavigationState=()=>({configured:true,trip:1,timestamp:Date.now(),matchedIndex:49,tripPassedStops:50,tripStopCount:51,tripProgressPercent:97,previousStop:'시험아파트.청소년문화센터',nextStop:'시험산업단지 정류소',direction:'회차 방면'});
   renderSchedule(false);window.scrollTo(0,0);
   document.querySelector('#driverRoadSafety .road-safety-status').textContent='보호시설 인근 안내 · 제한속도 미확인 · 안내 음성은 설치본 업데이트 필요';Bus70Viewport.refresh(document,true);
  });
  assert.equal(await page.locator('[data-phase=start] .k1-plan').innerText(),'예정 10:00');
  assert.equal(await page.locator('#driverTripTimes [data-phase=turn]').count(),0);
  assert.equal(await page.locator('[data-phase=end] .k1-phase').innerText(),'영업종료');
  assert.equal(await page.locator('[data-phase=end] .k1-plan').innerText(),'예정 다음날 00:10');
  assert.match(await page.locator('#driverLiveState').innerText(),/상행 막차/);
  assert.match(await page.locator('#driverPlannedGaps .rear .headway-planned').innerText(),/상행 막차 · 뒷차 없음/);
  assert(await page.locator('.cockpit-target').evaluate(n=>n.hidden),'one-way service end time is not duplicated below the stop names');
  assert.equal(await page.locator('[data-phase=end] .k1-layer').innerText(),'예상 대기');
  assert.equal(await page.locator('[data-phase=end] .k1-layer').getAttribute('title'),'노선 위치 확인 중');
  assert.match(await page.locator('#driverTripProgressValue').innerText(),/시험산업단지 방면/);
  assert.equal(await page.locator('#driverLiveSpeed .speed-unit').innerText(),'km/h');
  await contained('terminal '+width+'x'+height);
  if(process.env.CONTACT_LAYOUT_OUTPUT)await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/terminal-'+width+'x'+height+'.png',fullPage:false});
  const rotate=async(viewport,label)=>{
   // Reproduce a WebView retaining a nonzero horizontal position across
   // rotation (the normal layout test previously always started at x=0).
   await page.evaluate(()=>{const probe=document.createElement('div');probe.id='rotation-scroll-probe';probe.style.cssText='position:absolute;left:0;top:3000px;width:3000px;height:1px';document.body.append(probe);window.scrollTo(72,32);});
   assert((await page.evaluate(()=>scrollX))>0,label+' starts with a retained horizontal offset');
   await page.setViewportSize(viewport);
   // The installed page clock advances mocked animation frames independently
   // of WebKit's native resize event. Wait for the actual responsive result;
   // never call the application's fitter from the test to conceal a missed event.
   let responsive=false;
   for(let attempt=0;attempt<100&&!responsive;attempt++){
    responsive=await page.evaluate(()=>{const p=document.querySelector('.driver-live-primary'),r=document.getElementById('driverTripProgressRing').getBoundingClientRect(),grid=getComputedStyle(p).display==='grid';return Math.abs(r.width/r.height-(grid?1.25:1))<.01&&(grid||p.style.height==='auto')&&scrollX===0;});
    if(!responsive)await new Promise(resolve=>setTimeout(resolve,20));
   }
   assert(responsive,label+' refits circle/ellipse after the native resize event');
   assert.equal(await page.evaluate(()=>scrollX),0,label+' clears horizontal scroll after rotation');
   await page.evaluate(()=>document.getElementById('rotation-scroll-probe').remove());
   await contained(label);
   assert(Math.abs(await page.locator('.driver-live-primary').evaluate(n=>n.getBoundingClientRect().top))<=1,label+' keeps the top visible after rotating a scrolled live panel');
  };
  await rotate({width:height,height:width},'rotated '+width+'x'+height);
  await rotate({width,height},'restored '+width+'x'+height);
  await page.evaluate(()=>{const sizes=[...document.querySelectorAll('.driver-live-primary *')].filter(n=>[...n.childNodes].some(c=>c.nodeType===Node.TEXT_NODE&&c.textContent.trim())).map(n=>({n,font:parseFloat(getComputedStyle(n).fontSize),line:parseFloat(getComputedStyle(n).lineHeight)}));for(const {n,font,line} of sizes){n.style.setProperty('font-size',font*1.2+'px','important');if(Number.isFinite(line))n.style.setProperty('line-height',line*1.2+'px','important');}});
  await contained('enlarged '+width+'x'+height);
  await page.evaluate(()=>{Object.assign(lastSchedule.trips[0],{turnPlace:'삼정종합사회복지회관',turnTime:'11:00',endPlace:'고강공영차고지',serviceEndPlace:'',deadheadDestination:'',endLocation:null});renderSchedule(false);window.scrollTo(0,0);});
  // Scrolling is deliberately possible; all work controls remain reachable.
  await page.locator('.quick-run-actions').scrollIntoViewIfNeeded();
  assert(await page.evaluate(()=>scrollY>0));
  assert.equal(await page.locator('.quick-run-actions button').count(),3);
  await page.locator('.cockpit-record-details>summary').click();
  assert(await page.locator('.cockpit-record-details').evaluate(n=>n.open));
  await page.locator('[data-driver-menu="LOG"]').scrollIntoViewIfNeeded();assert(await page.locator('[data-driver-menu="LOG"]').isVisible());
  await page.evaluate(()=>{renderSchedule(false);window.scrollTo(0,0);});
  assert(await page.locator('.cockpit-record-details').evaluate(n=>n.open),'record disclosure survives refresh without growing the live panel');
  await check('details-open '+width+'x'+height);
  // Historical/other trip views and logout must release the first-screen layout.
  await page.evaluate(()=>selectDriverTrip(1));assert.equal(await page.locator('.driver-live-primary').count(),0);
  assert.equal(await page.locator('body').evaluate(n=>n.classList.contains('live-first-screen')),false);
  await page.evaluate(()=>{selectDriverTrip(0);window.scrollTo(0,0);});await check('return-current '+width+'x'+height);
  // Before departure, no live location is invented; endpoint rows still fit.
  await page.evaluate(()=>{Bus70Notices.reset();lastSchedule.runLogs=[];lastSchedule.trips[0].startTime='10:30';lastDriverPosition=null;renderSchedule(false);window.scrollTo(0,0);});
  await check('waiting '+width+'x'+height);
  assert.deepEqual(await page.locator('#driverTripTimes .k1-layer').allTextContents(),['','','']);
  assert.equal(await page.locator('#driverTripTimes .k1-plan').count(),3);
  assert.match(await page.locator('#driverLiveSpeed').innerText(),/출발 대기/);
  // Boundary markers at the depot and turnaround must never sit under text.
  await page.evaluate(()=>{
   const ring=document.getElementById('driverTripProgressRing'),plan=Bus70Cockpit.ringPlan(lastSchedule.trips[0],{turnIndex:30,stops:Array(61)});
   Bus70Cockpit.drawRing(ring,61,31,50,false,{color:'#078564',key:'moving'},[0,30,31,60].map((index,n)=>({side:n<2?'front':'rear',index,rank:n%2+1,stopGap:1,stopName:'시험 경계 정류장'})),plan);
  });
  await check('boundary-markers '+width+'x'+height);
  assert.equal(await page.locator('.route-peer').count(),4);
  // Overnight records must fit even while the live layout disables the outer container.
  await page.evaluate(()=>{
   const secondary=document.querySelector('.driver-live-secondary');secondary.replaceChildren();
   const trip={trip:9,startTime:'21:00',startPlace:'합성 출발지',turnPlace:'합성 회차지',controlPoint:'합성 연계역',controlPurpose:'전철 연계',controlTime:'00:15',endTime:'00:40',endPlace:'합성 도착지'};
   const log={actualStart:'2099-01-08 21:01:02',actualTurn:'2099-01-08 23:10:00',actualControl:'2099-01-08 21:42:03',controlRecordMode:'GPS 자동'};
   secondary.append(cockpitPhaseTable(lastSchedule,trip,log,true));secondary.scrollIntoView();
  });
  assert.equal(await page.locator('.record-review').count(),1);
  assert.match(await page.locator('.record-review').innerText(),/회차 전 기록[\s\S]*검토 필요/);
  assert(!await page.locator('.record-review .difference-direction').count(),'invalid order is not reported as normal early departure');
  const overflow=await page.locator('.driver-live-secondary .cockpit-phases').evaluate(table=>{
   const bad=[];for(const cell of table.querySelectorAll('td.phase-planned,td.phase-actual')){
    const b=cell.getBoundingClientRect(),w=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
    while(w.nextNode()){const range=document.createRange();range.selectNodeContents(w.currentNode);for(const r of range.getClientRects())if(r.right>b.right+1||r.left<b.left-1)bad.push(w.currentNode.textContent);}
   }return bad;
  });
  assert.deepEqual(overflow,[],width+' overnight planned/actual text stays in its cell');
  if(process.env.CONTACT_LAYOUT_OUTPUT)await page.locator('.driver-live-secondary').screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/overnight-records-'+width+'.png'});
  if(width===390){
   // With automatic trip selection the last arrival must not be attributed to the next departure.
   await page.evaluate(()=>{
    const at=t=>new Date(Date.now()-t).toISOString();
    lastSchedule.runLogs=[{date:'2099-01-08',sequence:1,trip:1,actualStart:at(600000),actualTurn:at(300000),actualEnd:at(2000)}];
    followCurrentTrip=true;renderSchedule(false);
   });
   assert.equal(await page.locator('[data-phase=start] .k1-plan').innerText(),'예정 13:00');
   assert.equal(await page.locator('[data-phase=start] .k1-layer').innerText(),'');
   assert.match(await page.locator('[data-phase=previous]').innerText(),/1탕 도착[\s\S]*실제/);
   await page.evaluate(()=>selectDriverTrip(0));
   assert.equal(await page.locator('#driverTripTimes [data-kind=actual]').count(),3);
   assert.equal(await page.locator('#driverTripTimes [data-phase=previous]').count(),0);
   assert(await page.locator('#driverTripTimes').isVisible(),'completed trip keeps both times on screen');
  }
  await page.evaluate(()=>showLoginScreen());assert.equal(await page.locator('body').evaluate(n=>n.classList.contains('live-first-screen')),false);
  assert(await page.locator('.app>.header').isVisible());assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Vehicle/dispatch reassignment before and after delayed replies at 7 mobile sizes and 1366x900 passed');
 console.log('Actual first viewport, portrait/landscape, data outage, reachable lower work controls, refresh and trip/logout transitions passed');
 await require('./driver-history.browser.cjs')(browser);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
