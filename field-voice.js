/* BUS70 · device-only, one utterance on request. No session, storage or network. */
(function (global) {
  'use strict';
  const phases = {출발:'start', 회차:'turn', 도착:'end'};
  const fail = message => { throw new Error(message); };
  const pad = n => String(n).padStart(2,'0');
  const hours = ['','한','두','세','네','다섯','여섯','일곱','여덟','아홉','열','열한','열두'];
  function digits(s) {
    return s.replace(/[영공일이삼사오육칠팔구]/g, k => String(Math.max(0,'영일이삼사오육칠팔구'.indexOf(k))));
  }
  function time(text) {
    const m=/^(오전|오후)?(?:(\d{1,2})시(?:(\d{1,2})분|반)?|(\d{1,2}):?(\d{2}))$/.exec(text);
    if(!m) fail('시각은 06:10 또는 오전 6시 10분처럼 알려 주세요.');
    let h=+(m[2]??m[4]), minutes=+(m[3]??m[5]??(text.endsWith('반')?30:0));
    if(minutes>59||h>23||(m[1]&&(h<1||h>12))) fail('시간과 분을 확인해 주세요. 24시간 표기는 00:00~23:59입니다.');
    if(m[1]) h=h%12+(m[1]==='오후'?12:0);
    return pad(h)+':'+pad(minutes);
  }

  // One explicit sequence per conversation. Trip times always require a trip number.
  function parse(text,previous,drivers,vehicles) {
    if(!text.trim()||text.length>300)fail('이번 순번이나 수정할 내용을 짧게 알려 주세요.');
    let s=text.normalize('NFKC').trim().replace(/[.。]$/,'')
      .replace(/(\d|시|분|반|호)\s*(?:으?로)?\s*(?:수정|변경|바꿔)(?:해)?\s*(?:주세요|줘)?$/,'$1')
      .replace(/^순번\s*(\d{1,2})(?=[\s,，]|$)/,'$1순')
      .replace(/기사\s+(?=명)/g,'성명')
      .replace(/((?:차량(?:번호)?|차번)\s*\d{1,8})[\s,，]+(?=\d{1,2}\s*탕)/g,'$1호')
      .replace(/[\s,，]+/g,'');
    if(!s)fail('수정할 항목과 값을 알려 주세요.');
    const cmd={}, seen=new Set();
    function put(key,value) {
      if(seen.has(key))fail('같은 항목이 두 번 나왔습니다. 한 번에 한 순번, 한 탕씩 입력하세요.');
      seen.add(key);cmd[key]=value;
    }
    while(s) {
      let m;
      if((m=/^(?:순번(\d{1,2})|(?:([0-9]{1,2})순(?:번)?))/.exec(s))){
        const seq=+(m[1]||m[2]);
        if(!seq)fail('순번은 1~99로 알려 주세요.');
        put('seq',seq);
      }else if((m=/^(?:(?:차량(?:번호)?|차번)(\d{1,8}|[영공일이삼사오육칠팔구]{1,8})(?:번)?호?|(\d{1,8}|[영공일이삼사오육칠팔구]{1,8})호)/.exec(s))){
        const vehicle=digits(m[1]||m[2]);
        if(!vehicles.includes(vehicle))fail('이 노선의 차량 목록과 일치하지 않습니다. 차번 전체를 확인해 주세요.');
        put('vehicle',vehicle);
      }else if((m=/^(?:기사(?:명)?|이름|성명)([가-힣a-zA-Z]+?)(?=차량|차번|순번|\d|$)/.exec(s))){
        const ids=[...drivers].filter(([,label])=>label===m[1]);
        if(ids.length!==1) fail('이 노선에서 정확히 한 명으로 확인되지 않습니다. 상황판을 대조하고 직접 선택하세요.');
        put('driverId',ids[0][0]);
      }else if((m=/^(\d{1,2})탕/.exec(s))){
        if(+m[1]<1||+m[1]>20)fail('탕 번호는 1~20으로 알려 주세요.');
        put('no',+m[1]);
      }else if((m=/^(출발|회차|도착)(?:시각|시간)?((?:오전|오후)?(?:\d{1,2}시(?:\d{1,2}분|반)?|[한두세네다섯여일곱덟아홉열]{1,2}시(?:\d{1,2}분|반)?|\d{1,2}:?\d{2}))/.exec(s))){
        const input=m[2].replace(/[가-힣]+(?=시)/,word=>{
          const period=/^(오전|오후)/.exec(word)?.[0]||'';
          return period+hours.indexOf(word.slice(period.length));
        });
        put(phases[m[1]],time(input));
      }else fail('읽지 못한 부분이 있습니다. 순번, 차량, 기사, 탕 번호, 출발·회차·도착 순으로 확인해 주세요.');
      s=s.slice(m[0].length);
    }
    if(!cmd.seq&&!previous?.seq)fail('몇 순인가요? 예를 들어 “3순”을 앞에 적어 주세요.');
    if(previous&&cmd.seq&&previous.seq!==cmd.seq)fail('순번을 바꾸려면 현재 내용을 적용하거나 대화를 비워 주세요.');
    const changed=Object.keys(cmd).filter(k=>['start','turn','end'].includes(k));
    if(changed.length&&!cmd.no)fail('어느 탕인가요? 시각 앞에 “1탕”처럼 번호를 붙여 주세요.');
    if(cmd.no&&!changed.length)fail('탕 번호와 함께 출발·회차·도착 중 입력할 시각을 알려 주세요.');
    const result={...previous, ...cmd};
    if(cmd.no&&previous?.no&&cmd.no!==previous.no)fail('한 탕씩 초안에 적용해 주세요. 기존 탕은 그대로 남습니다.');
    return result;
  }

  function propose(rows,cmd,drivers,validate) {
    const matches=rows.filter(r=>+r.seq===cmd.seq);
    if(matches.length>1)fail('같은 순번이 여러 줄입니다. 표에서 먼저 정리해 주세요.');
    const original=matches[0];
    const row={seq:cmd.seq,vehicle:'',driverId:'',...original,trips:(original?.trips||[]).map(t=>({...t}))};
    for(const k of ['vehicle','driverId'])if(cmd[k]!==undefined)row[k]=cmd[k];
    if(cmd.no){
      const list=row.trips.filter(t=>+t.no===cmd.no);
      if(list.length>1)fail('같은 탕이 여러 개입니다. 직접 확인해 주세요.');
      if(!list.length)row.trips.push({no:cmd.no,start:'',turn:'',end:''});
      const t=list[0]||row.trips.at(-1);
      for(const k of Object.values(phases))if(cmd[k]!==undefined)t[k]=cmd[k];
    }
    const summary=r=>{
      if(!r)return '새 순번';
      const trip=cmd.no&&r.trips.find(t=>+t.no===cmd.no);
      return [r.seq+'순',r.vehicle?r.vehicle+'호':'차량 미입력',drivers.get(r.driverId)||'기사 미입력',
        ...(trip?[trip.no+'탕',...Object.entries(phases).map(([name,k])=>name+' '+(trip[k]||'—'))]:[])].join(' · ');
    };
    const preview='기존  '+summary(original)+'\n제안  '+summary(row);
    const others=rows.filter(r=>r!==original);
    let ask='';
    if(!row.vehicle)ask='차량은 몇 호인가요? “차량 0001”처럼 입력하세요.';
    else if(!row.driverId)ask='기사 이름은 무엇인가요? “기사 예시가”처럼 입력하세요.';
    else if(others.some(r=>r.vehicle===row.vehicle||r.driverId===row.driverId))ask='다른 순번과 차량 또는 기사가 겹칩니다. 다시 확인해 주세요.';
    else if(!original&&rows.length>=99)ask='순번은 99개까지입니다.';
    else if(!cmd.vehicle&&!cmd.driverId&&!cmd.no)ask='어느 항목을 수정할까요? 예를 들어 “2탕 출발 14:10”처럼 입력하세요.';
    else try{validate([row]);}catch(e){ask=e.message;}
    const next=original?rows.map(r=>r===original?row:r):[...rows,row];
    return {preview,ask,rows:ask?null:next};
  }

  let cancelActive;
  const fallback='기기 내 한국어 인식을 사용할 수 없습니다. 외부 전송 없이 직접 입력하거나 오프라인 키보드의 음성 입력을 사용하세요.';
  function recognizer(){
    return [global.SpeechRecognition,global.webkitSpeechRecognition].find(R=>
      global.isSecureContext&&typeof R?.available==='function'&&R.prototype&&'processLocally' in R.prototype);
  }
  function listen(host,active,receive,status) {
    cancelActive?.();
    const R=recognizer(), doc=host.ownerDocument;
    if(!R||doc.hidden||!active()){status(fallback,false);return;}
    let rec,closed=false;
    const visible=()=>!doc.hidden&&host.isConnected&&!host.closest('details:not([open]),dialog:not([open]),[hidden],[inert]')&&active();
    const stop=(message='듣기를 취소했습니다.')=>{
      if(closed)return;
      closed=true;clearTimeout(timer);observer.disconnect();doc.removeEventListener('visibilitychange',check);
      global.removeEventListener('pagehide',check);cancelActive=null;
      if(rec){rec.onresult=rec.onend=rec.onerror=null;try{rec.abort();}catch{}}
      status(message,false);
    };
    const check=e=>{if(e?.type==='pagehide'||!visible())stop();};
    const observer=new global.MutationObserver(check);
    observer.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','inert']});
    doc.addEventListener('visibilitychange',check);global.addEventListener('pagehide',check);
    const timer=setTimeout(()=>stop('듣기를 종료했습니다. 다시 누르거나 직접 입력하세요.'),20000);
    cancelActive=stop;
    status('기기의 한국어 인식 기능 확인 중…',true);
    (async()=>{
      try{
        if(!visible())return stop();
        const ok=await R.available({langs:['ko-KR'],processLocally:true});
        if(closed||!visible())return stop();
        if(ok!=='available')return stop(fallback);
        rec=new R();rec.lang='ko-KR';rec.processLocally=true;
        if(rec.processLocally!==true)return stop(fallback);
        rec.interimResults=false;rec.continuous=false;rec.maxAlternatives=1;
        rec.onresult=e=>{
          if(closed||!visible())return stop();
          const item=e.results?.[0], text=item?.[0]?.transcript?.trim();
          if(!item?.isFinal||!text)return stop('잘 듣지 못했습니다. 다시 입력해 주세요.');
          stop('들은 내용을 확인하고 필요하면 고쳐 주세요.');
          receive(text);
        };
        rec.onerror=()=>stop('마이크 또는 기기 내 인식을 사용할 수 없습니다. 직접 입력하세요.');
        rec.onend=()=>stop('듣기가 끝났습니다. 다시 누르거나 직접 입력하세요.');
        status('듣는 중 · 한 문장씩 말해 주세요.',true);
        rec.start();
      }catch{stop(fallback);}
    })();
    return stop;
  }

  function mount(host,ctx) {
    const plan=!!ctx.getRows, doc=host.ownerDocument;
    const box=doc.createElement('details');
    box.className='bp-card';box.dataset.voice='';
    box.innerHTML='<summary>'+(plan?'대화로 순번·시간 입력':'음성·텍스트로 덧붙이기')+'</summary>'+
      '<p style="font-size:14px">안전하게 정차한 뒤 사용하세요. 음성은 기기 안에서만 인식합니다. 사번·연락처·비밀번호는 입력하지 마세요.</p>'+
      '<div data-guide style="font-size:14px;white-space:pre-line"></div>'+
      '<textarea aria-label="대화 입력" autocomplete="off" spellcheck="false" autocorrect="off" style="width:100%;font-size:16px;min-height:74px" rows="3"></textarea>'+
      '<div class="bp-flex" style="display:flex;flex-wrap:wrap;gap:6px">'+
      '<button type="button" data-listen>정차 확인 후 말하기</button><button type="button" data-read>입력 확인</button>'+
      '<button type="button" data-clear>대화 비우기</button></div>'+
      '<p data-status role="status" style="font-size:14px"></p>'+
      '<div data-preview aria-live="polite" style="white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:8px"></div>'+
      '<button class="bp-primary" data-apply type="button" disabled>확인한 내용만 초안에 적용</button>';
    host.append(box);
    const get=q=>box.querySelector(q),input=get('textarea'),mic=get('[data-listen]'),read=get('[data-read]'),
      apply=get('[data-apply]'),out=get('[data-preview]'),status=get('[data-status]');
    const max=plan?300:ctx.target.maxLength;
    input.maxLength=max;
    get('[data-guide]').textContent=plan?ctx.scope+'\n예시  3순 차량 0001 기사 예시가\n이어서  1탕 출발 06:10 회차 07:30 도착 08:50\n수정  1탕 출발 06:20 · 시각은 24시간 기준입니다.':
      '말하거나 글을 입력한 뒤 내용을 확인하세요. 기존 글 뒤에 붙습니다. 등록은 따로 하세요.';
    const supported=!!recognizer();
    mic.disabled=!supported;
    const ready=supported?'말하기를 누를 때만 마이크가 켜집니다.':fallback;
    status.textContent=ready;
    let cmd,base,proposal,cancel,hearing=false;
    const active=()=>box.open&&host.contains(box)&&ctx.active();
    const source=()=>plan?JSON.stringify(ctx.getRows()):ctx.target.value;
    function clear(message){
      cancel?.();cmd=base=proposal=undefined;
      input.value=out.textContent='';apply.disabled=true;status.textContent=message;
    }
    get('[data-clear]').onclick=()=>clear(ready);
    box.addEventListener('toggle',()=>{if(!box.open)clear(ready);});
    input.oninput=e=>{e.stopPropagation();apply.disabled=true;};
    mic.onclick=()=>{
      if(hearing){cancel?.();return;}
      if(!active())return;
      apply.disabled=true;
      cancel=listen(box,active,text=>{
        const combined=(input.value+' '+text).trim();
        if(combined.length>max){status.textContent='입력 한도를 넘었습니다. 짧게 나눠서 다시 입력해 주세요.';return;}
        input.value=combined;
      },(message,on)=>{
        status.textContent=message;hearing=on;input.readOnly=read.disabled=on;
        mic.textContent=on?'듣기 취소':'정차 확인 후 말하기';
      });
    };
    read.onclick=()=>{
      if(!active()||hearing)return;
      apply.disabled=true;
      try {
        if(base!==undefined&&base!==source())return clear('원래 초안이 바뀌었습니다. 다시 입력해 주세요.');
        const text=input.value.trim();
        if(!text)fail('확인할 내용을 먼저 입력해 주세요.');
        if(plan){
          const candidate=parse(text,cmd,ctx.drivers,ctx.vehicles);
          const p=propose(ctx.getRows(),candidate,ctx.drivers,ctx.validate);
          cmd=candidate;base=source();proposal=p.rows;out.textContent=p.preview;
          status.textContent=p.ask||'맞으면 초안에 적용하세요. 수정하려면 바꿀 항목을 이어서 입력하세요.';
          input.value='';
          apply.disabled=!proposal;
        }else{
          base=source();proposal=(base?base+'\n':'')+text;
          if(proposal.length>max)fail('글자 수를 초과했습니다. 내용을 줄여 주세요.');
          out.textContent='추가할 내용\n'+text;status.textContent='맞으면 초안에 적용하세요.';
          apply.disabled=false;
        }
      }catch(e){status.textContent=e.message;}
    };
    apply.onclick=()=>{
      if(!active()||hearing||apply.disabled||!proposal)return;
      if(base!==source())return clear('원래 초안이 바뀌었습니다. 다시 확인해 주세요.');
      if(plan)ctx.commit(proposal,cmd.seq);
      else {
        ctx.target.value=proposal;ctx.target.dispatchEvent(new Event('input',{bubbles:true}));
        clear('초안에 덧붙였습니다. 내용을 확인한 뒤 직접 등록하세요.');
        ctx.target.focus();
      }
    };
    return box;
  }
  global.BusFieldVoice={mount};
})(window);
