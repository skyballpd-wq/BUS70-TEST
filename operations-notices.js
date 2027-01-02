/* Private, foreground-only inbox. No message bodies or recipients in browser storage. */
(function(root){
  let cfg,epoch=0,timer=0,busy=false,items=[],lastSync=0,voice=false,speaking=null,preview=null,pending=null,managerData=null,attempts=new Map(),queued=new Map(),interaction=null;
  const $=id=>document.getElementById(id),node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const session=()=>cfg?.session()||{},active=()=>Boolean(session().token&&session().driverId&&!session().role);
  const fresh=()=>Date.now()-lastSync<70000;
  const current=n=>Date.parse(n.expiresAt)>Date.now();
  const status=(message,error=false)=>{const n=$('noticeStatus');if(n){n.textContent=message;n.classList.toggle('error',error);}};
  async function request(operation,body={}){return cfg.api({action:'managerAccountUpsert',operation,token:session().token,...body});}
  function stopSpeech(){if(!speaking)return;const s=speaking;speaking=null;if(s.native)root.Bus70Android?.stopOperationsNotice?.();else root.speechSynthesis?.cancel();}
  // The foreground Android speaker is shared. Guide requests never enter the
  // inbox, poll retry queue or delivery/played receipt flow.
  let guideSession=null,guide=null,guideSerial=0;
  function bindSpeaker(owner){
    guideSession=null;
    const bridge=root.Bus70Android;
    if(typeof bridge?.setOperationsNoticeSession!=='function')return;
    try{
      bridge.setOperationsNoticeSession(owner);
      if(owner)guideSession={owner,token:session().token,bridge};
    }catch(ignore){}
  }
  function canGuide(driverId){
    const s=session(),b=root.Bus70Android;
    return Boolean(guideSession&&guideSession.bridge===b&&guideSession.owner===driverId&&
      !s.role&&s.driverId===driverId&&s.token&&s.token===guideSession.token&&
      typeof b.setOperationsNoticeSession==='function'&&typeof b.speakOperationsNotice==='function'&&
      typeof b.stopOperationsNotice==='function');
  }
  function finishGuide(ticket,state,cancel=false){
    if(!ticket||ticket!==guide)return;
    guide=null;
    clearTimeout(ticket.timer);
    if(cancel)try{ticket.bridge.stopOperationsNotice();}catch(ignore){}
    if(ticket.epoch!==epoch||!canGuide(ticket.driverId)||document.hidden)state='INTERRUPTED';
    try{ticket.complete(state);}catch(ignore){}
  }
  function stopGuide(){finishGuide(guide,'INTERRUPTED',true);}
  // A permanent driver-only help notice, independent of dated dispatch receipts.
  // Never open another HTML document in the privileged app WebView.
  let film=null;
  function stopFilm(close=false){
    if(!film)return;
    film.pause();
    if(close){
      film.removeAttribute('src');film.load();film.remove();film=null;
    }
  }
  function openGuideFilm(){
    if(!active()||document.hidden||$('noticeInbox').hidden||!cfg.canInteract()||speaking||guide||cfg.audioBusy())return;
    const card=$('routeVoiceBulletin'),info=$('guideFilmStatus');
    if(!card)return;
    if(film&&!film.paused){stopFilm();return;}
    if(!film){
      const clip=film=node('video');
      clip.playsInline=true;clip.controls=true;clip.preload='none';clip.disablePictureInPicture=true;
      clip.setAttribute('aria-label','이전 화면의 정류장 음성 사용법 · 36초');
      clip.style.cssText='display:block;max-height:60vh;width:100%;max-width:360px;margin:10px auto;background:#112d44;border-radius:10px;aspect-ratio:9/16';
      clip.addEventListener('play',()=>{
        if(clip!==film||!active()||document.hidden||!cfg.canInteract()||speaking||guide||cfg.audioBusy())clip.pause();
        else info.textContent='';
      });
      clip.addEventListener('error',()=>{if(clip===film){info.textContent='영상 연결을 확인하세요. 소신 한마당의 BUS70 영상에서도 볼 수 있습니다.';stopFilm(true);}});
      card.append(clip);
      clip.src='https://sosin.win/media/route-voice.mp4';
    }
    const playing=film;
    playing.scrollIntoView({block:'center'});
    playing.play().catch(()=>{if(film===playing)info.textContent='정차 후 영상의 재생 버튼을 눌러 주세요.';});
  }
  function interrupt(){stopFilm();stopGuide();stopSpeech();}
  function playGuide(driverId,message,complete){
    if(!canGuide(driverId)||document.hidden||guide||speaking||cfg.audioBusy()||
       typeof complete!=='function'||typeof message!=='string'||!message.trim()||message.length>800)return false;
    stopFilm();
    const requestId='GUIDE-'+Date.now()+'-'+(++guideSerial);
    const ticket=guide={requestId,driverId,epoch,complete,bridge:guideSession.bridge};
    ticket.timer=setTimeout(()=>finishGuide(ticket,'FAILED',true),20000);
    try{
      ticket.bridge.speakOperationsNotice(JSON.stringify({requestId,driverId,message}));
      return true;
    }catch(ignore){
      if(ticket===guide){guide=null;clearTimeout(ticket.timer);}
      return false;
    }
  }
  let voiceOwner=null;
  function voiceBound(owner=voiceOwner){
    const s=session();
    return Boolean(owner&&owner===voiceOwner&&s.verified===true&&active()&&
      owner.id===s.driverId&&owner.token===s.token);
  }
  function showVoice(){
    const btn=$('noticeVoice');
    if(!btn)return;
    const bound=voiceBound(),on=bound&&voice;
    btn.textContent='공지 음성 '+(on?'ON 켜짐':'OFF 꺼짐');
    btn.setAttribute?.('aria-pressed',String(on));
    btn.disabled=!bound||voiceOwner.pending||!cfg.canInteract();
    const hint=$('noticeVoiceHint');
    if(hint)hint.textContent=!bound?'로그인 확인 후 사용 가능':voiceOwner.pending?'저장된 선택 확인 중':
      voiceOwner.warning||'긴급 공지만 자동 안내합니다. 이 기기에서 기사별 선택을 기억합니다.';
  }
  async function restoreVoice(){
    const s=session();
    if(!active()||s.verified!==true){showVoice();return;}
    const owner=voiceOwner={id:s.driverId,token:s.token,pending:true,key:'',warning:''};
    showVoice();
    try{
      const bytes=new TextEncoder().encode('bus70.noticeVoice.v1|'+s.driverId);
      const digest=await root.crypto.subtle.digest('SHA-256',bytes);
      if(!voiceBound(owner))return;
      owner.key='bus70.noticeVoice.v1.'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      voice=root.localStorage.getItem(owner.key)==='1';
    }catch(ignore){
      owner.warning='기기 저장소를 확인하세요. 이번 로그인에서만 선택할 수 있습니다.';
      owner.key='';
    }
    if(!voiceBound(owner))return;
    owner.pending=false;showVoice();tryAutoVoice();
  }
  function toggleVoice(){
    if(!voiceBound()||voiceOwner.pending||!cfg.canInteract()||document.hidden)return;
    voice=!voice;
    if(!voice)stopSpeech();
    if(voiceOwner.key){
      try{
        if(voice)root.localStorage.setItem(voiceOwner.key,'1');
        else root.localStorage.removeItem(voiceOwner.key);
        voiceOwner.warning='';
      }catch(ignore){
        voiceOwner.warning='저장 실패 · 다음 로그인 때 이전 설정이 적용될 수 있습니다.';
      }
    }
    showVoice();tryAutoVoice();
  }
  function reset(){voiceOwner=null;stopFilm(true);epoch++;clearInterval(timer);timer=0;busy=false;items=[];lastSync=0;voice=false;preview=null;pending=null;managerData=null;attempts.clear();queued.clear();interaction=null;guideSession=null;interrupt();bindSpeaker('');for(const id of ['noticeItems','noticeManagerList','noticePreview'])$(id)?.replaceChildren();if($('noticeInbox'))$('noticeInbox').hidden=true;if($('noticeManagerPanel'))$('noticeManagerPanel').hidden=true;status('');showVoice();refreshStrip();}
  function start(){reset();if(!active())return;bindSpeaker(session().driverId);$('noticeInbox').hidden=false;restoreVoice();const e=epoch;setTimeout(()=>{if(e===epoch)poll();},1500);timer=setInterval(poll,45000);}
  async function receipt(ids,event){if(!ids.length||!active())return false;const e=epoch;try{const r=await request('noticeReceipt',{ids,event});if(e!==epoch)return false;if(!r.ok){if(r.error==='NOT_AVAILABLE'){ids.forEach(id=>queued.delete(event+'|'+id));items=items.filter(n=>!ids.includes(n.id));}else ids.forEach(id=>queued.set(event+'|'+id,{id,event}));status(r.message||'수신 기록을 저장하지 못했습니다.',true);renderInbox();return false;}ids.forEach(id=>queued.delete(event+'|'+id));const field={RECEIVED:'receivedAt',PLAYED:'playedAt',ACKNOWLEDGED:'acknowledgedAt'}[event];items.forEach(n=>{if(ids.includes(n.id)){n[field]=n[field]||new Date().toISOString();n.receivedAt=n.receivedAt||new Date().toISOString();}});renderInbox();return true;}catch(error){if(e===epoch){ids.forEach(id=>queued.set(event+'|'+id,{id,event}));status('수신 기록 저장 대기 · 연결 후 다시 확인하세요.',true);renderInbox();}return false;}}
  async function poll(){
    if(!active()||document.hidden||busy)return;const e=epoch;busy=true;
    try{const r=await request('noticeFeed');if(e!==epoch)return;if(!r.ok){lastSync=0;status(r.message||'공지 연결을 확인하세요.',true);refreshStrip();return;}
      items=(r.items||[]).filter(current);lastSync=Date.now();if(speaking&&!items.some(n=>n.id===speaking.id))stopSpeech();status('공지 동기화 완료 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}));renderInbox();
      for(const event of ['PLAYED','ACKNOWLEDGED']){
        if(e!==epoch)return;
        const ids=[...queued.values()].filter(q=>q.event===event&&items.some(n=>n.id===q.id)).map(q=>q.id);
        if(ids.length)await receipt(ids,event);
      }
      if(e!==epoch)return;
      await receipt(items.filter(n=>!n.receivedAt).map(n=>n.id),'RECEIVED');
      if(e===epoch)tryAutoVoice();
    }catch(error){if(e===epoch){lastSync=0;status('공지 수신 지연 · 다시 연결 중',true);refreshStrip();}}finally{if(e===epoch)busy=false;}
  }
  function refreshStrip(){
    const host=document.querySelector('.driver-live-primary');if(!host){document.getElementById('driverNoticeStrip')?.remove();return;}
    let strip=$('driverNoticeStrip');if(!strip){strip=node('div','', 'driver-notice-strip');strip.id='driverNoticeStrip';strip.setAttribute('role','status');host.querySelector('.driver-scroll-hint')?.before(strip);}
    const unread=items.filter(n=>!n.acknowledgedAt&&current(n)),first=unread.find(n=>n.priority==='URGENT')||unread[0];
    strip.hidden=!active()||!first;strip.classList.toggle('urgent',Boolean(first?.priority==='URGENT'));
    strip.textContent=first?(fresh()?'':'이전 수신 · ')+(first.priority==='URGENT'?'긴급 공지':'공지')+' '+unread.length+'건 · '+first.title+' · 정차 후 아래 확인':'';
    strip.title=first?.title||'';
  }
  function renderInbox(){
    if(!$('noticeItems'))return;const list=$('noticeItems');list.replaceChildren();
    if(!items.length)list.append(node('p','추가 운행 공지·정비 회신이 없습니다.','hint'));
    for(const n of items.filter(current)){
      const card=node('article',undefined,'notice-message '+(n.priority==='URGENT'?'urgent':''));card.append(node('strong',(n.priority==='URGENT'?'긴급 · ':'')+n.title),node('p',n.message));
      card.append(node('small',(n.receivedAt?'수신 완료':'수신 기록 대기')+' · '+(n.playedAt?'음성 재생 완료':'음성 미재생')+' · '+(n.acknowledgedAt?'기사 확인 완료':'미확인')));
      const actions=node('div',undefined,'inline-actions'),listen=node('button','음성으로 듣기','secondary'),ack=node('button',n.acknowledgedAt?'확인 완료':'내용 확인');listen.type=ack.type='button';listen.disabled=ack.disabled=!cfg.canInteract()||!fresh();ack.disabled=ack.disabled||Boolean(n.acknowledgedAt);
      listen.addEventListener('click',()=>play(n,true));ack.addEventListener('click',async()=>{if(!cfg.canInteract()||!fresh())return;ack.disabled=true;await receipt([n.id],'ACKNOWLEDGED');});actions.append(listen,ack);card.append(actions);list.append(card);
    }
    showVoice();refreshStrip();
  }
  function completeSpeech(requestId,done){const s=speaking;if(!s||s.requestId!==requestId)return;const id=s.id;speaking=null;if(s.epoch!==epoch||!voiceBound()||document.hidden)return;if(done&&items.some(n=>n.id===id&&current(n)))receipt([id],'PLAYED');else status('음성 재생을 완료하지 못했습니다. 정차 후 내용을 확인하세요.',true);}
  root.bus70OperationsNoticeResult=function(raw){
    try{
      const r=typeof raw==='string'?JSON.parse(raw):raw;
      if(r.state!=='DONE'&&r.state!=='FAILED')return;
      if(guide&&r.requestId===guide.requestId)finishGuide(guide,r.state);
      else completeSpeech(r.requestId,r.state==='DONE');
    }catch(ignore){}
  };
  function play(n,manual=false){
    if(!active()||document.hidden||!fresh()||!current(n)||speaking||!voiceBound()||!items.includes(n)||(!manual&&!voice)||cfg.audioBusy()||manual&&!cfg.canInteract())return false;
    const e=epoch,message=(n.kind==='MAINTENANCE_CALL'?'정비소 점검 안내입니다. ':n.kind==='MAINTENANCE'?'정비 회신입니다. ':'소장 공지입니다. ')+n.title+'. '+n.message;
    const requestId='PLAY-'+root.crypto.randomUUID();speaking={id:n.id,requestId,epoch:e,native:false};attempts.set(n.id,Date.now());
    stopFilm();stopGuide();
    if(root.Bus70Android?.speakOperationsNotice){speaking.native=true;root.Bus70Android.speakOperationsNotice(JSON.stringify({requestId,driverId:session().driverId,message:message.slice(0,800)}));}
    else if('speechSynthesis' in root&&typeof root.SpeechSynthesisUtterance==='function'){
      const speech=new root.SpeechSynthesisUtterance(message);speech.lang='ko-KR';speech.rate=.95;
      speech.onend=()=>completeSpeech(requestId,true);speech.onerror=()=>completeSpeech(requestId,false);root.speechSynthesis.speak(speech);
    }else{speaking=null;status('이 기기는 공지 음성 지원을 확인해야 합니다. 화면에서 내용을 확인하세요.',true);return false;}
    setTimeout(()=>{if(speaking?.requestId===requestId&&speaking.epoch===e){stopSpeech();status('음성 완료 확인이 없어 재생 완료로 기록하지 않았습니다.',true);}},90000);return true;
  }
  function tryAutoVoice(){if(!voice||!fresh())return;const n=items.find(n=>n.priority==='URGENT'&&!n.playedAt&&!n.acknowledgedAt&&current(n)&&!attempts.has(n.id));if(n)play(n);}
  function tick(){
    if(voiceOwner&&!voiceBound()){reset();return;}
    if(film&&!film.paused&&(!active()||document.hidden||!cfg.canInteract()||cfg.audioBusy()||speaking||guide))stopFilm();
    if($('routeFilmButton'))$('routeFilmButton').disabled=!active()||!cfg.canInteract();
    if(guide&&(!canGuide(guide.driverId)||document.hidden||cfg.audioBusy()))stopGuide();
    const allowed=cfg.canInteract()+'|'+fresh();if(interaction!==allowed){interaction=allowed;renderInbox();}refreshStrip();if(speaking&&(!active()||document.hidden||!fresh()||!items.some(n=>n.id===speaking.id&&current(n))))stopSpeech();tryAutoVoice();
  }
  function form(){return {date:managerData?.date||'',audience:$('noticeAudience').value,route:$('noticeRoute').value,driverId:$('noticeDriver').value,title:$('noticeTitle').value.trim(),message:$('noticeMessage').value.trim(),priority:$('noticePriority').value,minutes:Number($('noticeMinutes').value)};}
  function invalidate(){preview=null;pending=null;$('noticePreview').replaceChildren();$('noticeConfirm').checked=false;$('noticePublish').disabled=true;const a=$('noticeAudience').value;$('noticeRouteField').hidden=a!=='ROUTE';$('noticeDriverField').hidden=a!=='DRIVER';$('noticeMessage').maxLength=$('noticePriority').value==='URGENT'?140:500;}
  function managerStatus(text,error=false){const n=$('noticeManagerStatus');n.textContent=text;n.classList.toggle('error',error);}
  async function open(draft=null){
    const e=epoch;$('noticeManagerPanel').hidden=false;try{const r=await request('noticeManagerLoad');if(e!==epoch)return;if(!r.ok){managerStatus(r.message||'공지 관리 연결을 확인하세요.',true);return;}
      managerData=r;$('noticeDate').textContent=r.date+' 운행일 기준';const select=$('noticeDriver'),selected=select.value;select.replaceChildren(new Option('기사 선택',''));r.drivers.forEach(d=>select.add(new Option(d.name+(d.assignments.length?' · '+d.assignments.map(a=>a.route+'번 '+a.sequence+'순차 '+a.vehicleNo+'호').join(' / '):' · 당일 배차 없음'),d.id)));select.value=selected;renderManager(r.notices);invalidate();
      if(draft&&typeof draft==='object'){
        const driver=draft.audience==='DRIVER'?r.drivers.find(d=>d.id===draft.driverId&&d.assignments.some(a=>a.vehicleId===draft.vehicleId&&a.route===draft.route)):null;
        if(draft.audience==='DRIVER'&&!driver){$('noticeAudience').value='DRIVER';$('noticeDriver').value='';invalidate();managerStatus('차량의 현재 기사 배차를 다시 확인하세요. 공지 대상을 자동 선택하지 않았습니다.',true);return;}
        if(!['DRIVER','ROUTE','WORKING'].includes(draft.audience))return;
        $('noticeAudience').value=draft.audience;$('noticeRoute').value=draft.route;$('noticeDriver').value=driver?driver.id:'';
        $('noticeTitle').value=draft.title;$('noticeMessage').value=draft.message;$('noticePriority').value='NORMAL';invalidate();
        managerStatus('간격 경고에서 가져온 초안입니다. 대상·내용을 확인한 뒤 보내세요.');
      }
    }catch(error){if(e===epoch)managerStatus('공지 관리 통신에 실패했습니다.',true);}
  }
  function renderManager(notices){const list=$('noticeManagerList');list.replaceChildren();if(!notices.length)list.append(node('p','발송한 공지가 없습니다.','hint'));
    notices.forEach(n=>{const card=node('article',undefined,'notice-message');card.append(node('strong',n.title),node('p',n.message));const counts=[['대상',n.recipients.length],['수신',n.recipients.filter(r=>r.receivedAt).length],['재생',n.recipients.filter(r=>r.playedAt).length],['확인',n.recipients.filter(r=>r.acknowledgedAt).length]];card.append(node('p',counts.map(([k,v])=>k+' '+v+'명').join(' · ')),node('small',({ACTIVE:'전달 중',CANCELLED:'취소',EXPIRED:'만료'}[n.status]||n.status)+' · 유효 '+new Date(n.expiresAt).toLocaleString('ko-KR')));
      const details=node('details'),summary=node('summary','기사별 수신·확인');details.append(summary);n.recipients.forEach(r=>details.append(node('p',r.name+' · '+(r.receivedAt?'수신':'미수신')+' · '+(r.playedAt?'음성 재생':'미재생')+' · '+(r.acknowledgedAt?'기사 확인':'미확인'))));card.append(details);
      if(n.status==='ACTIVE'){const cancel=node('button','공지 취소','secondary');cancel.type='button';cancel.addEventListener('click',async()=>{const e=epoch;cancel.disabled=true;try{const r=await request('noticeCancel',{noticeId:n.id});if(e!==epoch)return;managerStatus(r.message,!r.ok);if(r.ok)await open();}catch(error){if(e===epoch)managerStatus('취소 결과를 확인하지 못했습니다. 새로고침하세요.',true);}finally{cancel.disabled=false;}});card.append(cancel);}list.append(card);
    });}
  function init(options){cfg=options;
    $('noticeManagerPanel').innerHTML=`<h2>기사 공지·수신 확인</h2><p id="noticeDate" class="hint"></p><p class="hint">로그인한 기사가 앱을 열었을 때 전달합니다. 긴급 공지는 음성을 켠 기사에게 짧게 안내합니다.</p><div class="manager-tools"><div><label for="noticeAudience">대상</label><select id="noticeAudience"><option value="ROUTE">노선 기사</option><option value="WORKING">당일 배차 기사 전체</option><option value="ALL">전체 기사</option><option value="DRIVER">개별 기사</option></select></div><div id="noticeRouteField"><label for="noticeRoute">노선</label><select id="noticeRoute"><option>5</option><option>23</option><option>70</option></select></div><div id="noticeDriverField" hidden><label for="noticeDriver">기사·배차 차량</label><select id="noticeDriver"></select></div><div><label for="noticePriority">안내 방식</label><select id="noticePriority"><option value="NORMAL">일반 · 화면 안내</option><option value="URGENT">긴급 · 짧은 음성</option></select></div><div><label for="noticeMinutes">유효시간 · 운행일 종료 03:30 이내</label><select id="noticeMinutes"><option value="60">1시간</option><option value="180">3시간</option><option value="720">12시간</option><option value="1440">24시간</option></select></div></div><label for="noticeTitle">제목</label><input id="noticeTitle" maxlength="60" placeholder="예: 우회 운행 안내"><label for="noticeMessage">내용</label><textarea id="noticeMessage" rows="4" maxlength="500"></textarea><button id="noticeCheck" type="button" class="secondary">대상·내용 미리보기</button><div id="noticePreview"></div><label class="notice-confirm"><input id="noticeConfirm" type="checkbox">대상과 내용을 확인했습니다.</label><button id="noticePublish" type="button" disabled>공지 보내기</button><p id="noticeManagerStatus" role="status"></p><hr><button id="noticeManagerRefresh" type="button" class="secondary">수신 현황 새로고침</button><div id="noticeManagerList"></div>`;
    $('noticeInbox').innerHTML=`<h2>공지·정비 회신</h2><p class="hint">운행 중에는 조작하지 마세요. 상세 확인·음성 설정은 안전하게 정차한 뒤 이용하세요.</p><div class="inline-actions"><button id="noticeRefresh" type="button" class="secondary">새로고침</button><button id="noticeVoice" type="button" class="secondary" aria-pressed="false" disabled>공지 음성 OFF 꺼짐</button></div><p class="hint" id="noticeVoiceHint"></p><p id="noticeStatus" role="status"></p><div id="noticeItems"></div>
      <article id="routeVoiceBulletin" class="guide-bulletin" style="margin-top:14px;padding:14px;line-height:1.55;color:#123750;background:#eff9f7;border-left:4px solid #087770;border-radius:10px;overflow-wrap:anywhere">
        <strong>기능 공지 · 정류장과 교차로 음성 안내</strong>
        <p>5·23·70·70-2번 승인 기사님은 ‘정류장 음성’과 ‘교차로 음성’을 각각 선택할 수 있습니다. 정류장 음성은 다음 정차지를 알려 드립니다.</p>
        <p>70번 양성기사님과 새 노선에 처음 투입되는 기사님은 안전하게 정차한 뒤 오늘 배차를 확인하세요. 알림·음성에서 ‘음성 안내’와 ‘운행 알림 사용’을 체크하고 ‘알림 설정 저장’을 누르세요.</p>
        <p>정류장 목록 위 버튼에 ON 켜짐 또는 OFF 꺼짐이 표시됩니다. 저장된 설정은 이 기기에서 다시 로그인할 때 복원됩니다. 운행 화면에서 위치가 확인되면 안내합니다.</p>
        <p>교차로 음성은 일부 교차로 접근을 알려 드립니다. 좌·우회전은 방향이 확인된 구간에서만 안내합니다. 차로 번호와 차로 변경은 안내하지 않습니다. 현장 표지와 신호를 우선하세요.</p>
        <p>보호구역과 단속 카메라 안내는 ‘안전운전’을 따로 켜세요. 등록된 지점과 진행 방향이 맞을 때만 안내하며 실제 촬영 여부는 알 수 없습니다.</p>
        <p>아래 영상은 이전 화면을 보여 드립니다. 현재는 방면 버튼이 없습니다.</p>
        <button type="button" id="routeFilmButton" class="secondary">정차 중 사용법 영상 보기 · 36초</button>
        <small id="guideFilmStatus" role="status"></small>
      </article>`;
    $('routeFilmButton')?.addEventListener('click',openGuideFilm);
    for(const id of ['noticeAudience','noticeRoute','noticeDriver','noticePriority','noticeMinutes','noticeTitle','noticeMessage'])$(id).addEventListener('input',invalidate);
    $('noticeConfirm').addEventListener('change',()=>{$('noticePublish').disabled=!preview||!$('noticeConfirm').checked;});
    $('noticeCheck').addEventListener('click',async()=>{const body=form(),e=epoch;invalidate();try{const r=await request('noticePreview',body);if(e!==epoch||JSON.stringify(body)!==JSON.stringify(form()))return;if(!r.ok){managerStatus(r.message,true);return;}preview={...body,revision:r.revision};$('noticePreview').append(node('strong',r.targets.length+'명 대상 · '+body.title),node('p',body.message),node('p',r.targets.map(t=>t.name).join(', ')));managerStatus('대상과 내용을 확인한 뒤 보내세요.');}catch(error){if(e===epoch)managerStatus('미리보기 통신에 실패했습니다.',true);}});
    $('noticePublish').addEventListener('click',async()=>{if(!preview||!$('noticeConfirm').checked)return;const e=epoch;pending=pending||{...preview,confirmed:true,requestId:'NOTICE-'+root.crypto.randomUUID()};$('noticePublish').disabled=true;try{const r=await request('noticePublish',pending);if(e!==epoch)return;managerStatus(r.message,!r.ok);if(r.ok){pending=null;$('noticeTitle').value='';$('noticeMessage').value='';await open();}else if(r.error==='AUDIENCE_CHANGED')invalidate();}catch(error){if(e===epoch)managerStatus('저장 결과를 확인하지 못했습니다. 같은 내용으로 다시 눌러 확인할 수 있습니다.',true);}finally{if(e===epoch)$('noticePublish').disabled=!preview||!$('noticeConfirm').checked;}});
    $('noticeManagerRefresh').addEventListener('click',open);$('noticeRefresh').addEventListener('click',poll);
    $('noticeVoice').addEventListener('click',toggleVoice);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();else if(active())poll();});invalidate();
  }
  root.Bus70Notices={init,start,reset,open,poll,tick,refreshStrip,renderInbox,interrupt,
    canGuide,playGuide,stopGuide,openGuideFilm,guideBusy:()=>Boolean(speaking||(film&&!film.paused))};
})(typeof window==='object'?window:globalThis);
