const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {chromium, webkit} = require('playwright');

(async () => {
  const browser = await (process.env.BROWSER_ENGINE === 'webkit' ? webkit.launch() :
    chromium.launch({executablePath:process.env.CHROME_BIN || undefined, args:['--no-sandbox']}));
  try {
    const scenarios = [
      {ua:'Android', offered:true}, {ua:'iPhone', offered:true}, {ua:'iPhone',standalone:true},
      {ua:'Macintosh',touch:5,offered:true}, {ua:'Macintosh',offered:true}, {ua:'Windows',offered:true,role:'MASTER'},
      {ua:'Android',standalone:true,offered:true}, {ua:'Android',role:'MANAGER',offered:true},{ua:'Android',role:'CENTER',offered:true},
      {ua:'Android',native:101,offered:true}, {ua:'Android',native:102}, {ua:'Android',native:103},
      {ua:'Android',offline:true,offered:true}, {ua:'Android',delayed:true}, {ua:'Android',handoff:true,offered:true}
    ];
    const payload = Buffer.from('signed APK download test fixture');
    const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
    const info = {ok:true,versionCode:102,filename:'BUS70-v102.apk',size:payload.length,sha256};
    for (const s of scenarios) {
      const page = await browser.newPage({userAgent:s.ua,viewport:{width:360,height:740},serviceWorkers:'block'});
      const errors = [];
      const downloads = [];
      page.on('download',d=>downloads.push(d.suggestedFilename()));
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(s => {
        Object.defineProperty(navigator,'standalone',{value:!!s.standalone});
        Object.defineProperty(navigator,'maxTouchPoints',{value:s.touch || 0});
        if (s.native) window.Bus70Android = {
          syncSchedule(){},
          locationStatus(){
            // The package version is available even before a tracking schedule has an owner.
            queueMicrotask(()=>window.bus70NativeLocationStatus(JSON.stringify({versionCode:s.native,driverId:''})));
          }
        };
      },s);
      await page.route('**/*',route=>{
        const u=new URL(route.request().url());
        if(u.origin !== 'https://example.test') return route.abort();
        const file=decodeURIComponent(u.pathname).slice(1)||'index.html';
        if(file.includes('..')||!fs.existsSync(file))return route.fulfill({status:404,body:''});
        const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[path.extname(file)];
        return route.fulfill({contentType:type||'application/octet-stream',body:fs.readFileSync(file)});
      });
      await page.goto('https://example.test/'+(s.handoff?'#driver-install':''));
      const dialog = page.locator('#driverInstallDialog');
      const get=page.locator('#driverInstallGet'),retry=page.locator('#driverInstallRetry');
      const close=page.locator('#driverInstallClose'),menu=page.locator('#driverInstallMenu');
      const external=page.locator('#driverInstallExternal');
      const requests=()=>page.evaluate(()=>window.installRequests);
      const approvedLogin=()=>page.evaluate(role=>openDriverScreen(fixtureDriver,false,false,role,true),s.role||'');
      assert.equal(await dialog.isVisible(),false);
      await page.evaluate(({s,info,bytes})=>{
        window.fixtureDriver={driverId:'TEST',name:'시험기사',route:'70',status:'재직'};
        authToken='TEST-SESSION';
        window.installRequests=[];
        window.releaseInfo=info;
        window.releaseMode=s.offline?'offline':s.delayed?'wait':'ready';
        window.packageMode='corrupt';
        if(s.handoff){
          const key='bus70.onboard.8925.'+JSON.stringify(['TEST','','Android']);
          localStorage.setItem(key,'web');
          localStorage.setItem(key+'.release',String(info.versionCode));
        }
        apiPost=async body=>{
          if(!['driverInstallInfo','driverInstallApk'].includes(body.operation))return {ok:false};
          installRequests.push(body.operation);
          if(body.action!=='session'||body.token!=='TEST-SESSION')throw Error('Expected the verified session');
          if(body.operation==='driverInstallInfo'){
            if(releaseMode==='wait')await new Promise(resolve=>{window.releaseResponse=resolve;});
            return releaseMode==='offline'?{ok:false,error:'INSTALL_UNAVAILABLE'}:{...releaseInfo};
          }
          if(packageMode==='denied')return {ok:false,error:'INSTALL_UNAVAILABLE'};
          if(packageMode==='changed')return {...releaseInfo,versionCode:103,filename:'BUS70-v103.apk',apkBase64:bytes};
          return {...releaseInfo,apkBase64:packageMode==='corrupt'?btoa('X'+atob(bytes).slice(1)):bytes};
        };
        openDriverScreen(fixtureDriver,false,false,s.role||'',false);
      },{s,info,bytes:payload.toString('base64')});
      assert.equal(await dialog.isVisible(),false);
      assert.deepEqual(await requests(),[],'a cached profile must not access private installation services');
      await approvedLogin();
      const driverAndroid=s.ua==='Android'&&!s.role;
      assert.deepEqual(await requests(),driverAndroid?['driverInstallInfo']:[],'login can check release metadata only');
      if(s.delayed){
        await page.evaluate(()=>{showLoginScreen();releaseResponse();});
        assert.equal(await dialog.isVisible(),false,'a stale response cannot reopen the signed-out guide');
        assert.equal(await menu.isVisible(),false);
      }
      if(s.offered)await dialog.waitFor();
      assert.equal(await dialog.isVisible(),!!s.offered);
      if(s.native&&!s.offered){
        await menu.click();
        await dialog.getByText(/업데이트할 필요가 없습니다/).waitFor();
        assert.equal(await external.isVisible(),false,'never offer an older version');
        assert.equal(await get.isVisible(),false);
        await close.click();
      }
      const browserDownload=driverAndroid&&!s.native&&!s.offline&&!s.delayed&&!s.handoff;
      if(s.offered) {
        assert.equal(await dialog.evaluate(el=>el.matches(':modal')),false,'first guide leaves the dispatch screen usable');
        if(driverAndroid&&!s.offline){
          // A full-height live dashboard is normally ordered before the login bar.
          // A new release must be visible without scrolling below that dashboard.
          const order=await page.evaluate(()=>{
            document.body.classList.add('live-first-screen');
            const o=['driverInstallDialog','schedulePanel'].map(id=>Number(getComputedStyle(document.getElementById(id)).order));
            document.body.classList.remove('live-first-screen');
            return o;
          });
          assert.ok(order[0]<order[1],'show the nonmodal guide before the full-screen schedule');
        }
        if(!s.native)assert.equal(await get.isVisible(),true);
        if(!s.native)assert.equal(await page.getByRole('button',{name:'웹으로 계속'}).isVisible(),true);
        if(s.ua==='iPhone'||s.touch) {
          assert.equal(await get.innerText(),'홈 화면 추가 안내');
          await get.click();
          await page.getByText(/Safari에서 공유/).waitFor();
        }
        if(s.role||(!s.touch&&s.ua==='Macintosh')){
          assert.equal(await get.innerText(),'웹 앱 설치 안내');
          await get.click();
          assert.equal(await page.locator('#driverInstallRetry').getAttribute('href'),null);
          await page.evaluate(()=>{
            window.prompts=0;
            const event=new Event('beforeinstallprompt',{cancelable:true});
            event.prompt=async()=>{window.prompts++;return {outcome:'dismissed'}};
            window.dispatchEvent(event);
          });
          await page.locator('#driverInstallPwa').click();
          assert.equal(await page.evaluate(()=>window.prompts),1);
          await page.getByText(/설치를 취소/).waitFor();
        }
        if(s.native){
          assert.match(await dialog.innerText(),/101/);
          assert.match(await dialog.innerText(),/102/);
          assert.equal(await close.innerText(),'나중에');
          assert.equal(await external.isVisible(),true);
          assert.equal(await external.getAttribute('href'),'https://pilot.sosin.win/#driver-install');
          assert.equal(await get.isVisible(),false);
        }else if(s.offline){
          assert.equal(await get.innerText(),'다시 확인');
          await page.evaluate(()=>{releaseMode='ready';});
          await get.click();
          await dialog.getByRole('button',{name:'v102 설치 파일 받기'}).waitFor();
          assert.deepEqual(await requests(),['driverInstallInfo','driverInstallInfo'],'retrying metadata is not consent to download');
        }else if(s.handoff){
          assert.equal(new URL(page.url()).hash,'','external handoff is consumed once');
          assert.equal(await get.innerText(),'v102 설치 파일 받기');
        }else if(browserDownload) {
          assert.equal(await get.innerText(),'v102 설치 파일 받기');
          // Mismatched bytes, revoked availability and a changed release all need fresh consent.
          for(const mode of ['corrupt','denied','changed']){
            await page.evaluate(value=>{packageMode=value;},mode);
            await get.click();
            await dialog.getByRole('button',{name:'다시 확인'}).waitFor();
            assert.match(await page.locator('#driverInstallStatus').innerText(),/설치 파일을 받을 수 없습니다/);
            assert.equal(await retry.getAttribute('href'),null);
            assert.deepEqual(downloads,[]);
            await get.click();
            await dialog.getByRole('button',{name:'v102 설치 파일 받기'}).waitFor();
            assert.equal((await requests()).at(-1),'driverInstallInfo');
          }
          await page.evaluate(()=>{packageMode='valid';});
          const [download]=await Promise.all([page.waitForEvent('download'),get.click()]);
          assert.equal(download.suggestedFilename(),info.filename);
          assert.ok((await fs.promises.readFile(await download.path())).equals(payload));
          assert.equal((await requests()).filter(x=>x==='driverInstallApk').length,4);
        }
        await close.click();
        assert.equal(await dialog.isVisible(),false);
        if(s.native){
          await page.evaluate(()=>Bus70Android.locationStatus());
          assert.equal(await dialog.isVisible(),false,'status polling must respect postponement');
          await approvedLogin();
          await external.waitFor();
          await close.click();
        }else{
          await approvedLogin();
          assert.equal(await dialog.isVisible(),false,'respect the choice for this release');
        }
        await menu.click();
        assert.equal(await dialog.isVisible(),true);
        assert.equal(await dialog.evaluate(el=>el.matches(':modal')),true);
        if(s.native)await external.waitFor();
        if(browserDownload){
          await close.click();
          await page.evaluate(()=>{releaseInfo={...releaseInfo,versionCode:103,filename:'BUS70-v103.apk'};});
          await approvedLogin();
          await dialog.waitFor();
          assert.match(await dialog.innerText(),/103/,'the previous choice must not suppress a new release');
          assert.equal((await requests()).filter(x=>x==='driverInstallApk').length,4);
        }
        await page.evaluate(()=>showLoginScreen());
        assert.equal(await dialog.isVisible(),false);
        assert.equal(await retry.getAttribute('href'),null);
      }
      if(!driverAndroid)assert.deepEqual(await requests(),[]);
      if(!browserDownload)assert.equal((await requests()).includes('driverInstallApk'),false);
      assert.deepEqual(downloads,browserDownload?[info.filename]:[]);
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally { await browser.close(); }
  console.log('Mobile first sign-in and package download checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
