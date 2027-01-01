// Synthetic driver, isolated local component. No service, storage or real print job.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const base = path.resolve(__dirname, '..');

async function exercise(browser, width) {
  const page = await browser.newPage({viewport:{width,height:820},serviceWorkers:'block',timezoneId:'Asia/Seoul'});
  const errors = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => r.abort());
  await page.setContent('<!doctype html><html lang="ko"><body><main id="root"></main></body></html>');
  await page.addStyleTag({path:path.join(base,'driver-history.css')});
  await page.addScriptTag({path:path.join(base,'driver-history.js')});
  await page.evaluate(() => {
    window.calls = [];
    window.papers = [];
    const frame = HTMLIFrameElement.prototype;
    const getWindow = Object.getOwnPropertyDescriptor(frame,'contentWindow').get;
    Object.defineProperty(frame,'contentWindow',{get() {
      const w = getWindow.call(this);
      if (w) w.print = () => {
        papers.push({title:this.title, text:w.document.body.textContent});
        w.dispatchEvent(new w.Event('afterprint'));
      };
      return w;
    }});
    window.account = {token:'SYN-TOKEN',driverId:'mock',role:'',verified:true};
    window.mode = 'normal';
    const api = async body => {
      calls.push(body);
      const reply = {ok:true,historyVersion:1,period:body.period,owner:mode==='wrong'?'other':'mock',
        warnings:[],name:'SYN-PRIVATE',days:[{date:'2027-01-02',assigned:true,worked:true,leave:false,off:false,
          routes:['70-2'],note:'SYN-PRIVATE',runs:[{sequence:1,trip:2,start:'05:10:00',turn:'06:15:00',
            end:'07:30:00',empId:'SYN-PRIVATE'}]}]};
      if (mode==='hold') await new Promise(resolve => {window.release = resolve;});
      return reply;
    };
    window.panel = Bus70History.mount({root:document.getElementById('root'),session:()=>({...account}),
      api,today:()=>'2027-01-02'});
    panel.open('2027-01-02');
  });
  const result = page.locator('[data-history-result]');
  const read = page.locator('[data-history-read]');
  const print = page.locator('[data-history-print]');
  assert.equal(await page.locator('[data-history-date]').inputValue(),'2027-01-02');
  for (const [kind,period] of [['day','2027-01-02'],['month','2027-01'],['year','2027']]) {
    await page.locator('[data-period="'+kind+'"]').click();
    await read.click();
    await page.waitForFunction(() => !document.querySelector('[data-history-print]').disabled);
    assert.deepEqual(await page.evaluate(() => calls.at(-1)),
      {action:'session',operation:'personalHistory',token:'SYN-TOKEN',period});
    const text = await result.textContent();
    assert.ok(text.includes(period+' 내 근무·휴무 내역'));
    assert.match(text,/05:10/);
    if (kind==='year') assert.match(text,/월별 합계/);
    assert.doesNotMatch(text,/SYN-PRIVATE|SYN-TOKEN/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth+1),kind+' overflows '+width);
    const count = await page.evaluate(() => papers.length);
    await print.click();
    await page.waitForFunction(n => papers.length===n+1,count);
    const paper = await page.evaluate(() => papers.at(-1));
    assert.equal(paper.title,'내 근무·휴무 내역 인쇄');
    assert.ok(paper.text.includes(period+' 내 근무·휴무 내역'));
    assert.equal(paper.text.includes('05:10'),kind==='day','include trip details by default for daily prints only');
    assert.doesNotMatch(paper.text,/SYN-PRIVATE|SYN-TOKEN/);
  }
  await page.locator('[data-history-trips]').check();
  await print.click();
  await page.waitForFunction(() => papers.length===4);
  assert.match(await page.evaluate(() => papers.at(-1).text),/05:10/);

  await page.evaluate(() => {mode='wrong';});
  await read.click();
  assert.ok(await print.isDisabled());
  assert.doesNotMatch(await result.textContent(),/05:10|70-2|SYN-PRIVATE/);

  await page.evaluate(() => {mode='hold';});
  await read.click();
  await page.waitForFunction(() => typeof window.release==='function');
  await page.evaluate(async () => {
    panel.reset();
    account = {token:'',driverId:'',role:'',verified:false};
    release();
    await new Promise(resolve => requestAnimationFrame(resolve));
  });
  assert.doesNotMatch(await page.locator('#root').textContent(),/05:10|70-2|SYN-PRIVATE/);
  assert.equal(await page.locator('iframe').count(),0);
  for (const change of [{role:'MASTER'},{verified:false}]) {
    await page.evaluate(change => {
      account = {token:'SYN-TOKEN',driverId:'mock',role:'',verified:true,...change};
      panel.open('2027-01-02');
    },change);
    assert.ok(await page.locator('#root').isHidden());
    assert.ok(await print.isDisabled());
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

module.exports = async browser => {
  for (const width of [320,1100]) await exercise(browser,width);
  console.log('Personal history: day/month/year, isolated printing, ownership and stale logout checks passed.');
};
if (require.main === module) (async () => {
  const browser = await (process.env.BROWSER_ENGINE==='webkit' ? webkit.launch()
    : chromium.launch({executablePath:process.env.CHROME_BIN || undefined,args:['--no-sandbox']}));
  try { await module.exports(browser); } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
