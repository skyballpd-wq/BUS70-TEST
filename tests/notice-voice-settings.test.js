'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const source=fs.readFileSync(require.resolve('../operations-notices.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
  const fields=new Map(),storage=new Map(),spoken=[],digests=[];
  const user={driverId:'mock-driver-one',token:'mock-token',verified:true,role:''};
  const element=()=>({
    children:[],addEventListener(k,fn){this[k]=fn;},setAttribute(k,v){this[k]=v;},
    append(...nodes){this.children.push(...nodes);},replaceChildren(){this.children=[];},
    remove(){},classList:{toggle(){}}
  });
  const get=id=>{if(!fields.has(id))fields.set(id,element());return fields.get(id);};
  const document={...element(),querySelector:()=>null,getElementById:get,createElement:element};
  const window={
    crypto:{randomUUID:()=>webcrypto.randomUUID(),subtle:{digest:(algorithm,data)=>new Promise(resolve=>{
      digests.push(()=>resolve(require('node:crypto').createHash('sha256').update(data).digest()));
    })}},
    localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    Bus70Android:{speakOperationsNotice:raw=>spoken.push(JSON.parse(raw)),stopOperationsNotice(){}}
  };
  vm.runInNewContext(source,{window,document,TextEncoder,setInterval(){},clearInterval(){},setTimeout(){},clearTimeout(){}});
  const api=window.Bus70Notices;
  api.init({session:()=>user,canInteract:()=>true,audioBusy:()=>false,api:async()=>({ok:true,items:[
    {id:'mock',title:'가상',message:'시험',priority:'URGENT',receivedAt:'yes',expiresAt:new Date(Date.now()+60000).toISOString()}
  ]})});
  const start=async()=>{api.start();digests.shift()();await flush();};
  return {api,user,storage,window,get,digests,spoken,start,button:get('noticeVoice')};
}

test('verified driver restores on the same device, OFF survives login, cached sessions do not read preferences',async()=>{
  const {api,user,storage,button,digests,start,spoken}=fixture();
  await start();button.click();
  assert.match(button.textContent,/ON 켜짐/);assert.equal(button['aria-pressed'],'true');
  assert.equal(storage.size,1);assert.match([...storage.keys()][0],/^bus70\.noticeVoice\.v1\.[0-9a-f]{64}$/);
  assert.deepEqual([...storage.values()],['1']);
  api.reset();user.verified=false;api.start();button.click();
  assert.ok(button.disabled);assert.equal(digests.length,0);assert.equal(button['aria-pressed'],'false');
  user.verified=true;user.token='mock-token-two';await start();await api.poll();
  assert.equal(spoken.length,1);assert.equal(button['aria-pressed'],'true');
  button.click();await start();assert.equal(button['aria-pressed'],'false');assert.match(button.textContent,/OFF 꺼짐/);
  assert.equal(storage.size,0);
});

test('a late digest cannot transfer settings across drivers and manual playback leaves OFF unchanged',async()=>{
  const {api,user,storage,button,digests,start,spoken,get}=fixture();
  await start();button.click();
  api.start();assert.ok(button.disabled);button.click();
  user.driverId='mock-driver-two';user.token='other';api.start();
  digests.pop()();await flush();digests.pop()();await flush();
  await api.poll();assert.equal(spoken.length,0);
  get('noticeItems').children[0].children.at(-1).children[0].click();
  assert.equal(spoken.length,1);assert.equal(storage.size,1);assert.equal(button['aria-pressed'],'false');
  user.token='changed';button.click();api.tick();assert.ok(button.disabled);
});

test('blocked persistence gives a visible warning and never enables the next session',async()=>{
  const {window,start,button,get}=fixture();
  window.localStorage.setItem=()=>{throw Error('blocked');};await start();button.click();
  assert.match(get('noticeVoiceHint').textContent,/저장 실패/);
  window.localStorage.getItem=()=>{throw Error('blocked');};await start();
  assert.equal(button['aria-pressed'],'false');assert.match(get('noticeVoiceHint').textContent,/이번 로그인/);
  button.click();assert.equal(button['aria-pressed'],'true');
});
