// The service owns timestamps, permissions, totals and the order of events.
// A dispatch date can differ from the calendar date of any entry.
(function(global){
  'use strict';
  const actions={IN:'출근 확인',TO_WORK:'출근길 출발',START:'업무 시작',DRIVE:'운행 시작',STOP:'운행 종료',
    REST:'휴식 시작',RESUME:'업무 복귀',END:'업무 종료',OUT:'퇴근 확인',HOME:'귀가 완료'};
  const reasons={CHARGED:'충전 연결 완료',NO_CHARGE:'충전 불필요',MAINTENANCE:'정비 입고'};
  const optional=k=>k==='TO_WORK'||k==='HOME';
  const known=(map,k)=>Object.prototype.hasOwnProperty.call(map,k);
  const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const seconds=n=>Number.isFinite(n)&&n>=0?
    [Math.floor(n/3600),Math.floor(n/60)%60,Math.floor(n)%60].map(v=>String(v).padStart(2,'0')).join(':'):'—';
  const time=v=>v?'<time>'+esc(v)+'</time>':'미기록';
  const kstDate=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  function render(root,ctx){
    const {role,data}=ctx;
    const driver=role==='driver', supervisor=role==='manager'||role==='master';
    if(!driver&&!supervisor){root.innerHTML='<p>근무 기록을 조회할 수 없습니다.</p>';return;}
    const draft=ctx.drafts.clock||(ctx.drafts.clock={open:new Set()});
    const today=kstDate();
    const events=c=>(c.events||[]).filter(e=>known(actions,e.event)&&(driver||!optional(e.event)));
    function history(c){
      const list=events(c);
      const runs=c.runs||[];
      return '<h3>기록 순서</h3><ol>'+list.map(e=>
        '<li><b>'+actions[e.event]+(e.event==='END'&&known(reasons,e.reason)?' · '+reasons[e.reason]:'')+'</b>'+time(e.at)+'</li>'
      ).join('')+'</ol>'+(!list.length?'<p>이 배차일에 입력된 근무 기록이 없습니다.</p>':'')+
        (runs.length?'<h3>운행일지의 실제 발차와 도착</h3><ol>'+runs.map(r=>
          '<li><b>'+esc(r.seq)+'순 '+esc(r.trip)+'탕</b><span>'+time(r.start)+' → '+time(r.end)+'</span></li>'
        ).join('')+'</ol>':'');
    }
    function summary(c){
      const s=c.summary||{};
      const metric=(key,title)=>'<div><dt>'+title+'</dt><dd>'+seconds(s[key])+'</dd></div>';
      return '<dl class="bc-stats">'+metric('work','근로 참고')+metric('drive','운행')+metric('rest','휴식')+
        metric('night','야간 근로 참고')+metric('presence','출근부터 퇴근까지')+
        (driver?metric('commuteIn','출근길 · 선택')+metric('commuteOut','퇴근길 · 선택'):'')+'</dl>'+
        (c.previousEnd?'<p>이전 업무 종료　'+time(c.previousEnd)+'</p>':'');
    }
    function status(c){
      const list=events(c);
      const e=list[list.length-1];
      return e?'<strong>'+actions[e.event]+'</strong> '+time(e.at):'<strong>입력 전</strong>';
    }
    function details(key,title,content){
      return '<details data-bc="'+key+'" '+(draft.open.has(key)?'open':'')+'><summary>'+title+'</summary>'+content+'</details>';
    }
    const c=data.clock;
    const valid=driver&&c&&Number.isSafeInteger(c.version)&&c.version>=0&&Array.isArray(c.allowed);
    const allowed=valid?Object.keys(actions).filter(k=>c.allowed.includes(k)):[];
    function controls(){
      if(!allowed.length)return '<p>이 배차일에는 현재 추가할 수 있는 기록이 없습니다.</p>';
      if(draft.version!==c.version){draft.reason='';draft.version=c.version;}
      const btn=k=>'<button type="button" value="'+k+'">'+actions[k]+(optional(k)?' (선택)':'')+'</button>';
      const finish=allowed.includes('END')?
        '<div class="bc-end"><label>차량 처리 상태<select data-bc-reason><option value="">직접 선택하세요</option>'+
        Object.keys(reasons).map(k=>'<option value="'+k+'" '+(draft.reason===k?'selected':'')+'>'+reasons[k]+'</option>').join('')+
        '</select></label>'+btn('END')+'</div><p>차량 정리와 보고를 마친 뒤 업무를 종료하세요. 퇴근은 별도로 기록합니다.</p>':'';
      const note=allowed.includes('REST')?'자유롭게 쉴 수 있을 때 휴식을 시작하고, 업무를 다시 맡을 때 복귀하세요.':
        allowed.includes('START')?'차량 점검 등 첫 업무를 시작할 때 눌러 주세요.':
        allowed.some(optional)?'통근 기록은 선택 사항입니다. 이 화면은 이동 경로를 수집하지 않습니다.':'';
      return '<div class="bc-buttons">'+allowed.filter(k=>k!=='END').map(btn).join('')+'</div>'+
        (note?'<p>'+note+'</p>':'')+finish;
    }
    const intro='<div class="bc-head"><b>배차일 '+esc(data.date)+'</b><span>한국 시각 · 24시간제</span></div>'+
      (data.date!==today?'<div class="bc-date" role="status">오늘은 '+today+'입니다. 자정 이후에도 해당 근무의 배차일과 조를 확인하세요.</div>':'');
    const hint='<p>시간은 시·분·초 순입니다. 근로 참고 시간은 기록한 업무 시간에서 휴식을 빼고 운행을 포함합니다. 운행일지의 실제 시각은 별도로 표시합니다.</p>';
    let body='';
    if(driver&&c){
      body='<div class="bc-card"><div class="bc-state">'+status(c)+'</div>'+controls()+'</div>'+
        (allowed.length?'<p>정차 중에만 입력하세요. 서버에 접수된 시각으로 저장합니다.</p>':'')+
        summary(c)+hint+history(c);
    }else if(supervisor&&Array.isArray(data.team)){
      body='<h3>기사별 근무 기록 · '+data.team.length+'명</h3>'+hint+
        (data.team.map((row,i)=>details(i,esc(row.name)+'<span class="bc-state">'+status(row.clock)+'</span>',
          summary(row.clock)+history(row.clock))).join('')||'<p>표시할 근무 기록이 없습니다.</p>');
    }else body='<p>근무 기록을 불러오지 못했습니다. 새로고침해 주세요.</p>';
    root.innerHTML='<div class="bf-clock">'+intro+body+'</div>';
    const panel=root.querySelector('.bf-clock');
    const current=()=>ctx.active()&&root.contains(panel);
    for(const el of panel.querySelectorAll('details'))el.ontoggle=()=>{
      if(!current())return;
      const key=Number(el.dataset.bc);
      if(el.open)draft.open.add(key);else draft.open.delete(key);
    };
    if(!valid)return;
    const select=panel.querySelector('[data-bc-reason]');
    if(select)select.onchange=()=>{if(current())draft.reason=select.value;};
    let busy=false;
    for(const button of panel.querySelectorAll('button'))button.onclick=async()=>{
      const event=button.value;
      if(!current()||busy||!allowed.includes(event))return;
      const reason=event==='END'?select?.value:'';
      if(event==='END'&&!known(reasons,reason))return ctx.notify('차량 처리 상태를 선택하세요.');
      if(data.date!==kstDate()||event==='END'||event==='OUT'){
        const label=actions[event]+(reason?' · '+reasons[reason]:'');
        if(!global.confirm('배차일 '+data.date+' · '+data.route+'번 '+data.shift+'조\n'+label+' 시각을 지금 기록할까요?'))return;
      }
      busy=true;
      try{await ctx.send('record',{event,reason,version:c.version});}
      finally{busy=false;}
    };
  }
  global.BusFieldClock={render};
})(window);
