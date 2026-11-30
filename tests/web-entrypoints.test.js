const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let calls=0,last;
const c=vm.createContext({API_VERSION:'SYN',formatDateTime_:()=> 'SYN-TIME',jsonOutput_:x=>x,bus70AuthAction_:body=>{calls++;last=body;return {ok:false,error:'AUTH_REQUIRED'};}});
vm.runInContext(fs.readFileSync('deployment-templates/WebEntrypoints.gs.txt','utf8'),c);
assert.equal(c.doGet().ok,true);
for(const action of ['login','driver','dispatch','myDispatch','schedule','mySchedule','unknown']) {
 const r=c.doGet({parameter:{action,token:'SYN-SECRET',driverId:'SYN-OTHER'}});
 assert.equal(r.error,'AUTH_REQUIRED');assert(!JSON.stringify(r).includes('SYN-SECRET'));
}
assert.equal(calls,0);
for(const raw of ['', 'null','[]','"secret"','{bad'])assert.equal(c.doPost({postData:{contents:raw}}).error,'INVALID_REQUEST');
assert.equal(calls,0);
for(const action of ['loginSecure','session','myScheduleSecure','managerAccountUpsert']) {
 c.doPost({postData:{contents:JSON.stringify({action,token:'SYN-TOKEN',operation:'driverRunLogs'})}});
 assert.equal(last.action,action);assert.equal(last.token,'SYN-TOKEN');assert.equal(last.operation,'driverRunLogs');
}
c.bus70AuthAction_=()=>{throw Error('SYN-SECRET');};
const result=c.doPost({postData:{contents:'{}'}});assert.equal(result.error,'SERVER_ERROR');assert(!JSON.stringify(result).includes('SYN-SECRET'));
console.log('Legacy GET disabled; secure POST delegation and redacted errors passed');
