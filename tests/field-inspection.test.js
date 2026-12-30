'use strict';
// Synthetic event and print-markup tests. Actual pagination and print dialogs need a browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../field-inspection.js'), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const sampleMarks = [...'OOXTXXOOOO'];
const at = '2099-01-02 08:10:00';
const columns = ['제동장치','조향장치','등화장치','판금할곳','도색할곳','유리파손','냉·난방장치','소화기','안전망치','카메라'];
function inspection(extra = {}) {
  return {id:'ticket-1', vehicle:'9001', name:'모의기사', marks:sampleMarks.slice(), note:'점검 요청',
    status:'submitted', version:1, history:[{name:'모의기사', status:'submitted', at}], ...extra};
}

function mount(role = 'driver', inspections = []) {
  const document = {activeElement:null}, window = {};
  const calls = [], alerts = [], prints = [];
  let panel, forms, cards, controls;
  function element(dataset = {}) {
    const listeners = {};
    return {
      dataset, elements:[], isConnected:true,
      querySelector:() => null, querySelectorAll:() => [],
      addEventListener(event,fn) { listeners[event] = fn; },
      emit(event, data = {}) { listeners[event]({target:this,preventDefault(){},...data}); },
      setAttribute(name,value) { this[name] = value; },
      hasAttribute(name) { return name === 'data-inspect' && 'inspect' in dataset; },
      focus() { document.activeElement = this; },
      setSelectionRange(a,b) { this.selectionStart = a; this.selectionEnd = b; },
      contains(node) { return this.elements.includes(node); }
    };
  }
  // Recreate only the controls emitted by the real renderer. Never execute form or note HTML.
  const root = {
    set innerHTML(html) {
      this.html = html;
      panel = element();
      forms = [];
      cards = [];
      controls = {};
      for (const attr of ['data-counter','data-print','data-vehicle','data-status']) {
        if (html.includes(attr)) controls['['+attr+']'] = element();
      }
      for (const m of html.matchAll(/<details[^>]*data-record="(\d+)"([^>]*)>/g)) {
        cards.push(Object.assign(element({record:m[1]}), {open:m[2].includes('open')}));
      }
      for (const m of html.matchAll(/<form data-(inspect|service)="([^"]+)">([\s\S]*?)<\/form>/g)) {
        const form = element({[m[1]]:m[2]});
        const input = Object.assign(element(), {tagName:'TEXTAREA', closest:() => form,
          value:m[3].match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)[1]});
        form.elements.push(input);
        panel.elements.push(input);
        form.querySelector = q => q === 'textarea' ? input : null;
        form.check = (mark,i) => form.emit('change',{target:{type:'radio',dataset:{index:i},value:mark}});
        form.type = value => { input.value = value; input.focus(); input.emit('input'); };
        form.submit = value => {
          if (value) assert.ok(m[3].includes('value="'+value+'"'), 'Missing service action '+value);
          form.emit('submit',{submitter:{value}});
        };
        forms.push(form);
      }
      panel.querySelector = q => controls[q] || null;
      panel.querySelectorAll = q => q === 'form' ? forms : q === '[data-record]' ? cards : [];
    },
    querySelector:q => q === '.bf-ins' ? panel : null,
    querySelectorAll:q => q === '.bf-ins form' ? forms : [],
    contains:node => node === panel
  };
  document.body = {appendChild(){}};
  document.createElement = tag => {
    assert.equal(tag,'iframe');
    let html = '';
    return Object.assign(element(), {
      style:{}, remove(){this.isConnected = false;},
      contentDocument:{open(){}, close(){}, write(value){html += value;}},
      contentWindow:{focus(){}, print(){prints.push(html);}, addEventListener(){}}
    });
  };
  vm.runInNewContext(source, {window,document,setTimeout:() => 0});
  const ctx = {
    role, office:'모의', route:'99-9', date:'2099-01-02', shift:'B', drafts:{},
    data:{vehicles:Array.from({length:18},(_,i) => String(9001+i)), myVehicles:['9001','9002'], inspections},
    notify:msg => alerts.push(msg),
    async send(op,body) {
      calls.push(structuredClone({op,body}));
      if (ctx.reject) { redraw(); return false; }
      if (op === 'inspect') inspections.push(inspection(body));
      else {
        const rec = inspections.find(r => r.id === body.id);
        Object.assign(rec,body,{version:rec.version+1});
        rec.history.push({name:'모의정비',status:body.status,result:body.result,at});
      }
      redraw(); // Parent may replace the form before send() resolves.
      return true;
    }
  };
  function redraw() { window.BusFieldInspection.render(root,ctx); }
  redraw();
  return {
    ctx, calls, alerts, prints, redraw,
    get html(){return root.html;}, get forms(){return forms;}, get cards(){return cards;},
    get form(){return forms[0];}, get input(){return forms[0].elements[0];},
    get focused(){return document.activeElement;}, get counter(){return controls['[data-counter]'].textContent;},
    select(attr,value){controls['[data-'+attr+']'].emit('change',{target:{value}});},
    async print(){controls['[data-print]'].emit('click'); await tick(); return prints.at(-1);}
  };
}

test('driver checks all ten items, explains defects, and retains the proper vehicle draft on polling', async () => {
  const ui = mount();
  assert.deepEqual([...ui.html.matchAll(/role="radiogroup" aria-label="([^"]+)"/g)].map(m=>m[1]),columns);
  assert.equal((ui.html.match(/type="radio"/g)||[]).length,30);
  ui.form.submit();
  assert.match(ui.alerts.at(-1),/10개/);
  sampleMarks.forEach(ui.form.check);
  assert.equal(ui.counter,'10 / 10개 확인');
  assert.equal(ui.input.required,true);
  ui.form.submit();
  assert.match(ui.alerts.at(-1),/점검내역/);
  assert.equal(ui.calls.length,0);
  ui.form.type('점검 내역');
  ui.input.setSelectionRange(1,3);
  ui.redraw();
  assert.equal(ui.input,ui.focused);
  assert.equal(ui.input.selectionStart,1);
  assert.equal(ui.input.selectionEnd,3);
  ui.select('vehicle','9002');
  assert.equal(ui.input.value,'');
  assert.equal(ui.counter,'0 / 10개 확인');
  ui.select('vehicle','9001');
  assert.equal(ui.input.value,'점검 내역');
  assert.equal((ui.html.match(/ checked /g)||[]).length,10);
  ui.form.type('점검 <script>예시</script>');
  ui.form.submit();
  await tick();
  assert.deepEqual(ui.calls,[{op:'inspect',body:{vehicle:'9001',marks:sampleMarks,note:'점검 <script>예시</script>'}}]);
  assert.doesNotMatch(ui.html,/<script>/);
  assert.match(ui.html,/&lt;script&gt;/);
  assert.equal(ui.forms.length,0);
  assert.equal(ui.cards[0].open,true);
});

test('all normal is valid without a note; switching scope drops drafts and unassigned drivers cannot submit',async()=>{
  const ui = mount();
  ui.form.type('임시 입력');
  ui.ctx.date = '2099-01-03';
  ui.ctx.data.fromShared = true;
  ui.redraw();
  assert.equal(ui.input.value,'');
  assert.match(ui.html,/공유 상황판/);
  Array(10).fill('O').forEach(ui.form.check);
  assert.equal(ui.input.required,false);
  ui.form.submit();
  await tick();
  assert.equal(ui.calls[0].body.note,'');
  ui.ctx.data.myVehicles = [];
  ui.ctx.data.inspections = [];
  ui.redraw();
  assert.equal(ui.forms.length,0);
  assert.doesNotMatch(ui.html,/data-print/);
});

test('center retains a rejected draft, submits current versions and requires completion details',async()=>{
  const rec = inspection();
  const ui = mount('center',[rec]);
  ui.form.type('수리 예정');
  ui.redraw();
  assert.equal(ui.input,ui.focused);
  ui.ctx.reject = true;
  ui.form.submit('received');
  await tick();
  assert.equal(ui.input.value,'수리 예정');
  assert.equal(ui.input.disabled,false);
  ui.ctx.reject = false;
  ui.form.submit('received');
  await tick();
  ui.form.type('장치 교환 중');
  ui.form.submit('working');
  await tick();
  ui.form.type(' ');
  ui.form.submit('done');
  assert.match(ui.alerts.at(-1),/정비 결과/);
  assert.equal(rec.status,'working');
  ui.form.type('교환 완료');
  ui.form.submit('done');
  await tick();
  assert.deepEqual(ui.calls.map(c=>[c.op,c.body.id,c.body.version,c.body.status]),[
    ['service',rec.id,1,'received'], ['service',rec.id,1,'received'],
    ['service',rec.id,2,'working'], ['service',rec.id,3,'done']
  ]);
  assert.equal(rec.result,'교환 완료');
  for (const role of ['driver','manager','master','center']) {
    const view = mount(role,[rec]);
    if (role === 'driver') view.select('vehicle','9001');
    assert.equal(view.forms.length,0);
    assert.match(view.html,/교환 완료/);
    assert.ok(view.html.includes(at));
    assert.equal((view.html.match(/<li>/g)||[]).length,4);
  }
});

test('reordered tickets keep their own drafts; status filtering and completion from receipt work',async()=>{
  const a = inspection(), b = inspection({id:'ticket-2',vehicle:'9002'});
  const ui = mount('center',[a,b]);
  ui.form.type('첫 번째 차량');
  ui.ctx.data.inspections.reverse();
  Object.assign(a,{status:'received',version:2});
  ui.redraw();
  assert.equal(ui.input.value,'');
  assert.equal(ui.forms[1].elements[0].value,'첫 번째 차량');
  assert.match(ui.html,/처리 상태가 변경/);
  ui.select('status','received');
  assert.equal(ui.forms.length,1);
  ui.form.submit('done');
  await tick();
  assert.equal(a.status,'done');
  assert.equal(b.status,'submitted');
  assert.equal(ui.cards.length,0);
  assert.equal(ui.calls[0].body.version,2);
  for (const role of ['manager','master']) assert.equal(mount(role,[b]).forms.length,0);
});

test('print markup uses paired columns, 17 vehicle rows per sheet, and the role-specific roster',async()=>{
  for (const role of ['driver','manager','master','center']) {
    const ui = mount(role,[inspection({note:'<script>예시</script>'})]);
    const html = await ui.print();
    assert.equal(ui.prints.length,1);
    assert.match(html,/@page\{size:A4 landscape/);
    assert.match(html,/2099년 1월 2일/);
    assert.match(html,/모의 영업소/);
    assert.match(html,/99~9번차량 일일점검표/);
    assert.doesNotMatch(html,/<script>/);
    assert.match(html,/△ 기타/);
    assert.match(html,/<b>불량<\/b>/);
    assert.match(html,/<b>있다<\/b>/);
    const sheets = [...html.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)].map(m=>m[1]);
    assert.equal(sheets.length,role === 'driver' ? 1 : 2);
    for (const sheet of sheets) assert.equal((sheet.match(/<tr>/g)||[]).length,17);
    assert.deepEqual([...html.matchAll(/<th colspan="2">([^<]+)<\/th>/g)].slice(0,10).map(m=>m[1]),columns);
    const vehicles = [...html.matchAll(/<tr><td>(\d+)<\/td>/g)].map(m=>m[1]);
    assert.deepEqual(vehicles,role === 'driver' ? ui.ctx.data.myVehicles : ui.ctx.data.vehicles);
  }
});

test('long notes continue on a separate sheet without losing a second driver for the same vehicle',async()=>{
  const note = '장문'.repeat(250);
  const ui = mount('manager',[inspection({note}),inspection({id:'ticket-2',name:'모의교대'})]);
  const html = await ui.print();
  assert.match(html,/별지 1번 참조/);
  assert.ok(html.includes(note));
  assert.match(html,/모의교대/);
  assert.equal((html.match(/<tr><td>9001<\/td>/g)||[]).length,2);
});
