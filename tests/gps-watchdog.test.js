const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const recording=require('../driver-recording'),cockpit=require('../driver-cockpit');
const input={visible:true,active:true,native:false,paused:false,finished:false,permission:'granted',fixAt:1000,requestAt:1000,now:22000};
assert(recording.shouldReacquire(input),'stalled active watch is restarted');
for(const change of [{visible:false},{active:false},{native:true},{paused:true},{finished:true},{permission:'denied'},{fixAt:21000},{requestAt:21000},{fixAt:0,requestAt:0}])assert(!recording.shouldReacquire({...input,...change}));
const html=fs.readFileSync('index.html','utf8');
function extract(name){const a=html.indexOf('function '+name+'('),b=html.indexOf('{',a);assert(a>=0);let d=0;for(let i=b;i<html.length;i++){if(html[i]==='{')d++;if(html[i]==='}'&&!--d)return html.slice(a,i+1);}throw Error(name);}
const callbacks=[],cleared=[],fixes=[];let now=1000;
const c=vm.createContext({lastSchedule:null,Date:{now:()=>now},navigator:{geolocation:{clearWatch:id=>cleared.push(id),watchPosition:(ok,error,options)=>{callbacks.push({ok,error,options});return callbacks.length;}}},browserLocationWatchId:null,browserLocationRequestAt:0,browserLocationGeneration:0,locationTrackingActive:true,hasNativeLocationBridge:()=>false,processDriverPosition:p=>fixes.push(p),updateLocationPanel(){},stopDriverLocationTracking(){c.locationTrackingActive=false;},locationPermissionState:'granted'});
vm.runInContext(extract('requestBrowserLocation'),c);c.lastSchedule={personalShared:true};c.requestBrowserLocation();assert.equal(callbacks.length,0);c.lastSchedule=null;c.requestBrowserLocation();assert.equal(callbacks[0].options.maximumAge,0);
now=22000;c.requestBrowserLocation();assert.deepEqual(cleared,[1]);
callbacks[0].ok({timestamp:now});assert.equal(fixes.length,0,'cancelled listener cannot restore old state');
callbacks[1].ok({timestamp:now});assert.equal(fixes.length,1);
callbacks[1].error({code:1});assert.equal(c.locationPermissionState,'denied');assert.equal(c.locationTrackingActive,false);
callbacks[1].ok({timestamp:now+1});assert.equal(fixes.length,1,'late callback after pause is ignored');
// Run the production watchdog entrypoint through a prolonged timeout and recovery.
Object.assign(c,{authToken:'SYN-TOKEN',currentRole:'',lastSchedule:{trips:[{trip:1}]},
 document:{hidden:false,getElementById:()=>({value:'2099-01-08'})},todayLocal:()=> '2099-01-08',
 localStorage:{getItem:()=>null},recordingBlock:()=>'',tripCompleted:()=>false,
 Bus70Recording:recording,lastDriverPosition:{timestamp:1000},locationTrackingActive:true,locationPermissionState:'granted'});
vm.runInContext(extract('recoverBrowserLocation'),c);
now=42000;c.recoverBrowserLocation();assert.equal(callbacks.length,3);
now=43000;c.recoverBrowserLocation();assert.equal(callbacks.length,3,'no restart loop before cooldown');
c.lastDriverPosition={timestamp:61000};now=62000;c.recoverBrowserLocation();assert.equal(callbacks.length,3,'fresh fix stops retrying');
c.tripCompleted=()=>true;now=90000;c.recoverBrowserLocation();assert.equal(callbacks.length,3,'finished trip is not restarted');
c.tripCompleted=()=>false;c.localStorage.getItem=()=> 'N';c.recoverBrowserLocation();assert.equal(callbacks.length,4,'legacy pause cannot suppress duty recording');
now=112000;c.hasNativeLocationBridge=()=>true;c.recoverBrowserLocation();assert.equal(callbacks.length,4,'native service owns tracking');
c.hasNativeLocationBridge=()=>false;c.navigator.geolocation.watchPosition=()=>{throw Error('synthetic provider failure');};
assert.doesNotThrow(()=>c.recoverBrowserLocation(),'provider failure must not abort the live dashboard timer');
assert.equal(c.browserLocationWatchId,null);assert.equal(c.locationTrackingActive,false);
// Fresh peers must never be re-ranked against the driver's retained old stop.
const path={stops:[{order:1},{order:2},{order:3}],pivotIndex:2};
const scope={route:'5',date:'2099-01-08',vehicleId:'SYN-OWN',running:true};
const fleet={route:scope.route,date:scope.date,positions:[{route:'5',date:scope.date,vehicleId:'SYN-PEER',running:true,matchedStopOrder:3,recordedAt:new Date(now).toISOString(),accuracyM:3}]};
assert.equal(cockpit.ringPeers(path,fleet,{configured:true,matchedIndex:0,timestamp:now},scope,now).length,1);
assert.equal(cockpit.ringPeers(path,fleet,{configured:false,retained:true,matchedIndex:0,timestamp:now-780000},scope,now).length,0);
console.log('GPS watchdog: bounded recovery, native/mandatory/permission guards, old callbacks and stale-own peer ranking passed');
