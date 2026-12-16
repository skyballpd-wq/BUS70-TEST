const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const code=fs.readFileSync('driver-install.js','utf8');
function launch(ua,standalone=false,native=false){
 const events={}, db=new Map(), nodes={},window={navigator:{userAgent:ua},matchMedia:()=>({matches:standalone}),addEventListener:(n,f)=>{events[n]=f}};
 const node=k=>nodes[k]??=({hidden:true,open:false,classList:{contains(){return false},toggle(){}},removeAttribute(){},addEventListener(){},show(){this.open=true},showModal(){this.open=true},close(){this.open=false}});
 const document={getElementById:k=>node(k.slice('driverInstall'.length))};
 const localStorage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
 let requests=0;
 vm.runInNewContext(code,{window,document,localStorage});
 const ctrl=window.Bus70DriverInstall.init({native:()=>native,download:async()=>{requests++;return {ok:false}}});
 return {events,nodes,ctrl,count:()=>requests};
}
(async()=>{
 for(const ua of ['Windows','Macintosh','iPad','iPhone','Android','Linux']){
  for(const role of ['','CENTER','MANAGER','MASTER']){
   const {events,nodes:n,ctrl,count}=launch(ua);
   ctrl.start('',role);assert(!n.Dialog.open&&n.Menu.hidden);
   ctrl.start('A',role);assert(n.Dialog.open&&!n.Menu.hidden);
   const allowed=ua==='Android'&&!role;
   assert.equal(n.Get.textContent==='안드로이드 앱 설치',allowed);
   await n.Get.onclick();assert.equal(count(),allowed?1:0);
   if(allowed)assert.match(n.Status.textContent,/설치 파일을 받을 수 없습니다/);
   n.Close.onclick();ctrl.start('A',role);assert(!n.Dialog.open);
   n.Menu.onclick();assert(n.Dialog.open);
   ctrl.start('B',role);assert(n.Dialog.open);
   let clicks=0;
   events.beforeinstallprompt({preventDefault(){},prompt:async()=>{clicks++;return {outcome:'dismissed'}}});
   assert.equal(clicks,0);
   await n.Pwa.onclick();await n.Pwa.onclick();assert.equal(clicks,/^i/.test(ua)?0:1);
   ctrl.reset();assert(!n.Dialog.open&&n.Menu.hidden);
   await n.Get.onclick();assert.equal(count(),allowed?1:0);
  }
 }
 for(const [ua,standalone,native] of [['iPhone',true,false],['Android',false,true],['Windows',true,false]]){
  const {nodes,ctrl}=launch(ua,standalone,native);ctrl.start('C');assert(!nodes.Dialog.open);
 }
 console.log('24 OS/role combinations and 3 installed cases passed');
})().catch(e=>{console.error(e);process.exitCode=1;});