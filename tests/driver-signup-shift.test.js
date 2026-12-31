// Synthetic UI integration with no network access or employee records.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
class Element{
  constructor(tag){this.tag=tag;this.value='';this.textContent='';this.children=[];this.events={};this.checked=false;}
  addEventListener(name,fn){this.events[name]=fn;}
  setAttribute(name,val){this[name]=val;}
  append(...children){this.children.push(...children);}
  prepend(child){this.children.unshift(child);}
  add(child){this.append(child);}
  replaceChildren(...children){this.children=children;}
  focus(){}
  get options(){return this.children;}
  tree(){return [this,...this.children.flatMap(c=>c.tree())];}
  choose(value){this.value=value;return this.events.change?.();}
}
class Option extends Element{constructor(text,value){super('option');this.textContent=text;this.value=value;}}
const fields={};
const byId=id=>fields[id]??=new Element(id);
function storage(){
  const map=new Map();
  return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
const localStorage=storage(),sessionStorage=storage(),window=new Element('window');
const document=Object.assign(new Element('body'),{getElementById:byId,createElement:t=>new Element(t)});
vm.runInNewContext(fs.readFileSync('driver-signup.js','utf8'),{window,document,Option,localStorage,sessionStorage,crypto:crypto.webcrypto,setTimeout:()=>1,clearTimeout(){}});
const requests=[],profile={role:'',token:''};
const candidates=[{name:'가상기사',status:'재직',driverType:'노선',empId:'',route:'70-2',shift:'B',driverId:'other',revision:'red'},{name:'가상기사',status:'재직',driverType:'노선',empId:'',route:'70-2',shift:'A',driverId:'match',revision:'green'}];
let draft,admin={canManageAccounts:true,drivers:[],workChanges:[],accounts:[]};
let row={requestId:'a',revision:'test',name:'가상기사',empId:'000099',route:'70-2',shift:'A',status:'대기',candidates};
window.Bus70Signup.start({
  roster:()=>admin,serviceDate:()=>"2030-02-10",openTransfer:d=>draft=d,
  loggedIn:()=>Boolean(profile.token),token:()=>profile.token,role:()=>profile.role,updated(){},
  api:async body=>{
    requests.push(body);
    if(body.operation==='masterAdminBootstrap')return {ok:true,...admin};
    if(body.operation==='driverSignupList')return {ok:true,requests:[row]};
    if(body.operation==='driverSignupSubmit')throw Error('Simulated connection lost');
    if(body.operation==='driverSignupStatus')return {ok:true,requestId:'join',expiresAt:Date.now()+9999,status:'대기',message:'Synthetic'};
    if(body.operation==='driverSignupReview')return {ok:true};
    throw Error('Unexpected operation');
  }
});
async function openReview(){
  await window.Bus70Signup.loadMaster();
  const tree=byId('signupMasterList').tree();
  const [connect,shift]=tree.filter(e=>e.tag==='select');
  const [reserve,confirm]=tree.filter(e=>e.type==='checkbox');
  const approve=tree.find(e=>e.textContent==='확인 후 승인');
  return {connect,shift,reserve,confirm,button:approve,info:tree.find(e=>e.role==='status'),transfer:tree.find(e=>e.textContent==='정규전환 작성'),reject:tree.find(e=>e.textContent==='반려'),reason:tree.find(e=>e.maxLength===200),approve:()=>approve.events.click()};
}
async function run(){
  ['5','23','70','70-2'].forEach(v=>byId('signupRoute').add(new Option(v,v)));
  byId('signupName').value=row.name;byId('signupEmpId').value=row.empId;byId('signupRoute').value=row.route;
  for(const bad of ['','예비','C']){byId('signupShift').value=bad;await byId('signupSubmit').events.click();}
  await window.Bus70Signup.loadMaster();assert.equal(requests.length,0);
  for(const shift of ['A','A','B']){byId('signupShift').value=shift;await byId('signupSubmit').events.click();}
  assert.deepEqual(requests.map(r=>r.shift),['A','A','B']);
  assert.equal(requests[0].receipt,requests[1].receipt);assert.notEqual(requests[1].receipt,requests[2].receipt);
  assert.equal(sessionStorage.getItem('BUS70_SIGNUP_RECEIPT_V1').includes(row.name),false);
  await byId('signupCheck').events.click();
  const stored=sessionStorage.getItem('BUS70_SIGNUP_RECEIPT_V1');
  assert.equal(JSON.parse(stored).requestId,'join');
  assert.equal(stored.includes(row.name)||stored.includes(row.empId)||stored.includes('inputKey'),false);
  window.Bus70Signup.clear();
  assert.equal(byId('signupRemember').checked,false);assert.equal(byId('signupShift').value,'');
  Object.assign(profile,{role:'MASTER',token:'session'});
  let card=await openReview();
  card.connect.choose('other');card.confirm.checked=true;await card.approve();
  assert.equal(requests.at(-1).operation,'driverSignupList');
  card.connect.choose('match');assert.equal(card.confirm.checked,false);
  card.confirm.checked=true;await card.approve();
  assert.equal(requests.at(-1).driverId,'match');assert.equal(requests.at(-1).driverRevision,'green');
  row={...row,shift:'',candidates:[]};card=await openReview();
  card.connect.choose('NEW');card.confirm.checked=true;await card.approve();
  assert.equal(requests.at(-1).operation,'driverSignupList');
  card.shift.choose('B');card.reserve.checked=true;card.reserve.events.change();assert.equal(card.confirm.checked,false);
  card.confirm.checked=true;await card.approve();
  assert.equal(requests.at(-1).reserve,true);assert.equal(requests.at(-1).shift,'B');assert.equal(requests.at(-1).route,'70-2');
  card=await openReview();card.connect.choose('NEW');card.shift.choose('A');card.confirm.checked=true;profile.token='other';await card.approve();
  assert.equal(requests.at(-1).operation,'driverSignupList');
  profile.token='session-two';
  const previous={...candidates[0],driverType:'양성',empId:'000007',route:'70'};
  admin.drivers=[previous];
  row={...row,shift:'A',empId:'400008',candidates:[previous]};
  const choose=async()=>{
    const c=await openReview();
    c.connect.choose(previous.driverId);
    assert.equal(c.transfer.disabled,true);
    c.confirm.checked=true;c.confirm.events.change();
    return c;
  };
  const writeCount=()=>requests.filter(b=>b.action==='managerAccountUpsert').length;
  let count=writeCount();
  card=await choose();
  assert.equal(card.button.disabled,true);
  assert.equal(card.transfer.disabled,false);
  assert.match(card.info.textContent,/사번 변경.*노선.*근무조/);
  await card.approve();
  card.transfer.events.click();
  assert.equal(writeCount(),count);
  assert.equal(draft.driverId,previous.driverId);
  assert.equal(draft.empId,row.empId);
  const body={token:profile.token,driverId:previous.driverId,newDriverType:'노선',newRoute:row.route,newShift:row.shift,newEmpId:row.empId,date:'2030-02-11'};
  const verify=(over={})=>window.Bus70Signup.verifyTransfer(draft,{...body,...over});
  assert.equal(await verify(),'');
  assert.match(await verify({date:''}),/날짜/);
  assert.match(await verify({newShift:'B'}),/달라/);
  assert.match(await verify({token:'expired'}),/로그인/);
  row.revision='changed';assert.match(await verify(),/달라/);row.revision=draft.revision;
  const event={...body,type:'노선이동'};
  admin.workChanges=[event];
  card=await choose();assert.match(card.info.textContent,/2030-02-11.*03:30/);
  assert.equal(card.transfer.disabled,true);
  assert.match(await verify(),/2030-02-11/);
  admin.workChanges=[{...event,newRoute:'23'}];
  assert.match(await verify(),/충돌/);
  admin.workChanges=[{...event,driverId:'different'}];
  assert.match(await verify(),/다른 발령/);
  row.candidates=[];
  card=await openReview();card.connect.choose('NEW');card.confirm.checked=true;card.confirm.events.change();
  assert.equal(card.button.disabled,true);await card.approve();assert.equal(writeCount(),count);
  row.candidates=[{...previous,route:row.route,shift:row.shift,empId:''}];
  card=await choose();assert.equal(card.button.disabled,true);
  row.candidates=[previous];
  admin.workChanges=[];
  admin.drivers.push({...previous,driverId:'different',empId:row.empId});
  assert.match(await verify(),/사용 중/);
  admin.drivers.pop();
  for(const patch of [{status:'퇴직'},{driverType:'관리'},{driverType:'소장'},{driverType:'노선'},{driverType:'정비소'}]){
    row.candidates=[{...previous,...patch}];card=await choose();
    assert.equal(card.transfer.disabled,true);
    await card.approve();assert.equal(writeCount(),count);
  }
  const next={...previous,driverType:'노선',empId:row.empId,route:row.route,shift:row.shift};
  row.candidates=[{...next,empId:'400001'}];card=await choose();
  assert.match(card.info.textContent,/사번 변경/);
  assert.equal(card.button.disabled,true);
  card.reason.value='가상 불일치';await card.reject.events.click();
  assert.equal(requests.at(-1).decision,'반려');
  row.candidates=[next];admin.drivers=[next];card=await choose();
  assert.equal(card.button.disabled,false);assert.equal(card.transfer.hidden,true);
  await card.approve();assert.equal(requests.at(-1).decision,'승인');
  assert.equal(requests.at(-1).driverId,next.driverId);
  assert.equal(writeCount(),count+2);
  console.log('Transfer preview tests passed: manual selection, dates, duplicate protection, role, token, rejection, separate approval.');
  console.log('Signup UI pass: shift selection, retry, matching, review, legacy, reserve and session checks');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
