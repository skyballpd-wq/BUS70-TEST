const fs=require('fs'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
(async()=>{
 const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));
 try{
 const page=await browser.newPage({viewport:{width:1360,height:940}});
 const src=fs.readFileSync('index.html','utf8');
 const wire=src.slice(src.indexOf('  var dispatchPrintTicket'),src.indexOf('  async function saveManagerDay()'));
 await page.setContent(src.slice(src.indexOf('<section id="dispatchPrintPanel"'),src.indexOf('<details id="operationsDataPanel"'))+'<button id="managerSave"></button><button id="managerTimetableSave"></button>');
 await page.addScriptTag({path:'manager-print.js'});
 await page.addScriptTag({content:`
 const assignment={sequence:3,driverId:'x',dispatchId:'test-id',vehicleId:'y',shift:'B'},authToken='test';
 const managerData={ok:true,date:'2031-04-06',route:'70',operatingShift:'B',scheduleVersion:'demo',assignments:[assignment],drivers:[{id:'x',name:'Example'}],vehicles:[{id:'y',no:'0001'}],departures:{3:{}},tripNumbersBySequence:{3:[2]}};
 let override=false;
 function managerTimetableChanges(){return {changes:[]}}
 function managerImageSignature(){return JSON.stringify(['70',managerData.date,'B',[assignment]])}
 async function apiPost(body){return body.operation?{...managerData,trips:[{sequence:3,trip:2,startTime:'23:01',turnTime:'23:28',endTime:'00:15'}]}:override?{...managerData,assignments:[{...assignment,driverId:'new'}]}:managerData;}
 `+wire});
 await page.evaluate(()=>previewDispatchPrint());
 await page.locator('#dispatchDocument').waitFor({state:'visible',timeout:7000});
 const table=page.frameLocator('#dispatchFrame').locator('table');
 assert.match(await table.innerText(),/Example/);
 assert.match(await table.innerText(),/00:15/);
 await page.evaluate(()=>{override=true;return previewDispatchPrint()});
 assert.ok(await page.locator('#dispatchDocument').isHidden());
 assert.match(await page.locator('#dispatchReadback').innerText(),/3순차/);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
