const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({console});
vm.runInContext(fs.readFileSync('apps-script/AuthStep9.gs','utf8'),c);
let reads=0,role='',principal='SYN-DRIVER';
c.bus70AuthDriver_=token=>token==='SYN-SESSION'?principal:null;
c.bus70IsManager_=id=>id===principal&&['MASTER','MANAGER'].includes(role);
c.apiGetDriver_=id=>({ok:true,driver:{driverId:id}});
for(const route of ['5','70'])c['bus70Route'+route+'ReferenceData_']=()=>{reads++;return {ok:true,assignments:[{driverName:'SYN-PRIVATE-NAME'}]};};
for(const action of ['route5ReferenceData','route70ReferenceData']){
  assert.equal(c.bus70AuthAction_({action,token:'bad'}).error,'AUTH_REQUIRED');
  for(const r of ['', 'CENTER']){
    role=r;
    for(const date of ['2099-01-10','2099-01-01']){
      assert.equal(c.bus70AuthAction_({action,token:'SYN-SESSION',date,role:'MASTER',managerView:true,driverId:'SYN-MASTER'}).error,'FORBIDDEN');
    }
  }
}
for(const envelope of ['managerAccountList','managerAccountUpsert','managerDispatchBootstrap','saveManagerDispatchDay','masterAdminBootstrap','masterStaffUpsert','masterDriverUpsert']) {
  for(const operation of ['route5ReferenceData','route70ReferenceData']) {
    for(const r of ['', 'CENTER']) {
      role=r;
      assert.equal(c.bus70AuthAction_({action:envelope,operation,token:'SYN-SESSION',role:'MASTER'}).error,'FORBIDDEN');
    }
  }
}
assert.equal(reads,0,'unprivileged requests never read a reference roster');
for(const r of ['MASTER','MANAGER']){
  role=r;
  for(const action of ['route5ReferenceData','route70ReferenceData'])assert(c.bus70AuthAction_({action,token:'SYN-SESSION'}).ok);
}
delete c.bus70IsManager_;
assert.equal(c.bus70AuthAction_({action:'route5ReferenceData',token:'SYN-SESSION'}).error,'FORBIDDEN','missing authorization helper fails closed');
let ownReads=0;c.bus70SecureScheduleForDriver_=(id,date)=>{ownReads++;return {ok:true,driverId:id,date,trips:[{trip:7,endTime:'00:10'}]};};
const own=c.bus70AuthAction_({action:'myScheduleSecure',token:'SYN-SESSION',date:'2099-01-10'});
assert.equal(own.driverId,principal);assert.equal(own.trips[0].endTime,'00:10');
assert.equal(c.bus70AuthAction_({action:'myScheduleSecure',token:'SYN-SESSION',driverId:'SYN-OTHER'}).error,'DRIVER_MISMATCH');assert.equal(ownReads,1);

const raw={sequence:2,vehicleId:'SYN-V',vehicleNo:'9002',identityBasis:'RUN_LOG',driverId:'SYN-OTHER',driverName:'SYN-PRIVATE-NAME',empId:'SYN-EMP',phone:'SYN-CONTACT',profile:{photo:'SYN-PHOTO'}};
const expected={sequence:2,vehicleId:'SYN-V',vehicleNo:'9002',identityBasis:'RUN_LOG'};
const plain=x=>JSON.parse(JSON.stringify(x));
assert.deepEqual(plain(c.bus70LiveRosterView_([raw],false)),[expected]);
assert.deepEqual(plain(c.bus70LiveRosterView_([raw],'true')),[expected],'untrusted truthy value cannot enable names');
assert.deepEqual(plain(c.bus70LiveRosterView_([raw],true)),[{...expected,driverId:raw.driverId,driverName:raw.driverName}]);
assert.equal(raw.driverName,'SYN-PRIVATE-NAME','private source stays intact');
// An existing cache made by the prior deployment is projected before returning.
c.bus70LiveLocationCache_=()=>({get:()=>JSON.stringify([raw])});
c.SpreadsheetApp={getActiveSpreadsheet(){throw Error('cached view should not read DB');}};
assert.deepEqual(plain(c.bus70LiveRoster_('5','2099-01-10',{dispatchId:'SYN-D'},{})),[expected]);

// Supplying a manager flag in a driver request never reaches the trusted view.
let assigned;
c.normalizeDate_=v=>v;
c.bus70DriverLiveAssignment_=()=>({route:'5',date:'2099-01-10',vehicleId:'SYN-V',sequence:2});
c.bus70DriverLiveView_=(assignment,id)=>{assigned=assignment;return {ok:true,id};};
assert(c.bus70AuthAction_({action:'driverLiveLocations',token:'SYN-SESSION',managerView:true}).ok);
assert.equal(assigned.managerView,undefined);

const headway=require('../driver-headway');
const trip={frontSequence:2,plannedFrontGapMinutes:8};
const state={now:100000,samples:[]};
for(const peers of [[],[{side:'front',rank:1,vehicle:'SYN-V',vehicleNo:'9002',driverName:raw.driverName,stopGap:3,fresh:true}]]){
  const model=headway.model('front',trip,{roster:[raw]},peers,state);
  assert.equal(model.identity,'9002호');
  assert(!model.identity.includes(raw.driverName));
}
console.log('Reference roster authorization, spoof rejection, own schedule, cached field allowlist and vehicle-only headways passed');
