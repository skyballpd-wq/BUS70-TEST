// Isolated browser checks. Serve only local assets and fabricate every API response.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require('playwright');
const base = path.resolve(__dirname, '..');
const site = 'https://synthetic.test';
const types = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.png':'image/png', '.webmanifest':'application/manifest+json' };

async function assets(route) {
  const url = new URL(route.request().url());
  if (url.origin !== site || route.request().method() !== 'GET') return route.abort();
  const file = path.resolve(base, decodeURIComponent(url.pathname).slice(1) || 'index.html');
  const contentType = types[path.extname(file)];
  if (!contentType || !file.startsWith(base + path.sep) || !fs.existsSync(file)) {
    return route.fulfill({status:404, body:''});
  }
  return route.fulfill({ contentType, body:fs.readFileSync(file) });
}

async function checkWidth(page, selector) {
  const dims = await page.locator(selector).evaluate(node => ({
    panelOverflow:node.scrollWidth - node.clientWidth,
    left:node.getBoundingClientRect().left,
    right:node.getBoundingClientRect().right - innerWidth
  }));
  assert.ok(dims.panelOverflow <= 1 && dims.left >= -1 && dims.right <= 1,
    selector + ' overflows the viewport ' + JSON.stringify(dims));
}

async function exercise(browser, width) {
  const page = await browser.newPage({viewport:{width,height:850},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', assets);
  await page.goto(site + '/');
  await page.evaluate(() => {
    const drivers = ['가상보고','가상대기'].map((name, i) => ({
      driverId:'SYN-DRIVER-' + i, route:'70-2', shift:'A', name, status:'재직', driverType:'노선'
    }));
    window.pilotCalls = [];
    window.gpsRequests = 0;
    Object.defineProperty(navigator, 'geolocation', {configurable:true,value:{
      getCurrentPosition(){window.gpsRequests++;},
      watchPosition(){return ++window.gpsRequests;},
      clearWatch(){}
    }});
    apiPost = async body => {
      if (body.operation === 'masterAdminBootstrap')
        return {ok:true, accounts:[], workChanges:[], drivers, canManageAccounts:currentRole === 'MASTER'};
      if (body.operation === 'driverSignupList') return {ok:true,requests:[]};
      if (body.operation === 'deviceReport') window.pilotCalls.push('report');
      if (body.action === 'managerAccountList' && body.operation === 'deviceList') {
        window.pilotCalls.push(currentRole || 'DRIVER');
        if (window.holdReport) await new Promise(resolve => {window.releaseReport = resolve;});
        const at = Date.now();
        const report = {id:drivers[0].driverId,at,mode:'native',os:'Android',permission:'granted',
          gps:'fresh',voice:'completed',version:'89.46',build:105};
        return {ok:true,at,devices:[report,{...report,id:'SYN-NOT-ON-ROSTER',build:97531}]};
      }
      return {ok:false,message:'가상 데이터 없음'};
    };
    loadOperationData = async () => {};
    refreshCockpitWeather = startDriverFleetTimer = armDriverAlarms = () => {};
    authToken = 'SYN-DRIVER-SESSION';
    openDriverScreen(drivers[0],false,false,'',false);
    stopDriverLiveTimer();
    stopDriverFleetTimer();
    lastSchedule = null;
    locationPermissionState = 'denied';
  });
  await page.locator('[data-driver-menu="ALERT"]').click();
  const self = page.locator('#driverReadiness');
  await self.waitFor({state:'visible'});
  assert.match(await self.innerText(), /위치|GPS/);
  assert.match(await self.innerText(), /배차|운행/);
  assert.equal(await page.locator('#deviceSharing').isChecked(),false);
  assert.equal(await page.evaluate(() => window.gpsRequests),0);
  assert.deepEqual(await page.evaluate(() => window.pilotCalls),[]);
  await checkWidth(page, '#driverReadiness');
  await page.locator('#alertSettings .driver-screen-back').click();
  assert.equal(await self.isVisible(),false);
  await page.evaluate(() => {
    showLoginScreen('');
    authToken = 'SYN-MASTER-SESSION';
    openDriverScreen({driverId:'SYN-MASTER',name:'가상관리'},false,true,'MASTER',false);
    initManagerWorkspace();
    showManagerPage('HOME',false);
    return loadMasterAdmin();
  });
  await page.locator('[data-manager-page="ROSTER"]').click();
  const list = page.locator('#deviceList');
  await list.waitFor({state:'visible'});
  await page.waitForFunction(() => document.getElementById('deviceList').textContent.includes('가상보고'));
  const count = await page.evaluate(() => window.pilotCalls.length);
  await page.locator('#deviceRefresh').click();
  await page.waitForFunction(n => window.pilotCalls.length > n &&
    document.getElementById('deviceList').textContent.includes('가상보고'),count);
  const text = await list.textContent();
  for (const label of ['가상보고','가상대기','미확인','89.46','105']) assert.ok(text.includes(label),label);
  assert.doesNotMatch(text, /97531|SYN-DRIVER|SYN-NOT-ON-ROSTER|SYN-MASTER-SESSION/, 'unexpected identity or private value');
  assert.ok((await page.evaluate(() => window.pilotCalls)).every(role => role === 'MASTER'));
  await checkWidth(page, '#deviceList');

  // A slow response from the master must never populate a subsequent office session.
  await page.evaluate(() => {window.holdReport = true;});
  await page.locator('#deviceRefresh').click();
  await page.waitForFunction(() => typeof window.releaseReport === 'function');
  const callsBeforeLogout = await page.evaluate(() => window.pilotCalls.length);
  await page.evaluate(async () => {
    showLoginScreen('');
    authToken = 'SYN-OFFICE-SESSION';
    openDriverScreen({driverId:'SYN-OFFICE',name:'가상소장'},false,true,'MANAGER',false);
    initManagerWorkspace();
    showManagerPage('ROSTER',false);
    window.holdReport = false;
    window.releaseReport();
    await new Promise(resolve => requestAnimationFrame(() => resolve()));
  });
  assert.equal(await list.isVisible(),false);
  assert.doesNotMatch(await list.textContent(), /가상보고|가상대기|89\.46/);
  assert.equal(await page.evaluate(() => window.pilotCalls.length),callsBeforeLogout);
  assert.deepEqual(errors,[]);
  await page.close();
}

module.exports = async browser => {
  for (const width of [320,1100]) await exercise(browser,width);
  console.log('Driver readiness, no sharing or GPS requests by default, refresh and role isolation passed.');
};

if (require.main === module) (async () => {
  const browser = await (process.env.BROWSER_ENGINE === 'webkit' ? webkit.launch({headless:true})
    : chromium.launch({headless:true,executablePath:process.env.CHROME_BIN || undefined,args:['--no-sandbox']}));
  try {
    await module.exports(browser);
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
