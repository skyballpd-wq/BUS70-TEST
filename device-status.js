/* Voluntary pilot diagnostics. Never submit a UA, phone model or position. */
(function (root) {
  'use strict';
  function identify(ua, native, standalone) {
    const os = /iPhone/i.test(ua) ? 'iPhone' : /iPad|iPod/i.test(ua) ? 'iOS'
      : native || /Android/i.test(ua) ? 'Android'
      : /Windows NT|Macintosh|CrOS|X11/i.test(ua) ? 'PC' : 'unknown';
    return {os, mode: native ? 'native' : standalone ? 'standalone' : 'browser'};
  }
  const labels = {unknown:'미확인',native:'안드로이드 앱',standalone:'홈 화면 앱',browser:'브라우저',
    granted:'허용',denied:'거부',prompt:'요청 전',fresh:'최근 1분 수신',stale:'수신 지연',off:'중지',
    queued:'요청',started:'시작',completed:'완료',failed:'실패'};
  function init({session, api, roster, native, version}) {
    const byId = id => document.getElementById(id);
    const toggle = byId('deviceSharing'), status = byId('deviceShareStatus'), list = byId('deviceList');
    let owner, timer, generation=0, query=0, permission, fix, voice, build, running, pending;
    function reset() {
      generation++; query++; clearInterval(timer);
      owner=null; permission=voice='unknown'; fix=build=0; running=null;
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
          !!window.matchMedia?.('(display-mode: standalone)').matches),version,build,permission,gps,voice};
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
    async function load(){
      const s=session(), seq=++query;
      list.replaceChildren();
      if(!s.token||s.role!=='MASTER'||!s.roster)return;
      const people=roster();
      if(!people.length){list.textContent='기사 목록을 불러온 후 새로고침하세요.';return;}
      const current=()=>seq===query && session().token===s.token && session().role==='MASTER' && session().roster;
      list.textContent='최근 공유 상태 확인 중…';
      try {
        const result=await api({action:'managerAccountList',operation:'deviceList',token:s.token,
          ids:people.map(p=>String(p.driverId))});
        if(!current())return;
        if(!result.ok||!Array.isArray(result.devices))throw Error();
        list.replaceChildren();
        const names=new Map(people.map(p=>[String(p.driverId),p.name]));
        for(const d of result.devices){
          if(!names.has(d.id))continue;
          const row=document.createElement('p');
          const title=document.createElement('strong');
          title.textContent=names.get(d.id)+' · '+(labels[d.os]||d.os)+' · '+labels[d.mode];
          const line=document.createElement('div');
          line.textContent='웹 '+d.version+(d.build?' · 앱 '+d.build:'')+' · 마지막 접속 보고 '+clock(d.at)
            +(result.at-d.at>300000?' (과거 상태)':'')+' · 위치 권한 '+labels[d.permission]+' · GPS '+labels[d.gps]+' · 음성 시험 '+labels[d.voice];
          row.append(title,line);list.append(row);
        }
        if(!list.childElementCount)list.textContent='최근 공유 내역이 없습니다.';
      }catch(e){if(current())list.textContent='기기 상태 조회 실패 · 서버 적용 및 연결을 확인하세요.';}
    }
    byId('deviceRefresh').onclick=load;
    return {start,reset,load,fix(at){if(valid()&&at){permission='granted';fix=Number(at);running=true;}},
      denied(){if(valid())permission='denied';},
      nativeStatus(d){if(!valid())return;build=Number(d.versionCode)||0;running=!!d.active;
        if(d.permissionGranted!==undefined)permission=d.permissionGranted?'granted':'denied';},
      voice(state){if(valid()&&['queued','started','completed','failed'].includes(state))voice=state;}};
  }
  root.Bus70Devices={identify,init};
})(typeof window==='undefined'?module.exports:window);
