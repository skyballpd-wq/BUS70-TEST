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
const candidates=[{name:'가상기사',route:'70-2',shift:'B',driverId:'other',revision:'red'},{name:'가상기사',route:'70-2',shift:'A',driverId:'match',revision:'green'}];
let row={requestId:'a',revision:'test',name:'가상기사',empId:'000099',route:'70-2',shift:'A',status:'대기',candidates};
window.Bus70Signup.start({
  loggedIn:()=>Boolean(profile.token),token:()=>profile.token,role:()=>profile.role,updated(){},
  api:async body=>{
    requests.push(body);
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
  return {connect,shift,reserve,confirm,approve:()=>approve.events.click()};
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
  console.log('Signup UI pass: shift selection, retry, matching, review, legacy, reserve and session checks');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
