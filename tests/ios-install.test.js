const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const src=fs.readFileSync('driver-install.js','utf8');
const page=fs.readFileSync('index.html','utf8');
const link='https://apps.apple.com/kr/app/id1234567890';
function fixture(value,ua='iPhone',home=false){
  const nodes={}, seen=new Map();
  const window={navigator:{userAgent:ua,maxTouchPoints:5,standalone:home},addEventListener(){},matchMedia:()=>({matches:false})};
  const document={getElementById(id){return nodes[id.slice('driverInstall'.length)]??={
    hidden:true,open:false,removeAttribute(k){delete this[k]},classList:{contains(){return false},toggle(){}},
    addEventListener(){},close(){this.open=false},showModal(){this.open=true},show(){this.open=true}
  }}};
  const localStorage={getItem:k=>seen.get(k),setItem:(k,v)=>seen.set(k,v)};
  let apk=0;
  vm.runInNewContext(src.replace("const reviewedStoreLink = '';",'const reviewedStoreLink = '+JSON.stringify(value)+';'),{window,document,localStorage});
  const ctrl=window.Bus70DriverInstall.init({native:()=>false,download:async()=>{apk++;return {ok:false}}});
  return {ctrl,n:nodes,count:()=>apk};
}
(async()=>{
  assert(page.includes('id="iosInstallHint"') && src.includes("ready.id='iosHomeReady'") && src.includes("ios.id='driverInstallIos';ios.hidden=true"));
  for(const ua of ['iPhone','iPad','Macintosh']){
    const {ctrl,n,count}=fixture('',ua);
    ctrl.start('');assert(n.Ios.hidden);ctrl.start('A');assert(n.Ios.hidden&&!n.Ios.href);
    await n.Get.onclick();assert(n.Status.textContent.includes('동작 편집')&&!n.Status.textContent.includes('\\n'));assert.equal(count(),0);
    const home=fixture('',ua,true);home.ctrl.start('A');assert(!home.n.Dialog.open&&!home.n.Menu.hidden);home.n.Menu.onclick();
    assert.equal(home.n.Get.textContent,'설치 후 점검');await home.n.Get.onclick();assert.equal(home.count(),0);
  }
  for(const bad of ['https://apps.apple.com.invalid/app/id12345678',link+'?x=1',link+'#token','itms-services://x',link+'\n','http://apps.apple.com/app/id12345678','javascript:alert(1)']){
    const {ctrl,n}=fixture(bad);ctrl.start('A');assert(!n.Ios.href && n.Ios.hidden);
  }
  const {ctrl,n}=fixture(link);ctrl.start('');assert(n.Ios.hidden);
  ctrl.start('A');assert.equal(n.Ios.href,link);ctrl.reset();assert(n.Ios.hidden&&!n.Ios.href);
  for(const role of ['MANAGER','MASTER','CENTER']){ctrl.start('A',role);assert(!n.Ios.href&&n.Ios.hidden)}
  const a=fixture(link,'Android');a.ctrl.start('A');assert(a.n.Ios.hidden&&!a.n.Ios.href);
  console.log('iOS guide, Home Screen, role and distribution checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
