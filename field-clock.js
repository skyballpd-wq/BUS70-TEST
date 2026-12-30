// The service validates timestamps, permissions, totals and event order.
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
  const kstStamp=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,19).replace('T',' ');
  const statuses={pending:'검토 대기',approved:'승인',rejected:'반려'};
  const sources={corrected:'정정',linked:'운행일지 연동',offline:'통신 복구'};
  const hasConnection=()=>global.navigator?.onLine!==false;
  const pendingText=e=>actions[e.payload.event]+(e.payload.finish?'·퇴근':'')+
    (known(reasons,e.payload.reason)?' · '+reasons[e.payload.reason]:'');
  function getQueue(draft,ctx) {
    const lib=global.BusFieldQueue,key=ctx.data.clockKey;
    if(!lib||!key||!ctx.id)return null;
    if(!draft.queue||draft.queue.owner!==key){
      const q=draft.queue={owner:key,items:[],archived:[],others:[],loading:true};
      lib.open(key,ctx.data).then(box=>Object.assign(q,box)).catch(()=>{q.unavailable=true;})
        .finally(()=>{q.loading=false;if(ctx.active()&&draft.queue===q)ctx.redraw();});
    }
    return draft.queue;
  }
  // Only a live, authorized clock panel may send. Reuse the original nonce if
  // a response was lost. A rejected packet never advances the local chain.
  async function flush(q,ctx,first) {
    if(q.running||!ctx.active()||ctx.busy?.()||!hasConnection())return;
    q.running=true;
    try{
      while(q.items.length&&ctx.active()&&!ctx.busy?.()&&hasConnection()){
        const row=q.items[0];
        const live=row===first;
        const payload=live?row.payload:{...row.payload,offlineAt:row.at,clockKey:q.owner};
        const ok=await ctx.send('record',payload,row.id);
        if(!ok){
          if(!ctx.active()||ctx.network?.()){
            q.retryAt=Date.now()+15000;
            break;
          }
          // The service explicitly rejected a fresh action (e.g. cleaning
          // incomplete). Never replay that action after its prerequisites change.
          if(!live){q.blocked=true;break;}
        }
        if(!row.volatile)q.remove(row.id);
        q.items.shift();
        if(!ok)break;
        q.blocked=false;
      }
    }catch{q.blocked=true;}
    finally{q.running=false;if(ctx.active())ctx.redraw();}
  }
  function wake(q,ctx){
    if(!q?.items.length||q.running||q.blocked||q.wake||!hasConnection())return;
    q.wake=global.setTimeout(()=>{
      q.wake=null;
      if(ctx.active()&&ctx.drafts.clock.queue===q)flush(q,ctx);
    },Math.max(80,(q.retryAt||0)-Date.now()));
  }
  async function capture(q,ctx,payload){
    if(!q)return ctx.send('record',payload);
    if(q.loading||q.running||q.saving||q.blocked||ctx.busy?.())return;
    q.saving=true;
    const row={id:ctx.id(),at:kstStamp(),payload};
    try{await q.save(row);}catch{row.volatile=true;q.unavailable=true;}
    q.saving=false;
    const first=!q.items.length;
    q.items.push(row);
    if(!ctx.active()||ctx.drafts.clock.queue!==q)return;
    if(hasConnection()&&first)await flush(q,ctx,row);
    else ctx.redraw();
  }
  function render(root,ctx){
    const {role,data}=ctx;
    const driver=role==='driver', supervisor=role==='manager'||role==='master';
    if(!driver&&!supervisor){root.innerHTML='<p>근무 기록을 조회할 수 없습니다.</p>';return;}
    const draft=ctx.drafts.clock||(ctx.drafts.clock={open:new Set()});
    const today=kstDate();
    const edits=draft.edits||(draft.edits=Object.create(null));
    const edit=k=>edits[k]||(edits[k]={});
    const queue=driver&&data.clock?getQueue(draft,ctx):null;
    if(queue)data.clock.retryQueue=queue.items.length>0;
    const combined=!!data.clockKey;
    const help=(list=[])=>list.filter(Boolean).map(line=>'<div role="status" class="bc-notice">'+esc(line)+'</div>').join('');
    const focus=global.document?.activeElement;
    const restore=focus?.dataset?.bcFocus ? [focus.dataset.bcFocus,focus.selectionStart,focus.selectionEnd]:null;
    function queueInfo(q){
      if(!q)return '';
      if(q.loading)return '<p>이 기기의 전송 대기 기록을 확인합니다.</p>';
      const notes=(q.archived.length?details('archive','이 기기에 보관한 미전송 기록 '+q.archived.length+'건',
        '<p>서버 집계에 포함되지 않습니다. 확인이 필요하면 소장과 대조하세요.</p><ol>'+
        q.archived.map(e=>'<li>'+pendingText(e)+' '+time(e.at)+'</li>').join('')+'</ol>'):'')+help([q.unreadable&&'열 수 없는 임시 기록이 있습니다. 이 기기의 데이터를 지우지 말고 담당자에게 알려 주세요.',
        q.unavailable&&'이 기기는 암호화 임시 저장을 사용할 수 없습니다. 서버 확인 전까지 이 창을 닫지 마세요.',
        q.others.length&&'다른 배차일의 전송 대기가 있습니다. 해당 근무 기록을 열어 주세요. '+q.others.join(', ')]);
      if(!q.items.length)return notes;
      return notes+'<div class="bc-sync" role="status"><b>전송 대기 '+q.items.length+'건</b>'+
        '<ol>'+q.items.map(e=>'<li>'+pendingText(e)+' '+time(e.at)+(e.volatile?' · 창을 닫으면 사라짐':'')+'</li>').join('')+'</ol>'+
        (q.blocked?'서버 확인이 필요합니다. 기록 순서와 배차일을 대조한 뒤 재전송하세요.':
        q.running?'저장 확인 중…':'연결 복구 시 이 화면에서 차례로 전송합니다. 창을 닫으면 같은 계정으로 이 배차일을 다시 여세요.')+
        '<p>아래 집계에는 서버가 확인한 기록만 포함됩니다.</p>'+
        (q.running?'':'<button type="button" data-bc-retry>재전송</button>')+
        (q.blocked&&!q.running&&q.items.every(e=>!e.volatile)?
          '<button type="button" data-bc-archive>전송을 멈추고 이 기기에 보관</button>':'')+'</div>';
    }
    function amendments(c){
      const changes=(c.corrections||[]).filter(r=>known(actions,r.event)&&!optional(r.event)&&known(statuses,r.status));
      const review=r=>{
        const k='decide-'+r.id;
        return '<form class="bc-revise" data-bc-id="'+esc(r.id)+'">'+
        '<label>처리 사유<input data-bc-focus="'+esc(k)+'" maxlength="160" required name="reason" value="'+esc(edit(k).reason)+'"></label>'+
        '<div class="bc-buttons"><button type="submit" value="approve">승인</button><button type="submit" value="reject">반려</button></div></form>';
      };
      return changes.length?'<h3>정정 이력</h3>'+changes.map(r=>
        '<div class="bc-revise"><b>'+actions[r.event]+' · '+statuses[r.status]+'</b>'+
        '<p>'+time(r.from)+' → '+time(r.to)+'</p><p>신청　'+time(r.at)+' · '+esc(r.reason)+'</p>'+
        (r.decidedAt?'<p>처리　'+time(r.decidedAt)+' · '+esc(r.decisionReason)+'</p>':'')+
        (supervisor&&r.status==='pending'&&r.id?review(r):'')+'</div>').join(''):'';
    }
    function requestForm(c){
      const possible=events(c).filter(e=>e.token&&!optional(e.event)&&
        !(c.corrections||[]).some(r=>r.status==='pending'&&r.event===e.event&&r.from===e.at));
      if(!driver||!possible.length||queue?.items.length)return '';
      const d=edit('correct');
      if(!possible.some(e=>e.token===d.token)){d.token='';d.to='';}
      return details('correct','기록 시각 정정 신청','<form class="bc-revise" data-bc-id="">'+
        '<p>원본과 처리 이력을 보관합니다. 소장 검토 후 승인되면 근무 집계에 반영됩니다.</p>'+
        '<label>정정할 기록<select required name="token"><option value="">기록 선택</option>'+
        possible.map(e=>'<option value="'+esc(e.token)+'" '+(e.token===d.token?'selected':'')+'>'+actions[e.event]+' · '+esc(e.at)+'</option>').join('')+
        '</select></label><label>변경 시각 · 한국 시각<input name="to" data-bc-focus="correct-time" type="datetime-local" step="1" required value="'+esc(d.to)+'"></label>'+
        '<label>신청 사유<input name="reason" data-bc-focus="correct" maxlength="160" required value="'+esc(d.reason)+'" placeholder="개인정보를 제외하고 입력하세요"></label>'+
        '<button type="submit">정정 신청</button></form>');
    }
    const events=c=>(c.events||[]).filter(e=>known(actions,e.event)&&(driver||!optional(e.event)));
    function history(c){
      const list=events(c);
      const runs=c.runs||[];
      return '<h3>기록 순서</h3><ol>'+list.map(e=>
        '<li><b>'+actions[e.event]+(e.event==='END'&&known(reasons,e.reason)?' · '+reasons[e.reason]:'')+(known(sources,e.source)?' · '+sources[e.source]:'')+'</b>'+time(e.at)+'</li>'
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
        (Number.isFinite(c.gapSeconds)?'<p>이전 업무 종료 후 간격　<b>'+seconds(c.gapSeconds)+'</b>'+
          (events(c).some(e=>e.event==='START')?' · 이번 업무 시작 기준':' · 현재 기준')+'</p>':'')+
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
    const position=valid&&queue?.items.length?global.BusFieldQueue.project(c,queue.items):c;
    const allowed=valid&&!queue?.blocked&&!queue?.running&&!queue?.loading?
      Object.keys(actions).filter(k=>position.allowed.includes(k)):[];
    if(c?.linkMessage)draft.linkMessage=c.linkMessage;
    function controls(){
      if(queue?.loading||queue?.running||queue?.blocked||position?.conflict)return '';
      if(!allowed.length)return '<p>이 배차일에는 현재 추가할 수 있는 기록이 없습니다.</p>';
      if(draft.version!==position.version){draft.reason='';draft.version=position.version;}
      const btn=k=>'<button type="button" value="'+k+'">'+(combined&&k==='END'?'업무 종료·퇴근':actions[k])+(optional(k)?' (선택)':'')+'</button>';
      const finish=allowed.includes('END')?
        '<div class="bc-end"><label>차량 처리 상태<select data-bc-reason><option value="">직접 선택하세요</option>'+
        Object.keys(reasons).map(k=>'<option value="'+k+'" '+(draft.reason===k?'selected':'')+'>'+reasons[k]+'</option>').join('')+
        '</select></label>'+btn('END')+'</div><p>'+
        (combined?'차량 정리와 보고를 마치고 퇴근할 때 한 번만 누르세요. 연동 가능한 막탕의 퇴근도 함께 처리합니다.':'차량 정리와 보고를 마친 뒤 업무를 종료하세요. 퇴근은 별도로 기록합니다.')+'</p>':'';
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
      body=help(c.warnings)+help([draft.linkMessage])+queueInfo(queue)+'<div class="bc-card"><div class="bc-state">'+status(c)+'</div>'+controls()+'</div>'+
        (allowed.length?'<p>정차 중에만 입력하세요. 통신이 끊기면 기기의 한국 시각을 사용합니다. 7일 이내에 전송하세요.</p>':'')+
        summary(c)+hint+history(c)+requestForm(c)+amendments(c);
    }else if(supervisor&&Array.isArray(data.team)){
      body='<h3>기사별 근무 기록 · '+data.team.length+'명</h3>'+hint+
        (data.team.map((row,i)=>{
          const clock=row.clock, n=(clock.corrections||[]).filter(r=>r.status==='pending').length;
          return details('team-'+i,esc(row.name)+(n?' · 정정 대기 '+n+'건':'')+
            (clock.warnings?.length?' · 확인 필요':'')+'<span class="bc-state">'+status(clock)+'</span>',
            help(clock.warnings)+amendments(clock)+summary(clock)+history(clock));
        }).join('')||'<p>표시할 근무 기록이 없습니다.</p>');
    }else body='<p>근무 기록을 불러오지 못했습니다. 새로고침해 주세요.</p>';
    root.innerHTML='<div class="bf-clock">'+intro+body+'</div>';
    const panel=root.querySelector('.bf-clock');
    const current=()=>ctx.active()&&root.contains(panel);
    for(const el of panel.querySelectorAll('details'))el.ontoggle=()=>{
      if(!current())return;
      const key=el.dataset.bc;
      if(el.open)draft.open.add(key);else draft.open.delete(key);
    };
    for(const form of panel.querySelectorAll('form')){
      const id=form.dataset.bcId, k=id?'decide-'+id:'correct', d=edit(k);
      const field=name=>form.elements.namedItem(name);
      form.oninput=e=>{if(current()&&['token','reason','to'].includes(e.target.name))d[e.target.name]=e.target.value;};
      if(!id)field('token').onchange=()=>{
        d.token=field('token').value;
        const event=events(c).find(e=>e.token===d.token);
        field('to').value=d.to=event?event.at.replace(' ','T'):'';
      };
      form.onsubmit=async ev=>{
        ev.preventDefault();
        if(!current()||ctx.busy?.()||d.submitting)return;
        const reason=field('reason').value.trim();
        if(!reason||reason.length>160)return ctx.notify('사유를 160자 이내로 입력해 주세요.');
        let op,body,label;
        if(id){
          const choice=ev.submitter?.value;
          if(!supervisor||!['approve','reject'].includes(choice))return ctx.notify('승인 또는 반려를 선택하세요.');
          op='decide';body={id,reason,approve:choice==='approve'};
          label=body.approve?'정정을 승인':'정정을 반려';
        }else{
          const token=field('token').value, stamp=field('to').value.replace('T',' ');
          if(!driver||!events(c).some(e=>e.token===token&&!optional(e.event))||!stamp)return;
          op='correct';body={token,reason,to:stamp.length===16?stamp+':00':stamp};
          label=body.to+'으로 정정을 신청';
        }
        const subject=id?data.team?.find(row=>(row.clock?.corrections||[]).some(e=>e.id===id))?.name:'';
        if(!global.confirm('배차일 '+data.date+(subject?' · '+subject:'')+' · '+label+'할까요?'))return;
        d.submitting=true;
        try{if(await ctx.send(op,body)){delete edits[k];draft.open.delete(k);if(ctx.active())ctx.redraw();}}
        finally{d.submitting=false;}
      };
    }
    if(restore){
      const el=Array.from(panel.querySelectorAll('[data-bc-focus]')).find(el=>el.dataset.bcFocus===restore[0]);
      if(el){el.focus({preventScroll:true});if(restore[1]!=null)el.setSelectionRange(restore[1],restore[2]);}
    }
    if(!valid)return;
    if(queue?.items.length){
      const retry=panel.querySelector('[data-bc-retry]');
      if(retry)retry.onclick=()=>{
        if(!current()||queue.running)return;
        if(!hasConnection())return ctx.notify('연결이 복구되면 다시 전송할 수 있습니다.');
        queue.blocked=false;flush(queue,ctx);
      };
      const archive=queue.blocked&&panel.querySelector('[data-bc-archive]');
      if(archive)archive.onclick=async()=>{
        if(!current()||queue.running||ctx.busy?.()||queue.items.some(e=>e.volatile))return;
        if(!global.confirm('배차일 '+data.date+' · 전송 대기 '+queue.items.length+'건을 모두 이 기기에 암호화해 보관할까요?\n자동 전송이 중단됩니다. 서버 기록은 바뀌지 않습니다.'))return;
        queue.running=true;
        try{
          while(queue.items.length&&ctx.active()){
            const entry=queue.items[0];
            await queue.archive(entry);
            queue.archived.push(queue.items.shift());
          }
          queue.blocked=queue.items.length>0;
        }catch{ctx.notify('보관하지 못한 기록은 전송 대기로 유지했습니다. 저장 공간을 확인하세요.');}
        finally{queue.running=false;if(ctx.active())ctx.redraw();}
      };
      wake(queue,ctx);
    }
    const select=panel.querySelector('[data-bc-reason]');
    if(select)select.onchange=()=>{if(current())draft.reason=select.value;};
    let busy=false;
    for(const button of panel.querySelectorAll('button')){
      if(!button.value||button.type==='submit')continue;
      button.onclick=async()=>{
        const event=button.value;
        if(!current()||busy||!allowed.includes(event))return;
        const reason=event==='END'?select?.value:'';
        if(event==='END'&&!known(reasons,reason))return ctx.notify('차량 처리 상태를 선택하세요.');
        if(data.date!==kstDate()||event==='END'||event==='OUT'){
          const label=(combined&&event==='END'?'업무 종료·퇴근':actions[event])+(reason?' · '+reasons[reason]:'');
          if(!global.confirm('배차일 '+data.date+' · '+data.route+'번 '+data.shift+'조\n'+label+' 시각을 지금 기록할까요?'))return;
        }
        busy=true;
        const payload={event,reason,version:position.version};
        if(combined&&event==='END')payload.finish=true;
        try{await capture(queue,ctx,payload);}
        finally{busy=false;}
      };
    }
  }
  global.BusFieldClock={render};
})(window);
