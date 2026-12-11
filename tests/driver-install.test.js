const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

const signedSize = 2288600;
const fixture = Buffer.alloc(signedSize, 7);
const fixtureHash = crypto.createHash('sha256').update(fixture).digest('hex');
const source = fs.readFileSync('apps-script/AuthStep9.gs', 'utf8');
const prodHash = 'a6574a03f432eae187245c43a1cc7b9de123069a4516c15206fb4af064b82db2';
assert.ok(source.includes(prodHash));
const context = vm.createContext({});
vm.runInContext(source.replace(prodHash, fixtureHash), context);
let scans = 0, fileBytes = fixture;
Object.assign(context, {
  bus70AuthDriver_: token => token === 'valid' ? 'TEST' : null,
  bus70RoleFor_: () => '',
  apiGetDriver_: () => ({ok:true, driver:{driverId:'TEST',status:'재직'}}),
  bus70IsKnownDriver_: () => true,
  bus70RevokeSession_: () => {},
  Utilities: {
    DigestAlgorithm:{SHA_256:'sha256'},
    computeDigest: (alg,b) => Array.from(crypto.createHash(alg).update(b).digest()),
    base64Encode:b => b.toString('base64')
  },
  DriveApp:{getRootFolder:() => ({getFilesByName(name) {
    assert.equal(name,'BUS70-v101.apk'); scans++;
    let available = true;
    return {hasNext:()=>available, next:() => {
      available = false;
      return {isTrashed:()=>false,getSize:()=>signedSize,getBlob:()=>({getBytes:()=>fileBytes})};
    }};
  }})}
});

const call = (token='valid') => context.bus70AuthAction_({action:'session', operation:'driverInstallApk', token, driverId:'UNTRUSTED', fileId:'UNTRUSTED'});
assert.equal(call('invalid').error,'AUTH_REQUIRED');
for (const role of ['MASTER','MANAGER','CENTER']) {
  context.bus70RoleFor_ = () => role;
  assert.equal(call().error,'DRIVER_REQUIRED');
}
context.bus70RoleFor_ = () => '';
context.apiGetDriver_ = () => ({ok:true,driver:{driverId:'TEST',status:'퇴직'}});
assert.equal(call().error,'DRIVER_RETIRED');
context.apiGetDriver_ = () => ({ok:true,driver:{driverId:'TEST',status:'재직'}});
context.bus70IsKnownDriver_ = () => false;
assert.equal(call().error,'DRIVER_REQUIRED');
assert.equal(scans,0);
context.bus70IsKnownDriver_ = () => true;
assert.ok(Buffer.from(call().apkBase64,'base64').equals(fixture));
fileBytes = Buffer.alloc(signedSize, 8);
const rejected = call();
assert.equal(rejected.error,'INSTALL_UNAVAILABLE');
assert.equal(rejected.apkBase64,undefined);
console.log('Authenticated private APK delivery checks passed');
