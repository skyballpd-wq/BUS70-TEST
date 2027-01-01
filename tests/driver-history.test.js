'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {project,totals}=require('../driver-history.js');
const owner='SYN-owner',date='2096-02-29';
function data(...rows){
  return {ok:true,owner,period:'2096',historyVersion:1,warnings:[],days:rows.map(r=>({
    date,worked:false,assigned:false,leave:false,off:false,routes:[],runs:[],...r
  }))};
}
const view=r=>project(r,owner,'2096');
test('day ownership, leap year, exact period and duplicate protection',()=>{
  const r=data({assigned:true});
  assert.equal(view(r).days.length,1);
  for(const bad of [{owner:'different'},{period:'2096-02'},{historyVersion:0},{ok:false}])
    assert.throws(()=>view({...r,...bad}));
  for(const row of [{date:'2095-01-02'},{date:'2096-02-30'},{date:'2096-03-01X'},
    {driverId:'different'},{worked:1},{runs:[{uid:'other'}]},{runs:[{date:'2096-03-01'}]}])
    assert.throws(()=>view(data(row)));
  assert.throws(()=>view(data({},{})));
});
test('factual work, future assignment and overlapping rest are counted separately',()=>{
  const report=view(data({worked:true,assigned:true,leave:true,runs:[{trip:1},{trip:2}]},
    {date:'2096-01-03',assigned:true},{date:'2096-01-04',leave:true,off:true},
    {date:'2096-01-01',off:true},{date:'2096-01-02',inAt:'09:00:03'}));
  assert.deepEqual(totals(report.days),{assigned:2,worked:1,off:1,leave:1,conflict:1,runs:2});
  assert.equal(report.days[0].date,'2096-01-01');
  assert.match(report.days.at(-1).state,/중복 확인/);
  assert.equal(totals(view(data()).days).leave,0);
});
test('only approved display fields, real trip times and overnight dates reach paper model',()=>{
  const privateRow={name:'OMIT',empId:'OMIT',note:'OMIT',coordinates:'OMIT'};
  const model=view(data({...privateRow,routes:['70-2','OMIT'],inAt:'OMIT',runs:[
    {...privateRow,sequence:2,trip:1,plannedTurn:'23:55',start:'22:03:07',end:'2096-03-01 00:14:12'}
  ]}));
  assert.doesNotMatch(JSON.stringify(model),/OMIT|23:55|SYN-owner/);
  assert.deepEqual(model.days[0].routes,['70-2']);
  assert.equal(model.days[0].runs[0].turn,'');
  assert.equal(model.days[0].runs[0].end,'2096-03-01 00:14:12');
});
