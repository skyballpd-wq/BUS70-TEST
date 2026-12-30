'use strict';
// Synthetic view + asynchronous service. No network, browser storage or OS clipboard.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname,'../field-staff.js'),'utf8');

function fixture() {
  const calls = [], replies = [], opened = [], nodes = new Map();
  const tick = () => new Promise(resolve => setImmediate(resolve));
  let copied, expiry;
  class Element {
    constructor(tag) {
      this.tag = tag;
      this.dataset = {};
      this.children = [];
      this.textContent = '';
      this.value = '';
      this.checked = false;
      if (tag === 'form') this.elements = Object.fromEntries(
        ['officeCode','role','name','verified','code'].map(key => [key,new Element('input')]));
    }
    setAttribute() {}
    focus() {}
    showModal() { this.open = true; }
    close() { this.open = false; }
    append(...items) { this.children.push(...items); }
    contains(el) { return this.children.includes(el); }
    replaceChildren(...items) { this.children = items; }
    remove() { this.removed = true; }
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector,new Element(selector));
      return nodes.get(selector);
    }
    querySelectorAll() { return Object.values(this.querySelector('form').elements); }
    find(text) { return this.children.find(el => el.textContent === text); }
    submit() { this.onsubmit({preventDefault(){}}); }
  }
  const button = {}, adminButton = {};
  const document = {body:new Element('body'), createElement(tag) {
    if (tag === 'dialog') nodes.clear();
    return new Element(tag);
  }};
  const window = {addEventListener() {}, confirm:() => true};
  const clipboard = {writeText:async value => {copied = value;}};
  vm.runInNewContext(source,{window,document,navigator:{clipboard},
    setTimeout:fn => {expiry = fn;},clearTimeout:() => {expiry = null;}});
  const panel = window.BusStaff.create({button,adminButton,open:r => opened.push(r.role),
    request:body => new Promise(resolve => {calls.push({...body}); replies.push(resolve);})});
  return {panel,button,adminButton,calls,opened,dialog:()=>document.body.children.at(-1),
    node:key=>nodes.get(key), copied:()=>copied, expire:()=>expiry(), tick,
    respond:async data=>{replies.shift()(data);await tick();}};
}

const code = 'BA'.repeat(16), staffKey = 'CH-Major-001';
const base = {officeCode:'CH',role:'manager',name:'가상 <em>시험</em>'};
const person = {...base,staffKey,status:'대기'};
const issued = {ok:true,code,staffKey,staff:[person]};
const entry = {ok:true,token:'synthetic',office:'춘의',shift:'A',name:'가상',role:'manager'};

test('master gate, face-to-face attestation, issue, reissue, revoke and logout',async () => {
  const f = fixture();
  f.adminButton.onclick();
  assert.equal(f.calls.length,0);
  f.panel.admin(true);
  f.adminButton.onclick();
  assert.deepEqual(f.calls[0],{action:'session',operation:'staffAdmin37',op:'list'});
  await f.respond({ok:true,staff:[]});
  const form = f.node('form'), fields = form.elements;
  for (const [key,value] of Object.entries(base)) fields[key].value = value;
  form.submit();
  assert.equal(f.calls.length,1);
  fields.verified.checked = true;
  form.submit();
  const issue = {action:'session',operation:'staffAdmin37',op:'issue',...base,staffKey:'',verified:true};
  assert.deepEqual(f.calls[1],issue);
  await f.respond(issued);
  const list = f.node('[data-directory]'), secret = f.node('[data-secret]');
  assert.ok(list.children[1].children[0].textContent.includes(base.name));
  assert.ok(list.children[1].children[0].textContent.includes(staffKey));
  assert.ok(secret.children[0].textContent.includes(staffKey));
  secret.find('코드 복사').onclick();
  await f.tick();
  assert.equal(f.copied(),code);
  f.expire();
  assert.equal(secret.children.length,0);
  list.children[1].find('재발급').onclick();
  assert.equal(fields.role.disabled,true);
  assert.equal(fields.verified.checked,false);
  fields.verified.checked = true;
  form.submit();
  assert.deepEqual(f.calls[2],{...issue,staffKey});
  await f.respond(issued);
  list.children[1].find('해제').onclick();
  assert.deepEqual(f.calls[3],{...issue,staffKey,op:'revoke'});
  assert.equal(secret.children.length,0);
  f.panel.reset();
  await f.respond(issued);
  assert.equal(secret.children.length,0);
  assert.equal(f.dialog().removed,true);
  assert.equal(f.adminButton.hidden,true);
});

test('staff sign-in keeps no code in the input, rejects the wrong role and ignores old replies',async () => {
  const f = fixture();
  f.button.onclick();
  const submit = () => {
    const form = f.node('form');
    form.elements.code.value = code.toLowerCase();
    form.submit();
    assert.equal(form.elements.code.value,'');
  };
  assert.match(f.node('form').innerHTML,/autocomplete="off"/);
  submit();
  assert.deepEqual(f.calls[0],{action:'loginSecure',operation:'staff37',code});
  f.dialog().oncancel({preventDefault(){}});
  f.button.onclick();
  await f.respond(entry);
  assert.deepEqual(f.opened,[]);
  submit();
  await f.respond({...entry,role:'master'});
  assert.deepEqual(f.opened,[]);
  submit();
  await f.respond(entry);
  assert.deepEqual(f.opened,['manager']);
  assert.equal(f.dialog().removed,true);
});
