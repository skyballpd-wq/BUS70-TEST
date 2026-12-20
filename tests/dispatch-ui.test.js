const {test}=require('node:test');
const assert=require('node:assert/strict');
const create=require('../manager-dispatch-share.js');
function fixture(role='MANAGER',verified=true){
  const nodes={},el=name=>nodes[name]??={parentElement:{}},queue=[],posts=[],copies=[];
  const model={role,verified,token:'synthetic',valid:true,route:'5',date:'2099-01-02',shift:'B',blob:{},
    assignments:[{sequence:1,driverId:'a',vehicleId:'v'}],
    data:{route:'5',date:'2099-01-02',operatingShift:'B',drivers:[{id:'a',name:'가상가'}],vehicles:[{id:'v',last3:'010'}],
      departures:{1:{time:'06:20',place:'기점'}}}};
  const ok={ok:true,state:'ready',revision:'c'.repeat(64),roomLabel:'5번 시험',roomVersion:'d'.repeat(64)};
  const api=async body=>{posts.push(body);return queue.shift()};
  const ui=create({el,api,read:()=>model,copy:async blob=>copies.push(blob)});ui.show();
  const pick=nodes.dispatchOptIn;
  return {ui,model,nodes,queue,posts,copies,ok,status:()=>nodes.dispatchInspect.onclick(),send:()=>nodes.dispatchSend.onclick(),
    choose:()=>{pick.checked=true;pick.onchange()}};
}
test('driver, center, stale login, no matching route or date cannot inspect or send',async()=>{
  for(const [role,verified,update] of [['DRIVER',true,{}],['CENTER',true,{}],['MASTER',false,{}],['MANAGER',true,{route:'ALL'}],
    ['MANAGER',true,{shift:'A'}],['MASTER',true,{date:'2099-01-03'}],['MANAGER',true,{route:'70-2'}]]){
    const x=fixture(role,verified); Object.assign(x.model,update);x.ui.show();
    assert.ok(x.nodes.dispatchBotBox.hidden);await x.status();x.choose();await x.send();assert.equal(x.posts.length,0);
  }
});
test('manual copy does not send, and manual step is explicit',async()=>{
 const x=fixture();await x.nodes.managerCopy.onclick();assert.equal(x.copies.length,1);assert.equal(x.posts.length,0);
 assert.match(x.nodes.dispatchFeedback.textContent,/보내지 않았습니다.*5번.*Ctrl\+V/);
 x.queue.push({...x.ok,state:'sent'});await x.status();assert.equal(x.nodes.dispatchFeedback.textContent,'');
});
test('verify selected room first, send once per image, block double click, clear on reset',async()=>{
 for(const role of ['MASTER','MANAGER']){
   const x=fixture(role);x.queue.push(x.ok,{...x.ok,state:'sent'});
   await x.send();assert.equal(x.posts.length,0);await x.status();await x.send();assert.equal(x.posts.length,1);
   assert.match(x.nodes.dispatchBotState.textContent,/5번 시험/);
   x.choose();await Promise.all([x.send(),x.send()]);assert.equal(x.posts.length,2);
   const sent=x.posts[1];
   assert.equal(sent.operation,'dispatchBotSend');assert.equal(sent.roomVersion,x.ok.roomVersion);
   assert.deepEqual(sent.rows,[{sequence:1,time:'06:20',place:'기점',driver:'가상가',vehicle:'010'}]);
   assert.equal(sent.botGroupKey,undefined);assert.match(x.nodes.dispatchBotState.textContent,/발송 성공/);
   x.ui.reset();assert.equal(x.nodes.dispatchOptIn.checked,false);assert.equal(x.nodes.dispatchBotState.textContent,'');
 }
});
test('unregistered bot, error, previous claim, old backend never arm',async()=>{
 for(const response of [{ok:true,state:'unbound'},{ok:true},{ok:false,error:'UNKNOWN_ACTION'},
 ...['pending','unknown','sent','failed'].map(state=>({...fixture().ok,state}))]){
   const x=fixture();x.queue.push(response);await x.status();x.choose();await x.send();
   assert.equal(x.posts.length,1);assert.equal(x.nodes.dispatchSend.disabled,true);
 }
});
test('changed data or session after consent cancels operation, in-flight stale responses ignored',async()=>{
 for(const change of [m=>m.data.departures[1].time='07:00',m=>m.verified=false,m=>m.token='other',m=>m.blob={},m=>m.role='DRIVER']){
   const x=fixture();x.queue.push(x.ok);await x.status();x.choose();change(x.model);await x.send();assert.equal(x.posts.length,1);
 }
 const x=fixture();x.queue.push(x.ok);const wait=x.status();x.ui.reset();await wait;assert.equal(x.nodes.dispatchBotState.textContent,'');
});
test('lost acknowledgement or mismatched room never shows success or retries',async()=>{
 const x=fixture();
 for (const response of [undefined,{...x.ok,state:'sent',roomVersion:'a'.repeat(64)},{...x.ok,state:'sent',roomLabel:'other'}]){
   const y=fixture();y.queue.push(y.ok,response);await y.status();y.choose();await y.send();await y.send();
   assert.equal(y.posts.length,2);assert.doesNotMatch(y.nodes.dispatchBotState.textContent,/발송 성공/);
 }
});
