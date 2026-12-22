const fs=require('fs'),assert=require('node:assert/strict'),{chromium,webkit}=require('playwright');
const html=fs.readFileSync('index.html','utf8'),css=html.match(/<style>([\s\S]*?)<\/style>/)[1];
const section=(a,b)=>html.slice(html.indexOf('  function '+a+'('),html.indexOf('  '+b));
const fixture=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}${fs.readFileSync('tap-feedback.css','utf8')}</style><body class="driver-mode"><main id="root"></main>
<script>${fs.readFileSync('tap-feedback.js','utf8')}</script>
<script>${fs.readFileSync('driver-cockpit.js','utf8')}</script><script>
let activeTripIndex=0,followCurrentTrip=true;const lastSchedule={trips:Array.from({length:7},(_,i)=>({trip:i+1}))};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const firstActiveTripIndex=()=>2,tripOperationalState=(d,t,i)=>({key:i===2?'running':'',label:i===2?'운행 중':'예정'});
${section('selectDriverTrip','async function refreshCockpitWeather')}
function renderSchedule(){const root=document.getElementById('root');root.replaceChildren();renderTripPicker(root,lastSchedule);const box=el('section',null,'orbit-cockpit'),ring=el('div',null,'orbit-ring');ring.id='ring';box.append(ring);root.append(box);Bus70Cockpit.bindSwipe(box,delta=>selectDriverTrip(activeTripIndex+delta));Bus70Cockpit.drawRing(ring,114,25,22.4,false,{color:'#078564',key:'moving'},[{side:'front',index:30,rank:1,stopGap:6,stopName:'시험앞1'},{side:'front',index:35,rank:2,stopGap:11,stopName:'시험앞2'},{side:'rear',index:20,rank:1,stopGap:4,stopName:'시험뒤1'},{side:'rear',index:15,rank:2,stopGap:9,stopName:'시험뒤2'}]);}
renderSchedule();
</script>`;
(async()=>{const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit.launch({headless:true}):chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']}));try{
 for(const width of [320,360,412]){const page=await browser.newPage({viewport:{width,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setContent(fixture);assert.deepEqual(errors,[]);
 assert.equal(await page.locator('.trip-chip').count(),7);assert.equal(await page.getByText('현재 탕으로').count(),0);
 assert(await page.locator('.trip-chip-list').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'seven circular tabs fit');
 assert.equal(await page.locator('#ring .route-tick').count(),114);
 assert.equal(await page.locator('#ring .route-peer').count(),4);
 assert.equal(await page.locator('#ring path.route-peer').count(),4,'peers paint the stop ticks');
 assert.equal(await page.locator('#ring .route-own').count(),1);
 assert.equal(await page.locator('#ring .route-peer.rear').first().getAttribute('stroke'),'#c25916');
 const arrow=await page.locator('.route-arrow path').evaluate(n=>({width:n.getBBox().width,height:n.getBBox().height}));assert(arrow.width<3&&arrow.height<=4,'arrow fits a stop segment');
 if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/field-peers-'+width+'.png',fullPage:true});}
 const fill=await page.locator('#ring .route-fill').nth(25).getAttribute('stroke-dasharray');assert(Number(fill.split(' ')[0])>0&&Number(fill.split(' ')[0])<1,'partial arc follows movement between stops');
 const swipe=async(dx,dy)=>page.locator('.orbit-cockpit').evaluate((n,{dx,dy})=>{n.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',isPrimary:true,pointerId:1,clientX:200,clientY:200}));n.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',isPrimary:true,pointerId:1,clientX:200+dx,clientY:200+dy}));},{dx,dy});
 await swipe(-90,5);assert.equal(await page.evaluate(()=>activeTripIndex),1);
 await swipe(5,90);assert.equal(await page.evaluate(()=>activeTripIndex),1,'vertical scrolling does not switch');
 // Observe the first paint following a real trip change, even on a slow runner.
 await page.evaluate(()=>{
   window.leftovers=[];
   document.addEventListener('click',()=>requestAnimationFrame(()=>{
     leftovers.push(document.querySelectorAll('.bus70-tap-flash').length+
       document.getAnimations().filter(a=>a.id==='bus70-tap-flash').length);
   }),true);
 });
 await page.locator('.trip-chip').nth(2).click();assert.equal(await page.evaluate(()=>followCurrentTrip),true,'tap current trip resumes following');
 await swipe(90,0);assert.equal(await page.evaluate(()=>activeTripIndex),1);assert.equal(await page.evaluate(()=>followCurrentTrip),false);
 const colors=await page.evaluate(()=>[8,1,0,null].map(speed=>Bus70Cockpit.movement({timestamp:Date.now(),coords:{speed,accuracy:5}},Date.now(),false).key));assert.deepEqual(colors,['moving','slow','stopped','unknown']);
 await page.evaluate(()=>Bus70Cockpit.drawRing(document.getElementById('ring'),114,25,22.4,true,{color:'#7b8b9e',key:'unknown'}));assert.notEqual(await page.locator('.route-arrow').getAttribute('style'),'display: none;');
 if(process.env.CONTACT_LAYOUT_OUTPUT){fs.mkdirSync(process.env.CONTACT_LAYOUT_OUTPUT,{recursive:true});await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/field-cockpit-'+width+'.png',fullPage:true});}
 await page.evaluate(()=>{
  const box=document.querySelector('.orbit-cockpit'),gaps=document.createElement('div');gaps.className='cockpit-gaps planned-gaps';gaps.innerHTML='<div><span>예정 앞차</span><strong>'+Bus70Cockpit.plannedGap({plannedFrontGapMinutes:11},'front')+'</strong></div><div><span>예정 뒷차</span><strong>'+Bus70Cockpit.plannedGap({plannedRearGapMinutes:13},'rear')+'</strong></div>';box.append(gaps);
  const stops=document.createElement('div');stops.className='orbit-stops';
  for(const text of ['고강공영차고지','신월청소년문화센터','화곡터널입구교차로(미정차)','신월사거리.국민은행신월동지점']){const cell=document.createElement('div'),name=document.createElement('strong');Bus70Cockpit.phraseText(name,text);cell.append(name);stops.append(cell);}box.append(stops);
 });
 assert.match(await page.locator('.planned-gaps').innerText(),/11분/);assert.match(await page.locator('.planned-gaps').innerText(),/13분/);
 for(const scale of [1,1.5]){
  await page.locator('.orbit-stops strong').evaluateAll((nodes,scale)=>nodes.forEach(n=>n.style.fontSize=(14*scale)+'px'),scale);
  assert(await page.locator('.orbit-stops').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'phrase wrapping fits the phone');
  assert(await page.locator('.phrase-token').evaluateAll(nodes=>nodes.every(n=>{const r=document.createRange();r.selectNodeContents(n);return r.getClientRects().length<=1;})),'no phrase token splits across lines');
 }
 if(process.env.CONTACT_LAYOUT_OUTPUT)await page.screenshot({path:process.env.CONTACT_LAYOUT_OUTPUT+'/field-phrases-'+width+'.png',fullPage:true});
 // Closing a modal must not leave a highlight at its former coordinates.
 await page.evaluate(()=>{
   const panel=el('dialog'),close=el('button','닫기');
   close.onclick=()=>panel.close();panel.append(close);document.body.append(panel);panel.showModal();
 });
 await page.locator('dialog button').press('Enter');
 await page.waitForFunction(()=>leftovers.length===2);
 assert.deepEqual(await page.evaluate(()=>leftovers),[0,0],'no floating feedback after a trip change or dialog close');
 assert.equal(await page.locator('dialog').isVisible(),false);
 assert.deepEqual(errors,[]);
 await page.close();
 }console.log('Phone-sized circular trip tabs, swipe/tap current following, N-stop partial arcs, motion colors and held arrow passed');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
