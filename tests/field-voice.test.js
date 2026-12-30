'use strict';
// Synthetic fixtures only. No real microphone, browser profile, employee or service endpoint.
const test=require('node:test'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs'), vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8');
const voice=source('field-voice');
function api(browser={}){
  vm.runInNewContext(voice.replace('{mount};','{mount,parse,propose,listen};'),{window:browser,setTimeout,clearTimeout});
  return browser.BusFieldVoice;
}
const drivers=new Map([['aa','예시가'],['bb','예시나'],['xx','시험'],['yy','시험']]), vehicles=['0001','0002'];
const parse=(s,c)=>api().parse(s,c,drivers,vehicles);
test('dialogue requires explicit sequence and trip, exact unique roster, numbered clock corrections',()=>{
  const sentence=parse('순번 3, 차량 0001 이름 예시가 1탕 출발 6시 반');
  assert.equal(sentence.start,'06:30');assert.equal(sentence.driverId,'aa');
  assert.equal(parse('순번 3, 0001호 기사 예시가').vehicle,'0001');
  assert.equal(parse('3순 차량 0001 1탕 출발 6시').start,'06:00');
  let c=parse('3순');
  c=parse('차량 공공공일',c);
  c=parse('기사 예시가',c);
  c=parse('1탕 출발 오후 열한 시 반 회차 오전 12시 10분 도착 01:05',c);
  assert.equal(c.start,'23:30');assert.equal(c.turn,'00:10');assert.equal(c.end,'01:05');
  const corrected=parse('1탕 출발 23:20으로 수정',c);
  assert.equal(corrected.start,'23:20');assert.equal(corrected.turn,'00:10');
  assert.equal(c.start,'23:30');assert.equal(c.vehicle,'0001');assert.equal(c.driverId,'aa');
  for(const v of ['기사 시험','기사 불명','차량 001','차량 0001 차량 0002','3탕 도착 00:20','2순 기사 예시나',
    '1탕 출발 25:15','1탕 출발 오후 17시','출발 0710','1탕 회차 0660','1탕','모두 삭제','도착 미상','수정']) {
    assert.throws(()=>parse(v,c),v);
  }
  assert.throws(()=>parse('1탕 출발 09:00'));
});
test('proposal edits one trip immutably, requires missing fields, rejects duplicate assignments and validation errors',()=>{
  const rows=[{seq:1,vehicle:'0001',driverId:'aa',trips:[{no:1,start:'10:00',flags:['사진']},{no:2,start:'12:00'}]}];
  const create=(s,check=()=>{})=>api().propose(rows,parse(s),drivers,check);
  assert.match(create('4순').ask,/차량/);
  assert.match(create('4순 차량 0002').ask,/기사/);
  assert.match(create('4순 차량 0001 기사 예시나').ask,/겹칩니다/);
  assert.equal(create('1순 1탕 출발 13:10',()=>{throw Error('역순');}).rows,null);
  const {rows:next}=create('1순 1탕 출발 10:20');
  assert.equal(next[0].trips[0].start,'10:20');assert.equal(next[0].trips[0].flags[0],'사진');
  assert.equal(next[0].trips[1].start,'12:00');assert.equal(rows[0].trips[0].start,'10:00');
});
function mic(){
  const counts={starts:0,stops:0,checks:0};
  class Fake {
    static available(options){ counts.checks++;assert.equal(options.processLocally,true);assert.equal(options.langs[0],'ko-KR');return 'available'; }
    start(){counts.starts++;counts.instance=this;}
    abort(){counts.stops++;}
  }
  Fake.prototype.processLocally=false;
  const noop=()=>{};
  const win={SpeechRecognition:Fake,isSecureContext:true,addEventListener:noop,removeEventListener:noop,
    MutationObserver:class { constructor(fn){counts.change=fn;}observe(){}disconnect(){} }};
  const host={isConnected:true,closest:()=>null,ownerDocument:{addEventListener:noop,removeEventListener:noop}};
  const listen=api(win).listen;
  const open=()=>listen(host,()=>true,value=>counts.text=value,noop);
  return {open,counts,host,Fake,win};
}
test('local Korean recognition is opt-in, single-use, aborts on context loss, never starts default cloud mode',async()=>{
  const {open,counts,Fake,host}=mic();
  assert.equal(counts.checks,0);open();await Promise.resolve();
  assert.equal(counts.starts,1);assert.equal(counts.instance.processLocally,true);assert.equal(counts.instance.lang,'ko-KR');
  counts.instance.onresult({results:[{isFinal:true,0:{transcript:'시험'}}]});
  assert.equal(counts.text,'시험');assert.equal(counts.stops,1);
  open();await Promise.resolve();host.isConnected=false;counts.change();assert.equal(counts.stops,2);
  host.isConnected=true;Fake.available=()=> 'downloadable';open();await Promise.resolve();assert.equal(counts.starts,2);
  delete Fake.prototype.processLocally;open();assert.equal(counts.starts,2);
  assert.doesNotMatch(voice,/\b(fetch|XMLHttpRequest|MediaRecorder|sessionStorage|localStorage|indexedDB|sendBeacon)\b/);
});
test('voice unavailable or cancelled during capability check cannot trigger the microphone',async()=>{
  const {open,counts,win}=mic();
  open()();await Promise.resolve();assert.equal(counts.starts,0);
  win.isSecureContext=false;open();await Promise.resolve();assert.equal(counts.starts,0);assert.equal(counts.checks,1);
});

// Minimal DOM harness. The editor's own validation, review and save are exercised separately in field-plan.test.js.
function panel(ctx) {
  const nodes={}, box={dataset:{},open:true,addEventListener(){},querySelector:q=>nodes[q]||=( {value:''} )};
  const host={append(){},ownerDocument:{createElement:()=>box},contains:item=>item===box};
  const app={};vm.runInNewContext(voice,{window:app,Event});
  app.BusFieldVoice.mount(host,{active:()=>true,...ctx});
  return {
    say(s){ nodes.textarea.value=s;nodes.textarea.oninput({stopPropagation(){}});nodes['[data-read]'].onclick(); },
    apply(){ nodes['[data-apply]'].onclick(); },
    get status(){return nodes['[data-status]'].textContent;},
    get locked(){return nodes['[data-apply]'].disabled;},
    get micBlocked(){return nodes['[data-listen]'].disabled;}
  };
}
test('multi-turn input requires preview, explicit application, and the same draft and scope',()=>{
  const rows=[];let live=true;
  const ctx={vehicles,drivers,getRows:()=>rows,validate(){},active:()=>live,commit:next=>rows.splice(0,rows.length,...next)};
  const ui=panel(ctx);
  assert.equal(ui.micBlocked,true);
  ui.say('3순');assert.ok(ui.locked);assert.match(ui.status,/차량/);
  ui.say('차량 0001');assert.ok(ui.locked);assert.match(ui.status,/기사/);
  ui.say('기사 예시가');ui.say('1탕 출발 06:10 회차 07:00 도착 08:20');
  ui.say('1탕 출발 06:20');assert.equal(ui.locked,false);assert.equal(rows.length,0);
  ui.apply();assert.equal(rows[0].trips[0].start,'06:20');
  const correction=panel(ctx);correction.say('3순 1탕 출발 06:30');
  rows[0].trips[0].start='06:25';correction.apply();
  assert.match(correction.status,/바뀌었습니다/);assert.equal(rows[0].trips[0].start,'06:25');
  correction.say('3순 1탕 출발 06:40');live=false;correction.apply();assert.equal(rows[0].trips[0].start,'06:25');
});
test('board appends plain text to the existing draft only after confirmation and preserves input bounds',()=>{
  const events=[];
  const target={value:'기존',maxLength:15,dispatchEvent:e=>events.push(e.type),focus(){}};
  const ui=panel({target});
  ui.say('가'.repeat(15));ui.apply();assert.equal(target.value,'기존');assert.deepEqual(events,[]);
  ui.say('<i>테스트</i>');assert.equal(target.value,'기존');ui.apply();
  assert.equal(target.value,'기존\n<i>테스트</i>');assert.deepEqual(events,['input']);
});

test('driver dialogue and actual field editor validate before sharing only structured rows, never a transcript',async()=>{
  const app={},sent=[];
  vm.runInNewContext(voice+'\n'+source('field-plan'),{window:app,Event});
  const plan={version:0,status:'empty',driver:[],manager:[],rows:[],diffs:[]};
  const ctx={role:'driver',office:'가상',route:'X',date:'2027-01-02',shift:'B',drafts:{},notify(){},
    data:{plan,vehicles,drivers:[...drivers].map(([id,name])=>({id,name}))},
    async send(op,body){sent.push([op,JSON.parse(JSON.stringify(body))]);return true;}};
  let fields,host;
  const shell={
    set innerHTML(v){
      this.html=v;fields={};host={append(){},ownerDocument:{createElement:()=>({
        dataset:{},open:true,addEventListener(){},querySelector:q=>fields[q]||={value:''}
      })},contains:()=>true};
    },
    contains:node=>node===host,scrollIntoView(){},
    querySelector(q){
      if(q==='[data-bp-dialog]')return this.html.includes('data-bp-dialog')?host:null;
      if(q.includes('data-bp-focus'))return {focus(){},scrollIntoView(){}};
      return null;
    }
  };
  const root={ownerDocument:{},contains:node=>node===shell,querySelector:()=>shell};
  const click=action=>shell.onclick({target:{closest:()=>({dataset:{bp:action}})}});
  const say=s=>{fields.textarea.value=s;fields['[data-read]'].onclick();};
  app.BusFieldPlan.render(root,ctx);
  await click('edit');
  say('3순 차량 0001 기사 예시가');
  say('1탕 출발 06:10 도착 05:30');
  assert.equal(fields['[data-apply]'].disabled,true);
  assert.match(fields['[data-status]'].textContent,/순서/);
  say('1탕 도착 08:30');fields['[data-apply]'].onclick();
  say('3순 2탕 출발 09:10 회차 10:30 도착 11:40');fields['[data-apply]'].onclick();
  await click('review');assert.equal(sent.length,0);
  assert.match(shell.html,/노선 기사들과 공유/);
  assert.doesNotMatch(shell.html,/data-bp-dialog/);
  await click('save');
  assert.deepEqual(sent,[['plan',{version:0,rows:[{seq:3,vehicle:'0001',driverId:'aa',trips:[
    {no:1,start:'06:10',turn:'',end:'08:30'},{no:2,start:'09:10',turn:'10:30',end:'11:40'}]}]}]]);
  assert.deepEqual(plan.driver,[]);
  app.BusFieldPlan.render(root,{...ctx,role:'center'});await click('edit');
  assert.doesNotMatch(shell.html,/data-bp-dialog/);
});
