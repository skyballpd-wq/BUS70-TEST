const assert=require('node:assert/strict'),fs=require('node:fs');
require('../manager-print.js');
const p=globalThis.BusManagerPrint,assign={sequence:2,driverId:'fake-driver',dispatchId:'test-id',vehicleId:'fake-bus',shift:'B'};
const sample={ok:true,date:'2031-04-06',route:'70',shift:'B',scheduleVersion:'demo'};
const data={...sample,drivers:[{id:assign.driverId,name:'<test>'}],vehicles:[{id:assign.vehicleId,no:'0001'}],
  assignments:[assign],departures:{2:{}},tripNumbersBySequence:{2:[2]}};
const tt={...sample,trips:[{sequence:2,trip:2,startTime:'22:00',controlTime:'00:01',controlPoint:'Checkpoint',endTime:'00:29'}]};
const page=p.documentHtml(p.render(p.rows(data,tt,'B',[assign]),sample.route,sample.date,'B'));
assert.ok(page.includes('2탕')&&!page.includes('<th>1탕')&&page.includes('Checkpoint')&&page.includes('&lt;test&gt;')&&!page.includes('<test>')&&page.includes('00:29<sup>+1'));
assert.ok(!page.includes('fake-driver'));
for(const corrupt of [{date:'2031-04-07'},{shift:'A'},{route:'5'},{scheduleVersion:'old'},{predicted:true},{trips:[]},{trips:tt.trips.concat(tt.trips)},{trips:[{...tt.trips[0],endTime:''}]}])
  assert.throws(()=>p.rows(data,{...tt,...corrupt},'B',[assign]));
assert.deepEqual(p.different([assign],[{...assign,driverId:'changed'}]),[2]);
assert.deepEqual(p.different([assign],[assign,assign]),[2]);
for(const invalid of [{reference:true},{predicted:true},{dispatchId:''}])
  assert.throws(()=>p.rows({...data,assignments:[{...assign,...invalid}]},tt,'B',[assign]));
console.log('Manager output and saved assignment checks passed');
