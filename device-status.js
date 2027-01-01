/* Voluntary pilot diagnostics. Never submit a UA, phone model or position. */
(function (root) {
  'use strict';
  function identify(ua, native, standalone) {
    const os = /iPhone/i.test(ua) ? 'iPhone' : /iPad|iPod/i.test(ua) ? 'iOS'
      : native || /Android/i.test(ua) ? 'Android'
      : /Windows NT|Macintosh|CrOS|X11/i.test(ua) ? 'PC' : 'unknown';
    return {os, mode: native ? 'native' : standalone ? 'standalone' : 'browser'};
  }
  function init({session, api, roster, native, version, build:minBuild, day}) {
    const byId = id => document.getElementById(id);
    const toggle = byId('deviceSharing'), status = byId('deviceShareStatus'), list = byId('deviceList');
    const board=root.Bus70Readiness?.init({session,api,roster,version,build:minBuild,day});
    let owner, timer, generation=0, permission, fix, voice, voiceAt, build, running, pending;
    function reset() {
      generation++; board?.close(true); clearInterval(timer);
      owner=null; permission=voice='unknown'; voiceAt=fix=build=0; running=null;
      toggle.checked=false; toggle.disabled=false; status.textContent=''; list.replaceChildren();
    }
    function valid() {
      const s=session();
      return owner && owner.token && owner.token===s.token && owner.id===s.id && !s.role;
    }
    async function send(remove=false) {
      if(!valid() || (!remove && (!toggle.checked || document.hidden || pending)))return;
      const seq=generation;
      const body={action:'managerAccountUpsert',operation:remove?'deviceForget':'deviceReport',token:owner.token};
      if(!remove) {
        const age=Date.now()-fix;
        const gps=permission==='denied'||running===false?'off':!fix?'unknown':age>=0&&age<=60000?'fresh':'stale';
        body.device={...identify(navigator.userAgent,native(),navigator.standalone===true ||
          !!window.matchMedia?.('(display-mode: standalone)').matches),version,build,permission,gps,
          voice:Date.now()>=voiceAt && Date.now()-voiceAt<=300000?voice:'unknown'};
      }
      pending=true;
      try {
        const result=await api(body);
        if(!result.ok||!result.deviceAck)throw Error();
        if(seq===generation)status.textContent=remove?'공유 중지 · 기록 삭제됨':'공유 중 · 마지막 전송 '+clock(result.at);
      } catch(e) {
        if(seq===generation)status.textContent=remove?'공유 중지 · 서버 삭제 미확인 (최대 6시간 후 만료)':'전송 미확인 · 서버 적용 또는 연결 확인 필요';
      } finally { if(seq===generation)pending=false; }
    }
    function clock(ms) {
      return new Date(ms).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
    }
    function start() {
      reset(); pending=false;
      const s=session(); if(!s.id||s.role||!s.token)return;
      owner=s;
      try {toggle.checked=localStorage.getItem('pilot.diagnostics.'+s.id)==='Y';}catch(e){}
      if(toggle.checked)enable();
    }
    function enable(){
      const seq=generation;
      if(!native() && navigator.permissions?.query) {
        navigator.permissions.query({name:'geolocation'}).then(p=>{
          if(seq===generation && valid())permission=p.state;
        }).catch(()=>{});
      }
      setTimeout(()=>{if(seq===generation)send();},1500);
      timer=setInterval(()=>send(),120000);
    }
    toggle.onchange=async()=>{
      if(!valid())return;
      const seq=generation;
      try {localStorage.setItem('pilot.diagnostics.'+owner.id,toggle.checked?'Y':'N');}catch(e){}
      if(toggle.checked){status.textContent='공유 준비 중';enable();return;}
      clearInterval(timer);toggle.disabled=true;
      while(pending && seq===generation)await new Promise(resolve=>setTimeout(resolve,150));
      if(seq===generation){await send(true);if(seq===generation)toggle.disabled=false;}
    };
    return {start,reset,load:()=>board?.load(),close:()=>board?.close(),capture:board?.capture,
      lastFix:()=>valid()?fix:0,fix(at){if(valid()&&Number.isFinite(Number(at))&&Number(at)>0){permission='granted';fix=Number(at);running=true;}},
      denied(){if(valid())permission='denied';},
      nativeStatus(d){if(!valid())return;build=Number(d.versionCode)||0;running=!!d.active&&d.locationEnabled!==false;
        if(d.permissionGranted!==undefined)permission=d.permissionGranted && d.preciseLocation!==false?
          'granted':d.permissionRequested===false?'unknown':'denied';
        if(!running||permission!=='granted')fix=0;},
      voice(state){if(valid()&&['queued','started','completed','failed'].includes(state)){voice=state;voiceAt=Date.now();}}};
  }
  root.Bus70Devices={identify,init};
})(typeof window==='undefined'?module.exports:window);
