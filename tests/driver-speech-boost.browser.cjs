'use strict';
// Play the Android WebView callbacks against the real driver controls. No audio or API is needed.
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
      resumeDriverLocationIfAllowed=refreshCockpitWeather=startDriverFleetTimer=armDriverAlarms=()=>{};
      authToken='synthetic';currentDriverId='mock';currentRole='';
      openDriverScreen({driverId:'mock',name:'시험',route:'5',status:'재직'},false,false,'',false);
      stopDriverLiveTimer();stopDriverFleetTimer();
      const date='2099-01-08';
      document.getElementById('workDate').value=date;
      lastSchedule={ok:true,type:'WORK',date,route:'5',temporalState:'CURRENT',
        trips:[{trip:1,startTime:'10:00',turnTime:'11:00',endTime:'12:00',startPlace:'가상기점',turnPlace:'가상회차',endPlace:'가상종점'}],
        dispatch:{dispatchId:'mock-d',seq:1,vehicleId:'mock-v'},vehicle:{vehicleId:'mock-v',displayNo:'시험00가0001'},
        runLogs:[{date,sequence:1,trip:1,actualStart:'10:00:00'}]};
      renderSchedule(false);
    });
    const button=page.locator('#driverSpeechBoost'),status=page.locator('#driverSpeechBoostStatus'),report=page.locator('#driverVoiceTestResult');
    assert.equal(await button.count(),0,'no native control on web-only sessions');
    await page.evaluate(()=>{
      window.requests=[];
      nativeAppVersion=103;
      window.reportTest=state=>bus70SafetyVoiceTest(JSON.stringify({state:'completed',versionCode:103,speechBoostState:state,mediaVolume:5,mediaMax:12}));
      window.Bus70Android={
        speechAudioSettings(){requests.push('read');bus70SpeechAudioSettings(JSON.stringify({enabled:false}));},
        setSpeechBoost(enabled){requests.push(enabled);},
        testSafetyVoice(){requests.push('test');reportTest('off');}
      };
      renderSchedule(false);
    });
    assert.equal(await button.getAttribute('aria-pressed'),'false');
    assert.match(await status.innerText(),/현재 설정 · 음성 강조 꺼짐/);
    await page.locator('#driverRoadSafety').getByText('음성 시험',{exact:true}).click();
    assert.match(await report.innerText(),/최근 음성 시험.*미디어 5\/12.*시험 당시 음성 강조 꺼짐/);
    await button.click();
    await page.evaluate(()=>{renderSchedule(false);bus70SpeechAudioSettings('bad reply');});
    assert(await button.isDisabled());
    assert.match(await status.innerText(),/저장/);
    await page.evaluate(()=>bus70SpeechAudioSettings('{"enabled":true}'));
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.match(await status.innerText(),/현재 설정 · 음성 강조 켜짐/);
    await page.evaluate(()=>{reportTest('off');renderSchedule(false);});
    assert.match(await status.innerText(),/음성 강조 켜짐/,'an earlier test cannot change the preference');
    assert.match(await report.innerText(),/최근 음성 시험.*시험 당시 음성 강조 꺼짐/);
    await page.evaluate(()=>reportTest('unsupported'));
    assert.match(await report.innerText(),/강조 미지원/);
    assert.doesNotMatch(await status.innerText(),/6 dB/);
    await page.evaluate(()=>reportTest('ready'));
    assert.match(await report.innerText(),/시험 당시 강조 처리 연결\(\+6 dB\)/);
    await button.click();await page.evaluate(()=>bus70SpeechAudioSettings({enabled:false}));
    assert.match(await status.innerText(),/기본 음량/);
    assert.equal(await button.getAttribute('aria-pressed'),'false');
    await button.click();
    await page.clock.fastForward(3200);
    assert.match(await status.innerText(),/확인하지 못했습니다/);
    assert.equal(await button.getAttribute('aria-pressed'),null);
    await button.click();
    assert.match(await status.innerText(),/현재 설정 · 음성 강조 꺼짐/);
    assert.deepEqual(await page.evaluate(()=>requests),['read','test',true,false,true,'read'],'retry reads the device without blindly toggling');
    await page.evaluate(()=>{Bus70Android.setSpeechBoost=()=>{throw Error('unavailable');};});
    await button.click();
    assert.equal(await button.innerText(),'설정 다시 확인');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.deepEqual(errors,[]);
    console.log('PASS · Speech setting, playback evidence, delayed reply and read-only recovery');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
