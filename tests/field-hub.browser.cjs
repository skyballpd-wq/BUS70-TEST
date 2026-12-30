'use strict';
// Exercise the shipped page and field components, with a synthetic, in-memory session service.
// No account, Apps Script deployment, external requests, photos or printer are needed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright');
const base = path.resolve(__dirname,'..');
const site = 'https://synthetic.test';
const names = {driver:'시험기사',center:'시험정비',manager:'시험관리'};
const events = [], errors = [];
const sample=[{seq:1,vehicle:'9001',driverId:'driver',trips:[{no:1,start:'23:55',turn:'00:10',end:'00:40'}]}];
const checks=['X',...Array(9).fill('O')];
const expected=[
  ['driver','plan', {version:0,rows:sample}],
  ['driver','inspect',{vehicle:'9001',marks:checks,note:'합성 점검 항목'}],
  ['driver','post',{title:'합성 안내',text:'게시판 <b>문자</b> 시험'}],
  ['center','service',{id:'example',version:1,status:'received',result:''}],
  ['center','service',{id:'example',version:2,status:'working',result:''}],
  ['center','service',{id:'example',version:3,status:'done',result:'모의 정비 완료'}],
  ['center','comment',{post:'example-topic',text:'정비부 답글 시험'}],
  ['manager','plan',{version:1,rows:sample}]
];
// Scripted replies by step. Assert the outgoing UI contract, without any server dependencies.
function request(body) {
  const role=body.token.replace(/^fake-/,'');
  assert.ok(Object.hasOwn(names,role));
  assert.equal(body.action,'session');
  assert.equal(body.operation,'field36');
  assert.ok(['inspect','plan','board'].includes(body.tab));
  assert.ok(!body.route || body.route==='70-2');
  if (body.op!=='read') {
    assert.match(body.requestId,/^req-[0-9a-f]{32}$/);
    assert.deepEqual([role,body.op,body.payload],expected[events.length]);
    events.push({op:body.op,...body.payload});
  }
  const n=events.length;
  const data={role,name:names[role],date:body.date,shift:body.shift,office:'가상',route:'70-2',
    routes:[{office:'가상',route:'70-2'}],reference:'fixture-roster',vehicles:['9001','9002']};
  const at='2099-01-08 10:30';
  if(body.tab==='inspect'){
    data.myVehicles=n?['9001']:[];
    data.fromShared=role==='driver'&&n>0;
    data.inspections=n<2?[]:[{id:'example',vehicle:'9001',name:names.driver,marks:checks,note:'합성 점검 항목',
      version:n<4?1:n<5?2:n<6?3:4,status:n<4?'submitted':n<5?'received':n<6?'working':'done',
      result:n>=6?'모의 정비 완료':'',history:[]}];
  } else if(body.tab==='plan'){
    data.drivers=[{id:'driver',name:names.driver}];
    data.plan={version:n===0?0:n<8?1:2,driver:n?sample:[],manager:n>=8?sample:[],rows:n?sample:[],diffs:[],
      status:n===0?'empty':n<8?'shared':'matched',driverBy:n?names.driver:'',managerBy:n>=8?names.manager:''};
  } else {
    data.posts=n<3?[]:[{id:'example-topic',role:'driver',name:names.driver,at,title:'합성 안내',
      text:'게시판 <b>문자</b> 시험',comments:n<7?[]:[{id:'example-reply',role:'center',name:names.center,at,text:'정비부 답글 시험'}]}];
  }
  return {fieldVersion:36,ok:true,data,revision:String(n)};
}

(async()=>{
  const browser=await (process.env.BROWSER_ENGINE==='webkit' ? webkit.launch({headless:true}) :
    chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
  try {
    const page=await browser.newPage({viewport:{width:360,height:740},serviceWorkers:'block'});
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',dialog=>dialog.accept());
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if (url.origin!==site) return route.abort();
      const file=path.resolve(base,decodeURIComponent(url.pathname).slice(1)||'index.html');
      const types={'.html':'text/html','.css':'text/css','.js':'application/javascript',
        '.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
      const contentType=types[path.extname(file)];
      if (!file.startsWith(base+path.sep)||!contentType||!fs.existsSync(file)) return route.fulfill({status:404,body:''});
      return route.fulfill({contentType,body:fs.readFileSync(file)});
    });
    await page.exposeFunction('syntheticFieldRequest',body=>{
      try {return request(body);} catch(error){errors.push(error.message);throw error;}
    });
    await page.goto(site+'/');
    await page.evaluate(()=>{
      // Keep the verified-login path and real field hub. Other products cannot start background work.
      installGuide.start=()=>{};
      Bus70Notices.start=Bus70Maintenance.start=()=>{};
      if (globalThis.pilotDevices) globalThis.pilotDevices.start=()=>{};
      loadOperationData=loadMasterAdmin=loadAdjustmentScheduleOptions=async()=>{};
      resumeDriverLocationIfAllowed=refreshCockpitWeather=startDriverFleetTimer=armDriverAlarms=()=>{};
      apiPost=async body=>{
        if(body.operation!=='field36')return {ok:false,message:'합성 시험'};
        const result=await window.syntheticFieldRequest(body);
        if (window.holdRead&&body.op==='read') {
          window.holdRead=false;
          await new Promise(resolve=>{window.releaseRead=resolve;});
          window.readReturned=true;
        }
        return result;
      };
    });
    const field=page.locator('#busField');
    const q=sel=>field.locator(sel);
    const click=async locator=>{
      await locator.waitFor({state:'visible'});
      await locator.evaluate(node=>node.scrollIntoView({block:'center'}));
      await locator.click();
    };
    const tab=async name=>{
      await click(q('[data-tab="'+name+'"]'));
      await q({inspect:'.bf-ins',board:'.bf-feed',plan:'.bf-plan'}[name]).waitFor();
    };
    const login=async (role,verified=true)=>{
      await page.evaluate(({role,name,verified})=>{
        authToken='fake-'+role;
        openDriverScreen({name,driverId:role,route:'70-2',shift:'B',status:'재직'},
          false,role==='manager',role==='driver'?'':role.toUpperCase(),verified);
        stopDriverLiveTimer();stopDriverFleetTimer();
      },{role,name:names[role],verified});
      if (!verified) {
        assert.equal(await page.locator('#busFieldOpen').isVisible(),false);
        return;
      }
      await click(page.locator('#busFieldOpen'));
      await q('.bf-ins').waitFor();
      assert.match(await q('[data-f=heading]').innerText(),new RegExp(names[role]));
    };
    const logout=async()=>{
      await click(q('[data-f=close]'));
      await click(page.locator('#logoutButton'));
      await page.locator('#busFieldOpen').waitFor({state:'hidden'});
      assert.equal(await q('.bf-main').textContent(),'');
    };
    const fit=async label=>{
      for(const width of [320,390,960]) {
        await page.setViewportSize({width,height:760});
        const bounds=await field.evaluate(el=>{
          const wrap=el.querySelector('.bf-wrap');
          return {width:innerWidth,dialog:el.scrollWidth,available:el.clientWidth,
            outer:el.getBoundingClientRect().right,content:wrap.scrollWidth,inner:wrap.clientWidth};
        });
        if (process.env.CONTACT_LAYOUT_OUTPUT && width===390) {
          fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});
          await page.screenshot({path:path.join(process.env.CONTACT_LAYOUT_OUTPUT,'field-'+label.replace(/ /g,'-')+'.png')});
        }
        assert.ok(bounds.dialog<=bounds.available+1&&bounds.outer<=bounds.width+1&&bounds.content<=bounds.inner+1,
          label+' horizontal overflow '+JSON.stringify(bounds));
      }
      await page.setViewportSize({width:390,height:760});
    };
    const action=name=>click(q('[data-bp="'+name+'"]'));
    await login('driver',false);
    await login('driver');
    assert.equal(await q('[data-inspect]').count(),0);
    await tab('plan');
    await action('edit');
    await q('[data-bp-focus=r0vehicle]').selectOption('9001');
    await q('[data-bp-focus=r0driverId]').selectOption('driver');
    await action('addTrip-0');
    for(const [key,value] of Object.entries({start:'2355',turn:'0010',end:'0040'}))
      await q('[data-bp-focus=r0t0'+key+']').fill(value);
    await fit('driver plan');
    await action('review');
    await action('save');
    await q('.bp-times').waitFor();
    assert.match(await q('.bp-times').innerText(),/00:40/);
    assert.match(await q('.bf-plan').innerText(),/기사 공유 중/);

    await tab('inspect');
    await q('[data-inspect="9001"]').waitFor();
    await fit('driver inspection');
    for(let i=0;i<10;i++){
      const radio=q('[data-index="'+i+'"][value="'+(i===0?'X':'O')+'"]');
      await radio.evaluate(n=>n.scrollIntoView({block:'center'}));
      await radio.check();
    }
    await q('#bi-note').fill('합성 점검 항목');
    await click(q('[data-inspect] button[type=submit]'));
    await q('.bi-status.submitted').waitFor();
    assert.equal(events.at(-1).marks.length,10);
    await tab('board');
    await click(q('.bf-compose summary'));
    await q('[data-control=title]').fill('합성 안내');
    await q('[data-control=text]').fill('게시판 <b>문자</b> 시험');
    await click(q('.bf-compose button'));
    await q('.bf-topic').waitFor();
    assert.equal(await q('.bf-topic > p').innerText(),'게시판 <b>문자</b> 시험');
    await fit('staff feed');
    await logout();

    await login('center');
    await click(q('.bi-card summary'));
    for (const stage of ['received','working','done']) {
      if (!await q('.bi-card').evaluate(n=>n.open)) await click(q('.bi-card summary'));
      if (stage==='done') await q('[data-service] textarea').fill('모의 정비 완료');
      await click(q('[data-service] button[value='+stage+']'));
      await q('.bi-status.'+stage).waitFor();
    }
    assert.deepEqual(events.filter(e=>e.op==='service').map(e=>e.status),['received','working','done']);
    await tab('plan');
    assert.equal(await q('[data-bp=edit]').count(),0);
    await tab('board');
    await click(q('.bf-topic summary'));
    await q('.bf-topic textarea').fill('정비부 답글 시험');
    await click(q('.bf-topic button'));
    await q('.bf-comment').waitFor();
    assert.match(await q('.bf-comment').innerText(),/정비부 답글 시험/);
    await logout();

    await login('manager');
    await q('.bi-status.done').waitFor();
    assert.match(await q('.bi-result').innerText(),/모의 정비 완료/);
    assert.equal(await q('[data-service]').count(),0);
    await fit('manager status');
    // Capture the document generated by the real print handler and suppress the OS dialog.
    await page.evaluate(()=>{
      const descriptor=Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype,'contentWindow');
      Object.defineProperty(HTMLIFrameElement.prototype,'contentWindow',{...descriptor,get(){
        const win=descriptor.get.call(this);
        if(win&&this.title.includes('점검표')) win.print=()=>{
          const doc=this.contentDocument;
          window.paper={text:doc.body.innerText,rows:doc.querySelectorAll('tbody tr').length,
            headings:doc.querySelectorAll('thead th[colspan="2"]').length};
          win.dispatchEvent(new win.Event('afterprint'));
        };
        return win;
      }});
    });
    await click(q('[data-print]'));
    await page.waitForFunction(()=>Boolean(window.paper));
    const paper=await page.evaluate(()=>window.paper);
    assert.equal(paper.rows,17);
    assert.equal(paper.headings,10);
    assert.match(paper.text,/일일점검표/);
    assert.match(paper.text,/합성 점검 항목/);
    assert.match(paper.text,/9002/);
    await tab('plan');
    await action('edit');
    await action('copy');
    await action('review');
    await action('save');
    await q('.bp-times').waitFor();
    assert.match(await q('.bf-plan').innerText(),/두 표 일치/);
    assert.equal(events.length,expected.length);
    await tab('board');
    await click(q('.bf-topic summary'));
    assert.match(await q('.bf-comment').innerText(),/정비부 답글 시험/);

    await page.evaluate(()=>{window.holdRead=true;});
    await click(q('[data-f=refresh]'));
    await page.waitForFunction(()=>typeof window.releaseRead==='function');
    await page.evaluate(async()=>{
      await logout();
      window.releaseRead();
    });
    await page.waitForFunction(()=>window.readReturned);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
    assert.equal(await field.isVisible(),false);
    assert.equal(await q('.bf-main').textContent(),'');
    assert.equal(await page.locator('#busFieldOpen').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Synthetic field hub: driver, service, manager, print, plan, replies, widths and delayed logout passed.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
