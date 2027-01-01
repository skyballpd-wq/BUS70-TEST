/* The master sees the last voluntary device report, not a remote control.
   Only join confirmed work by stable identifiers. Never persist this view. */
(function (root) {
  'use strict';
  const labels = {error:'오류',warn:'주의',ok:'정상',unknown:'미확인'};
  const terms = {granted:'허용',denied:'거부',prompt:'요청 전',fresh:'최근 1분 수신',stale:'수신 지연',off:'중지',
    queued:'대기',started:'재생 중',completed:'완료',failed:'실패',native:'설치 앱',standalone:'홈 화면',browser:'브라우저'};
  const label = v => Object.prototype.hasOwnProperty.call(terms,v) ? terms[v] : '미확인';
  const recent = (at,now,ms) => Number.isFinite(at) && at>0 && now>=at && now-at<=ms;
  const positive = n => Number.isInteger(n) && n>0;
  const text = x => typeof x==='string' ? x.trim() : '';
  const clock = at => new Date(at).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour12:false,hour:'2-digit',minute:'2-digit'});
  const unique = (rows,field) => {
    const map=new Map();
    for(const item of rows){
      const key=text(item?.[field]);
      if(key)map.set(key,map.has(key)?null:item);
    }
    return map;
  };
  function behind(value,target){
    const version=v=>/^\d{1,3}\.\d{1,3}$/.test(v)?v.split('.').reduce((a,b)=>a*1000+Number(b),0):null;
    return version(value)!==null && version(target)!==null && version(value)<version(target);
  }

  // Compatibility with servers that only have the original diagnostic endpoint.
  // Reuse already loaded fleet data. Do not poll a vehicle feed or infer a run from a timetable.
  function fromFleet(data, date, now){
    if(!data?.ok || data.date!==date || !Array.isArray(data.vehicles) ||
       !recent(Date.parse(data.serverTime),now,300000))return [];
    const out=[];
    for(const v of data.vehicles){
      if(!text(v?.id)||!Array.isArray(v.assignments))continue;
      for(const a of v.assignments){
        if(!text(a?.driverId)||!text(a.id)||!text(a.route)||!positive(a.sequence))continue;
        const observed=positive(a.run?.trip)&&(a.run.running===true||!!a.run.arrival);
        out.push({id:a.driverId, route:a.route, shift:a.shift, sequence:a.sequence, bound:true,
          confirmed:false,
          record:observed?'observed':'unknown',trip:observed?a.run.trip:0});
      }
    }
    return out;
  }

  function assess(person,device,work,now,web,build){
    const errors=[],warnings=[];
    const sameDay=at=>Math.floor((at+330*60000)/86400000);
    const fresh=recent(device?.at,now,300000)&&sameDay(device.at)===sameDay(now), d=fresh?device:null;
    const mobile=['Android','iPhone','iOS'].includes(d?.os)&&['native','browser','standalone'].includes(d.mode);
    const scoped=work?.bound===true && positive(work.sequence) && text(work.route);
    const route=scoped?work.route:person.route, shift=scoped?work.shift:person.shift;
    if(work?.conflict===true)errors.push('배차 연결 충돌');
    if(scoped && work.record==='gap')errors.push('실제 운행기록 일부 누락');
    if(scoped && work.routeInactive===true)warnings.push('노선 사용 설정 확인');
    if(scoped && work.record==='manual')warnings.push('수동 기록 포함');
    if(mobile){
      if(d.permission==='denied')warnings.push('위치 권한 허용 필요');
      else if(d.permission==='prompt')warnings.push('위치 권한 요청 전');
      else if(d.gps==='stale')warnings.push('GPS 수신 지연');
      else if(d.gps==='off' && work?.running===true)warnings.push('운행 중 GPS 중지 보고');
      if(d.voice==='failed')warnings.push('음성 시험 실패');
      if(behind(d.version,web))warnings.push('웹 새로고침 필요');
      if(d.mode==='native'&&positive(d.build)&&d.build<build)warnings.push('설치 앱 업데이트 확인');
    }
    const auto=scoped&&work.record==='auto'&&positive(work.trip);
    const complete=auto && work.confirmed===true && mobile && d?.permission==='granted' && d.gps==='fresh' && d.voice==='completed' &&
      /^\d+\.\d+$/.test(d.version) && (d.mode!=='native'||positive(d.build));
    const state=errors.length?'error':warnings.length?'warn':complete?'ok':'unknown';
    const report=recent(device?.at,now,21600000-1)?device:null;
    const registration=[text(route)?route+'번':'노선 미확인',text(shift)?shift.replace(/조$/,'')+'조':'',scoped?work.sequence+'순':''].filter(Boolean).join(' · ');
    const status=report?(fresh?'보고 ':'과거 보고 ')+clock(report.at):'최근 보고 없음';
    const os=['Android','iPhone','iOS','PC'].includes(d?.os)?d.os:'기기 미확인';
    const version=d?[os,label(d.mode),'웹 '+(/^\d+\.\d+$/.test(d.version)?d.version:'미확인'),
        d.mode==='native'?'앱 '+(positive(d.build)?d.build:'미확인'):''].filter(Boolean).join(' · '):'';
    const assignment=scoped?(work.confirmed===true?'배차 확인 기록 있음':'확정 배차 연결'):'배차 연결 미확인';
    const record=auto?'GPS 자동기록 확인':scoped&&work.record==='observed'?'실적 있음 · 방식 미확인':
      scoped&&work.record==='manual'?'수동 포함':scoped&&work.record==='gap'?'기록 누락':'자동기록 미확인';
    return {name:text(person.name)||'성명 미확인',route:text(route),shift:text(shift).replace(/조$/,''),state,registration,status,version,
      message:errors.concat(warnings).join(' · ') || (complete?'기기 및 기록 확인':!fresh?'최근 기기 상태 미확인':
        !mobile?'모바일 보고 미확인':!scoped?'당일 배차 확인 필요':!auto?'자동기록 확인 대기':
        !work.confirmed?'배차 확인 기록 미확인':'기기 점검 필요'),
      work:assignment+' · '+(scoped&&positive(work.trip)?work.trip+'탕 ':'')+record,
      device:d?'위치 '+label(d.permission)+' · GPS '+label(d.gps)+' · 음성 시험 '+label(d.voice):''};
  }
  function rows(people,devices,work,now,web,build){
    const reports=unique(devices,'id'), assignments=unique(work,'id'), result=[];
    for(const [id,person] of unique(people,'driverId')){
      if(!person||['퇴직','퇴사','삭제'].includes(person.status))continue;
      const w=assignments.get(id);
      result.push(assess(person,reports.get(id),w===null?{conflict:true}:w,now,web,build));
    }
    const order=Object.keys(labels);
    return result.sort((a,b)=>order.indexOf(a.state)-order.indexOf(b.state)||
      a.route.localeCompare(b.route,'ko',{numeric:true})||a.name.localeCompare(b.name,'ko'));
  }
  function init({session,roster,api,version,build,day}){
    const byId=id=>document.getElementById(id), list=byId('deviceList'), tools=byId('readyTools'),
      status=byId('readyStatus'), filter=byId('readySearch'), shift=byId('readyShift'), summary=byId('readySummary'),
      route=byId('readyRoute'), refresh=byId('deviceRefresh');
    let generation=0, snapshot=null, fleet=null, selection='', page=0, tick;
    const node=(tag,content,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(content)e.textContent=content;return e;};
    const matches=(s,t)=>s.token&&s.token===t.token&&s.role==='MASTER'&&(!t.id||s.id===t.id);
    function close(logout=false){
      generation++;clearInterval(tick);tick=undefined;snapshot=null;
      list.replaceChildren();summary.replaceChildren();status.textContent='';tools.hidden=true;refresh.disabled=false;
      if(logout){fleet=null;filter.value=shift.value=selection='';route.replaceChildren(new Option('전체 노선',''));page=0;}
    }
    function capture(data,token,source){
      const s=session();
      if(!s.token||s.role!=='MASTER'||token!==s.token)return;
      if(source==='fleet'){
        // Keep the minimal join fields only, no coordinates, contacts or maintenance details.
        fleet=data?.ok&&Array.isArray(data.vehicles)?{token,date:data.date,ok:true,serverTime:data.serverTime,
          vehicles:data.vehicles.map(v=>({id:v.id,assignments:(v.assignments||[]).map(a=>({
            id:a.id,driverId:a.driverId,route:a.route,shift:a.shift,sequence:a.sequence,
            run:a.run?{trip:a.run.trip,running:a.run.running,arrival:!!a.run.arrival}:null
          }))}))}:null;
      }
    }
    function render(){
      const p=snapshot;
      if(!p||!matches(session(),p)||!session().roster)return close();
      const elapsed=Date.now()-p.received, now=p.at+elapsed, date=day(now);
      if(elapsed<0||elapsed>300000||day(p.at)!==date){
        close();status.textContent='조회 기준이 바뀌었습니다. 기기 상태를 새로고침하세요.';return;
      }
      const ledger=p.work?.date===date&&Array.isArray(p.work.items);
      const work=ledger?p.work.items:fromFleet(fleet?.token===p.token?fleet:null,date,now);
      const all=rows(roster(date),p.devices,work,now,version,build);
      const old=route.value;
      const routes=[...new Set(all.map(a=>a.route).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
      if([...route.options].map(o=>o.value).join('|')!==['',...routes].join('|')){
        route.replaceChildren(new Option('전체 노선',''),...routes.map(r=>new Option(r+'번',r)));
        if(routes.includes(old))route.value=old;
      }
      const q=filter.value.trim().toLowerCase();
      const selected=all.filter(x=>(!route.value||x.route===route.value)&&(!shift.value||x.shift===shift.value)&&
        (!q||(x.name+' '+x.registration).toLowerCase().includes(q)));
      const shown=selected.filter(x=>!selection||x.state===selection);
      const totals=[['','전체'],...Object.entries(labels)];
      for(const [key,title] of totals){
        let button=summary.querySelector('[data-level="'+key+'"]');
        if(!button){
          button=node('button');button.type='button';button.dataset.level=key;
          button.onclick=()=>{selection=key;page=0;render();};
          summary.append(button);
        }
        button.textContent=title+' '+(key?selected.filter(x=>x.state===key).length:selected.length);
        button.setAttribute('aria-pressed',String(key===selection));
      }
      const pages=Math.max(1,Math.ceil(shown.length/6));page=Math.min(page,pages-1);
      status.textContent=date+' 운행일 · '+clock(p.at)+' 조회 · '+(ledger?'원장 대조':work.length?
        '최근 차량·정비 자료 기준 · 기록 방식 미확인':'운행자료 미연결 · 기기 보고만 표시');
      tools.hidden=false;list.replaceChildren();
      if(!shown.length)list.append(node('p','조건에 맞는 기사가 없습니다.','hint'));
      for(const x of shown.slice(page*6,page*6+6)){
        const item=node('article',null,'rd-card');item.dataset.level=x.state;
        const h=node('div',null,'rd-head');
        h.append(node('strong',x.name),node('span',x.registration),node('b',labels[x.state]));
        item.append(h,node('strong',x.message,'rd-message'),node('div',x.work),node('div',x.status+(x.version?' · '+x.version:'')));
        if(x.device)item.append(node('div',x.device));
        list.append(item);
      }
      byId('readyPages').hidden=pages===1;
      byId('readyPage').textContent=(page+1)+' / '+pages+'쪽';
      byId('readyPrev').disabled=page===0;byId('readyNext').disabled=page+1===pages;
    }
    async function load(){
      const s=session();
      if(!matches(s,s)||!s.roster){close(true);return;}
      const ids=[...new Set(roster().filter(a=>a.driverId&&!['퇴직','퇴사','삭제'].includes(a.status)).map(a=>String(a.driverId)))];
      if(!ids.length){close();status.textContent='기사 목록을 불러온 뒤 새로고침하세요.';return;}
      close();const seq=generation;refresh.disabled=true;
      const valid=()=>seq===generation&&matches(session(),s)&&session().roster;
      status.textContent='기사별 상태 조회 중…';
      try{
        const result=await api({action:'managerAccountList',operation:'deviceList',token:s.token,ids,readiness:true});
        if(!valid()){if(seq===generation)close(true);return;}
        if(!result?.ok||!Number.isFinite(result.at)||result.at<=0||!Array.isArray(result.devices))throw Error();
        snapshot={id:s.id,token:s.token,devices:result.devices,work:result.readiness,at:result.at,received:Date.now()};
        render();
        if(!snapshot)return;
        tick=setInterval(()=>{if(!valid())return close(true);if(!document.hidden||Date.now()-snapshot.received>300000)render();},15000);
      }catch(e){
        if(valid()){close();status.textContent='기기 상태 조회 실패 · 연결과 로그인 상태를 확인하세요.';}
      }finally{if(valid())refresh.disabled=false;}
    }
    filter.oninput=route.onchange=shift.onchange=()=>{page=0;render();};
    byId('readyPrev').onclick=()=>{page--;render();};
    byId('readyNext').onclick=()=>{page++;render();};
    refresh.onclick=load;
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&snapshot)render();});
    return {load,close,capture};
  }
  root.Bus70Readiness={assess,rows,init,fromFleet};
})(typeof window==='undefined'?module.exports:window);
