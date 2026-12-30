// Hosted BUS70 client. No route details, employee data or session in web storage.
(function (global) {
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const labels={driver:'기사',manager:'소장',master:'마스터',center:'정비부'};
  const tabs={inspect:'차량 점검',clock:'근무 기록',plan:'배차 공유',office:'협조·차박',board:'게시판·의견'};
  const categories=['불편 사항','오류 신고','개선 제안','사용 후기'];
  const badge=category=>'[앱 의견 · '+category+'] ';
  const isFeedback=p=>categories.some(c=>String(p.title).startsWith(badge(c)));
  const uid=()=> 'req-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  function board(root,ctx){
    const d=ctx.drafts.feed||(ctx.drafts.feed={text:'',title:'',open:false,reply:new Map(),opened:new Set(),
      feedback:false,opinion:'',subject:'',category:categories[0],only:false});
    const focused=document.activeElement, key=focused?.dataset?.control;
    const sel=key?[focused.selectionStart,focused.selectionEnd]:null;
    const meta=p=>`<div class="bf-meta"><span class="bf-tag">${esc(labels[p.role])}</span><b>${esc(p.name)}${p.mine?' · 나':''}</b><time>${esc(p.at)}</time></div>`;
    const submit=label=>`<div class="bf-actions"><button type="submit">${label}</button></div>`;
    const opinions=ctx.data.posts.filter(isFeedback);
    const topics=(d.only?opinions:ctx.data.posts).map(p=>`<article class="bf-topic">${meta(p)}<h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>
      <details data-id="${esc(p.id)}" ${d.opened.has(p.id)?'open':''}><summary>댓글 ${p.comments.length}개 · 답글 쓰기</summary>
      ${p.comments.map(c=>`<div class="bf-comment">${meta(c)}<p>${esc(c.text)}</p></div>`).join('')}
      <form data-id="${esc(p.id)}"><textarea aria-label="댓글" data-control="${esc(p.id)}" maxlength="700" placeholder="이 글에 의견을 남겨 주세요." required>${esc(d.reply.get(p.id))}</textarea>${submit('댓글 등록')}</form>
      </details></article>`).join('');
    root.innerHTML=`<div class="bf-feed"><div class="bf-info"><strong>직원 게시판</strong> · 승인된 전 직원에게 작성자와 내용이 보입니다. 연락처·사번·배차 명단은 올리지 마세요.</div>
      <details class="bf-feedback" ${d.feedback?'open':''}><summary>앱 사용 의견 쓰기</summary>
      <form data-feedback>
        <label>의견 종류<select data-category>${categories.map(c=>`<option ${d.category===c?'selected':''}>${c}</option>`).join('')}</select></label>
        <input data-control="subject" maxlength="64" placeholder="어느 화면의 문제인가요?" aria-label="의견 제목" value="${esc(d.subject)}" required>
        <textarea data-control="opinion" rows="4" maxlength="2000" aria-label="앱 사용 의견" placeholder="사용한 기능과 겪은 일, 바라는 점을 적어 주세요." required>${esc(d.opinion)}</textarea>
        ${submit('직원 게시판에 의견 등록')}
      </form></details>
      <details class="bf-compose" ${d.open?'open':''}><summary>새 글 쓰기</summary>
      <form><input data-control="title" maxlength="80" placeholder="제목" aria-label="제목" value="${esc(d.title)}" required>
      <textarea data-control="text" rows="4" maxlength="2000" aria-label="본문" placeholder="공유할 내용이나 개선 의견을 남겨 주세요." required>${esc(d.text)}</textarea>${submit('직원 게시판에 등록')}</form></details>
      <div class="bf-filter"><button type="button" data-feed="all" aria-pressed="${!d.only}">전체 글 ${ctx.data.posts.length}</button>
        <button type="button" data-feed="feedback" aria-pressed="${d.only}">앱 의견 ${opinions.length}</button></div>
      ${topics||'<div class="bf-blank">'+(d.only?'아직 등록된 의견이 없습니다.':'아직 게시글이 없습니다.')+'</div>'}</div>`;
    root.querySelectorAll('[data-feed]').forEach(el=>el.onclick=()=>{d.only=el.dataset.feed==='feedback';ctx.redraw();});
    root.querySelector('[data-category]').onchange=e=>{d.category=e.target.value;};
    root.querySelectorAll('details').forEach(el=>el.ontoggle=()=>{
      if(!root.contains(el))return;
      const id=el.dataset.id;
      if(el.classList.contains('bf-feedback'))d.feedback=el.open;
      else if(!id)d.open=el.open;else if(el.open)d.opened.add(id);else d.opened.delete(id);
    });
    root.querySelectorAll('form').forEach(form=>{
      const id=form.dataset.id, feedback=form.hasAttribute('data-feedback');
      const target=form.querySelector('textarea[data-control]');
      if(global.BusFieldVoice&&target){
        const host=document.createElement('div');
        target.after(host);
        global.BusFieldVoice.mount(host,{target,active:()=>ctx.active()&&!ctx.busy()&&root.contains(form)});
      }
      form.oninput=e=>{if(!e.target.dataset.control)return;if(id)d.reply.set(id,e.target.value);else if(e.target.dataset.control)d[e.target.dataset.control]=e.target.value;};
      form.onsubmit=async e=>{
        e.preventDefault();
        const body=id?{post:id,text:d.reply.get(id)}:feedback?{title:badge(d.category)+d.subject.trim(),text:d.opinion}:{title:d.title,text:d.text};
        if(!body.text?.trim()||(!id&&!(feedback?d.subject:d.title).trim()))return ctx.notify('제목과 내용을 확인해 주세요.');
        if(await ctx.send(id?'comment':'post',body)){
          if(id){d.reply.delete(id); d.opened.add(id);}
          else if(feedback){d.subject=d.opinion='';d.feedback=false;d.only=true;}
          else{d.title=d.text=''; d.open=false;d.only=false;}
          if(ctx.active())ctx.redraw();
        }
      };
    });
    if(sel){
      const input=[...root.querySelectorAll('[data-control]')].find(el=>el.dataset.control===key);
      if(input){input.focus({preventScroll:true});input.setSelectionRange(...sel);}
    }
  }
  function create({button,request,serviceDate,preview=false}){
    const panel=document.createElement('dialog');
    panel.id='busField';panel.setAttribute('aria-label','현장 업무');
    panel.innerHTML=`<div class="bf-wrap">
      <div class="bf-top"><div><small>${preview?'가상 자료 · 저장 및 전송 없음':'BUS70　/　현장 업무'}</small><strong data-f="heading">업무 선택</strong></div><button data-f="close" type="button">닫기</button></div>
      <div class="bf-tabs">${Object.entries(tabs).map(([t,k])=>`<button type="button" data-tab="${t}">${k}</button>`).join('')}</div>
      <div class="bf-scope"><label>영업소 · 노선<select data-f="route"></select></label><label><span data-f="dateText">운행일</span><input type="date" data-f="date"></label>
      <label>근무조<select data-f="shift"><option value="A">A조</option><option value="B">B조</option></select></label></div>
      <div class="bf-time"><span data-f="sync" role="status"></span><button type="button" data-f="refresh">새로고침</button></div>
      <details class="bf-source" hidden><summary>내 업무 범위와 자료 출처</summary>
      <p data-f="scopeNote"></p>
      <p>노선·정류소는 공공데이터 API를 우선하고, 버스 위치·혼잡도는 경기버스정보의 수신값을 확인합니다. 휴대폰 GPS 기록은 별도로 표시합니다.</p>
      <p>보호구역·단속 카메라·제한속도는 국토교통부·경찰청·지자체 자료에서 진행 방향과 적용 기간을 확인한 구간만 안내합니다.</p>
      <p>확정 배차와 휴무가 우선입니다. 원장에 배차가 없으면 같은 노선·조의 기사 공유표에서 내 일정만 안내합니다. 표가 다르거나 시간이 비면 대조가 필요합니다.</p></details>
      <div class="bf-msg" hidden role="alert"></div><div class="bf-caption" hidden></div><div class="bf-main"></div>
    </div>`;
    document.body.append(panel);
    const find=s=>panel.querySelector(s), item=n=>find('[data-f="'+n+'"]');
    const root=find('.bf-main'),msg=find('.bf-msg'),caption=find('.bf-caption');
    const nav=Array.from(panel.querySelectorAll('[data-tab]'));
    let lastTransportFailure=false;
    let epoch=0,flight=0,tab,options=null,current=null,timer,reading=false,writing=false,revision='',drafts={},retry=null,composing=false;
    function notice(s,warn=true){
      msg.textContent=s;msg.hidden=!s;msg.classList.toggle('warn',warn);
    }
    function lock(b){
      writing=b;
      panel.querySelectorAll('.bf-scope select,.bf-scope input,.bf-tabs button,.bf-time button,.bf-top button').forEach(el=>el.disabled=b);
      root.inert=b;
    }
    function clear(){
      clearTimeout(timer);epoch++;lastTransportFailure=false;current=null;reading=false;composing=false;revision='';lock(false);
      root.replaceChildren();caption.hidden=true;caption.textContent='';notice('');
      item('scopeNote').textContent='';find('.bf-source').hidden=true;find('.bf-source').open=false;
      item('heading').textContent='현장 업무';item('sync').textContent='';
    }
    function close(){
      clear();item('route').replaceChildren();drafts={};retry=null;
      if(panel.open)panel.close();
    }
    function reset(){close();options=null;button.hidden=true;}
    function start(o){
      reset();
      if(o){options=o;button.hidden=false;
        find('[data-tab="clock"]').hidden=!!o.center||preview||!global.BusFieldClock;
      }
    }
    function draw(data){
      current=data;
      item('scopeNote').textContent=global.BusFieldSources?.policy(data)||'';find('.bf-source').hidden=preview||!item('scopeNote').textContent;
      item('heading').textContent=labels[data.role]+' · '+data.name;
      const scopeId=JSON.stringify([tab,data.office,data.route,data.date,data.shift,data.role]);
      if(tab!=='board'){
        const f=item('route');
        f.innerHTML=data.routes.map(s=>`<option value="${esc(s.route)}">${esc(s.office)} · ${esc(s.route)}번</option>`).join('');
        f.value=data.route;
      }
      const gen=epoch;
      const ctx={data,role:data.role,office:data.office==='춘의'?'춘의동':data.office,
        route:data.route,date:data.date,shift:data.shift,drafts:drafts[scopeId]||(drafts[scopeId]={}),
        active:()=>gen===epoch,redraw:()=>{if(gen===epoch&&current)draw(current);},notify:s=>{if(gen===epoch)notice(s);},escape:esc,
        id:uid,busy:()=>writing,network:()=>gen===epoch&&lastTransportFailure,
        send:(op,b,requestId)=>gen===epoch&&sync(op,b,false,requestId)};
      let text='';
      if(tab==='plan'){
        if(ctx.drafts.ref && ctx.drafts.ref!==data.reference){
          // Never reinterpret a draft if the server changed the roster.
          drafts[scopeId]=ctx.drafts={};
          notice('명단 또는 확정 원장이 바뀌어 최신 상태로 다시 열었습니다.');
        }
        ctx.drafts.ref=data.reference;
        const p=data.plan;
        if(data.role==='driver'&&!p.driver.length) text='기사 공유표 작성에서 사진·대화·직접 입력을 선택하세요. 순차·차량·기사·탕별 시각을 원본과 대조한 뒤 공유하세요. ';
        if(data.mySeq && p.status!=='conflict') text+='내 배차 · '+data.mySeq+'순　';
        if(p.planned)text+='원장에 예정 자료가 있습니다. ';
        if(p.priorManagerDiff)text+='관리자 입력 이후 확정 원장에 변경이 있습니다. ';
        text+=p.status==='matched'?'기사·관리자 일치 기록을 확인했습니다.':'상황판의 이름을 우선합니다. 공유표는 실제 운행기록에 반영되지 않습니다.';
        for(const loan of data.loans||[])text+=' '+loan.seq+'순 '+loan.trip+'탕부터 '+loan.vehicle+'호 → '+loan.offerVehicle+'호 대차 인수 확인. ';
        if(data.role==='driver'&&!p.ledger&&data.mySeq&&['shared','matched'].includes(p.status))text+=' 업무를 닫고 같은 운행일을 조회하세요. 본인 시간표가 확인되면 내 운행에서 음성 안내를 쓸 수 있습니다.';
        global.BusFieldPlan.render(root,ctx);
      }else if(tab==='inspect'){
        if(data.fromShared)text='공유표 기준 차량입니다. 실제 탑승 차량을 확인한 뒤 점검하세요.';
        else if(data.role==='driver'&&!data.myVehicles?.length)text='배차 공유에서 내 노선의 상황판과 시간표를 직접 등록할 수 있습니다.';
        global.BusFieldInspection.render(root,ctx);
      }else if(tab==='clock'){
        const day=data.clock?.openDate;
        if(day)text=day+'에 진행 중인 근무가 있습니다. 해당 배차일과 조를 선택하세요.';
        global.BusFieldClock.render(root,ctx);
      }else if(tab==='office'){
        global.BusFieldOffice.render(root,ctx);
      }else board(root,ctx);
      caption.textContent=text;caption.hidden=!text;
    }
    function poll(when){
      clearTimeout(timer);
      if(panel.open&&!document.hidden)timer=setTimeout(()=>sync('read',null,true),when|| (tab==='inspect'?10000:20000));
    }
    async function sync(op='read',payload=null,auto=false,explicitId){
      if(!panel.open||!options||writing)return false;
      const read=op==='read';
      lastTransportFailure=false;
      if(read&&(reading||composing)){if(composing)poll(1500);return false;}
      if(!read&&!current)return false;
      clearTimeout(timer);
      if(read)reading=true;
      else {lock(true);reading=false;}
      const gen=epoch;
      const round=++flight;
      const body={tab,op,route:item('route').value,date:item('date').value,shift:item('shift').value};
      if(read)body.revision=revision;
      else {
        const key=JSON.stringify([body,payload]);
        if(explicitId||!retry||retry.key!==key)retry={key,id:explicitId||uid()};
        Object.assign(body,{requestId:retry.id,payload,reference:current.reference});
      }
      let delay=0;
      if(!auto)item('sync').textContent=read?'불러오는 중…':'저장 확인 중…';
      try{
        const result=await request(body);
        if(gen!==epoch||round!==flight)return false;
        if(result?.fieldVersion!==36||!result.ok){
          lastTransportFailure=!result?.fieldVersion&&result?.error!=='AUTH_REQUIRED';
          if(lastTransportFailure&&tab==='clock')throw Error('transport');
          if(read||result?.error==='AUTH_REQUIRED'||result?.fieldVersion!==36||result?.error==='FIELD_SCOPE'){
            current=null;revision='';root.replaceChildren();caption.hidden=true;
          }
          if(result?.error==='AUTH_REQUIRED'||result?.error==='FIELD_SCOPE'){drafts={};retry=null;}
          notice(result?.fieldVersion===36||result?.error==='AUTH_REQUIRED'?result.message:'현장 업무 서버 연결 전입니다. 등록되지 않았습니다.');
          item('sync').textContent='확인 필요'; delay=read?60000:1500;
          return false;
        }
        if(result.data){
          if(tab!=='board'&&(result.data.date!==body.date||result.data.shift!==body.shift||
            (body.route&&result.data.route!==body.route)))throw Error('scope');
          if(read&&composing){delay=1200;return false;}
          draw(result.data);
        }else if(!current)throw Error('empty');
        else if(tab==='clock'&&!composing&&current.role==='driver'&&current.clockKey&&current.clock?.retryQueue)draw(current);
        revision=result.revision;
        if(!read) {retry=null;notice(result.data?.clock?.linkMessage||'저장했습니다.',false);}
        else if(!auto||!msg.classList.contains('warn'))notice('');
        item('sync').textContent=preview?'가상 시험 · 현재 창에서만 유지':
          new Date().toLocaleTimeString('ko-KR',{hour12:false,timeZone:'Asia/Seoul'})+' 확인 · '+(tab==='inspect'?'10':'20')+'초마다 조회';
        return true;
      }catch(err){
        if(gen===epoch&&round===flight){
          lastTransportFailure=true;
          item('sync').textContent='연결 끊김 · 최신 상태 미확인';
          notice(read?'최신 내용을 불러오지 못했습니다. 다시 조회하세요.':'저장 결과가 불확실합니다. 새로고침 후 같은 내용으로 재시도하세요.');
          delay=15000;
        }
        return false;
      }finally{if(gen===epoch&&round===flight){reading=false;lock(false);poll(delay);}}
    }
    function change(t){
      if(writing)return;
      clear();tab=t;nav.forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.tab===t)));
      item('dateText').textContent=t==='clock'?'배차일':'운행일';
      if(t==='clock'&&options.driver&&!item('date').value)item('date').value=serviceDate();
      find('.bf-scope').hidden=t==='board';panel.scrollTop=0;sync();
    }
    function open(t){
      if(!options||writing)return;
      item('date').value=options.selectedDate?.()||serviceDate();
      item('shift').value=options.shift==='A'?'A':'B';
      if(!panel.open)panel.showModal();
      change(t||'inspect');
    }
    button.onclick=()=>open();
    item('close').onclick=close;
    panel.oncancel=e=>{e.preventDefault();if(!writing)close();};
    nav.forEach(n=>n.onclick=()=>{if(n.dataset.tab!==tab)change(n.dataset.tab);});
    for(const name of ['date','shift','route'])item(name).onchange=()=>{
      if(name!=='route'&&options?.driver)item('route').replaceChildren();
      change(tab);
    };
    root.oncompositionstart=()=>{composing=true;};root.oncompositionend=()=>{composing=false;};
    item('refresh').onclick=()=>sync();
    global.addEventListener('online',()=>{
      if(panel.open&&tab==='clock'&&!writing){revision='';sync();}
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)clearTimeout(timer);else if(panel.open)sync();
    });
    return {reset,start,open,close};
  }
  global.BusFieldHub={create};
})(window);
