'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const html=read('index.html');
const sw=read('sw.js');
test('New Year appears only inside login, with bundled local artwork',()=>{
  const guest=html.split('<section id="loginSection">')[1].split('</section>')[0];
  assert.match(guest,/id="welcome2027" hidden/);
  assert.equal(html.match(/id="welcome2027"/g).length,1);
  assert.match(guest,/새해 복 많이 받으세요/);
  assert.ok(JSON.parse(sw.match(/const ASSETS = (\[[^\n]+\]);/)[1]).includes('./icons/first-light-2027.png'));
  assert.ok(fs.statSync(path.resolve(__dirname,'../icons/first-light-2027.png')).size<65536);
});
test('Korea year boundary, restored tab and automatic expiry',()=>{
  const script=html.match(/\(function newYearGreeting\(\) \{[\s\S]*?\n  \}\)\(\);/)[0];
  const card={hidden:true},listeners={};
  let tick,wait,now=Date.parse('2026-12-31T14:59:59Z');
  const addEventListener=(name,fn)=>listeners[name]=fn;
  vm.runInNewContext(script,{window:{addEventListener},document:{getElementById:id=>id==='welcome2027'?card:null,addEventListener},
    Date:{now:()=>now,parse:Date.parse},setTimeout:(fn,ms)=>{tick=fn;wait=ms},clearTimeout:()=>{tick=null}});
  assert.ok(card.hidden);assert.equal(wait,1000);
  now+=1000;tick();assert.equal(card.hidden,false);assert.equal(wait,7*86400000);
  now+=wait-1;listeners.pageshow();assert.equal(card.hidden,false);assert.equal(wait,1);
  now++;tick();assert.ok(card.hidden);assert.equal(tick,null);
  listeners.visibilitychange();assert.ok(card.hidden);
});
