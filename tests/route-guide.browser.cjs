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
    const boot=({driverId='mock',token='synthetic'}={})=>{
      window.spoken=[];
      Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class {constructor(text){this.text=text;}}});
      Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
        speaking:false,pending:false,cancel(){throw Error('foreign audio interrupted');},
        speak(s){s.onstart();spoken.push(s.text);s.onend();}
      }});
      apiPost=async()=>({ok:false,message:'시험'});loadOperationData=async()=>{};
      resumeDriverLocationIfAllowed=refreshCockpitWeather=startDriverFleetTimer=armDriverAlarms=()=>{};
      authToken=token;currentDriverId=driverId;currentRole='';
      openDriverScreen({driverId,name:'가상승무원',route:'70-2',status:'재직'},false,false,'',false);
      stopDriverLiveTimer();stopDriverFleetTimer();
      const date='2030-01-01',route='70-2',shift='B';
      const stops=Array.from({length:9},(_,i)=>({order:i+1,externalStopId:String(9100+i),
        name:i===4?'가상회차':i===8?'가상종점':'가상정류장'+(i+1),number:String(99001+i),
        skip:i===5,seoul:i>0&&i<8,turnaround:i===4}));
      window.fixture=personal=>{
        lastSchedule={ok:true,type:'WORK',driverId,date,route,temporalState:'CURRENT',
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
    };
    await page.evaluate(boot);
    const speech=()=>page.evaluate(()=>spoken.filter(m=>!m.endsWith('안내를 켰습니다.')));
    const fix=async n=>{await page.clock.fastForward(6000);await page.evaluate(n=>fix(n),n);};
    const btn=page.locator('#routeVoiceToggle');
    const turns=page.locator('#routeTurnToggle');
    const noDirection=async()=>{
      assert.equal(await page.locator('#routeDirectionToggle').count(),0);
      assert.equal(await page.getByRole('button',{name:/방면.*음성/}).count(),0);
    };
    const ready=()=>page.locator('#routeVoiceToggle:enabled').waitFor({state:'visible',timeout:4000});
    const verify=async()=>{
      await page.evaluate(()=>{verifiedHistoryToken=authToken;verifiedHistoryId=currentDriverId;refreshRouteGuide();});
      await ready();
      assert.equal(await page.evaluate(()=>document.hidden),false);
    };
    const labelState=(text,on)=>{
      assert.match(text,on?/켜짐/:/꺼짐/);
      assert.match(text,on?/\bON\b/i:/\bOFF\b/i);
      assert.doesNotMatch(text,on?/꺼짐|\bOFF\b/i:/켜짐|\bON\b/i);
    };
    const state=async(button,on)=>{
      await button.and(page.locator('[aria-pressed="'+on+'"]')).filter({hasText:on?/켜짐/:/꺼짐/}).waitFor({state:'visible',timeout:4000});
      labelState(await button.innerText(),on);
    };
    const stored=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
    assert.equal(await btn.isEnabled(),false);
    await verify();
    assert.equal(await btn.isEnabled(),true);
    await fix(1);await fix(2);assert.deepEqual(await speech(),[]);
    const prior=await stored();
    await btn.click();assert.deepEqual(await page.evaluate(()=>spoken),['정류장 안내를 켰습니다.']);
    await state(btn,true);await noDirection();
    await fix(2);await fix(3);
    assert.match((await speech())[0],/가상정류장4/);
    assert.doesNotMatch((await speech())[0],/방면/);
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
    // Switching from a shared row to an official assignment keeps only the choices.
    const written=Object.entries(await stored()).filter(([k,v])=>v!==prior[k]);
    assert.ok(written.length>0);
    assert.doesNotMatch(JSON.stringify(written),/mock|synthetic|가상승무원|가상정류장|2030-01-01|22:10/);
    const choiceKey=written.find(([key])=>key.startsWith('bus70.routeVoice.v1.'))?.[0];
    assert.ok(choiceKey);
    await page.evaluate(()=>{fixture(false);});
    await state(btn,true);await noDirection();
    await state(turns,false);
    assert.equal(await turns.isEnabled(),false,'an unverified junction profile cannot arm direction cues');
    assert.equal(await page.locator('.driver-live-primary .route-guide').count(),0);
    assert.equal(await page.locator('.driver-live-secondary .route-guide').count(),1);
    await fix(2);await fix(3);assert.equal((await speech()).length,3);
    for(const width of [320,390,1000]){
      await page.setViewportSize({width,height:720});
      assert.ok(await page.locator('.route-guide-panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().right<=innerWidth+1));
    }
    await page.evaluate(()=>{lastSchedule.runLogs[0].actualEnd='00:04:00';});
    await fix(4);await fix(5);assert.equal((await speech()).length,3);
    await page.evaluate(()=>{fixture(true);lastSchedule.trips[0].endTime='00:01';});
    await state(btn,true);await fix(2);await fix(3);assert.equal((await speech()).length,3);
    await page.evaluate(()=>{fixture(true);document.getElementById('workDate').value='2030-01-02';refreshRouteGuide();});
    assert.equal(await btn.isVisible(),false);
    await page.evaluate(()=>{document.getElementById('workDate').value='2030-01-01';fixture(true);});
    await state(btn,true);await btn.click();await state(btn,false);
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
    const messages=()=>page.evaluate(()=>nativeLines.map(x=>x.message));
    const finish=()=>page.evaluate(()=>bus70OperationsNoticeResult({requestId:nativeLines.at(-1).requestId,state:'DONE'}));
    await ready();
    assert.equal(await btn.isEnabled(),true);
    await noDirection();
    assert.equal(await turns.isEnabled(),false);
    assert.equal(await btn.getAttribute('aria-pressed'),'false');
    await fix(1);await fix(2);
    assert.deepEqual(await messages(),[]);
    await btn.click();assert.deepEqual(await messages(),['정류장 안내를 켰습니다.']);await finish();
    await fix(2);await fix(3);
    assert.match((await messages()).at(-1),/가상정류장4/);
    await finish();await fix(4);await finish();await fix(5);
    assert.match((await messages()).at(-1),/가상정류장7/);
    assert.doesNotMatch((await messages()).join(' '),/방면/);
    assert.equal(await page.evaluate(()=>nativeLines.every(x=>x.driverId===voiceOwner&&x.requestId.startsWith('GUIDE-'))),true);
    await page.evaluate(()=>{lastSchedule.dispatch.dispatchId='mock-replacement';renderSchedule(false);});
    assert.equal(await page.evaluate(()=>nativeStops),1);
    await state(turns,false);await state(btn,true);
    await finish();
    await page.evaluate(()=>{driverAlertSettings.voice=false;refreshRouteGuide();});
    assert.equal(await btn.isEnabled(),false);
    await page.evaluate(()=>{driverAlertSettings.voice=true;refreshRouteGuide();});
    await ready();
    assert.equal(await btn.isEnabled(),true);
    await state(btn,true);await state(turns,false);
    await btn.click();
    await state(btn,false);await state(turns,false);
    // Camera labels have their own switch and use the verified WebView
    // bridge. A near-field speed warning remains the native service's job.
    const warnings=await page.evaluate(()=>{
      const key='bus70.safety.'+currentDriverId,at=Date.now(),start=nativeLines.length;
      const oldApp=nativeAppVersion,oldTracking=locationTrackingActive,oldFix=lastDriverPosition;
      const ownKey=driverVehicleIdentityKey(lastSchedule);
      const zone={id:'virtual',type:'CAMERA',name:'가상 어린이보호구역',verified:true,route:'70-2',
        source:'https://www.data.go.kr/data/15028200/standard.do',verifiedAt:'2029-12-31',
        validFrom:'2029-12-31',validThrough:'2030-01-04',lat:37,lng:127,bearing:0,stopOrder:2,speedLimit:30};
      lastSchedule.roadSafety={available:true,zones:[zone]};
      nativeAppVersion=105;locationTrackingActive=true;
      localStorage.setItem(ownKey,String(at-5000));
      function approach(m,dt){
        const timestamp=at+dt;
        lastDriverPosition={timestamp,coords:{accuracy:7,speed:9,heading:0,latitude:37-m/111200,longitude:127}};
        const nav={timestamp,trip:1,configured:true,matchSource:'GPS',path:{stops:[{order:2}]},matchedIndex:0};
        updateRoadSafety({trip:{trip:1},log:{actualStart:'22:10'}},nav,true);
        const button=document.getElementById('roadSafetyEnable');
        return [button.getAttribute('aria-pressed'),button.innerText];
      }
      localStorage.setItem(key,'N');
      const off=approach(310,-3500);approach(290,-2500);
      const muted=nativeLines.length===start;
      localStorage.setItem(key,'Y');
      const on=approach(270,-1900);approach(254,-100);
      const heard=nativeLines.slice(start).map(x=>x.message);
      if(heard.length)bus70OperationsNoticeResult({requestId:nativeLines.at(-1).requestId,state:'DONE'});
      localStorage.removeItem(key);localStorage.removeItem(ownKey);delete lastSchedule.roadSafety;
      nativeAppVersion=oldApp;locationTrackingActive=oldTracking;lastDriverPosition=oldFix;
      return {off,on,muted,heard};
    });
    assert.equal(warnings.off[0],'false');labelState(warnings.off[1],false);
    assert.equal(warnings.on[0],'true');labelState(warnings.on[1],true);
    assert.equal(warnings.muted,true);
    assert.deepEqual(warnings.heard,['전방 어린이 보호구역 단속 카메라입니다.']);
    // A bridge retry may return the previous value. Never leave a pending
    // or failed visual label in place of the confirmed setting.
    const boost=await page.evaluate(()=>{
      const box=document.createElement('section');
      box.innerHTML='<button id="driverSpeechBoost"></button><div id="driverSpeechBoostStatus"></div>';
      const b=box.querySelector('button');
      speechBoostEnabled=true;renderSpeechBoost(box);
      speechBoostTimer=1;renderSpeechBoost(box);
      const pending=b.getAttribute('aria-label');
      speechBoostTimer=0;speechBoostEnabled=null;speechBoostFailed=true;renderSpeechBoost(box);
      const failed=b.textContent;
      speechBoostEnabled=true;speechBoostFailed=false;renderSpeechBoost(box);
      speechBoostEnabled=null;
      return [pending,failed,b.textContent,b.getAttribute('aria-pressed')];
    });
    assert.equal(boost[0],null);assert.match(boost[1],/다시 확인/);
    labelState(boost[2],true);assert.equal(boost[3],'true');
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
    assert.match(await page.locator('#routeVoiceBulletin').innerText(),/교차로/);
    assert.doesNotMatch(await page.locator('#routeVoiceBulletin').innerText(),/방면 음성/);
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
      await ready();
      assert.equal(await btn.isEnabled(),true);
      assert.equal(await btn.getAttribute('aria-pressed'),'false');
      await noDirection();
      await state(turns,false);
      assert.equal(await turns.isEnabled(),false);
      assert.equal(await page.locator('.route-guide>strong').first().innerText(),route+'번 정류장 안내');
      await btn.click();await finish();await state(btn,true);
      await fix(2);await fix(3);
      assert.match((await messages()).at(-1),/가상정류장4/);await finish();
      await fix(5);
      assert.match((await messages()).at(-1),/가상정류장7/);await finish();
      assert.doesNotMatch((await messages()).join(' '),/방면/);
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
    // Re-open on the same device with a new token. A cached screen must never arm voice.
    const reopen=async(driverId,token)=>{
      await page.reload();
      await page.evaluate(boot,{driverId,token});
      assert.equal(await btn.isEnabled(),false);
      assert.equal(await btn.getAttribute('aria-pressed'),'false');
      await verify();
    };
    await reopen('mock','refreshed-session');
    await state(btn,true);await noDirection();
    assert.deepEqual(await page.evaluate(()=>spoken),[]);
    await fix(1);await fix(2);
    assert.match((await speech())[0],/가상정류장3/);
    await btn.click();await state(btn,false);
    await fix(3);
    await page.evaluate(()=>showLoginScreen());

    // An old preference for direction alone may not opt anyone in to
    // stop announcements or junctions. Other legacy choices survive.
    const legacy=mask=>page.evaluate(([key,mask])=>localStorage.setItem(key,String(mask)),[choiceKey,mask]);
    await legacy(2);
    await reopen('mock','old-direction');
    await fix(1);await fix(2);
    await state(btn,false);await noDirection();
    assert.deepEqual(await page.evaluate(()=>spoken),[]);
    await legacy(3);
    await reopen('mock','old-direction-plus-stops');
    await state(btn,true);await fix(1);await fix(2);
    assert.match((await speech())[0],/가상정류장3/);
    assert.doesNotMatch((await speech()).join(' '),/방면/);

    // Isolate UI persistence from real-world turn geometry. Only a fictional
    // official assignment gets the stub. No position or cue is supplied.
    const mockJunctions=async()=>{
      await page.evaluate(()=>{
        const supported=BusRouteTurns.supported;
        window.BusRouteTurns={...BusRouteTurns,supported:d=>
          (d?.dispatch?.dispatchId==='mock-d'&&!d.personalShared)||supported(d)};
        fixture(false);
      });
      await ready();await noDirection();
      assert.equal(await turns.isEnabled(),true);
    };
    await mockJunctions();
    await state(turns,false);await turns.click();await state(turns,true);
    await state(btn,true);
    assert.equal((await stored())[choiceKey],'5');
    await page.evaluate(()=>renderSchedule(false));
    await state(turns,true);
    await page.evaluate(()=>showLoginScreen());
    await reopen('other-driver','other-session');
    await mockJunctions();
    await state(btn,false);await state(turns,false);
    await fix(1);await fix(2);
    assert.deepEqual(await page.evaluate(()=>spoken),[]);
    await page.evaluate(()=>showLoginScreen());
    await reopen('mock','next-session');
    await mockJunctions();
    await state(btn,true);await state(turns,true);
    assert.deepEqual(await page.evaluate(()=>spoken),[]);
    await btn.click();await state(btn,false);await state(turns,true);
    assert.equal((await stored())[choiceKey],'4');
    await reopen('mock','junctions-only');
    await mockJunctions();
    await state(btn,false);await state(turns,true);
    await fix(1);await fix(2);
    assert.deepEqual(await page.evaluate(()=>spoken),[]);
    await turns.click();await state(turns,false);
    await reopen('mock','final-session');
    await mockJunctions();
    await fix(1);await fix(2);
    await state(btn,false);await state(turns,false);
    assert.deepEqual(await page.evaluate(()=>spoken),[]);
    assert.deepEqual(errors,[]);
    console.log('Route guide: per-driver and route preferences, reload, opt-in, native, personal/official, cross-midnight, stale, priority, scope, narrow layout and legacy checks passed.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
