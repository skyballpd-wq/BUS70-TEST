'use strict';
// Exercise the shipped page and field components, with a synthetic, in-memory session service.
// No account, Apps Script deployment, external requests, photos or printer are needed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium, webkit} = require('playwright');
require('node:child_process').execFileSync(process.execPath,[require.resolve('./route-guide.browser.cjs')],{stdio:'inherit'});
const base = path.resolve(__dirname,'..');
const site = 'https://synthetic.test';
const names = {driver:'시험기사',center:'시험정비',manager:'시험관리'};
const events = [], errors = [];
let parked=null, feedback=null, support=null;
// One duty crossing midnight. These are scripted service replies, not payroll calculations.
const clockLog=[];
const clockSteps=[
  ['TO_WORK','23:20'],['IN','23:40'],['START','23:45'],['DRIVE','23:55'],['STOP','00:40'],
  ['REST','00:40'],['RESUME','00:50'],['END','00:54'],['OUT','00:54'],['HOME','01:14']
];
let clockDate, nextDate;
function clockReply(data){
  const driver=data.role==='driver', last=clockLog.at(-1)?.event;
  const allowed={TO_WORK:['IN'],IN:['START'],START:['DRIVE','REST','END'],DRIVE:['STOP'],
    STOP:['DRIVE','REST','END'],REST:['RESUME'],RESUME:['DRIVE','REST','END'],END:['OUT'],OUT:['HOME'],HOME:[]};
  const summary=last==='HOME'?{drive:2700,work:3540,rest:600,night:3540,presence:4440}:{};
  if(driver&&last==='HOME')Object.assign(summary,{commuteIn:1200,commuteOut:1200});
  const clock={summary,version:clockLog.length,allowed:driver?(allowed[last]||['TO_WORK','IN']):[],
    events:clockLog.filter(row=>driver||!['TO_WORK','HOME'].includes(row.event)),
    runs:clockLog.length>=5?[{seq:1,trip:1,start:clockLog[3].at,end:clockLog[4].at}]:[]};
  if(driver){data.clock=clock;data.clockKey='test-clock-owner-v1-1234567890abcdef';}
  else data.team=[{name:names.driver,clock}];
}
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
  assert.ok(['inspect','plan','board','office','clock'].includes(body.tab));
  assert.ok(!body.route || body.route==='70-2');
  if (body.op!=='read') {
    assert.match(body.requestId,/^req-[0-9a-f]{32}$/);
    if(body.tab==='clock'){
      assert.equal(role,'driver');
      assert.equal(body.op,'record');
      assert.equal(body.date,clockDate);
      assert.equal(body.shift,'B');
      const version=clockLog.length;
      const [event,hm]=clockSteps[version];
      const reason=event==='END'?'MAINTENANCE':'';
      assert.deepEqual(body.payload,{event,reason,version,...(event==='END'?{finish:true}:{})});
      clockLog.push({event,reason,at:(version<4?clockDate:nextDate)+' '+hm+':00'});
      if(event==='END')clockLog.push({event:'OUT',reason:'',at:nextDate+' '+hm+':00'});
    }else if(body.tab==='office'&&body.op==='park'){
      assert.deepEqual([role,body.payload],['driver',{vehicle:'9001',note:'가상 주차'}]);
      parked=body.payload;
    }else if(body.tab==='office'&&body.op==='case'){
      assert.deepEqual([role,body.payload],['manager',{action:'open',kind:'dispatch',vehicle:'9001',text:'합성 요청'}]);
      support=body.payload;
    }else if(body.tab==='board'&&body.op==='post'&&body.payload.title.startsWith('[앱 의견 · ')){
      assert.deepEqual([role,body.payload],['manager',{title:'[앱 의견 · 오류 신고] 모의 화면',text:'<i>시험</i>'}]);
      feedback=body.payload;
    }else{
      assert.deepEqual([role,body.op,body.payload],expected[events.length]);
      events.push({op:body.op,...body.payload});
    }
  }
  const n=events.length;
  const data={role,name:names[role],date:body.date,shift:body.shift,office:'가상',route:'70-2',
    routes:[{office:'가상',route:'70-2'}],reference:'fixture-roster',vehicles:['9001','9002']};
  const at='2099-01-08 10:30';
  if(body.tab==='clock'){
    assert.ok(['driver','manager'].includes(role));
    clockReply(data);
    return {fieldVersion:36,ok:true,data,revision:'clock-'+clockLog.length};
  } else if(body.tab==='inspect'){
    data.myVehicles=n?['9001']:[];
    data.fromShared=role==='driver'&&n>0;
    data.inspections=n<2?[]:[{id:'example',vehicle:'9001',name:names.driver,marks:checks,note:'합성 점검 항목',
      version:n<4?1:n<5?2:n<6?3:4,status:n<4?'submitted':n<5?'received':n<6?'working':'done',
      result:n>=6?'모의 정비 완료':'',history:[]}];
  } else if(body.tab==='plan'){
    data.drivers=[{id:'driver',name:names.driver}];
    data.plan={version:n===0?0:n<8?1:2,driver:n?sample:[],manager:n>=8?sample:[],rows:n?sample:[],diffs:[],
      status:n===0?'empty':n<8?'shared':'matched',driverBy:n?names.driver:'',managerBy:n>=8?names.manager:''};
  } else if(body.tab==='office'){
    data.targetOffice='가상 지원';
    data.loanVehicles=['9001'];
    data.parking={location:'시험 구역',effective:'2099-01-01',vehicles:[{vehicle:'9001',parked:!!parked,note:parked?.note,at}]};
    data.cases=support?[{...support,id:'fake',source:data.office,target:data.targetOffice,route:data.route,status:'requested',
      version:1,actions:['comment'],history:[{action:'open',office:data.office,role:'manager',name:names.manager,text:support.text,at}]}]:[];
  } else {
    data.posts=n<3?[]:[{id:'example-topic',role:'driver',name:names.driver,at,title:'합성 안내',
      text:'게시판 <b>문자</b> 시험',comments:n<7?[]:[{id:'example-reply',role:'center',name:names.center,at,text:'정비부 답글 시험'}]}];
    if(feedback)data.posts.unshift({id:'example-feedback',role:'manager',name:names.manager,at,...feedback,comments:[]});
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
        if(body.operation==='staff37' && body.code==='A'.repeat(32))return {
          ok:true,name:'시험정비',role:'center',shift:'B',office:'가상',token:'fake-center'
        };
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
      await q({inspect:'.bf-ins',board:'.bf-feed',plan:'.bf-plan',office:'.bf-office',clock:'.bf-clock'}[name]).waitFor();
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
    await page.evaluate(()=>{
      const date=document.getElementById('workDate').value,route='70-2',shift='B';
      lastSchedule={ok:true,type:'WORK',date,route,driverId:currentDriverId,readOnly:true,personalShared:true,verificationStatus:'shared',sharedVersion:1,
        scheduleSource:'DRIVER_SHARED',leaveContext:{date,shift,available:true},dispatch:{seq:1,date,shift,route,vehicleNo:'9901'},vehicle:{no:'9901',route},
        trips:[{trip:1,sequence:1,startTime:'21:50',turnTime:'23:10',endTime:'00:45'}]};
      renderSchedule();
    });
    assert.match(await page.locator('#scheduleResult').textContent(),/본인 안내용.*익일 00:45/);
    assert.equal(await page.locator('#scheduleResult .bf-own button').count(),3);
    assert.equal(await page.locator('#scheduleResult .bf-own').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.evaluate(()=>{lastSchedule=null;renderSchedule();});
    assert.equal(await q('[data-inspect]').count(),0);
    await tab('plan');
    await action('edit');
    await click(q('[data-bp-scanner] summary'));
    await fit('driver scan');
    assert.equal(await q('[data-bp-file]').count(),2);
    await click(q('[data-bp-scanner] summary'));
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
    await tab('office');
    assert.equal(await q('[data-open]').count(),0);
    await q('[data-park] textarea').fill('가상 주차');
    await fit('driver parking');
    await click(q('[data-park] button'));
    await q('[data-park]').waitFor({state:'detached'});
    assert.match(await q('.bo-park').innerText(),/가상 주차/);
    await tab('clock');
    clockDate=await q('[data-f=date]').inputValue();
    nextDate=new Date(Date.parse(clockDate+'T00:00:00Z')+86400000).toISOString().slice(0,10);
    for(const [event] of clockSteps){
      if(event==='OUT')continue;
      const button=q('.bf-clock button[value="'+event+'"]');
      if(event==='END'){
        await fit('clock driver');
        const select=q('.bf-clock [data-bc-reason]');
        assert.deepEqual(await select.locator('option').evaluateAll(list=>list.map(o=>o.value)),
          ['','CHARGED','NO_CHARGE','MAINTENANCE']);
        await click(button);
        await q('.bf-msg.warn').waitFor();
        assert.equal(clockLog.length,7);
        await select.selectOption('MAINTENANCE');
      }
      await click(button);
      await button.waitFor({state:'detached'});
    }
    assert.equal(clockLog.length,clockSteps.length);
    const times=await q('.bf-clock').innerText();
    for(const value of [clockDate+' 23:55:00',nextDate+' 00:40:00','정비 입고','00:59:00','00:45:00','00:10:00','00:20:00'])
      assert.ok(times.includes(value),value);
    assert.equal(await q('[data-f=date]').inputValue(),clockDate);
    await fit('clock completed');
    await tab('board');
    await click(q('.bf-compose > summary'));
    await q('[data-control=title]').fill('합성 안내');
    await click(q('.bf-compose [data-voice] > summary'));
    await q('.bf-compose [data-voice] textarea').fill('게시판 <b>문자</b> 시험');
    await click(q('.bf-compose [data-read]'));
    await click(q('.bf-compose [data-apply]'));
    assert.equal(await q('[data-control=text]').inputValue(),'게시판 <b>문자</b> 시험');
    await click(q('.bf-compose button[type=submit]'));
    await q('.bf-topic').waitFor();
    assert.equal(await q('.bf-topic > p').innerText(),'게시판 <b>문자</b> 시험');
    await fit('staff feed');
    await logout();

    await login('center');
    assert.equal(await q('[data-tab=clock]').isVisible(),false);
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
    await click(q('.bf-topic > details[data-id] > summary'));
    await q('.bf-topic textarea[data-control]').fill('정비부 답글 시험');
    await click(q('.bf-topic button[type=submit]'));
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
    await tab('clock');
    await click(q('.bf-clock summary'));
    assert.equal(await q('.bf-clock button').count(),0);
    const roster=await q('.bf-clock').innerText();
    assert.match(roster,/시험기사/);
    assert.match(roster,/정비 입고/);
    assert.doesNotMatch(roster,/출근길|귀가|00:20:00/);
    await fit('clock manager');
    await tab('board');
    await click(q('.bf-topic > details[data-id] > summary'));
    assert.match(await q('.bf-comment').innerText(),/정비부 답글 시험/);

    await tab('office');
    assert.equal(await q('[data-park]').count(),0);
    assert.match(await q('.bo-park').innerText(),/가상 주차/);
    await click(q('[data-bo-id=create] summary'));
    await q('[data-open] [name=vehicle]').selectOption('9001');
    await q('[data-open] textarea').fill('합성 요청');
    await fit('office request');
    await click(q('[data-open] button'));
    await click(q('[data-bo-id=case-fake] summary'));
    assert.match(await q('[data-bo-id=case-fake]').innerText(),/합성 요청/);
    await tab('board');
    await click(q('.bf-feedback > summary'));
    await q('[data-category]').selectOption('오류 신고');
    await q('[data-control=subject]').fill('모의 화면');
    await q('[data-control=opinion]').fill('<i>시험</i>');
    await click(q('.bf-feedback button[type=submit]'));
    await q('[data-feed=feedback][aria-pressed=true]').waitFor();
    assert.equal(await q('.bf-topic > p').innerText(),'<i>시험</i>');
    await fit('feedback');
    await click(q('[data-feed=all]'));
    assert.equal(await q('.bf-topic').count(),2);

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
    await click(page.locator('#busStaffLogin'));
    await page.locator('#busStaff input[name=code]').fill('A'.repeat(32));
    await click(page.locator('#busStaff button[type=submit]'));
    await q('.bf-ins').waitFor();
    assert.match(await q('[data-f=heading]').innerText(),/시험정비/);
    assert.equal(await page.locator('#busStaffAdmin').isVisible(),false);
    assert.equal(await page.evaluate(()=>Object.values(localStorage).join().includes('fake-center')),false);
    await logout();
    assert.deepEqual(errors,[]);
    console.log('Synthetic field hub: driver, service, manager, print, plan, replies, feedback, parking, office support, overnight duty, widths and delayed logout passed.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
