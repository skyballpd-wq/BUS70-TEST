const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
const out=process.env.CONTACT_LAYOUT_OUTPUT||'/tmp/bus70-signup';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
 try{
  for(const width of [320,360,412,1024]){
   const route=width===320?'70-2':width===360?'70':width===412?'5':'23',shift=width===320||width===1024?'A':'B';
   const legacy=width===360,newDriver=width===320;
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='https://synthetic.test')return r.abort();const f=decodeURIComponent(u.pathname).slice(1)||'index.html';if(f.includes('..')||!fs.existsSync(f))return r.fulfill({status:404,body:''});return r.fulfill({contentType:f.endsWith('.html')?'text/html':f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':'image/png',body:fs.readFileSync(f)});});
   await page.goto('https://synthetic.test/');
   await page.evaluate(()=>{
    window.requests=[];window.joinState='대기';window.failFirst=true;
    apiPost=async body=>{
     requests.push(body);
     if(body.operation==='driverSignupSubmit'){
      if(failFirst){failFirst=false;throw new Error('synthetic lost response');}
      return {ok:true,requestId:'JOIN-SYNTHETIC',status:'대기',expiresAt:Date.now()+86400000,message:'마스터 승인 대기 중입니다.'};
     }
     if(body.operation==='driverSignupStatus')return {ok:true,requestId:'JOIN-SYNTHETIC',status:joinState,message:joinState==='승인'?'승인되었습니다.':'마스터 승인 대기 중입니다.'};
     if(body.operation==='driverSignupComplete')return {ok:true,token:'SYNTHETIC',expiresAt:new Date(Date.now()+86400000).toISOString(),role:'',driver:{driverId:'SYNTHETIC-D',name:'시험기사',empId:'000001',route:requests[0].route,shift:requests[0].shift},schedule:{ok:true,type:'OFF',date:body.date,message:'합성 휴무'},alertSettings:driverAlertSettings};
     return {ok:false,message:'합성 미제공'};
    };
   });
   await page.locator('#signupPanel summary').click();
   await page.locator('#signupName').fill('시험기사');await page.locator('#signupEmpId').fill('000001');
   await page.locator('#signupRoute').selectOption(route);
   assert.equal(await page.locator('#signupShift').inputValue(),'');
   await page.locator('#signupSubmit').click();
   assert.match(await page.locator('#signupStatus').innerText(),/근무조/);
   assert.equal(await page.evaluate(()=>requests.filter(r=>r.operation==='driverSignupSubmit').length),0);
   assert.equal(await page.locator('#signupRemember').isChecked(),false);
   await page.locator('#signupRemember').check();
   await page.locator('#signupShift').selectOption(shift);
   await page.locator('#signupSubmit').click();await page.getByText(/통신을 확인하지 못했습니다/).waitFor();
   await page.locator('#signupSubmit').click();await page.locator('#signupPending').waitFor({state:'visible'});
   const state=await page.evaluate(()=>({requests,storage:localStorage.getItem('BUS70_SIGNUP_RECEIPT_V1'),token:authToken,wide:document.documentElement.scrollWidth>innerWidth}));
   assert.equal(state.requests[0].shift,shift);assert.equal(state.requests[0].route,route);
   assert.equal(state.requests[0].receipt,state.requests[1].receipt,'retry uses original opaque receipt');
   assert.equal(state.token,'','pending never authenticates');assert.equal(state.wide,false);
   assert.ok(!state.storage.includes('000001')&&!state.storage.includes('시험기사'),'receipt storage has no employee credentials');
   await page.locator('#signupStatus').screenshot({path:path.join(out,`signup-pending-${width}.png`)});
   await page.evaluate(()=>{joinState='승인';});await page.locator('#signupCheck').click();
   await page.locator('#sessionBar').waitFor({state:'visible'});assert.match(await page.locator('#sessionGreeting').innerText(),/시험기사/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('BUS70_SIGNUP_RECEIPT_V1')),null);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(REMEMBER_KEY)).token),'SYNTHETIC');
   await page.locator('#logoutButton').click();await page.locator('#loginButton').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>authToken),'');
   await page.evaluate(({route,shift,legacy,newDriver})=>{
    authToken='MASTER-SYNTHETIC';currentRole='MASTER';currentIsManager=true;
    document.getElementById('loginSection').hidden=true;
    apiPost=async body=>{
     requests.push(body);
     if(body.operation==='driverSignupList'){
      const existing={driverId:'EXISTING',name:'시험기사',empId:'',route,shift,driverType:'노선',status:'재직',revision:'D'};
      const candidates=newDriver?[]:[existing,{...existing,driverId:'WRONG',shift:shift==='B'?'A':'B'}];
      return {ok:true,requests:[{requestId:'JOIN-SYNTHETIC',name:'시험기사',empId:'000001',route,shift:legacy?'':shift,status:'대기',revision:'R',candidates}]};
     }
     if(body.operation==='driverSignupReview')return {ok:true,message:'승인했습니다.',status:'승인'};
     return {ok:false,message:'합성 미제공'};
    };
    initManagerWorkspace();showManagerPage('ROSTER',false);
   },{route,shift,legacy,newDriver});
   await page.locator('#signupMasterLoad').click();await page.getByRole('heading',{name:'시험기사 · 000001'}).waitFor();
   assert.ok(await page.getByRole('button',{name:'확인 후 승인',exact:true}).isDisabled());
   assert.equal(await page.evaluate(()=>requests.filter(r=>r.operation==='driverSignupReview').length),0,'explicit review required');
   const connection=page.getByLabel('시험기사 연결 기사');
   const confirm=page.getByLabel('성명·사원번호·노선·근무조와 연결 대상을 확인했습니다.');
   const summary=await page.locator('#signupMasterList').innerText();
   assert.ok(summary.includes(route+'번 · '+(legacy?'근무조 미기재':shift+'조')));
   if(newDriver){
    await connection.selectOption('NEW');
    await page.getByLabel('신규 기사구분을 예비로 등록').check();
   }else{
    await connection.selectOption('WRONG');
    if(legacy){
     await confirm.check();
     assert.ok(await page.getByRole('button',{name:'확인 후 승인',exact:true}).isDisabled());
     assert.equal(await page.evaluate(()=>requests.filter(r=>r.operation==='driverSignupReview').length),0);
     await page.getByLabel('시험기사 확인한 근무조').selectOption(shift);
     assert.equal(await confirm.isChecked(),false);
    }
    await confirm.check();
    assert.ok(await page.getByRole('button',{name:'확인 후 승인',exact:true}).isDisabled());
    assert.equal(await page.evaluate(()=>requests.filter(r=>r.operation==='driverSignupReview').length),0,'shift mismatch blocked');
    await connection.selectOption('EXISTING');
    assert.equal(await confirm.isChecked(),false);
   }
   await confirm.check();
   await page.locator('#signupMasterPanel').screenshot({path:path.join(out,`signup-master-${width}.png`)});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.getByRole('button',{name:'확인 후 승인',exact:true}).click();await page.getByRole('heading',{name:'시험기사 · 승인'}).waitFor();
   const review=await page.evaluate(()=>requests.find(r=>r.operation==='driverSignupReview'));
   assert.equal(review.route,route);assert.equal(review.shift,shift);assert.equal(review.reserve,newDriver);
   assert.equal(review.driverId,newDriver?'NEW':'EXISTING');assert.equal(review.driverRevision,newDriver?'':'D');assert.equal(review.revision,'R');assert.equal(review.confirmed,true);
   if(width===320||width===1024){
     await page.clock.setFixedTime(new Date('2030-02-10T09:00:00+09:00'));
     await page.evaluate(async()=>{
       const old={driverId:'TEST-EXISTING',name:'전환시험',route:'70',shift:'B',empId:'000007',status:'재직',driverType:'양성',revision:'old'};
       const r={requestId:'TEST-REQUEST',name:old.name,empId:'400008',route:'70-2',shift:'A',status:'대기',revision:'pending',candidates:[old]};
       const workChanges=[];
       window.transferWrites=[];
       apiPost=async b=>{
         if(b.operation==='masterAdminBootstrap')return {ok:true,drivers:[old],accounts:[],workChanges:[...workChanges],canManageAccounts:true};
         if(b.operation==='driverSignupList')return {ok:true,requests:[r]};
         if(b.action==='managerAccountUpsert')window.transferWrites.push(b);
         if(b.operation==='workChangeSave'){workChanges.push({...b});return {ok:true};}
         return {ok:false};
       };
       await loadMasterAdmin();await Bus70Signup.loadMaster();
     });
     const transferCard=page.locator('#signupMasterList article').filter({hasText:'전환시험'});
     const choose=()=>transferCard.getByLabel('전환시험 연결 기사').selectOption('TEST-EXISTING');
     const start=transferCard.getByRole('button',{name:'정규전환 작성'});
     await choose();
     assert.ok(await start.isDisabled());
     await transferCard.getByRole('checkbox',{name:/연결 대상을 확인/}).check();
     assert.ok(await transferCard.getByRole('button',{name:'확인 후 승인'}).isDisabled());
     await start.click();
     assert.equal(await page.locator('#workChangeDate').inputValue(),'');
     await page.locator('#workChangeDate').fill('2030-02-11');await page.locator('#workChangeDate').blur();
     assert.equal(await page.locator('#transferEmpId').inputValue(),'400008');
     assert.equal(await page.locator('#workChangeDriver').inputValue(),'TEST-EXISTING');
     assert.equal(await page.evaluate(()=>transferWrites.length),0);
     await page.locator('#workChangeSave').click();
     await transferCard.waitFor({state:'visible'});
     await choose();
     assert.match(await transferCard.innerText(),/2030-02-11.*03:30/);
     assert.equal(await start.isVisible(),false);
     const saved=await page.evaluate(()=>transferWrites);
     assert.equal(saved.length,1);
     const change=saved[0];
     for(const [k,v] of Object.entries({driverId:'TEST-EXISTING',type:'노선이동',operation:'workChangeSave',newEmpId:'400008',newRoute:'70-2',newShift:'A',newDriverType:'노선',date:'2030-02-11',sequence:'',replacementId:'',crossRouteReplacement:false}))assert.equal(change[k],v,k);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
     await transferCard.screenshot({path:path.join(out,'transfer-review-'+width+'.png')});
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  await require('./driver-readiness.browser.cjs')(browser);
 }finally{await browser.close();}
 console.log('Signup UI: 320/360/412/1024px, A/B requests, new/reserve, legacy and mismatch checks, response retry, pending gate, receipt privacy, approval login, logout and explicit master review passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
