'use strict';
// Manual sharing and authenticated bot delivery deliberately have separate receipts.
(function(root, create){
  if(typeof module==='object' && module.exports) module.exports=create;
  else root.Bus70DispatchShare=create;
})(globalThis, function create({el,read,api,copy}){
  const pick=el('dispatchOptIn'), send=el('dispatchSend'), feedback=el('dispatchFeedback'),
    status=el('dispatchBotState'), check=el('dispatchInspect'), manual=el('managerCopy'),
    option=el('dispatchBotBox'), label=el('dispatchTarget');
  const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
  const message={
    unbound:'봇이 연결되지 않은 노선입니다. 아래 수동 공유 방법을 이용하세요.',
    sent:'카카오 발송 성공 1건 · 수신자의 읽음 여부는 확인할 수 없습니다. 같은 배차표는 다시 보내지 않습니다.',
    failed:'발송 실패 · 봇 초대와 알림 수신 설정을 확인하세요. 자동으로 다시 보내지 않습니다.',
    pending:'이미 전송을 요청했습니다. 결과를 다시 조회하세요.',
    unknown:'발송 결과를 확인할 수 없습니다. 다시 보내기 전에 단톡방을 확인하세요.'
  };
  let serial=0, ready=null, source=null;
  function snapshot(){
    const d=read();
    if(!d||!d.verified||!['MANAGER','MASTER'].includes(d.role)||!d.token||!d.blob||
       !d.valid||!d.data||d.data.mode==='SUMMARY'||d.route!==String(d.data.route)||
       !/^\d{1,5}$/.test(d.route)||!/^\d{4}-\d\d-\d\d$/.test(d.date)||d.data.date!==d.date||
       !['A','B'].includes(d.shift)||d.data.operatingShift!==d.shift)return null;
    const names=new Map((d.data.drivers||[]).map(v=>[v.id,v.name]));
    const fleet=new Map((d.data.vehicles||[]).map(v=>[v.id,String(v.last3||v.no||'').slice(-3)]));
    const rows=d.assignments.slice().sort((a,b)=>a.sequence-b.sequence).map(a=>{
      const dep=d.data.departures?.[a.sequence]||{};
      return {sequence:a.sequence,time:dep.time,place:dep.place,driver:names.get(a.driverId),vehicle:fleet.get(a.vehicleId)};
    });
    if(!rows.length||rows.length>80||rows.some(r=>!r.driver||!r.time||!r.place||!/^\d{3}$/.test(r.vehicle||'')))return null;
    return {token:d.token,role:d.role,blob:d.blob,route:d.route,shift:d.shift,date:d.date,rows};
  }
  function matches(s){
    const c=snapshot();
    return s&&c&&s.token===c.token&&s.role===c.role&&s.blob===c.blob&&c.route===s.route&&
      c.shift===s.shift&&c.date===s.date&&JSON.stringify(c.rows)===JSON.stringify(s.rows);
  }
  function disarm(){
    ready=null;pick.checked=false;pick.disabled=true;send.disabled=true;send.hidden=true;
    label.textContent='이 배차표만 단톡방에 자동 전송';pick.parentElement.hidden=true;
  }
  function reset(show=false){
    serial++; disarm();source=show?snapshot():null;
    feedback.textContent='';status.textContent='';check.disabled=false;option.hidden=!source;
    manual.disabled=!show;
    if(source){
      check.textContent=source.route+'번 단톡방 확인';
      status.textContent=source.date+' · '+source.shift+'조 · '+source.rows.length+'대. 연결 확인만으로 발송되지 않습니다.';
    }else if(show)feedback.textContent='권한과 근무조를 확인한 뒤 확정된 노선 한 곳의 이미지를 생성하면 자동 전송을 선택할 수 있습니다.';
  }
  function stale(){
    reset();feedback.textContent='배차 또는 로그인 정보가 변경됐습니다. 이미지를 다시 생성하세요.';
  }
  async function request(sending){
    if(check.disabled || (sending&&(!ready||!pick.checked||send.disabled)))return;
    if(!matches(source))return stale();
    const seq=++serial,s=source,r=ready;
    const {route,date,shift,rows,token}=s;
    disarm();check.disabled=true;feedback.textContent='';
    status.textContent=sending?'확정 배차를 다시 대조하고 전송 중입니다.':'노선과 단톡방 연결을 확인 중입니다.';
    const body={action:'managerDispatchBootstrap',operation:sending?'dispatchBotSend':'dispatchBotStatus',token,route,date,shift,rows};
    if(sending){body.revision=r.revision;body.roomVersion=r.roomVersion;}
    let result;
    try{result=await api(body,45000);}catch(_){ /* uncertain send must not be retried */ }
    if(seq!==serial)return;
    if(!matches(s))return stale();
    check.disabled=false;check.textContent=route+'번 전송 상태 조회';
    const fallback=sending?message.unknown:'봇 연결을 확인할 수 없습니다. 수동 공유를 사용하세요.';
    feedback.textContent='';
    if(!result||result.ok!==true){
      status.textContent=(result?.ok===false&&result.message&&!result.error)?result.message:fallback;return;
    }
    if(result.state==='unbound'){status.textContent=message.unbound;return;}
    if(!hex(result.revision)||!hex(result.roomVersion)||typeof result.roomLabel!=='string'||!result.roomLabel.trim()||
       (sending&&(r.revision!==result.revision||r.roomVersion!==result.roomVersion||r.roomLabel!==result.roomLabel))){
      status.textContent=fallback;return;
    }
    const title=date+' · '+shift+'조 · '+route+'번 · '+result.roomLabel;
    if(!sending&&result.state==='ready'){
      ready=result;status.textContent=title+' · '+rows.length+'대';
      label.textContent='기사명·차량 끝 3자리와 출발 정보를 이 방에 보내겠습니다.';
      pick.parentElement.hidden=false;pick.disabled=false;send.hidden=false;
      send.textContent=route+'번 단톡방에 배차 이미지 1장 보내기';
    }else{
      status.textContent=title+' · '+(Object.hasOwn(message,result.state)?message[result.state]:fallback);
    }
  }
  pick.onchange=()=>{send.disabled=!(ready&&pick.checked&&matches(source));};
  check.onclick=()=>request(false);send.onclick=()=>request(true);
  manual.onclick=async()=>{
    const v=read(),seq=serial;
    if(!v.verified||!['MANAGER','MASTER'].includes(v.role)||!v.valid||!v.blob||!v.token)return stale();
    try{
      await copy(v.blob);
      if(seq!==serial)return;
      feedback.textContent='이미지 복사 완료 · 카카오톡으로 보내지 않았습니다. '+v.route+'번 단톡방에서 Ctrl+V로 붙여넣고 전송하세요. 이미 보낸 이미지는 다시 전송하지 마세요.';
    }catch(_){if(seq===serial)feedback.textContent='이미지를 복사하지 못했습니다. PNG를 내려받아 해당 단톡방에 첨부하세요.';}
  };
  reset();return {reset,show:()=>reset(true)};
});
