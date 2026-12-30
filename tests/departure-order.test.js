const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const gps = require('../driver-automation');
const html = fs.readFileSync('index.html','utf8');
const date='2099-06-09';
const web = vm.createContext({
  Bus70Automation:gps, API_URL:'', authToken:'', currentDriverId:'',
  document:{getElementById:()=>({value:date})},
  driverAlertSettings:{}, roadSafetySelected:()=>false,
  endOfShiftMeta:()=>null, runLogForTrip:()=>null
});
for(const name of ['normalizeScheduleTrips','hasNumericValue','prepareDriverLocationPoints','tripLocationPoint','nativeSchedulePayload']){
  const begin=html.indexOf('  function '+name+'(');
  assert(begin>0,name);
  vm.runInContext(html.slice(begin,html.indexOf('\n\n',begin)),web);
}
function schedule(){
  const stops=['A','B','C','D','E'].map((name,i)=>({
    lat:37+(200*i)/111195, lng:127, name, id:'test-'+name,
    order:String(7+i), origin:i===0, turnaround:i===2
  }));
  const trips=[1,2].map(trip=>({trip,startTime:trip===1?'08:20':'10:20',startPlace:'A',turnPlace:'C',endPlace:'E'}));
  const data={trips,routeProfile:{stops}};
  web.prepareDriverLocationPoints(data);
  return data;
}
test('Web and native receive the resolved starting sequence on each trip only',()=>{
  const data=schedule();
  const native=JSON.parse(JSON.stringify(web.nativeSchedulePayload(data)));
  for(const [index,trip] of data.trips.entries()){
    assert.equal(web.tripLocationPoint(trip,'start').order,7);
    assert.equal(native.trips[index].startLocation.order,7);
    assert.equal(native.trips[index].turnLocation.order,undefined);
    assert.equal(native.trips[index].endLocation.order,undefined);
  }
  data.routeProfile.stops=[];
  web.prepareDriverLocationPoints(data);
  assert.equal(web.tripLocationPoint(data.trips[0],'start').order,undefined);
  const invalid=schedule();
  invalid.routeProfile.stops[2].order='7';
  web.prepareDriverLocationPoints(invalid);
  assert.equal(web.tripLocationPoint(invalid.trips[0],'start').order,undefined);
});
test('An early slow fix can be retained, but cannot authorize departure',()=>{
  for(const trip of web.nativeSchedulePayload(schedule()).trips){
    const planned=gps.moment(date,trip.startTime);
    const hint={available:true,source:'GYEONGGI_BUS_LOCATION_V2',stateCd:2,status:'AGREE',stationSeq:7,stationId:'test-A',fetchedAt:planned+1000};
    function replay(firstHint,walkOnly=false){
      let state={};
      function observe(sec,meters,speed,vehicleReference){
        const now=planned+sec*1000;
        const position={timestamp:now,coords:{latitude:37+meters/111195,longitude:127,accuracy:4,heading:0,speed}};
        const step=gps.step(state,{date,now,position,points:{start:trip.startLocation},log:{},course:trip.course,
          startTime:trip.startTime,navigation:{configured:true,timestamp:now,fraction:meters/200},vehicleReference});
        state=step.state;
        return step;
      }
      for(const s of [-12,-8,-4])assert.equal(observe(s,0,0,null).event,null);
      assert.equal(observe(2,2,1.2,firstHint).event,null);
      assert.equal(observe(10,12,1.2,firstHint).event,null);
      if(walkOnly){
        for(let i=20;i<=150;i+=10)assert.equal(observe(i,i*1.2,1.2,firstHint).event,null);
        return;
      }
      assert.equal(observe(14,28,4,firstHint).event,null);
      assert.equal(observe(24,98,7,null).event,null);
      const next={...hint,stationSeq:8,stationId:'test-B',fetchedAt:planned+30000};
      assert.equal(observe(34,178,8,next).event,null);
      const out=observe(37,202,8,next);
      assert.equal(out.event,'DEPART');
      return (out.position.timestamp-planned)/1000;
    }
    replay(hint,true);
    assert.equal(replay(hint),2);
    for(const invalid of [null,{...hint,stateCd:1},{...hint,stationSeq:8},{...hint,status:'REFERENCE'},{...hint,fetchedAt:planned-65000}])
      assert.equal(replay(invalid),14);
  }
});
test('GPS beyond the origin is annotated on the selected assignment only and never retimed',()=>{
  for(const name of ['driverAssignmentBinding','outsideDepartureMeters']){
    const begin=html.indexOf('  function '+name+'(');
    assert(begin>0);
    vm.runInContext(html.slice(begin,html.indexOf('\n\n',begin)),web);
  }
  const d=schedule(),trip=d.trips[0];
  d.dispatch={dispatchId:'D',seq:7,vehicleId:'V'};
  d.route='R';
  const raw=Object.freeze({date,route:'R',dispatchId:'D',vehicleId:'V',sequence:7,trip:1,
    actualStart:'08:22:00',startRecordMode:'GPS 자동',startLatitude:37+280/111195,startLongitude:127,startAccuracyM:4});
  assert.equal(web.outsideDepartureMeters(d,trip,raw),280);
  assert.equal(raw.actualStart,'08:22:00');
  for(const patch of [{date:'other'},{vehicleId:'other'},{dispatchId:'other'},{trip:2},{sequence:6},{route:'other'},
    {startRecordMode:'수동'},{actualStart:''},{startLatitude:''},{startLongitude:NaN},{startAccuracyM:null},
    {startAccuracyM:64},{startLatitude:37+100/111195},{startAccuracyM:55,startLatitude:37+120/111195}]){
    assert.equal(web.outsideDepartureMeters(d,trip,{...raw,...patch}),null);
  }
  assert.equal(web.outsideDepartureMeters({...d,personalShared:true},trip,raw),null);
});
