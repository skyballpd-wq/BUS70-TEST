'use strict';
const assert=require('node:assert/strict');
const r=require('../manager-time-photo.js');
const sample=[
  {sequence:1,trip:1,startTime:'05:12',endTime:'06:20',serviceEndType:'RETURN_ONLY'},
  {sequence:1,trip:2,startTime:'07:10',turnTime:'08:30',endTime:'09:50'},
  {sequence:2,trip:2,startTime:'23:13',endTime:'00:15',serviceEndType:'UPBOUND_LAST'},
  {sequence:3,trip:1,startTime:'22:48',controlTime:'00:03',endTime:'00:29'}
];
const {cells}=r.layout(sample);
assert.deepEqual(cells.map(c=>c.col),[1,2,3,4,5,3,4,0,1,2]);
assert.equal(cells[8].label,'기준');
cells.forEach(c=>{c.value=c.before;});
assert.equal(r.same(sample,cells),true);
assert.deepEqual(r.validate(cells),{changes:[]});
cells[2].value='07:11';
assert.deepEqual(r.validate(cells).changes,[{sequence:1,trip:2,phase:'발차',before:'07:10',after:'07:11'}]);
assert.equal(r.same(sample,cells),false);
cells[2].value='05:11';assert.ok(r.validate(cells).error);
cells[2].value='';assert.ok(r.validate(cells).error);
cells[2].value='07:10';cells[8].value='00:06';assert.match(r.validate(cells).error,/기준/);
assert.throws(()=>r.layout(sample.concat(sample[0])));
assert.throws(()=>r.layout(sample.slice(2)));
assert.equal(r.clock(12,3,'00:09'),'00:03');
assert.equal(r.clock(12,3,'12:09'),'12:03');
assert.equal(r.clock(11,4,'23:13'),'23:04');
assert.equal(r.clock(5,0,'05:21'),'05:00');
assert.equal(r.clock(13,61,'14:21'),'');
assert.equal(r.clock(12,2,'',23*60),'00:02');
assert.throws(()=>r.scan({w:500,h:500,g:new Uint8Array(250000)},sample));
console.log('Photo schedule mapping, overnight, missing and stale values passed');
