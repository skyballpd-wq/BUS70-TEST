// Synthetic first login between runs. No location request or live account.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
(async()=>{
  const site='https://synthetic.test',base=path.resolve(__dirname,'..'),errors=[];
  const browser=await(process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):
    chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
  try{
    const page=await browser.newPage({viewport:{width:320,height:640},serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date('2099-01-08T10:05:00+09:00')});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!==site)return route.abort();
      const file=path.resolve(base,decodeURIComponent(url.pathname).slice(1)||'index.html');
      const type={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png'}[path.extname(file)];
      if(!type||!file.startsWith(base+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
      return route.fulfill({contentType:type,body:fs.readFileSync(file)});
    });
    await page.goto(site+'/');
    await page.evaluate(()=>{
      apiPost=async()=>({ok:false,message:'시험'});loadOperationData=async()=>{};
      refreshCockpitWeather=startDriverFleetTimer=armDriverAlarms=()=>{};
      authToken='synthetic';currentDriverId='mock';currentRole='';
      openDriverScreen({driverId:'mock',name:'시험',route:'5',status:'재직'},false,false,'',false);
      stopDriverLiveTimer();stopDriverFleetTimer();
      const date='2099-01-08';
      document.getElementById('workDate').value=date;
      const stops=Array.from({length:9},(_,i)=>({id:'demo-'+i,order:i+1,name:'가상'+i,lat:37+i*.002,lng:127,origin:i===0,turnaround:i===4}));
      const leg={startPlace:'가상0',turnPlace:'가상4',endPlace:'가상8'};
      lastSchedule={ok:true,type:'WORK',date,driverId:'mock',route:'5',temporalState:'CURRENT',routeProfile:{stops},
        trips:[{...leg,trip:2,startTime:'06:00',turnTime:'07:00',endTime:'08:00'},
          {...leg,trip:3,startTime:'10:00',turnTime:'11:00',endTime:'12:00'}],
        dispatch:{status:'확정',dispatchId:'mock-d',seq:1,vehicleId:'mock-v'},vehicle:{vehicleId:'mock-v',displayNo:'시험00가0001'},runLogs:[]};
      localStorage.setItem('BUS70_AUTO_LOCATION_mock','N');
      followCurrentTrip=true;locationTrackingActive=false;locationPermissionState='granted';nativeLocationEnabled=true;
      lastDriverPosition={timestamp:Date.now(),coords:{latitude:37,longitude:127,accuracy:6,speed:0}};
      window.starts=0;
      window.stops=0;
      Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
        watchPosition(){return ++window.starts;},clearWatch(){window.stops++;}
      }});
      renderSchedule(false);
      liveFleet.crossCheck={available:true,status:'AGREE',fetchedAt:Date.now(),fleet:[]};
      updateDriverLiveDashboard();
    });
    const result=await page.evaluate(()=>{
      const summary=document.getElementById('driverRecordingSummary'),help=document.getElementById('driverRecordingHelp');
      summary.click();
      return {label:summary.textContent,warn:summary.classList.contains('warning'),help:help.textContent,
        details:document.querySelector('.schedule-options').open,current:driverDisplayedContext(lastSchedule).trip.trip,
        runs:lastSchedule.runLogs.length};
    });
    assert.equal(result.current,3);assert.equal(result.runs,0);assert(result.details&&result.warn);
    assert.match(result.label,/발차 미기록/);assert.match(result.help,/이전 2탕 기록이 없습니다/);
    assert.match(result.help,/3탕 발차 시각/);
    const controls=await page.evaluate(()=>{
      const button=document.getElementById('recordingRetry'),summary=document.getElementById('driverRecordingSummary');
      resumeDriverLocationIfAllowed();
      const before=[!!document.getElementById('locationToggle'),button.hidden,window.starts,locationTrackingActive];
      const policy=document.getElementById('driverRecordingPolicy').textContent;
      stopDriverLocationTracking(true);locationPermissionState='denied';updateLocationPanel();
      resumeDriverLocationIfAllowed();
      const noPermission=summary.textContent,refused=window.starts;
      button.click();
      const empty=lastSchedule.runLogs.length;
      lastSchedule.runLogs=[{date:'2099-01-08',sequence:1,trip:3,actualStart:'10:01:02'}];
      updateDriverLiveDashboard();
      const saved=summary.textContent;
      gpsPendingCount=()=>2;updateDriverLiveDashboard();
      const pending=summary.textContent;
      const d=lastSchedule.dispatch,check=[
        {type:'REST'},{personalShared:true},{dispatchSource:'DRIVER_SHARED'},{driverId:'else'},
        {temporalState:'PAST'},{temporalState:'FUTURE'},{date:'2099-01-09'},
        {dispatch:{...d,status:'예정'}},{dispatch:{...d,predicted:true}},
        {dispatch:{...d,vehicleId:'other'}},{leaveContext:{dispatchConflict:true}}
      ].every(patch=>!!recordingBlock({...lastSchedule,...patch}));
      const activePayload=nativeSchedulePayload(lastSchedule).recordingEligible;
      lastSchedule.trips[1].deadheadDestination='가상복귀';
      lastSchedule.runLogs[0].actualEnd='12:00:12';resumeDriverLocationIfAllowed();
      const returning=locationTrackingActive;
      lastSchedule.runLogs[0].deadheadReturnedAt='12:12:12';resumeDriverLocationIfAllowed();
      resumeDriverLocationIfAllowed();
      const closed=[locationTrackingActive,window.starts,window.stops,gpsPendingCount(),nativeSchedulePayload(lastSchedule).recordingEligible];
      return {before,policy,noPermission,refused,empty,saved,pending,check,activePayload,returning,closed};
    });
    assert.deepEqual(controls.before,[false,true,1,true]);assert.match(controls.policy,/자동 기록/);
    assert.match(controls.noPermission,/위치 권한 필요/);assert.equal(controls.refused,1);
    assert.equal(controls.empty,0);assert.doesNotMatch(controls.saved,/미기록/);
    assert.match(controls.pending,/2건 전송 대기/);
    assert(controls.check&&controls.activePayload&&controls.returning);
    assert.deepEqual(controls.closed,[false,2,2,2,false]);assert.deepEqual(errors,[]);
    const states=await page.evaluate(()=>{
      const test=(requested,granted)=>{
        window.bus70NativeLocationStatus({driverId:'mock',permissionGranted:granted,permissionRequested:requested,
          active:false,events:[],versionCode:105});
        return locationPermissionState;
      };
      locationPermissionState='unknown';nativeRequestKey='';
      return [test(undefined,false),test(false,false),test(true,false),test(true,true)];
    });
    assert.deepEqual(states,['unknown','unknown','denied','granted']);assert.deepEqual(errors,[]);
    console.log('First use, independent trip numbering, mandatory start, permission, return and outbox checks passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
