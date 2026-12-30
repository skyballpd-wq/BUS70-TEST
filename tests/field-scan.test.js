'use strict';
// Pure generated inputs only. No camera, network, employee records or native fonts.
const test=require('node:test');
const assert=require('node:assert/strict');
const scan=require('../field-scan.js');
const reader=require('../manager-time-photo.js');
const digit=(hour,minute,weak=false)=>({hour,minute,weak});
const none={};
const clean=t=>[t.no,t.start,t.turn,t.end];

test('extracts numbered trips from printed hours across noon and midnight',()=>{
  const [row]=scan.timetable([[
    digit(7,15),digit(9,3),digit(11,0),
    digit(11,34),digit(1,15),digit(3,0),
    digit(3,36),digit(5,10),digit(7,0),
    digit(8,15),digit(10,46),digit(12,6),
    digit(12,26),digit(1,13),digit(2,22)
  ]],reader);
  assert.deepEqual(row.trips.map(clean),[
    [1,'07:15','09:03','11:00'],[2,'11:34','13:15','15:00'],
    [3,'15:36','17:10','19:00'],[4,'20:15','22:46','00:06'],
    [5,'00:26','01:13','02:22']
  ]);
});

test('empty trips stay empty, one-way and low confidence cells require comparison',()=>{
  const [row]=scan.timetable([[
    none,digit(4,50),digit(5,55),
    none,none,none,
    digit(6,33,true),digit(8,11),none,
    digit(8,22),digit(9,null),digit(10,0)
  ]],reader);
  assert.deepEqual(row.trips.map(clean),[
    [1,'04:50','','05:55'],[3,'06:33','','08:11'],[4,'08:22','','10:00']
  ]);
  assert.ok(row.trips.every(t=>t.flags.length));
  assert.throws(()=>scan.timetable([[none,none,none]],reader),/시간표/);
  assert.throws(()=>reader.printedCells({},61,2),/순차/);
  assert.throws(()=>reader.printedCells({},4,0),/순차/);
});

test('joins only by sequence, never by handwriting or name order, without deleting existing trips',()=>{
  const source=[{seq:1,vehicle:'0001',driverId:'a',trips:[{no:2,start:'07:55'}]},
    {seq:5,vehicle:'0005',driverId:'e',trips:[]}];
  const before=JSON.stringify(source);
  const rows=scan.merge(source,[{seq:2,vehicle:'0002',driverId:'b'},
    {seq:1,vehicle:'0003',driverId:'c'}],[{seq:1,driverId:'ignore',
      vehicle:'0000',trips:[{no:1,start:'06:20'}]},{seq:3,trips:[{no:1,start:'06:43'}]}]);
  assert.deepEqual(rows.map(r=>[r.seq,r.driverId,r.vehicle,r.trips.length]),
    [[1,'c','0003',2],[2,'b','0002',0],[3,'','',1],[5,'e','0005',0]]);
  assert.equal(rows[0].trips[1].start,'07:55');
  assert.match(rows[0].timeQuestion,/기존 탕/);
  assert.equal(JSON.stringify(source),before);
  assert.throws(()=>scan.merge([source[0],source[0]],[],[]),/중복/);
});

// Miniature font for deterministic two-row vertical tags. The fixtures draw
// glyphs with pixels; the recognizer never receives the expected assignments.
function boardFixture(){
  const patterns={
    '0':[14,17,17,17,17,17,14],'1':[4,12,4,4,4,4,14],'2':[14,17,1,2,4,8,31],
    '3':[30,1,1,14,1,1,30],'4':[2,6,10,18,31,2,2],'5':[31,16,16,30,1,1,30],
    '6':[14,16,16,30,17,17,14],'7':[31,1,2,4,4,8,8],'8':[14,17,17,14,17,17,14],
    '9':[14,17,17,15,1,1,14],'가':[29,5,5,5,5,5,5],'나':[17,17,17,17,17,17,29],
    '다':[29,17,17,17,17,17,29],'라':[29,5,5,29,17,17,29]
  };
  function surface(w,h){
    const color=new Uint8Array(w*h*4);
    function rect(x,y,width,height,r,g=r,b=r){
      for(let j=y;j<y+height;j++)for(let i=x;i<x+width;i++){
        const k=(j*w+i)*4;color[k]=r;color[k+1]=g;color[k+2]=b;color[k+3]=255;
      }
    }
    function char(ch,x,y){
      patterns[ch].forEach((row,i)=>{
        for(let j=0;j<5;j++)if(row&(1<<j))rect(x+j*4,y+i*4,4,4,0);
      });
    }
    return {w,h,color,char,rect,getContext:()=>({
      fillRect(){rect(0,0,w,h,255);},fillText(ch){char(ch,10,10);},
      getImageData(){return {data:color};}
    })};
  }
  const photo=surface(800,660);
  photo.rect(0,0,800,660,22,53,26);
  photo.rect(100,220,600,48,178,29,40);
  const tag=(i,word,top,h,margin)=>{
    photo.rect(104+i*60,top,52,h,235);
    [...word].forEach((ch,j)=>photo.char(ch,120+i*60,top+margin+j*34));
  };
  tag(0,'123',285,126,10);tag(2,'456',285,126,10);
  tag(0,'가나다',420,171,57);tag(2,'나가라',420,171,57);
  tag(0,'가다라',35,171,57);tag(2,'가나다',35,171,57);
  photo.g=Uint8Array.from({length:photo.w*photo.h},(_,i)=>photo.color[i*4]);
  const options={drivers:new Map([['a','가나다'],['b','나가라'],['c','가다라']]),
    vehicles:['0123','0456'],first:9,columns:10,shift:'B'};
  return {photo,options,surface};
}

test('reads photographed A/B tag bands, preserves the empty slot and wraps to sequence 1',()=>{
  const {photo,options,surface}=boardFixture();
  for(const shift of ['A','B']){
    const result=scan.board(photo,{...options,shift},surface);
    assert.deepEqual(result.filter(r=>r.tag).map(r=>[r.seq,r.vehicle,r.driverId]),
      [[9,'0123',shift==='A'?'c':'a'],[1,'0456',shift==='A'?'a':'b']]);
  }
});

test('ambiguous vehicle suffixes or duplicate roster names remain unassigned',()=>{
  const {photo,options,surface}=boardFixture();
  options.vehicles.push('1123');options.drivers.set('d','가나다');
  const [first]=scan.board(photo,options,surface);
  assert.equal(first.driverId,'');assert.equal(first.vehicle,'');
  assert.ok(first.question);
  assert.throws(()=>scan.board(photo,{...options,first:11},surface),/전체 칸 수/);
  photo.color.fill(0);
  assert.throws(()=>scan.board(photo,options,surface),/순번 띠/);
});

test('excludes a red holder attached to either end and leaves unoccupied positions in place',()=>{
  for(const side of ['left','right']){
    const {photo,options,surface}=boardFixture();
    photo.rect(side==='left'?40:700,220,60,48,170,29,40);
    // The last position has a plate too. No plate extends beyond the rail.
    photo.rect(644,285,52,126,235);
    for(const [i,ch] of [...'789'].entries())photo.char(ch,660,295+i*34);
    options.vehicles.push('0789');
    photo.g=Uint8Array.from({length:photo.w*photo.h},(_,i)=>photo.color[i*4]);
    const result=scan.board(photo,options,surface);
    assert.deepEqual(result.filter(t=>t.vehicle).map(t=>[t.seq,t.vehicle]),[[9,'0123'],[1,'0456'],[8,'0789']]);
  }
});

test('uncertain readings do not erase a previous time or mutate either input',()=>{
  const saved=[{seq:1,vehicle:'0002',driverId:'b',trips:[{no:1,start:'05:00',turn:'06:00',end:'07:00'}]}];
  const fresh=[{seq:1,trips:[{no:1,start:'05:10',turn:'',end:'07:10',flags:['흐린 숫자']}]}];
  const before=JSON.stringify([saved,fresh]);
  const [merged]=scan.merge(saved,null,fresh);
  assert.deepEqual(clean(merged.trips[0]),[1,'05:10','06:00','07:10']);
  assert.match(merged.trips[0].flags.join(' '),/회차 기존 시각 유지/);
  assert.equal(JSON.stringify([saved,fresh]),before);
});
