'use strict';
// Node-only event harness for the non-module UI. All assignments and names are synthetic.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../field-plan.js'),'utf8');
const clone = value=>JSON.parse(JSON.stringify(value));
const empty = {version:0,driver:[],manager:[],rows:[],diffs:[],status:'empty',driverBy:'',managerBy:''};
const one = {seq:1,vehicle:'0001',driverId:'alpha',trips:[{no:1,start:'23:00',turn:'00:10',end:'01:05'}]};
const two = {seq:2,vehicle:'0002',driverId:'beta',trips:[]};
function mount(role='driver', initial=empty, scanner=null) {
  const calls=[], alerts=[], released=[];
  let shell, accepted=true;
  const browser={
    BusFieldScan:scanner,BusTimePhoto:{printedCells(){}},setTimeout:fn=>fn(),
    confirm:()=>accepted,
    URL:{createObjectURL:()=> 'blob:synthetic',revokeObjectURL:v=>released.push(v)},
    MutationObserver:class { observe(){} disconnect(){} }
  };
  vm.runInNewContext(source,{window:browser});
  const doc={activeElement:null,documentElement:{}};
  const root={
    ownerDocument:doc,
    set innerHTML(value) {
      const parts={};
      shell={
        markup:'',isConnected:true,
        set innerHTML(v){ this.markup=v; },
        querySelector(key) {
          if (key.startsWith('.bp-photo') && !this.markup.includes('class="bp-photo"')) return null;
          if (key==='[data-bp-bulk]' && !this.markup.includes('data-bp-bulk')) return null;
          return parts[key] ||= {innerHTML:'',style:{},parentElement:{},dataset:{bpFocus:key.split('"')[1]},
            selectionStart:2,selectionEnd:2,scrollIntoView(){},
            focus(){doc.activeElement=this;},setSelectionRange(a,b){this.selection=[a,b];}};
        },
        scrollIntoView(){}, contains(){return true;}
      };
    },
    querySelector(){return shell;},
    contains(node){return node===shell || node===doc.activeElement;}
  };
  const ctx={
    role,office:'모의영업소',route:'X',date:'2027-01-02',shift:'B',drafts:{},
    data:{vehicles:['0001','0002'],drivers:[{id:'alpha',name:'예시가'},{id:'beta',name:'예시나'}],plan:clone(initial)},
    notify(msg){alerts.push(msg);},
    async send(op,payload){calls.push(clone({op,payload})); return true;}
  };
  function redraw(){browser.BusFieldPlan.render(root,ctx);}
  redraw();
  return {
    ctx, calls, alerts, released, redraw,
    get shell(){return shell;},get text(){return shell.markup;},
    reject(){accepted=false;},
    click(action,requireVisible=true){
      if(requireVisible) assert.ok(shell.markup.includes('data-bp="'+action+'"'),'missing '+action);
      const button={dataset:{bp:action}};
      return shell.onclick({target:{closest:()=>button}});
    },
    input(key,value) {
      const target = {dataset:{bpFocus:key},value};
      shell.oninput({target});
      return target;
    }
  };
}

test('driver submits multiple trips after preview, separate from assignments without trips',async()=>{
  const ui=mount();
  assert.match(ui.text,/미등록/);
  await ui.click('edit');
  ui.input('r0vehicle','0001');
  ui.input('r0driverId','alpha');
  await ui.click('addTrip-0');
  const clock=ui.input('r0t0start','2300');
  ui.shell.onchange({target:clock});
  assert.equal(clock.value,'23:00');
  ui.input('r0t0turn','0010');
  ui.input('r0t0end','1:05');
  await ui.click('addTrip-0');
  ui.input('r0t1start','105');
  await ui.click('addRow');
  ui.input('r1vehicle','0002');
  ui.input('r1driverId','beta');
  await ui.click('review');
  assert.match(ui.text,/2순 시간표 미입력/);
  assert.equal(ui.calls.length,0);
  await ui.click('save');
  assert.deepEqual(ui.calls,[{op:'plan',payload:{version:0,rows:[
    {...one,trips:[...one.trips,{no:2,start:'01:05',turn:'',end:''}]},two]}}]);
  assert.doesNotMatch(ui.text,/초안 이어/);
});

test('bulk accepts sheet tabs, commas and board-only rows; mistakes keep the draft intact',async()=>{
  const ui=mount('manager');
  await ui.click('edit');
  for(const [input,message] of [
    ['1,0001,예시가,1,24:00',/시각/],
    ['1,0001,예시가,21,2300',/탕 번호/],
    ['1,0001,예시가,1,2300\n1,0001,예시가,1,1000',/탕 번호/],
    ['1,0001,예시가\n1,0002,예시나',/같은 순번/],
    ['1,0001,예시가\n2,0002,예시가',/기사 항목/],
    ['1,0001,예시가\n2,0001,예시나',/차량 항목/],
    ['1,0001,명단없음',/기사명/],
    ['1,0099,예시가',/차량번호/],
    ['1,0001,예시가,1,',/칸/],
    ['100,0001,예시가',/순번/]
  ]) {
    ui.input('bulk',input);
    await ui.click('paste');
    assert.match(ui.alerts.at(-1),message);
  }
  ui.ctx.data.drivers.push({id:'gamma',name:'예시가'});
  ui.redraw();
  ui.input('bulk','1,0001,예시가');
  await ui.click('paste');
  assert.match(ui.alerts.at(-1),/동명이인/);
  ui.ctx.data.drivers.pop();
  ui.redraw();
  ui.input('bulk','2,0002,예시나\r\n1\t0001\t예시가\t1\t2300\t0010\t0105');
  await ui.click('review');
  assert.match(ui.alerts.at(-1),/붙여넣은/);
  await ui.click('paste');
  await ui.click('review');
  await ui.click('save');
  assert.deepEqual(ui.calls[0].payload.rows,[one,two]);
});

test('manager starts independently, copy is explicit and does not mutate the driver snapshot',async()=>{
  const ui=mount('master',{...empty,status:'shared',version:8,driver:[one],rows:[one]});
  await ui.click('edit');
  assert.doesNotMatch(ui.text,/value="23:00"/);
  await ui.click('copy');
  ui.input('r0t0turn','0030');
  await ui.click('review');
  assert.match(ui.text,/1탕 회차/);
  assert.match(ui.text,/00:10/);
  assert.match(ui.text,/00:30/);
  await ui.click('save');
  assert.equal(ui.calls[0].payload.version,8);
  assert.equal(ui.calls[0].payload.rows[0].trips[0].turn,'00:30');
  assert.deepEqual(ui.ctx.data.plan.driver,[one]);
});

test('center cannot edit or share; conflict shows both snapshots and searchable assigned names',async()=>{
  const ui=mount('center',{...empty,version:3,status:'conflict',driver:[one],manager:[two],
    diffs:[{seq:1,field:'기사',driver:'alpha',manager:'beta'}]});
  assert.doesNotMatch(ui.text,/data-bp="edit"/);
  assert.match(ui.text,/조회 전용/);
  await ui.click('edit',false);
  await ui.click('save',false);
  assert.equal(ui.calls.length,0);
  await ui.click('source-driver');
  ui.input('search','예시가 0010');
  assert.match(ui.shell.querySelector('.bp-results').innerHTML,/0001호/);
  ui.input('search','예시나');
  assert.match(ui.shell.querySelector('.bp-results').innerHTML,/검색 결과가 없/);
  await ui.click('source-manager');
  assert.match(ui.text,/0002호/);
});

test('stale draft keeps focus and requires re-review; later async failure preserves the draft',async()=>{
  const ui=mount('driver',{...empty,version:2,status:'shared',driver:[one],rows:[one]});
  await ui.click('edit');
  const field=ui.input('r0t0start','2222');
  Object.assign(field,{selectionStart:2,selectionEnd:2});
  ui.shell.querySelector('[data-bp-focus="r0t0start"]').focus();
  ui.ctx.data.plan.version=3;
  ui.ctx.data.plan.driver=[two];
  ui.redraw();
  assert.deepEqual(ui.shell.querySelector('[data-bp-focus="r0t0start"]').selection,[2,2]);
  assert.match(ui.text,/새 표가 등록/);
  assert.match(ui.text,/value="2222"/);
  await ui.click('review');
  assert.doesNotMatch(ui.text,/data-bp="save"/);
  await ui.click('save',false);
  assert.equal(ui.calls.length,0);
  await ui.click('rebase');
  await ui.click('review');
  let release;
  ui.ctx.send=async(op,payload)=>{
    assert.equal(payload.version,3);
    assert.equal(payload.rows[0].trips[0].start,'22:22');
    return new Promise(resolve=>{release=resolve;});
  };
  const writing=ui.click('save');
  ui.redraw();
  assert.match(ui.text,/저장 중/);
  release(false);
  await writing;
  assert.match(ui.text,/value="2222"/);
  assert.match(ui.shell.querySelector('.bp-feedback').innerHTML,/초안은 유지/);
  ui.ctx.drafts={};
  ui.redraw();
  assert.doesNotMatch(ui.text,/2222/);
});

test('successful send uses the latest render, removes only its own draft and revokes photo URLs',async()=>{
  const ui=mount();
  await ui.click('edit');
  ui.shell.onchange({target:{dataset:{bpPhoto:''},files:[{type:'image/png',name:'mock.png'}]}});
  await ui.click('larger');
  assert.equal(ui.shell.querySelector('.bp-photo img').style.width,'150%');
  await ui.click('removePhoto');
  assert.deepEqual(ui.released,['blob:synthetic']);
  ui.input('r0vehicle','0001');ui.input('r0driverId','alpha');
  await ui.click('review');
  let body;
  ui.ctx.send=async(op,payload)=>{
    body=JSON.stringify(payload);
    ui.ctx.data.plan={...empty,driver:payload.rows,rows:payload.rows,status:'shared',version:1};
    ui.redraw();
    return true;
  };
  await ui.click('save');
  assert.doesNotMatch(body,/photo|blob:|png/);
  assert.match(ui.text,/기사 공유 중/);
  assert.doesNotMatch(ui.text,/초안 이어/);
});

test('UI escapes server, form and search strings; drafts never cross scope or user',async()=>{
  const ui=mount('driver',{...empty,driverBy:'<img src=x onerror=alert(1)>',driver:[one],rows:[one],status:'shared'});
  ui.ctx.data.drivers[0].name='<svg/onload=x>';
  ui.input('search','"><script>bad</script>');
  ui.redraw();
  assert.doesNotMatch(ui.text,/<script>|<svg|<img/);
  await ui.click('edit');
  ui.input('bulk','</textarea><img src=x>');
  ui.redraw();
  assert.doesNotMatch(ui.text,/<img|<svg/);
  assert.match(ui.text,/&lt;\/textarea&gt;/);
  await ui.click('close');
  assert.match(ui.text,/초안 이어/);
  ui.ctx.date='2027-01-03';
  ui.redraw();
  assert.doesNotMatch(ui.text,/초안 이어/);
});

test('03:30 service-day boundary rejects time reversal and keeps optional checkpoints blank',async()=>{
  const ui=mount();
  await ui.click('edit');
  ui.input('bulk','1,0001,예시가,1,0320,,0330');
  await ui.click('paste');
  assert.match(ui.alerts.at(-1),/03:30/);
  ui.input('bulk','1,0001,예시가,1,0330,,0320');
  await ui.click('paste');
  await ui.click('review');
  await ui.click('save');
  assert.deepEqual(ui.calls[0].payload.rows[0].trips,[{no:1,start:'03:30',turn:'',end:'03:20'}]);
});

test('confirmed ledger changes with the same event version invalidate a preview and block manager overwrite',async()=>{
  const ui=mount('manager',{...empty,version:5,status:'official',manager:[one],rows:[one]});
  await ui.click('edit');
  ui.input('r0t0start','2230');
  await ui.click('review');
  ui.ctx.data.plan.ledger=true;
  ui.ctx.data.plan.manager=[two];
  ui.redraw();
  assert.match(ui.text,/새 표가 등록/);
  await ui.click('save',false);
  assert.equal(ui.calls.length,0);
  await ui.click('review');
  assert.match(ui.alerts.at(-1),/확정 원장/);
  assert.equal(ui.calls.length,0);
});

test('unsubmitted edits and cancellation never mutate route snapshots',async()=>{
  const ui=mount('driver',{...empty,version:7,status:'conflict',manager:[two],driver:[one],rows:[two]});
  await ui.click('edit');
  ui.input('r0t0start','2200');
  ui.reject();
  await ui.click('removeRow-0');
  await ui.click('copy');
  await ui.click('reset');
  await ui.click('close');
  await ui.click('edit');
  assert.match(ui.text,/value="2200"/);
  assert.deepEqual(ui.ctx.data.plan.driver,[one]);
  assert.deepEqual(ui.ctx.data.plan.manager,[two]);
  assert.equal(ui.calls.length,0);
});

test('app reads local board and timetable into the editable draft; only a reviewed plan leaves the device',async()=>{
  const file={name:'sample.png',type:'image/png',size:8000};
  let scans=0;
  const scanner={async scan(settings,draft,scope,isCurrent){
    scans++;
    assert.equal(settings.first,'10');assert.equal(settings.columns,'12');
    assert.equal(settings.rows,'11');assert.equal(settings.groups,'5');
    assert.equal(settings.boardPhoto,file);assert.equal(settings.timePhoto,file);
    assert.equal(scope.shift,'B');assert.equal(scope.drivers.get('beta'),'예시나');
    assert.ok(isCurrent());
    return {rows:[{...clone(one),boardQuestion:'차량·기사 확인',trips:[
      {...one.trips[0],flags:['흐린 숫자']}]},clone(two)],note:'상황판과 시간표',show:'time'};
  }};
  const ui=mount('driver',empty,scanner);
  await ui.click('edit');
  assert.match(ui.text,/사진 자동 입력/);
  for(const [key,value] of Object.entries({first:'10',columns:'12',rows:'11',groups:'5'}))
    ui.shell.oninput({target:{dataset:{bpLayout:key},value}});
  for(const bpFile of ['board','time'])
    ui.shell.onchange({target:{dataset:{bpFile},files:[file]}});
  await ui.click('scan');
  assert.equal(scans,1);
  assert.match(ui.text,/흐린 숫자/);
  assert.match(ui.text,/23:00/);
  assert.equal(ui.calls.length,0);
  ui.input('r0t0turn','00:30');
  await ui.click('review');
  assert.match(ui.text,/data-bp-checked/);
  await ui.click('save');
  assert.equal(ui.calls.length,0);
  ui.shell.onchange({target:{dataset:{bpChecked:''},checked:true}});
  await ui.click('save');
  assert.deepEqual(ui.calls,[{op:'plan',payload:{version:0,rows:[
    {...one,trips:[{...one.trips[0],turn:'00:30'}]},two]}}]);
  assert.doesNotMatch(JSON.stringify(ui.calls),/photo|sample|blob|flags|Question/i);
  for(const role of ['manager','master']){
    const admin=mount(role,empty,scanner);
    await admin.click('edit');assert.doesNotMatch(admin.text,/사진 자동 입력/);
  }
});

test('a route change before the OCR response prevents a stale import',async()=>{
  let resolve,started;
  const ready=new Promise(done=>{started=done;});
  const ui=mount('driver',empty,{scan(){
    started();
    return new Promise(done=>{resolve=done;});
  }});
  await ui.click('edit');
  ui.shell.onchange({target:{dataset:{bpFile:'time'},files:[{type:'image/jpeg',size:4000}]}});
  const pending=ui.click('scan');await ready;
  ui.ctx.route='Y';ui.redraw();
  resolve({rows:[one],note:'임시 자료',show:'time'});
  await pending;
  assert.doesNotMatch(ui.text,/23:00|임시 자료/);
  assert.equal(ui.calls.length,0);
});
