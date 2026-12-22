const assert=require('node:assert/strict'),fs=require('fs'),{chromium,webkit}=require('playwright');
(async()=>{const browser=await(process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));try{
 for(const width of [360,1008]){const page=await browser.newPage({viewport:{width,height:720}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install({time:new Date('2099-01-08T11:00:00+09:00')});
 await page.setContent('<style>*{box-sizing:border-box}'+['driver-viewport.css','passenger-meter.css','manager-live.css'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+'</style><div class="manager-tools"><div><select id="managerRoute"><option>ALL</option><option>5</option></select></div></div><section id="managerLivePanel"></section>');await page.addScriptTag({content:fs.readFileSync('manager-gap-alerts.js','utf8')});await page.addScriptTag({content:fs.readFileSync('passenger-meter.js','utf8')});await page.addScriptTag({content:fs.readFileSync('manager-live.js','utf8')});
 await page.evaluate(()=>{
  window.calls=[];window.activeRoute='5';window.liveRole='MANAGER';window.deferred=null;
  window.makeData=route=>{const data={ok:true,available:true,route,date:'2099-01-08',fetchedAt:Date.now(),stops:Array.from({length:12},(_,i)=>({order:i+1,name:'합성 정류장 '+i,direction:i<6?'OUT':'BACK'})),vehicles:[1,3,6,8,9].map((order,i)=>({vehicleId:'SYN-'+i,vehicleNo:'시험00가900'+i,driverName:'합성기사'+i,sequence:i+1,matchedStopOrder:order,direction:order<=6?'OUT':'BACK'})),roster:[{vehicleId:'MISSING',vehicleNo:'시험00가9099'}]};
   if(['75','70-2','6'].includes(route)){
    data.observationOnly=true;data.source='GYEONGGI_BUS_LOCATION_V2';data.roster=[];
    data.vehicles=data.vehicles.map(v=>({vehicleNo:v.vehicleNo.slice(-4),matchedStopOrder:v.matchedStopOrder,direction:v.direction}));
   }
   if(!data.observationOnly)data.vehicles.forEach((v,i)=>{
     v.driverId=route+'-DRIVER-'+i;v.passengerCount=i===0?27:i*10;
     data.roster.push({vehicleId:v.vehicleId,driverId:v.driverId,sequence:v.sequence,vehicleNo:v.vehicleNo});
   });
   return data;
  };
  Bus70ManagerLive.init({compose:draft=>window.lastDraft=draft,session:()=>({token:'SYN',driverId:'SYN',role:liveRole}),context:()=>({route:activeRoute,date:'2099-01-08',today:'2099-01-08',routes:['5','23','70']}),api:async body=>{
   if(body.scopeOnly){
     if(window.denyScope)return {ok:false};
     const offices=[{name:'고강',routes:['5','23','70','75']}];
     if(liveRole==='MASTER')offices.push({name:'춘의',routes:['70-2']},{name:'상동',routes:[]},{name:'미지정',routes:['6']});
     if(window.otherOffice&&liveRole==='MANAGER')offices[0]={name:'춘의',routes:['70-2']};
     return {ok:true,scopeVersion:1,role:liveRole,offices,observations:['75','70-2','6'].filter(r=>offices.some(o=>o.routes.includes(r)))};
   }
   calls.push({route:body.route,at:Date.now()});if(deferred)return new Promise(resolve=>window.release=()=>resolve(makeData(body.route)));return makeData(body.route);}});Bus70ManagerLive.open();
 });
 assert.deepEqual(await page.locator('#managerLiveRoute option').evaluateAll(os=>os.map(o=>o.value)),['ALL','5','23','70','75']);
 assert.equal(await page.locator('#managerLiveOffice').count(),0);
 assert(!await page.locator('#managerRoute').isVisible());
 await page.selectOption('#managerLiveRoute','5');
 await page.waitForFunction(()=>document.querySelectorAll('.manager-live-track li').length===5);assert.equal(await page.locator('.manager-live-legs>div').count(),2);assert.match(await page.locator('#managerLivePanel').innerText(),/앞쪽 2정류장/);assert.match(await page.locator('#managerLivePanel').innerText(),/9099호/);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/manager-live-'+width+'.png',fullPage:true});}
 // The alert requires 180 s between fresh samples. Cover the next complete poll even when the
 // first browser task crosses a millisecond boundary after the timer is installed.
 const assertWarning=async()=>{
   await page.clock.runFor(150000);
   assert.equal(await page.locator('.manager-gap-warning').count(),0,'no early warning');
   await page.clock.runFor(81000);
   const trace=await page.evaluate(()=>({samples:calls.filter(b=>b.route==='5').slice(-7).map(b=>b.at),board:document.querySelector('#managerLivePanel').innerText.slice(0,320)}));
   assert.deepEqual(errors,[]);
   assert(await page.locator('.manager-gap-warning').count()>0,JSON.stringify(trace));
 };
 await assertWarning();
 const warning=page.locator('.manager-gap-warning').first();await warning.getByRole('button',{name:'소장 확인',exact:true}).click();assert(await warning.getByRole('button',{name:'이 노선 공지',exact:true}).isEnabled());
 await page.evaluate(()=>window.noticeDrafts=[]);await page.evaluate(()=>{Bus70ManagerLive.close(true);});
 await page.evaluate(()=>{activeRoute='ALL';Bus70ManagerLive.open();});await page.waitForFunction(()=>document.querySelectorAll('.manager-live-route').length===4&&document.querySelectorAll('.manager-live-track li').length===20);
 assert.equal(await page.locator('.route-snapshot').count(),4);
 assert.equal(await page.locator('.k1-vehicle').count(),20);
 assert.equal(await page.locator('.k1-vehicle button.k1-driver').count(),15);
 const five=page.locator('.k1-list[data-route="5"]');
 assert.equal(await five.locator('.bus70-people svg').count(),25);
 assert.equal(await five.locator('svg[data-fill="70"]').count(),1);
 await five.locator('.k1-driver').first().click();
 assert(await page.locator('.k1-contact').isVisible());
 assert(await page.locator('.k1-publish').isHidden());
 await page.locator('.k1-close').click();
 assert.equal(await page.locator('.k1-list[data-route="75"] button').count(),0);
 assert.equal(await page.locator('.route-strip').count(),8);
 assert.equal(await page.locator('.route-pair').count(),20);
 assert.equal(await page.locator('.stop-dot').count(),48);
 assert.equal(await page.locator('.stop-dot.occupied').count(),20);
 assert.equal(await page.locator('.stop-segment').count(),8);
 assert.match(await page.locator('#managerLivePanel').innerText(),/4 \/ 4개 노선 · 20대 표시/);
 const observation=page.locator('.manager-live-route').filter({hasText:'75번'});
 assert.equal(await observation.count(),1);
 assert.match(await observation.innerText(),/9001호/);
 assert.doesNotMatch(await observation.innerText(),/합성기사|기사 확인 중|9099호|순차/);
 assert.equal(await observation.locator('button').count(),0);
 assert(await page.evaluate(()=>[...document.querySelectorAll('.stop-line')].every(line=>{
   const r=line.getBoundingClientRect(),badges=Array.from(line.querySelectorAll('.route-pair'),e=>e.getBoundingClientRect());
   return badges.every((b,i)=>b.left>=r.left-1&&b.right<=r.right+1&&badges.slice(i+1).every(c=>b.right<=c.left||c.right<=b.left||b.bottom<=c.top||c.bottom<=b.top));
 })));
 assert.match(await page.locator('.route-snapshot').first().innerText(),/좁음 2/);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await assertWarning();
 assert.equal(await observation.locator('.manager-gap-warning,button').count(),0);
 await page.selectOption('#managerLiveRoute','75');
 assert.equal(await page.locator('.manager-live-route').count(),1);
 assert.match(await page.locator('.manager-live-route').innerText(),/75번/);
 assert.equal(await page.locator('#managerRoute').inputValue(),'ALL');
 assert.equal(await page.locator('#managerRoute option[value="75"]').count(),0);
 await page.evaluate(()=>{Bus70ManagerLive.close();});
 assert(await page.locator('#managerRoute').isVisible());
 await page.evaluate(async()=>{calls=[];otherOffice=true;await Bus70ManagerLive.open();});
 assert.deepEqual(await page.evaluate(()=>calls.map(b=>b.route)),['70-2']);
 assert.equal(await page.locator('#managerLivePanel a').count(),0);
 await page.evaluate(async()=>{otherOffice=false;liveRole='MASTER';await Bus70ManagerLive.open();});
 assert.equal(await page.locator('.route-snapshot').count(),6);
 await page.selectOption('#managerLiveOffice','춘의');
 assert.deepEqual(await page.locator('#managerLiveRoute option').evaluateAll(os=>os.map(o=>o.value)),['ALL','70-2']);
 assert.equal(await page.locator('.manager-live-route').count(),1);
 assert.doesNotMatch(await page.locator('.manager-live-route').innerText(),/합성기사|기사 확인 중|순차/);
 await page.selectOption('#managerLiveOffice','상동');
 assert.match(await page.locator('#managerLivePanel').innerText(),/확정된 관리 노선이 없습니다/);
 await page.selectOption('#managerLiveOffice','미지정');
 assert.match(await page.locator('.manager-live-route').innerText(),/소속 확인 필요/);
 await page.evaluate(async()=>{denyScope=true;await Bus70ManagerLive.poll();});
 assert.equal(await page.locator('.manager-live-route,#managerLiveRoute').count(),0);
 await page.evaluate(()=>{denyScope=false;liveRole='MANAGER';deferred=true;activeRoute='5';Bus70ManagerLive.open();});await page.waitForFunction(()=>!!window.release);
 await page.evaluate(()=>{Bus70ManagerLive.close(true);liveRole='';release();});await page.waitForTimeout(50);assert.equal(await page.locator('#managerLivePanel').innerText(),'','late manager response after logout stays discarded');assert.deepEqual(errors,[]);
 await page.close();
 }console.log('Route-wide manager board, all routes, narrow viewport and logout response race passed');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
