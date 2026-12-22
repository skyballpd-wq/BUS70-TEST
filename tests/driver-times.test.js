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

const cockpit=require('../driver-cockpit');
const display=(t,raw={},log={},live=true,flags={first:true})=>
  times.serviceRows(read(log,{},{},live,t,raw),t,raw,log,live,clock,flags);
const inbound={trip:1,startPlace:'가상회차역',endPlace:'가상차고지',serviceEndType:'RETURN_ONLY',startTime:'08:00',endTime:'08:50'};
test('terminal-first services depart from the actual start, with no fabricated turn, in both views',()=>{
 for(const live of [false,true]){
  const rows=display(inbound,{},{},live);
  assert.deepEqual(rows.map(r=>r.key),['route','start','end']);
  assert.match(rows[0].planned,/가상회차역 발 → 가상차고지/);
  assert.equal(rows[1].planned,'08:00');
  assert.equal(cockpit.ringPlan(inbound).returningOnly,true);
 }
 const second=display({...trip,trip:2,startPlace:'가상차고지',endPlace:'가상차고지'});
 assert.equal(second[0].label,'첫 운행');
 assert.match(second[0].planned,/가상차고지 발/);
 const regular={...trip,trip:1,startPlace:'가상차고지',endPlace:'가상차고지'};
 assert.equal(display(regular).length,3);
 assert.equal(display(regular,{},{},true,{away:true})[0].label,'별도 발차지');
});
test('partial trip keeps its service end and a separate depot return, with no invented times',()=>{
 for(const type of ['UPBOUND_ONLY','UPBOUND_LAST','ROUND_TRIP_LAST']){
  const t={...inbound,serviceEndType:type,deadheadDestination:'별도 회송지',...(type==='ROUND_TRIP_LAST'?{turnPlace:'가상역',turnTime:'08:25'}:{})};
  let rows=display(t);
  assert.equal(rows.at(-2).label,'영업종료');
  assert.equal(rows.at(-1).place,'별도 회송지');
  assert.equal(rows.at(-1).text,'');assert.equal(rows.at(-1).planned,'—');
  assert.equal(display(t,{},{endAt:now}).at(-1).text,'복귀 확인 대기');
  assert.equal(display(t,{},{endAt:now},false).at(-1).text,'복귀 미기록');
  assert.equal(display(t,{deadheadReturnedAt:'bad'},{endAt:now,returnAt:now-1}).at(-1).text,'시각 확인');
  assert.equal(display(t,{},{endAt:now-10000,returnAt:now}).at(-1).text,'실제 09:10:00');
  assert(!display({...t,deadheadDestination:t.endPlace}).some(r=>r.key==='return'));
 }
 assert.equal(read({},{},{},false,{...inbound,serviceEndType:'UPBOUND_LAST'})[1].label,'영업종료');
 assert.equal(cockpit.phases({...inbound,serviceEndType:'UPBOUND_LAST'},{}).at(-1).label,'영업 종료');
 assert.equal(cockpit.controlLabel('전철 막차 연계'),'연계 출발');
});
test('a midnight checkpoint stays independent from an untimed turnaround',()=>{
 const t={...trip,startTime:'22:05',turnTime:'',endTime:'00:42',controlPoint:'가상역',controlTime:'00:06',controlPurpose:'환승 연계 통과'};
 const controlAt=Date.parse('2099-05-02T00:06:08+09:00');
 const rows=display(t,{},{controlAt},false);
 assert.deepEqual(rows.map(r=>r.key),['start','turn','control','end']);
 assert.equal(rows[1].planned,'—');assert.equal(rows[2].planned,'다음날 00:06');
 assert.equal(rows[2].text,'실제 다음날 00:06:08');
 assert.equal(cockpit.phases(t,{}).find(p=>p.place===t.controlPoint).label,'통과 기준');
});
test('office call notice is scoped to a waiting driver on the first Songnae departure',()=>{
 const state={driver:true,live:true,route:'70',index:0,waiting:true,trip:{...inbound,startPlace:'송내역'},raw:{}};
 const mode=extra=>times.departureNotice({...state,...extra});
 assert.equal(mode({}),'ready');
 assert.equal(mode({future:true,live:false}),'plan');
 for(const extra of [{route:'23'},{route:'70-2'},{route:'5'},{index:1},{driver:false},{live:false},{moving:true},{waiting:false},
     {trip:{startPlace:'송내역입구'}},{trip:{startPlace:'가상차고지',turnPlace:'송내역'}},
     ...['actualStart','actualEnd','actualTurn','actualControl','deadheadReturnedAt'].map(k=>({raw:{[k]:'recorded'}}))])
   assert.equal(mode(extra),'');
});
test('restored full trip wins over a stale one-way marker without changing time slots',()=>{
 for(const serviceEndType of ['UPBOUND_LAST','RETURN_ONLY']){
  const restored={...trip,trip:1,startPlace:'시험차고지',endPlace:'시험차고지',serviceEndType};
  assert.deepEqual(display(restored).map(r=>r.label),['발차','회차','도착']);
  assert.equal(cockpit.phases(restored,{}).at(-1).label,'도착');
 }
});
