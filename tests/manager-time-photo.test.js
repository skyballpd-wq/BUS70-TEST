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
// Fully synthetic pixel fixture. The stored hour and minute deliberately differ.
function printed(rows){
  const w=1200,h=650,g=new Uint8Array(w*h).fill(238);
  function bar(x,y,width,height){
    for(let i=y;i<y+height;i++)g.fill(22,w*i+x,w*i+x+width);
  }
  for(let j=0;j<=2*rows+2;j++)bar(85,27+22*j,1000,1+(1-j%2));
  for(let x of [85,115,160,220,436,652,868,1084])bar(x,27,2,44*(rows+1));
  const eight=['0111110','1100011','1000001','1000001','0100010','0011100','0100010','1000001','1000001','1000001','1100011','0111110'];
  for(let j=0;j<rows;j++)for(let k=0;k<4;k++){
    const x=220+k*216;
    for(const i of [72,144])bar(x+i,27,1,44*(rows+1));
    for(let i=0;i<6;i++)eight.forEach((line,y)=>[...line].forEach((v,b)=>{
      if(+v)bar(x+i*36+15+b,76+44*j+y,1,1);
    }));
  }
  return {w,h,g};
}
const trips=Array.from({length:32},(_,i)=>({sequence:1+Math.floor(i/4),trip:1+i%4,startTime:'07:05',turnTime:'09:01',endTime:'10:01'}));
const sheet=r.scan(printed(8),trips);
assert.equal(sheet.cells.length,96);
assert.ok(sheet.cells.every(v=>v.value==='08:08'));
assert.throws(()=>r.scan(printed(9),trips),/순차/);
