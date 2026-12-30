/* Read-only view for the single, server-selected driver's row. Never persist this feed. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BusFieldSources=api;
})(globalThis,function(){
  'use strict';
  function minute(v){
    const m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(v);
    if(!m)return -1;
    const n=+m[1]*60+ +m[2];return n<210?n+1440:n;
  }
  function valid(d,id,date){
    const b=d?.dispatch,v=d?.vehicle,l=d?.leaveContext;
    if(!id||id!==d?.driverId||!d.ok||d.type!=='WORK'||d.date!==date||!d.readOnly||
        d.personalShared!==true||d.scheduleSource!=='DRIVER_SHARED'||!(d.sharedVersion>0)||
        !['matched','shared'].includes(d.verificationStatus)||!b||!v||b.id||b.dispatchId||v.id||b.vehicleId||v.vehicleId||
        b.date!==date||!d.route||b.route!==d.route||v.route!==d.route||!['A','B'].includes(b.shift)||
        !Number.isSafeInteger(b.seq)||b.seq<1||!/^\d{4}$/.test(v.no)||b.vehicleNo!==v.no||
        !l?.available||l.date!==date||l.shift!==b.shift||l.personalLeave||l.groupStatus==='REST'||l.dispatchConflict||
        (l.operatingShift&&l.operatingShift!==b.shift)||!Array.isArray(d.trips)||!d.trips.length)return false;
    let prev=0,last=-1;
    for(const t of d.trips){
      if(!t||t.sequence!==b.seq||!Number.isSafeInteger(t.trip)||t.trip<1||(prev&&t.trip!==prev+1))return false;
      const a=minute(t.startTime),r=minute(t.turnTime),e=minute(t.endTime);
      if(a<0||a<last||r<=a||e<=r)return false;
      last=e;prev=t.trip;
    }
    return true;
  }
  function station(bus,now){
    const age=now-bus?.fetchedAt;
    if(bus?.available!==true||bus.source!=='GBIS'||!Number.isFinite(bus.fetchedAt)||age<0||age>90000||
       !Number.isSafeInteger(bus.stationSeq)||bus.stationSeq<1||!bus.stationId)return '경기버스정보 · 현재 위치 미확인';
    const grade=Number.isInteger(bus.crowded)&&bus.crowded>0&&bus.crowded<=4?['','여유','보통','혼잡','매우혼잡'][bus.crowded]:'혼잡도 미수신';
    return '경기버스정보 · '+(bus.stationName||'정류소 '+bus.stationId)+' ('+bus.stationSeq+'번째) · '+Math.floor(age/1000)+'초 전 조회 · '+grade;
  }
  function policy(d){
    const role={driver:'기사 · 본인 기록과 소속 노선 공유표',manager:'소장 · 담당 영업소 배차 대조와 협조 요청',
      center:'정비 · 담당 차량 점검 접수와 조치',master:'마스터 · 승인과 운영 현황'}[d?.role];
    if(!role)return '';
    const p=d.plan;
    const source=p?(p.officialIncomplete||p.status==='conflict'?'일정 대조 필요':p.ledger?'확정 원장':p.status==='matched'?'소장·기사 일치':
      p.status==='shared'?'기사 공유표':p.status==='official'?'소장 입력':'등록 전'):'';
    return role+(source?' / 일정 출처 · '+source:'');
  }
  function update(doc,d,today,now=Date.now()){
    const node=doc.getElementById('bfOwnStation');
    if(!node)return;
    node.textContent=today===d.date?station(d.personalBus,now):'선택 날짜의 계획 · 실시간 조회는 오늘만 가능합니다.';
    const kst=new Date(now+9*3600000).toISOString().slice(11,16);
    const current=minute(kst);
    let picked=false;
    node.closest('section').querySelectorAll('tr[data-end]').forEach(row=>{
      const next=!picked&&today===d.date&&current<=Number(row.dataset.end);
      row.classList.toggle('bf-next',next);if(next)picked=true;
    });
  }
  function display(value){return (minute(value)>=1440?'익일 ':'')+value;}
  function render(parent,d,today,actions){
    const doc=parent.ownerDocument;
    function add(host,tag,text){
      const n=doc.createElement(tag);if(text)n.textContent=text;host.append(n);return n;
    }
    const box=add(parent,'section');box.className='bf-own';
    const b=d.dispatch;
    add(box,'small','기사 공유 · 본인 안내용　/　'+(d.verificationStatus==='matched'?'소장 일치':'소장 대조 전')+' · '+d.sharedVersion+'판');
    add(box,'h3',d.route+'번 '+b.shift+'조　'+b.seq+'순　'+b.vehicleNo+'호');
    add(box,'p',d.date+'　예정 시각 · 실제 운행기록과 별도');
    add(box,'p').id='bfOwnStation';
    const table=add(box,'table'),head=add(add(table,'thead'),'tr');
    for(const k of ['탕','출발','회차','도착','음성'])add(head,'th',k).scope='col';
    const body=add(table,'tbody');
    const say=t=>(minute(t)>=1440?'다음 날 ':'')+Number(t.split(':')[0])+'시 '+Number(t.split(':')[1])+'분';
    for(const t of d.trips){
      const row=add(body,'tr');row.dataset.end=minute(t.endTime);
      add(row,'th',String(t.trip)).scope='row';
      for(const t0 of [t.startTime,t.turnTime,t.endTime])add(row,'td',display(t0));
      const hear=add(add(row,'td'),'button','듣기');hear.type='button';hear.setAttribute('aria-label',t.trip+'탕 예정 시각 듣기');
      hear.onclick=()=>actions.read(d.date+' 기사 공유 일정. '+t.trip+'탕 출발 '+say(t.startTime)+', 회차 '+say(t.turnTime)+', 도착 '+say(t.endTime)+' 예정입니다.');
    }
    add(box,'p','화면을 열어 둔 동안 오늘의 설정된 알림만 울립니다. 배차 확인·GPS 전송·운행일지 자동 기록은 확정 배차에서 가능합니다.');
    const group=add(box,'div');
    for(const [name,fn] of [['다시 조회',actions.retry],['알림 설정',actions.settings]]){
      const btn=add(group,'button',name);btn.type='button';btn.onclick=fn;
    }
    update(doc,d,today);
  }
  return {valid,station,policy,render,update};
});
