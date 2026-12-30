// Synthetic GBIS v2 -> existing parser -> stop/vehicle matching -> driver cards.
// No network, account, API key or production dispatch is used.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const cockpit=require('../driver-cockpit'),headway=require('../driver-headway'),meter=require('../passenger-meter');
const now=Date.parse('2099-01-01T22:00:00+09:00');
const env=vm.createContext({Date:class extends Date{static now(){return now;}}});
vm.runInContext(fs.readFileSync('apps-script/PublicTransitApi.gs','utf8'),env);
const scope={route:'5',date:'2099-01-01',running:true,vehicleId:'ME',dispatchId:'SHIFT'};
const path={stops:Array.from({length:18},(_,i)=>({name:'가상'+i,order:i+1,stationId:'S'+(i+1),direction:i<12?'out':'back'}))};
const nav={configured:true,matchedIndex:6};
const raw=(vehId,stationSeq,crowded)=>({routeId:999,vehId,plateNo:'SYN-'+vehId,stationId:'S'+stationSeq,stationSeq,stateCd:1,crowded,remainSeatCnt:0});
function parse(rows){
  const response={msgHeader:{resultCode:0},msgBody:{busLocationList:rows}};
  const data=env.bus70GyeonggiResponse_(JSON.stringify({response}),999,now);
  const registry=['A','B','ME'].map(id=>({id,plate:'SYN-'+id}));
  return env.bus70GyeonggiFleet_(data,path.stops,scope,registry,null);
}
const fixtures=parse([raw('A',9,'1'),raw('B',5,'4')]),a=fixtures[0],b=fixtures[1];
const gps={route:scope.route,date:scope.date,vehicleId:'A',running:true,matchedStopOrder:9,accuracyM:3,recordedAt:new Date(now).toISOString()};
function model(rows,side='front',positions=[],patch={},trip={},at=now){
  const fleet={route:scope.route,date:scope.date,positions,crossCheck:{available:true,vehicleId:'ME',dispatchId:'SHIFT',fetchedAt:now,fleet:rows,...patch}};
  const peers=cockpit.ringPeers(path,fleet,nav,scope,at);
  return headway.model(side,trip,fleet,peers,{now:at});
}
function node(tag){return {tag,children:[],dataset:{},attributes:{},style:{},classList:{add(){}},setAttribute(k,v){this.attributes[k]=v},append(...v){this.children.push(...v)}};}
const doc={createElement:node,createElementNS:(_,tag)=>node(tag)};
const host={...node('div'),ownerDocument:doc,replaceChildren(){this.children=[];}};
function display(m){
 headway.render(host,[m]);
 const badge=host.children[0].children.find(c=>c.className==='headway-meta').children.find(c=>c.dataset.kind);
 return {badge,icons:badge.children[0].children,ink:badge.children[0].children.filter(s=>s.children[0].attributes.fill==='currentColor').length};
}
for(const [code,label,amount] of [[1,'여유',1],[2,'보통',2],[3,'혼잡',4],[4,'매우혼잡',5]]){
 test('GBIS category '+code+' uses a distinct, non-numeric driver glyph strip',()=>{
   for(const input of [String(code),code]){
     const refs=parse([raw('A',9,input),raw('B',5,5-code)]);
     for(const rows of [refs,[{...a,crowded:input},b]]){
       for(const positions of [[],[gps]]){
         const m=model(rows,'front',positions),r=display(m);
         assert.equal(m.peer.vehicle,'A');assert.equal(m.passengers.count,null);
         assert.equal(m.crowding,label);assert.equal(r.badge.dataset.level,label);
         assert.equal(r.icons.length,5);assert.equal(r.ink,amount);
         assert(r.icons.every(icon=>icon.attributes['data-fill']===undefined));
         assert.match(r.badge.attributes['aria-label'],/경기버스정보 혼잡 등급/);
         assert.doesNotMatch(r.badge.children[1].textContent,/명|%/);
       }
     }
     assert.equal(display(model(refs,'rear')).ink,5-amount+1);
   }
 });
}
test('Missing, invalid and seat-only responses cannot produce a load or zero riders',()=>{
 for(const value of [null,undefined,0,5,'',-1,'0','5',false,true,{},'1e0','2.5','01','1명']){
   const m=model([{...a,crowded:value,remainSeatCnt:0}]);
   assert.equal(m.passengers.kind,'unknown');assert.equal(display(m).ink,0);
 }
 assert.equal(model(parse([raw('A',9,undefined)])).passengers.kind,'unknown');
 assert.equal(model(parse([raw('A',9,'0')])).passengers.kind,'unknown');
});
test('No carryover on a route, day, leg, vehicle, assignment or ordering conflict',()=>{
 for(const patch of [{status:'DIFFERENT'},{dispatchId:'OTHER'},{vehicleId:'OTHER'},{route:'23'},{date:'2099-01-02'},{available:false},{error:'TIMEOUT'},{fetchedAt:now+1},{fetchedAt:now-60001}])
  assert.equal(display(model([a],'front',[gps],patch)).ink,0);
 for(const rows of [[a,a],[{...a,route:'23'}],[{...a,date:'2099-01-02'}],[{...a,vehicleId:'X',matchedStopOrder:10}],[{...a,matchedStopOrder:13}],[{...a,matchedStopOrder:7}],[{...a,fetchedAt:now-60001}],[{...a,fetchedAt:now+1}],[a,{...a,vehicleId:'OTHER'}]])
  assert.equal(display(model(rows,'front',[gps])).ink,0,JSON.stringify(rows));
 assert.equal(parse([{...raw('A',9,2),stationId:'wrong'}]).length,0);
});
test('Expiry clears the previous grade, including when the app GPS is newer',()=>{
 assert.equal(display(model([a],'front',[],{},{},now+60000)).ink,1);
 assert.equal(display(model([a],'front',[],{},{},now+60001)).ink,0);
 assert.equal(display(model([{...a,fetchedAt:now-60001}],'front',[gps])).ink,0);
 assert.equal(display(model([b],'rear')).ink,5);
 assert.equal(display(model([{...b,crowded:null}],'rear')).ink,0);
 assert.equal(display(model([{...b,crowded:'2'}],'rear')).ink,2);
});
test('No planned following bus on final service is different from a missing reading',()=>{
 const end={serviceEndType:'UPBOUND_LAST'};
 const missing=display(model([],'rear',[],{},end));
 assert.equal(missing.badge.dataset.kind,'absent');assert.equal(missing.icons.length,0);
 assert.equal(missing.badge.children[0].textContent,'해당 없음');
 assert.equal(display(model([],'rear')).badge.dataset.kind,'unknown');
 assert.equal(display(model([b],'rear',[],{},end)).ink,5);
});
test('Verified headcounts keep their scale and do not inherit a grade',()=>{
 for(const n of [0,7,27,52]){
   const m=model([a],'front',[{...gps,passengerCount:n}]),r=display(m);
   assert.equal(m.passengers.label,n+'명');assert.equal(r.badge.dataset.level,'');
   assert.equal(r.icons.reduce((n,i)=>n+Number(i.attributes['data-fill']),0),Math.min(n,50)*10);
 }
 assert.equal(meter.model({passengerCount:10,passengerCountAt:now-60001,crowded:'1'},now,now).kind,'grade');
});
