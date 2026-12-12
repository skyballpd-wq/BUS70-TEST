const fs=require('fs'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
(async()=>{
 const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
 try{
 for(const width of [360,1280]){
  const page=await browser.newPage({viewport:{width,height:840},serviceWorkers:'block'});
  page.on('dialog',d=>d.accept());
  page.on('pageerror',e=>console.error(e.message));
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='https://synthetic.test')return r.abort();const file=decodeURIComponent(u.pathname).slice(1)||'index.html';if(file.includes('..')||!fs.existsSync(file))return r.fulfill({status:404,body:''});return r.fulfill({contentType:file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'image/png',body:fs.readFileSync(file)});});
  await page.goto('https://synthetic.test/');
  const pixels=await page.evaluate(()=>{
   document.querySelectorAll('body>*').forEach(n=>{if(!n.contains(document.getElementById('managerPanel')))n.hidden=true;});
   let n=document.getElementById('managerPanel');while(n&&n!==document.body){n.hidden=false;n=n.parentElement;}
   document.querySelectorAll('section').forEach(n=>{if(n.id!=='managerPanel'&&!n.contains(document.getElementById('managerPanel')))n.hidden=true;});
   currentRole=innerWidth<500?'MANAGER':'MASTER';authToken='SYNTHETIC';managerRequestId++;
   document.getElementById('managerRoute').value='5';document.getElementById('managerDate').value='2099-01-08';document.getElementById('managerShift').value='B';
   managerData={route:'5',date:'2099-01-08',drivers:[{id:'D1',name:'시험기사',route:'5',shift:'B'}],vehicles:[{id:'V1',no:'0001',last3:'001',displayNo:'시험차량'}],assignments:[{sequence:1,shift:'B',driverId:'D1',vehicleId:'V1'}],departures:{1:{time:'06:00',place:'시험차고지'}}};
   renderManagerRows(managerData);resetManagerTimetableEditor(false);
   document.getElementById('photoPanel').open=true;
   const data={ok:true,route:'5',date:'2099-01-08',shift:'B',scheduleVersion:'test',routeStorage:{scheduleSheet:'sample'},trips:[
     {sequence:1,trip:2,startTime:'06:00',turnTime:'07:04',endTime:'08:18'},
     {sequence:1,trip:3,startTime:'09:00',turnTime:'10:04',endTime:'11:18'}
   ]};
   window.calls=[];window.stale=false;
   apiPost=async body=>{
     window.calls.push(body.operation);
     if(body.operation==='routeTimetableEditorLoad')return JSON.parse(JSON.stringify(data));
     if(body.operation!=='routeTimetableBulkSave'||body.changes.length!==1||body.changes[0].trip!==2||body.changes[0].phase!=='회차')throw Error('Unexpected write');
     if(!window.stale)data.trips[0].turnTime=body.changes[0].after;
     return {ok:true,data};
   };
   const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
   // Exercise real file selection, decoding and review UI, with deterministic digit candidates.
   BusTimePhoto.scan=(img,trips)=>{
     if(img.w!==320||img.h!==180)throw Error('decode');
     const grid=BusTimePhoto.layout(trips);
     grid.cells.forEach((c,i)=>{c.rect=[10,10,30,16,0];c.original=c.value=i===1?'07:12':c.before;});
     return grid;
   };
   return canvas.toDataURL().split(',')[1];
  });
  const file={name:'test.png',mimeType:'image/png',buffer:Buffer.from(pixels,'base64')};
  for(let i=0;i<2;i++){
   await page.evaluate(flag=>{window.stale=flag;window.calls=[];},!i);
   await page.locator('#managerTimePhoto').setInputFiles({...file,name:'sheet-'+i+'.png'});
   await page.waitForFunction(()=>document.querySelectorAll('#photoTable input').length===6||document.getElementById('photoStatus').classList.contains('problem'),null,{timeout:10000}).catch(async e=>{
     console.error('review state',width,i,await page.locator('#photoStatus').innerText(),await page.evaluate(()=>window.calls));throw e;
   });
   assert.equal(await page.locator('#photoTable input').count(),6,await page.locator('#photoStatus').innerText());
   assert.equal(await page.locator('#photoTable input').nth(1).inputValue(),'07:12');
   assert.ok(await page.locator('#photoSave').isDisabled());
   assert.match(await page.locator('#photoTable').innerText(),/시험기사/);
   await page.locator('#photoTable input').nth(1).fill('0713');
   await page.locator('#photoCheck').click();
   await page.locator('#photoConfirm').check();
   await page.locator('#photoSave').click({timeout:5000});
   await page.waitForFunction(()=>/저장 결과 미확인|원장 재조회 완료/.test(document.querySelector('#photoStatus').textContent),null,{timeout:5000});
   assert.deepEqual(await page.evaluate(()=>window.calls),['routeTimetableEditorLoad','routeTimetableEditorLoad','routeTimetableBulkSave','routeTimetableEditorLoad']);
   if(!i)assert.match(await page.locator('#photoStatus').innerText(),/미확인/);
   else assert.equal(await page.evaluate(()=>managerTimetableData.trips[0].turnTime),'07:13');
  }
  await page.evaluate(()=>resetManagerTimetableEditor(true));
  assert.equal(await page.locator('#photoTable input').count(),0);
  await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
