const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=path=>fs.readFileSync(require('node:path').join(__dirname,'..',path),'utf8');
const {identify}=require('../device-status.js').Bus70Devices;
test('iPhone Safari, home screen, native and desktop',()=>{
 assert.deepEqual(identify('iPhone Safari',false,false),{os:'iPhone',mode:'browser'});
 assert.equal(identify('iPhone Safari',false,true).mode,'standalone');
 assert.equal(identify('Android',true,false).mode,'native');
 assert.equal(identify('Windows NT',false,false).os,'PC');
});
function backend(){
 const map=new Map(),cache={put:(k,v,ttl)=>{assert.equal(ttl,21600);map.set(k,v)},remove:k=>map.delete(k),
 getAll:keys=>Object.fromEntries(keys.map(k=>[k,map.get(k)]))};
 const ctx={CacheService:{getScriptCache:()=>cache}};
 vm.runInNewContext(read('apps-script/AuthStep9.gs'),ctx);
 Object.assign(ctx,{bus70AuthDriver_:t=>t||null,bus70RoleFor_:id=>id.startsWith('d')?'':id,
 bus70TokenHash_:id=>'hash'+id,apiGetDriver_:id=>({ok:true,driver:{status:id==='dead'?'퇴직':'재직'}})});
 return (token,operation='deviceReport',device={})=>ctx.bus70AuthAction_({action:operation==='deviceList'?'managerAccountList':'managerAccountUpsert',operation,token,driverId:'d2',ids:['d1','d2'],device});
}
test('role isolation, revoked session and retirement',()=>{
 const run=backend();
 for(const t of ['','MANAGER','CENTER','d1'])assert.equal(run(t,'deviceList').ok,false);
 for(const t of ['','MASTER','MANAGER','CENTER','dead'])assert.equal(run(t).ok,false);
});
test('server owns identity, time and allowed fields, latest only, forget',()=>{
 const run=backend(),list=()=>run('MASTER','deviceList').devices;
 run('d1');run('d1','deviceReport',{os:'iPhone',mode:'browser',build:80,version:'89.20',voice:'secret',gps:'fresh',at:1,latitude:123,token:'secret'});
 assert.equal(list().length,1);const d=list()[0];assert.equal(d.id,'d1');assert.equal(d.gps,'fresh');assert.equal(d.build,0);
 assert.ok(d.at>1);assert.doesNotMatch(JSON.stringify(d),/secret|latitude|token/);
 run('d2','deviceForget');assert.equal(list().length,1);run('d1','deviceForget');assert.equal(list().length,0);
});
test('no sharing by default, hidden and logged-out devices stay silent',async()=>{
 const nodes={},calls=[],window={matchMedia:()=>({matches:false})},document={getElementById:id=>nodes[id]??={replaceChildren(){}}};
 let tick,session={id:'d1',token:'sample',role:''};
 vm.runInNewContext(read('device-status.js'),{document,window,navigator:{userAgent:'iPhone'},localStorage:{getItem(){},setItem(){}},setTimeout(){},setInterval:f=>tick=f,clearInterval(){}});
 const app=window.Bus70Devices.init({session:()=>session,api:async b=>{calls.push(b);return {ok:true,deviceAck:true,at:Date.now()}},native:()=>false,version:'89.20'});
 app.start();assert.equal(tick,undefined);nodes.deviceSharing.checked=true;await nodes.deviceSharing.onchange();
 document.hidden=true;await tick();assert.equal(calls.length,0);document.hidden=false;
 app.fix(Date.now());app.voice('completed');await tick();assert.equal(calls[0].device.gps,'fresh');assert.equal(calls[0].device.voice,'completed');
 app.denied();await tick();assert.equal(calls[1].device.gps,'off');
 nodes.deviceSharing.checked=false;await nodes.deviceSharing.onchange();assert.equal(calls[2].operation,'deviceForget');
 app.reset();await tick();assert.equal(calls.length,3);
});
test('page and service worker include the same diagnostics asset',()=>{
 const html=read('index.html');
 for(const [,js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(js);
 for(const data of [html,read('sw.js')])for(const file of ['device-status.js','driver-readiness.js','manager-readiness.js','readiness.css'])
   assert.ok(data.includes('./'+file+'?v=8946'));
});
