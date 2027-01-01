'use strict';
// Real driver screens, fictional timetable, GBIS observations and speech engine.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
(async()=>{
  const base=path.resolve(__dirname,'..'),origin='https://synthetic.test',errors=[];
  const browser=await(process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):
    chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
  try{
    const page=await browser.newPage({viewport:{width:360,height:740},serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date('2030-01-02T00:05:00+09:00')});
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!==origin)return r.abort();
      const file=path.resolve(base,decodeURIComponent(u.pathname).slice(1)||'index.html');
      const type={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}[path.extname(file)];
      if(!type||!file.startsWith(base+path.sep)||!fs.existsSync(file))return r.fulfill({status:404,body:''});
      return r.fulfill({contentType:type,body:fs.readFileSync(file)});
    });
    await page.goto(origin+'/');
    await page.evaluate(()=>{
      window.spoken=[];
      Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class {constructor(text){this.text=text;}}});
      Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
        speaking:false,pending:false,cancel(){throw Error('foreign audio interrupted');},
        speak(s){s.onstart();spoken.push(s.text);s.onend();}
      }});
      apiPost=async()=>({ok:false,message:'시험'});loadOperationData=async()=>{};
      resumeDriverLocationIfAllowed=refreshCockpitWeather=startDriverFleetTimer=armDriverAlarms=()=>{};
      authToken='synthetic';currentDriverId='mock';currentRole='';
      openDriverScreen({driverId:'mock',name:'시험',route:'70-2',status:'재직'},false,false,'',false);
      stopDriverLiveTimer();stopDriverFleetTimer();
      const date='2030-01-01',route='70-2',shift='B';
      const stops=Array.from({length:9},(_,i)=>({order:i+1,externalStopId:String(9100+i),
        name:i===4?'가상회차':i===8?'가상종점':'가상정류장'+(i+1),number:String(99001+i),
        skip:i===5,seoul:i>0&&i<8,turnaround:i===4}));
      window.fixture=personal=>{
        lastSchedule={ok:true,type:'WORK',driverId:'mock',date,route,temporalState:'CURRENT',
          leaveContext:{date,shift,available:true},guide42:{verified:true,stops,linePoints:30},
          trips:[{trip:1,sequence:1,startTime:'22:10',turnTime:'23:30',endTime:'01:10',
            startPlace:'가상기점',turnPlace:'가상회차',endPlace:'가상종점'}],
          dispatch:{date,route,shift,seq:1,vehicleNo:'9901'},vehicle:{no:'9901',route}};
        if(personal)Object.assign(lastSchedule,{readOnly:true,personalShared:true,verificationStatus:'shared',sharedVersion:1,scheduleSource:'DRIVER_SHARED'});
        else{
          Object.assign(lastSchedule.dispatch,{vehicleId:'mock-v',dispatchId:'mock-d',status:'확정'});
          lastSchedule.vehicle.id='mock-v';
          lastSchedule.runLogs=[{date,sequence:1,trip:1,actualStart:'22:10:00'}];
        }
        scheduleRefreshedAt=Date.now();scheduleRefreshError='';
        renderSchedule(false);
      };
      window.fix=(order,age=0)=>{
        const s=(lastSchedule.routeProfile?.stops||stops)[order-1];
        const bus={source:'GBIS',available:true,fetchedAt:Date.now()-age,stationSeq:order,stationId:s.externalStopId,stationName:s.name,stateCd:2};
        lastSchedule[lastSchedule.personalShared?'personalBus':'officialBus']=bus;
        scheduleRefreshedAt=Date.now();
        updateDriverLiveDashboard();
      };
      fixture(true);
    });
    const speech=()=>page.evaluate(()=>spoken.filter(m=>!m.endsWith('안내를 켰습니다.')));
    const fix=async n=>{await page.clock.fastForward(6000);await page.evaluate(n=>fix(n),n);};
    const btn=page.locator('#routeVoiceToggle');
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
    assert.equal(await btn.isEnabled(),false);
    await page.evaluate(()=>{verifiedHistoryToken=authToken;verifiedHistoryId=currentDriverId;refreshRouteGuide();});
    assert.equal(await btn.isEnabled(),true);
    await fix(1);await fix(2);assert.deepEqual(await speech(),[]);
    await btn.click();assert.deepEqual(await page.evaluate(()=>spoken),['정류장 안내를 켰습니다.']);
    await fix(2);await fix(3);
    assert.match((await speech())[0],/가상정류장4/);
    await page.locator('.route-guide summary').first().click();
    await page.evaluate(()=>renderSchedule(false));
    assert.equal(await page.locator('.route-guide details[open]').count(),1);
    assert.equal((await speech()).length,1);
    await page.evaluate(()=>{speechSynthesis.speaking=true;});
    await fix(4);assert.equal((await speech()).length,1);
    await page.evaluate(()=>{speechSynthesis.speaking=false;});
    await fix(5);assert.match((await speech())[1],/가상정류장7/);
    await page.evaluate(()=>{scheduleRefreshError='시험';updateDriverLiveDashboard();});
    assert.match(await page.locator('.rg-next').textContent(),/미확인/);
    await page.evaluate(()=>{fixture(false);});
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
    assert.equal(await page.locator('.driver-live-primary .route-guide').count(),0);
    assert.equal(await page.locator('.driver-live-secondary .route-guide').count(),1);
    await btn.click();await fix(2);await fix(3);assert.equal((await speech()).length,3);
    for(const width of [320,390,1000]){
      await page.setViewportSize({width,height:720});
      assert.ok(await page.locator('.route-guide-panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth+1));
    }
    await page.evaluate(()=>{lastSchedule.runLogs[0].actualEnd='00:04:00';});
    await fix(4);await fix(5);assert.equal((await speech()).length,3);
    await page.evaluate(()=>{fixture(true);lastSchedule.trips[0].endTime='00:01';});
    await btn.click();await fix(2);await fix(3);assert.equal((await speech()).length,3);
    await page.evaluate(()=>{fixture(true);document.getElementById('workDate').value='2030-01-02';refreshRouteGuide();});
    assert.equal(await btn.isVisible(),false);
    await page.evaluate(()=>{document.getElementById('workDate').value='2030-01-01';fixture(true);});
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
    // Simulate an Android WebView with no browser speech API.
    await page.evaluate(()=>{
      Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined});
      Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:undefined});
      window.nativeLines=[];window.nativeStops=0;
      window.Bus70Android={
        setOperationsNoticeSession(id){window.voiceOwner=id;},
        stopOperationsNotice(){nativeStops++;},
        speakOperationsNotice(data){nativeLines.push(JSON.parse(data));}
      };
      Bus70Notices.start();
      fixture(false);
    });
    const direction=page.locator('#routeDirectionToggle');
    const messages=()=>page.evaluate(()=>nativeLines.map(x=>x.message));
    const finish=()=>page.evaluate(()=>bus70OperationsNoticeResult({requestId:nativeLines.at(-1).requestId,state:'DONE'}));
    assert.equal(await btn.isEnabled(),true);
    assert.equal(await direction.isEnabled(),true);
    await direction.click();assert.deepEqual(await messages(),['방면 안내를 켰습니다.']);await finish();
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
    await fix(1);await fix(2);
    assert.equal((await messages()).at(-1),'가상회차 방면입니다.');await finish();
    await btn.click();await finish();
    await fix(3);
    assert.match((await messages()).at(-1),/가상회차 방면.*가상정류장4/);
    await finish();await fix(4);await finish();await fix(5);
    assert.match((await messages()).at(-1),/회차 후 가상종점 방면.*가상정류장7/);
    assert.equal(await page.evaluate(()=>nativeLines.every(x=>x.driverId===voiceOwner&&x.requestId.startsWith('GUIDE-'))),true);
    await page.evaluate(()=>{lastSchedule.dispatch.dispatchId='mock-replacement';renderSchedule(false);});
    assert.equal(await page.evaluate(()=>nativeStops),1);
    assert.equal(await direction.getAttribute('aria-pressed'),'false');
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
    await finish();
    await page.evaluate(()=>{driverAlertSettings.voice=false;refreshRouteGuide();});
    assert.equal(await btn.isEnabled(),false);
    await page.evaluate(()=>{driverAlertSettings.voice=true;refreshRouteGuide();});
    assert.equal(await btn.isEnabled(),true);
    // Allow arming before a departure. No position-based speech before the live trip.
    await page.evaluate(()=>{
      lastSchedule.runLogs=[];
      Object.assign(lastSchedule.trips[0],{startTime:'01:10',turnTime:'01:40',endTime:'02:30'});
      refreshRouteGuide();
    });
    const before=(await messages()).length;
    await btn.click();await finish();await fix(1);await fix(2);
    assert.deepEqual((await messages()).slice(before),['정류장 안내를 켰습니다.']);
    await page.evaluate(()=>{lastSchedule.dispatch.vehicleId='mock-other';refreshRouteGuide();});
    assert.equal(await btn.isVisible(),false);
    // Driver notice remains in the verified inbox across refreshes, without autoplay.
    assert.ok(await page.locator('#routeVoiceBulletin').isVisible());
    assert.match(await page.locator('#routeVoiceBulletin').innerText(),/70번 양성기사/);
    assert.equal(await page.locator('#routeVoiceBulletin video').count(),0);
    for(const route of ['5','23','70']){
      await page.evaluate(route=>{
        fixture(false);
        const d=lastSchedule;
        d.route=d.vehicle.route=d.dispatch.route=route;
        const stops=d.guide42.stops.map((p,i)=>({...p,name:i===8?'가상차고지':i===0?'가상차고지':i===5?'가상교차로(경유)':p.name,
          id:'test-'+i,provider:'GYEONGGI_BUS_ROUTE_V2',origin:i===0,terminal:i===4,direction:i<=4?'기점→회차':'회차→기점'}));
        d.routeProfile={route,stops,stopCount:stops.length};
        delete d.guide42;
        Object.assign(d.trips[0],{startPlace:'가상차고지',turnPlace:'가상회차',endPlace:'가상차고지',serviceEndType:'ROUND_TRIP'});
        renderSchedule(false);
      },route);
      assert.equal(await btn.isEnabled(),true);
      assert.equal(await btn.getAttribute('aria-pressed'),'false');
      assert.equal(await direction.getAttribute('aria-pressed'),'false');
      assert.equal(await page.locator('.route-guide>strong').first().innerText(),route+'번 정류장 안내');
      await direction.click();await finish();await btn.click();await finish();
      await fix(2);await fix(3);
      assert.match((await messages()).at(-1),/가상회차 방면.*가상정류장4/);await finish();
      await fix(5);
      assert.match((await messages()).at(-1),/회차 후 가상차고지 방면.*가상정류장7/);await finish();
    }
    // Test the training clip control without any external media transfer.
    await page.evaluate(()=>{
      lastSchedule.runLogs=[];
      Bus70Notices.tick();
      window.lessonPlays=0;
      HTMLMediaElement.prototype.play=async function(){window.lessonPlays++;};
      HTMLMediaElement.prototype.pause=function(){};
      HTMLMediaElement.prototype.load=function(){};
      document.body.classList.remove('live-first-screen');
      refreshRouteGuide();
    });
    await page.locator('#routeVoiceHelp').click();
    assert.equal(await page.evaluate(()=>window.lessonPlays),1);
    assert.equal(await page.locator('#routeVoiceBulletin video').count(),1);
    await page.evaluate(()=>{Bus70Notices.reset();delete window.Bus70Android;});
    assert.equal(await page.locator('#routeVoiceBulletin video').count(),0);
    assert.equal(await page.locator('#routeVoiceBulletin').isVisible(),false);
    await page.evaluate(()=>{window.BusRouteGuide=undefined;fixture(true);updateDriverLiveDashboard();});
    assert.equal(await btn.count(),0);assert.equal(await page.locator('.bf-own').count(),1);
    await page.evaluate(()=>showLoginScreen());
    assert.deepEqual(errors,[]);
    console.log('Route guide: personal/official, opt-in, cross-midnight, stale, priority, scope, narrow layout and legacy checks passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
