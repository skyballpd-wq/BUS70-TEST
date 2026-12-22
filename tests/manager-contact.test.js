'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const live=require('../manager-live'),gauge=require('../passenger-meter'),gap=require('../manager-gap-alerts');
const day='2099-01-01';
function response(route='5',at=Date.now()){
  const v={vehicleId:'V'+route,driverId:'D'+route,driverName:'가상'+route,sequence:1,vehicleNo:'시험9001',matchedStopOrder:1,direction:'상행',passengerCount:27};
  return {ok:true,available:true,route,date:day,source:'GYEONGGI_BUS_LOCATION_V2',observationOnly:route==='75',fetchedAt:at,
    stops:[{order:1,name:'시험 정류장',direction:'상행'}],vehicles:[v],roster:[{...v}]};
}
test('only a fresh, unique, roster-matched vehicle is actionable',()=>{
  const now=Date.now(),val=response('5',now),v=val.vehicles[0];
  assert(live.targetFor(val,v,now+60000));
  for(const [update,time] of [[{},now+60001],[{},now-1],[{observationOnly:true}],[{error:'OFFLINE'}],
    [{vehicles:[v,{...v}]}],[{roster:[]}],[{roster:[v,v]}],[{roster:[{...v,driverId:'other'}]}],
    [{roster:[{...v,sequence:2}]}]]){
    assert.equal(live.targetFor({...val,...update},v,time??now),null);
  }
});
// Minimal DOM adapter to exercise the actual board handlers without a network or a real account.
class El{
  constructor(tag){Object.assign(this,{tag,className:'',dataset:{},style:{},attributes:{},children:[],value:'',textContent:'',
    classList:{toggle:()=>{},add:(cls)=>{this.className+=' '+cls;}}});}
  append(...a){for(const e of a){this.children.push(e);e.parentElement=this;}}
  get options(){return this.children;}
  setAttribute(k,v){this.attributes[k]=v;}
  replaceChildren(...a){this.children=[];this.append(...a);}
  get inner(){return [this.textContent,...this.children.map(n=>n.inner)].join(' ');}
  get nodes(){return [this,...this.children.flatMap(n=>n.nodes)];}
  querySelectorAll(s){return this.nodes.filter(n=>s[0]==='.'?n.className.split(' ').includes(s.slice(1)):n.tag===s);}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  before(e){this.parentElement?.append(e);}
  showModal(){this.open=true;} close(){this.open=false;}
  remove(){const p=this.parentElement;if(p)p.children=p.children.filter(c=>c!==this);}
}
async function fixture(role='MANAGER'){
  const panel=new El('section'),body=new El('main');body.append(panel);
  const doc={getElementById:id=>id==='managerLivePanel'?panel:null,querySelector:()=>null,createElement:t=>new El(t),
    createElementNS:(_,t)=>new El(t),addEventListener(){}};
  const win={document:doc,Bus70GapAlerts:gap,Bus70PassengerMeter:gauge,crypto:require('node:crypto').webcrypto};
  const ctx=vm.createContext({window:win,setInterval:()=>1,clearInterval(){}});
  vm.runInContext(fs.readFileSync('manager-live.js','utf8'),ctx);
  const x={panel,board:win.Bus70ManagerLive,sends:[],role,deny:false,changed:false,badPreview:false};
  const api=async b=>{
    const driver={id:'D5',name:'가상5',assignments:[{route:'5',sequence:1,vehicleId:'V5'}]};
    if(b.scopeOnly)return {ok:!x.deny,role:x.role,scopeVersion:1,offices:[{name:'합성',routes:['5','23','70','75']}],observations:['75']};
    if(b.operation==='managerRouteLive')return response(b.route);
    if(b.operation==='noticeManagerLoad')return {ok:true,date:day,drivers:x.changed?[]:[driver]};
    if(b.operation==='noticePreview')return {ok:true,date:day,revision:'sample',targets:x.badPreview?[driver,driver]:[driver]};
    if(b.operation==='noticePublish'){x.sends.push(b);if(x.failed)throw Error('Timeout');return {ok:true,count:1,id:b.requestId};}
    throw Error('Unexpected operation');
  };
  x.board.init({api,context:()=>({date:day,today:day}),session:()=>({role:x.role,driverId:'SUP',token:'TEST'})});
  await x.board.open();
  x.q=s=>panel.querySelector(s);
  x.choose=(sel='.k1-driver')=>{x.q(sel).onclick();assert(x.q('dialog').open);};
  x.preview=()=>x.q('.k1-review').onclick();
  x.confirm=()=>{const c=x.q('.k1-approval').children[0];c.checked=true;c.onchange();};
  x.send=()=>x.q('.k1-publish').onclick();
  return x;
}
test('four route panels show name, stop, gap & load, observation route never has identities or contacts',async()=>{
 const x=await fixture(),views=x.panel.querySelectorAll('.route-snapshot');
 assert.equal(views.length,4);
 assert.match(views[0].inner,/가상5.*27명.*시험 정류장.*간격 대기/);
 assert.doesNotMatch(views[3].inner,/가상75|순차/);
 assert.equal(views[3].querySelector('.k1-plate').tag,'span');assert.equal(views[3].querySelector('.route-pair').tag,'span');
 assert.equal((await fixture('CENTER')).panel.inner.trim(),'');
});
test('manager/master can request callback or send one individually approved notice without leaving live view',async()=>{
 for(const sel of ['.route-pair','.k1-plate','.k1-driver','.k1-route-contact']){
  const x=await fixture(sel==='.k1-plate'?'MASTER':'MANAGER');x.choose(sel);
  if(sel==='.k1-driver'){
    x.q('dialog').querySelectorAll('button').find(b=>b.textContent==='개별 공지').onclick();
    x.q('dialog').querySelector('input').value='가상 점검';x.q('textarea').value='정차 후 확인';
  }
  await x.preview();assert.match(x.q('.k1-preview').inner,/가상5 기사 1명/);
  await x.send();assert.equal(x.sends.length,0);x.confirm();
  await Promise.all([x.send(),x.send()]);assert.equal(x.sends.length,1);
  assert.equal(x.sends[0].audience,'DRIVER');assert.equal(x.sends[0].driverId,'D5');
  assert.equal(x.sends[0].message.includes('안전하게 주차'),sel!=='.k1-driver');
  assert.equal(x.sends[0].confirmed,true);assert.match(x.q('.k1-status').inner,/저장 완료/);
  x.board.close();assert.equal(x.q('dialog'),null);
 }
});
test('assignment/scope/session change, duplicate targets or a post-preview edit all block publication',async()=>{
 for(const change of ['changed','deny','badPreview','logout','edit']){
   const x=await fixture();x.choose();
   if(change==='badPreview')x.badPreview=true;
   await x.preview();x.confirm();
   if(change==='logout')x.role='';else if(change==='edit')x.q('textarea').oninput();else x[change]=true;
   await x.send();assert.equal(x.sends.length,0,change);
 }
});
test('lost reply must not resend',async()=>{
 const x=await fixture();x.choose();await x.preview();x.confirm();x.failed=true;await x.send();await x.send();
 assert.equal(x.sends.length,1);assert.match(x.q('.k1-status').inner,/결과 미확인/);
});
