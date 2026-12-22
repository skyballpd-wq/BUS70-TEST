const {test}=require('node:test'),assert=require('node:assert/strict'),times=require('../driver-times'),journey=require('../driver-journey');
const date='2099-05-01',now=Date.parse(date+'T09:10:00+09:00');
const trip={startTime:'09:00',turnPlace:'가상 회차지',turnTime:'10:00',endTime:'11:00'};
const clock=(at,seconds)=>journey.clock(at,date,seconds);
const read=(log={},turn={},journey={},live=true,t=trip,raw={})=>times.model(t,raw,log,turn,journey,live,now,clock);
test('same schedule throughout: scheduled only, fresh estimates, then recorded seconds replace the estimate',()=>{
 const waiting=read(),running=read({startAt:now-600000},{estimatedAt:now+3000000},{forecast:{at:now+6000000}});
 const done=read({startAt:now-600000,turnAt:now-120000,endAt:now-1000},{estimatedAt:now+3000000},{forecast:{at:now+6000000}},false);
 assert.deepEqual(waiting.map(r=>r.text),['','','']);
 for(const rows of [waiting,running,done])assert.deepEqual(rows.map(r=>r.planned),['09:00','10:00','11:00']);
 assert.deepEqual(running.map(r=>r.text),['실제 09:00:00','예상 10:00','예상 10:50']);
 assert.deepEqual(done.map(r=>r.text),['실제 09:00:00','실제 09:08:00','실제 09:09:59']);
});
test('unknown data is not copied from the schedule, overnight and one-way are distinct',()=>{
 assert.equal(read({startAt:now},{estimatedAt:now-1})[1].text,'예상 대기');
 assert.equal(read({endAt:now})[0].text,'미기록');
 assert.equal(read({},{},{},false,trip,{actualStart:'bad'})[0].text,'시각 확인');
 const one=read({startAt:now},{},{},true,{startTime:'23:10',endTime:'00:10',endPlace:'합성 종점',deadheadDestination:'합성 차고지'});
 assert.equal(one.length,2);assert.equal(one[1].label,'영업종료');assert.equal(one[1].planned,'다음날 00:10');
 assert.equal(times.planned('03:30'),'03:30');
 assert.equal(times.planned('24:05'),'다음날 00:05');
 assert.equal(times.planned('47:59'),'다음날 23:59');
 assert.equal(times.planned('48:00'),'—');
});
test('the adjacent DOM cell is reused and a new recording gets just one close-up',()=>{
 let pulses=0;
 const doc={createElement:()=>({ownerDocument:doc,children:[],dataset:{},setAttribute(){},append(...n){this.children.push(...n);},replaceChildren(){this.children=[];},animate(){pulses++;}})};
 const host=times.create(doc);
 times.render(host,read(),now);
 const slot=host.children[1].children[2];
 times.render(host,read({startAt:now-30000},{estimatedAt:now+60000}),now);
 assert.equal(slot.textContent,'예상 09:11');
 const rows=read({startAt:now-30000,turnAt:now});
 times.render(host,rows,now);times.render(host,rows,now+1000);
 assert.equal(host.children[1].children[2],slot);assert.equal(slot.textContent,'실제 09:10:00');assert.equal(pulses,1);
});

test('auto-follow keeps recent arrival apart from the next scheduled times, no duplicate pulse after refresh',()=>{
 const last={trip:1,endTime:'09:11'},receipt=times.recentArrival(last,now-3000,now,clock);
 assert.equal(receipt.label,'1탕 도착');assert.equal(receipt.planned,'09:11');assert.equal(receipt.text,'실제 09:09:57');
 for(const n of [now+1,now-15001,NaN,null])assert.equal(times.recentArrival(last,n,now,clock),null);
 let pulses=0;
 const doc={createElement:()=>({ownerDocument:doc,children:[],dataset:{},setAttribute(){},append(...n){this.children.push(...n);},replaceChildren(){this.children=[];},animate(){pulses++;}})};
 for(let i=0;i<2;i++){
  const host=times.create(doc);
  times.render(host,[...read(),receipt],now+i,false,'test-binding',2);
  assert.deepEqual(host.children.map(n=>n.children[2].textContent),['','','',receipt.text]);
  times.render(host,read(),now+16000,false,'test-binding',2);
  assert.equal(host.children.length,3);
 }
 assert.equal(pulses,1);
});
