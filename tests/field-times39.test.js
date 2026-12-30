'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const reader=require('../manager-time-photo.js');
const scanner=require('../field-scan.js');
const read=(hour,minute,uncertain=false)=>({hour,minute,uncertain,weak:uncertain});
const trips=cells=>scanner.timetable([cells],reader)[0].trips;

test('low confidence values are withheld without shifting a following trip into another half day',()=>{
  const result=trips([read(6,10),read(5,22,true),read(8,14),read(8,42),read(9,37),read(10,31)]);
  assert.deepEqual(result.map(t=>[t.start,t.turn,t.end]),[['06:10','','08:14'],['08:42','09:37','10:31']]);
  assert.ok(result[0].flags.length);
  assert.throws(()=>trips([read(4,15,true),read(5,9,true),read(6,1,true)]),/숫자/);
});

test('a suspect midpoint and a large ambiguous AM/PM jump require review',()=>{
  const result=trips([read(8,0),read(9,41),read(9,59),read(10,21),read(7,14),read(12,15)]);
  assert.deepEqual(result.map(t=>[t.start,t.turn,t.end]),[['08:00','','09:59'],['10:21','','12:15']]);
  assert.match(result[0].flags.join(' '),/기준지/);
  assert.match(result[1].flags.join(' '),/오전/);
});

test('notes cannot generate an empty trip or assign a doubtful last midpoint',()=>{
  const speck={minute:1,uncertain:true,weak:true};
  const [row]=scanner.timetable([[
    read(7,30),read(8,30),read(9,30),
    read(10,0),read(11,10),speck,
    {},speck,{}
  ]],reader);
  assert.deepEqual(row.trips.map(t=>[t.no,t.start,t.turn,t.end]),[
    [1,'07:30','08:30','09:30'],[2,'10:00','','']
  ]);
  assert.match(row.trips[1].flags.join(' '),/편도/);
  assert.match(row.question,/3탕 판독 보류/);
});
