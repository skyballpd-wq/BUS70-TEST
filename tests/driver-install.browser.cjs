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
      {ua:'Macintosh',touch:5,offered:true}, {ua:'Macintosh',offered:true},{ua:'Windows',offered:true,role:'MASTER'}, {ua:'Android',native:true},
      {ua:'Android',standalone:true,offered:true}, {ua:'Android',role:'MANAGER',offered:true},{ua:'Android',role:'CENTER',offered:true}
    ];
    const payload = Buffer.from('signed APK download test fixture');
    const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
    for (const s of scenarios) {
      const page = await browser.newPage({userAgent:s.ua,viewport:{width:360,height:740},serviceWorkers:'block'});
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(s => {
        Object.defineProperty(navigator,'standalone',{value:!!s.standalone});
        Object.defineProperty(navigator,'maxTouchPoints',{value:s.touch || 0});
        if (s.native) window.Bus70Android = {syncSchedule(){}};
      },s);
      await page.route('**/*',route=>{
        const u=new URL(route.request().url());
        if(u.origin !== 'https://example.test') return route.abort();
        const file=decodeURIComponent(u.pathname).slice(1)||'index.html';
        if(file.includes('..')||!fs.existsSync(file))return route.fulfill({status:404,body:''});
        const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[path.extname(file)];
        return route.fulfill({contentType:type||'application/octet-stream',body:fs.readFileSync(file)});
      });
      await page.goto('https://example.test/');
      const dialog = page.locator('#driverInstallDialog');
      assert.equal(await dialog.isVisible(),false);
      await page.evaluate(role=>{
        window.fixtureDriver={driverId:'TEST',name:'시험기사',route:'70',status:'재직'};
        authToken='TEST-SESSION';
        apiPost=async()=>({ok:false});
        openDriverScreen(fixtureDriver,false,false,role,false);
      },s.role||'');
      assert.equal(await dialog.isVisible(),false);
      await page.evaluate(role=>openDriverScreen(fixtureDriver,false,false,role,true),s.role||'');
      assert.equal(await dialog.isVisible(),!!s.offered);
      if(s.offered) {
        assert.equal(await dialog.evaluate(el=>el.matches(':modal')),false,'first guide leaves the dispatch screen usable');
        const get=page.locator('#driverInstallGet');
        assert.equal(await get.isVisible(),true);
        assert.equal(await page.getByRole('button',{name:'웹으로 계속'}).isVisible(),true);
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
        if(s.ua==='Android'&&!s.role) {
          await get.click();
          await page.getByText(/설치 파일을 받을 수 없습니다/).waitFor();
          await page.evaluate(f=>{apiPost=async()=>f;},{ok:true,filename:'BUS70-v101.apk',size:payload.length,apkBase64:payload.toString('base64'),sha256});
          const [download]=await Promise.all([page.waitForEvent('download'),get.click()]);
          assert.equal(download.suggestedFilename(),'BUS70-v101.apk');
          assert.ok((await fs.promises.readFile(await download.path())).equals(payload));
        }
        await page.locator('#driverInstallClose').click();
        await page.evaluate(role=>openDriverScreen(fixtureDriver,false,false,role,true),s.role||'');
        assert.equal(await dialog.isVisible(),false);
        await page.locator('#driverInstallMenu').click();
        assert.equal(await dialog.isVisible(),true);
        assert.equal(await dialog.evaluate(el=>el.matches(':modal')),true);
        await page.evaluate(()=>showLoginScreen());
        assert.equal(await dialog.isVisible(),false);
        assert.equal(await page.locator('#driverInstallRetry').getAttribute('href'),null);
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally { await browser.close(); }
  console.log('Mobile first sign-in and package download checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
