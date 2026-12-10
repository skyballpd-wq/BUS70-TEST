const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const auto=global.Bus70Automation=require('../driver-automation');
const guide=require('../route-guide');
const stops=['기점','중앙','기준','방향전환','연결(경유)','터널(미정차)','중앙','기점'].map((name,i)=>({id:'s'+i,order:i+1,number:String(10+i),lat:37+i*.001,lng:127,name,origin:i===0,turnaround:i===3,direction:i>3?'회차→기점':'기점→회차'}));
const trip={trip:1,startPlace:'기점',turnPlace:'기준',turnLocation:stops[2],endPlace:'기점'};
const path=auto.course(trip,stops),now=500000;
function fixture(i,route='5'){
 const position={timestamp:now,coords:{latitude:stops[i].lat,longitude:127,accuracy:8}};
 return {live:true,trip,route,path,position,log:{actualStart:'05:00'},nav:{path,configured:true,matchedIndex:i,trip:1,currentStop:stops[i].name,timestamp:now,fraction:i}};
}
test('honor physical pivot separately from timetable, keep repeated names distinct',()=>{
 const m=guide.model(fixture(2),now);assert.equal(m.direction,'상행');assert.equal(m.next,3);assert.equal(m.previous,1);
 for(const route of ['5','23','70']){
   const result=guide.model(fixture(3,route),now);
   assert.equal(result.direction,'하행');assert.equal(result.next,6);assert.equal(result.following,7);
   assert.ok(result.distance>320&&result.distance<350);
   assert.equal(guide.model(fixture(7,route),now).next,-1);
 }
});
test('stale, pending, previous trip, poor fix, unknown route and return cannot guide',()=>{
 const x=fixture(3);
 for(const change of [{live:false},{waiting:true},{blocked:true},{route:'9'},{log:{actualEnd:'07:00'}},{nav:{...x.nav,trip:2}},{nav:{...x.nav,retained:true}},{position:{...x.position,coords:{...x.position.coords,accuracy:100}}}])
   assert.equal(guide.model({...x,...change},now).next,undefined);
 assert.equal(guide.model(x,now+10001).next,undefined);
 assert.match(guide.model({...x,trip:{...trip,deadheadDestination:'차고지'},log:{actualEnd:'09:05'}},now).reason,/복귀/);
});
test('asset keys stay identical on the page and offline shell',()=>{
 for(const file of ['index.html','sw.js'])for(const ext of ['css','js'])assert.ok(fs.readFileSync(file,'utf8').includes('./route-guide.'+ext+'?v=8921'));
});
