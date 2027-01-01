'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const {assess,rows,fromFleet}=require('../manager-readiness').Bus70Readiness;
const now=Date.parse('2099-03-01T08:00:00+09:00'), date='2099-03-01';
const person={driverId:'demo',name:'가상기사',route:'T',shift:'A',status:'재직',empId:'private'};
const device={id:'demo',at:now,permission:'granted',gps:'fresh',mode:'native',os:'Android',voice:'completed',build:105,version:'89.46'};
const work={id:'demo',bound:true,route:'R',shift:'B',sequence:2,confirmed:true,record:'auto',trip:1};
const read=(d={},w={})=>assess(person,{...device,...d},{...work,...w},now,'89.46',105);
test('normal requires timely mobile evidence, confirmed assignment and automatic record',()=>{
  assert.equal(read().state,'ok');
  assert.equal(read({os:'iPhone',mode:'browser',build:0}).state,'ok');
  for(const d of [{at:now+1},{at:now-300001},{at:null},{voice:'queued'},{mode:'unknown'},{mode:'browser',os:'PC'},{gps:'unknown'},{permission:'unknown'},{build:0}])
    assert.equal(read(d).state,'unknown');
  for(const w of [{bound:false},{confirmed:false},{record:'observed'},{record:'unknown'},{trip:0}])assert.equal(read({},w).state,'unknown');
  assert.equal(read({at:now-21600000}).status,'최근 보고 없음');
  const boundary=Date.parse('2099-03-01T03:30:00+09:00');
  assert.equal(assess(person,{...device,at:boundary-1},work,boundary,'89.46',105).state,'unknown');
});
test('confirmed gaps and conflicts take precedence over warnings, stale reports do not assert current settings',()=>{
  for(const d of [{permission:'denied'},{gps:'stale'},{voice:'failed'},{build:104},{version:'89.9'}])assert.equal(read(d).state,'warn');
  assert.equal(read({version:'89.100'}).state,'ok');
  assert.equal(read({}, {record:'manual'}).state,'warn');
  assert.equal(read({build:103},{record:'gap'}).state,'error');
  assert.equal(read({at:0},{conflict:true}).state,'error');
  assert.equal(read({at:now-300001,permission:'denied'}).device,'');
});
test('only unique IDs in the current roster are joined and rendered',()=>{
  const people=[person,{...person,driverId:'second'},{...person,driverId:'former',status:'퇴직'}];
  const data=rows(people,[device,{...device,id:'foreign',os:'private'}],[work],now,'89.46',105);
  assert.deepEqual(data.map(x=>x.state),['ok','unknown']);
  assert.equal(data[0].registration,'R번 · B조 · 2순');
  assert.doesNotMatch(JSON.stringify(data),/demo|foreign|private|former/);
  assert.equal(rows(people,[device],[work,work],now,'89.46',105)[0].state,'error');
  assert.equal(rows(people,[device,device],[work],now,'89.46',105)[0].state,'unknown');
});
test('legacy vehicle data never attests to personal confirmation or input method',()=>{
  const fleet={ok:true,date,serverTime:new Date(now).toISOString(),vehicles:[{id:'V',assignments:[
    {driverId:'demo',route:'R',sequence:2,shift:'B',id:'D',run:{trip:1,running:true}}
  ]}]};
  const a=fromFleet(fleet,date,now);
  assert.equal(a[0].record,'observed');
  assert.equal(a[0].confirmed,false);
  assert.deepEqual(fromFleet(fleet,date,now+300001),[]);
  assert.deepEqual(fromFleet(fleet,'2099-03-02',now),[]);
});
function setup(){
  class Node{
    children=[];textContent='';dataset={};value='';
    get options(){return this.children;}
    append(...v){this.children.push(...v);}
    replaceChildren(...v){this.children=v;this.value='';}
    setAttribute(k,v){this[k]=v;}
    querySelector(s){return this.children.find(n=>'[data-level="'+n.dataset.level+'"]'===s);}
    text(){return this.textContent+this.children.map(n=>n.text?.()||'').join(' ');}
  }
  const elements={},seen=[],session={id:'SYN',token:'demo-session',role:'MASTER',roster:true};
  let callback,answer={ok:true,at:now,devices:[device],readiness:{date,items:[work]}};
  const document={getElementById:id=>elements[id]??=new Node(),addEventListener(){},createElement:()=>new Node()};
  const ctx={window:{},document,Option:class{constructor(t,v){this.value=v;}},setInterval:f=>{callback=f;},clearInterval(){callback=null;}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../manager-readiness'),'utf8'),ctx);
  const board=ctx.window.Bus70Readiness.init({session:()=>({...session}),roster:()=>[person,...Array.from({length:7},(_,i)=>({...person,driverId:'id'+i,name:'시험'+i}))],
    api:async b=>{seen.push(b);return answer;},version:'89.46',build:105,day:()=>date});
  return {board,session,seen,e:elements,tick:()=>callback?.(),set:v=>answer=v};
}
test('master filters, paging, role isolation and stale async responses',async()=>{
  const {board,session,seen,e,tick,set}=setup();
  for(const role of ['','MANAGER','CENTER']){session.role=role;await board.load();}
  assert.equal(seen.length,0);session.role='MASTER';await board.load();
  assert.equal(seen[0].readiness,true);assert.equal(seen[0].operation,'deviceList');
  assert.equal(e.deviceList.children.length,6);assert.match(e.readySummary.text(),/정상 1.*미확인 7/);
  e.readyNext.onclick();assert.equal(e.deviceList.children.length,2);
  e.readyShift.value='B';e.readyShift.onchange();assert.equal(e.deviceList.children.length,1);
  e.readySearch.value='시험';e.readySearch.oninput();assert.match(e.deviceList.text(),/조건에 맞는/);
  e.readySearch.value='';e.readyShift.value='';e.readySummary.querySelector('[data-level="ok"]').onclick();
  assert.match(e.deviceList.text(),/가상기사.*GPS 자동기록/);tick();assert.equal(seen.length,1);
  let done;set(new Promise(r=>{done=r;}));const pending=board.load();
  session.token='different';board.close(true);done({ok:true,at:now,devices:[device]});await pending;
  assert.equal(e.readyTools.hidden,true);assert.equal(e.deviceList.text(),'');assert.equal(e.readySearch.value,'');
  set({ok:false});await board.load();assert.match(e.readyStatus.textContent,/조회 실패/);
});
