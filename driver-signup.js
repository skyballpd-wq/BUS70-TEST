/* Self-enrolment UI. All decisions and identity linking are checked by server. */
(function(root){
  'use strict';
  const KEY='BUS70_SIGNUP_RECEIPT_V1';
  const SHIFTS=['A','B'];
  const validRoute=route=>Boolean(route)&&Array.from(byId('signupRoute').options).some(o=>o.value===route);
  let cfg,receipt=null,timer=0,busy=false,generation=0,masterGeneration=0,masterBusy=false;
  const byId=id=>document.getElementById(id);
  function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
  function message(text,error){const e=byId('signupStatus');e.textContent=text;e.className='notice'+(error?' error':'');}
  function clearReceipt(){generation++;clearTimeout(timer);receipt=null;localStorage.removeItem(KEY);sessionStorage.removeItem(KEY);byId('signupPending').hidden=true;}
  function saveReceipt(value){
    // Recovery after a dropped response must not persist the in-memory input key.
    const stored={receipt:value.receipt,requestId:value.requestId,expiresAt:value.expiresAt,createdAt:value.createdAt,remember:value.remember===true};
    receipt=value;localStorage.removeItem(KEY);sessionStorage.removeItem(KEY);
    (stored.remember?localStorage:sessionStorage).setItem(KEY,JSON.stringify(stored));
  }
  function resetForm(){
    clearReceipt();byId('signupForm').hidden=false;byId('signupPanel').open=false;
    ['signupName','signupEmpId','signupShift'].forEach(id=>{if(byId(id))byId(id).value='';});
    byId('signupRemember').checked=false;message('');
  }
  function token(){const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);return [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');}
  function pending(){byId('signupPanel').open=true;byId('signupForm').hidden=true;byId('signupPending').hidden=false;}
  function schedule(){clearTimeout(timer);if(receipt&&!cfg.loggedIn()&&!document.hidden)timer=setTimeout(check,20000);}
  async function submit(){
    if(busy||cfg.loggedIn())return;
    const name=byId('signupName').value.trim().normalize('NFC'),empId=byId('signupEmpId').value.trim(),route=byId('signupRoute').value;
    if(!/^[가-힣A-Za-z][가-힣A-Za-z .'·-]{1,19}$/.test(name)||!/^\d{6}$/.test(empId)){message('실제 성명과 6자리 사원번호를 확인하세요.',true);return;}
    const shift=byId('signupShift')?.value;
    if(!validRoute(route)){message('현재 노선을 선택하세요.',true);return;}
    if(!SHIFTS.includes(shift)){message('근무조를 A조 또는 B조로 선택하세요.',true);byId('signupShift')?.focus();return;}
    const key=JSON.stringify([name,empId,route,shift]);
    // Credentials remain in memory only. The receipt is safe to retry after a
    // lost response; a different input gets a new receipt.
    if(!receipt||receipt.inputKey!==key){clearReceipt();saveReceipt({receipt:token(),remember:byId('signupRemember').checked,createdAt:Date.now()});receipt.inputKey=key;}
    else if(receipt.remember!==byId('signupRemember').checked)saveReceipt({...receipt,remember:byId('signupRemember').checked});
    const own=receipt,epoch=generation;busy=true;byId('signupSubmit').disabled=true;message('가입 신청을 보내는 중입니다.');
    try{
      const data=await cfg.api({action:'loginSecure',operation:'driverSignupSubmit',name,empId,route,shift,receipt:own.receipt});
      if(epoch!==generation||cfg.loggedIn())return;
      if(!data.ok){message(data.message||'신청하지 못했습니다.',true);return;}
      if(data.status==='REGISTERED'||data.status==='ALREADY_PENDING'){clearReceipt();message(data.message);return;}
      saveReceipt({receipt:own.receipt,requestId:data.requestId,expiresAt:data.expiresAt,remember:own.remember,createdAt:own.createdAt});
      byId('signupEmpId').value='';byId('signupName').value='';byId('signupShift').value='';pending();message(data.message);schedule();
    }catch(e){message('통신을 확인하지 못했습니다. 같은 정보로 다시 누르면 중복 신청 없이 확인합니다.',true);}
    finally{busy=false;byId('signupSubmit').disabled=false;}
  }
  async function check(){
    if(busy||!receipt||cfg.loggedIn()||document.hidden)return;
    const own={...receipt},epoch=generation;busy=true;byId('signupCheck').disabled=true;
    try{
      const data=await cfg.api({action:'loginSecure',operation:'driverSignupStatus',requestId:own.requestId,receipt:own.receipt});
      if(epoch!==generation||cfg.loggedIn())return;
      if(!data.ok){message(data.message||'신청 상태를 확인하지 못했습니다.',true);if(data.error==='RECEIPT_INVALID'){clearReceipt();byId('signupForm').hidden=false;}return;}
      if(!own.requestId&&data.requestId){delete own.inputKey;own.requestId=data.requestId;own.expiresAt=data.expiresAt;saveReceipt(own);pending();}
      message(data.message+(data.reason?' 사유: '+data.reason:''),data.status==='반려');
      if(data.status==='승인'){
        const date=cfg.today();
        const login=await cfg.api({action:'loginSecure',operation:'driverSignupComplete',requestId:own.requestId,receipt:own.receipt,date});
        if(epoch!==generation||cfg.loggedIn())return;
        if(login.ok&&login.driver&&!login.role){clearReceipt();cfg.accept(login,date,own.remember);}
        else {message(login.message||'성명·사원번호로 로그인하세요.',true);if(['RECEIPT_USED','DRIVER_CHANGED','LOGIN_UNAVAILABLE'].includes(login.error))clearReceipt();}
      }else if(['반려','EXPIRED'].includes(data.status)){clearReceipt();byId('signupForm').hidden=false;}
    }catch(e){if(epoch===generation)message('연결을 기다리고 있습니다. 인터넷 연결 후 승인 상태를 다시 확인합니다.',true);}
    finally{busy=false;byId('signupCheck').disabled=false;schedule();}
  }
  function start(){
    cfg=arguments[0];
    byId('signupSubmit').addEventListener('click',submit);
    byId('signupCheck').addEventListener('click',check);
    byId('signupForget').addEventListener('click',()=>{clearReceipt();byId('signupForm').hidden=false;message('이 휴대폰의 자동 확인을 해제했습니다. 기존 신청은 유지되며 승인 후 일반 로그인할 수 있습니다.');});
    byId('signupPanel').addEventListener('toggle',()=>{if(byId('signupPanel').open&&!receipt){byId('signupForm').hidden=false;if(!byId('signupName').value)byId('signupName').value=byId('driverName').value;}});
    byId('signupMasterLoad').addEventListener('click',()=>loadMaster(true));
    document.addEventListener('visibilitychange',()=>{clearTimeout(timer);if(!document.hidden)check();});
    window.addEventListener('online',check);
    try{receipt=JSON.parse(localStorage.getItem(KEY)||sessionStorage.getItem(KEY)||'null');}catch(e){clearReceipt();}
    if(receipt&&/^[a-f0-9]{64}$/.test(receipt.receipt)&&(receipt.expiresAt||receipt.createdAt+7*86400000)>Date.now()){pending();message('저장된 신청의 승인 상태를 확인합니다.');check();}
    else if(receipt){clearReceipt();}
  }
  function masterMessage(text,error){byId('signupMasterStatus').textContent=text;byId('signupMasterStatus').className='notice'+(error?' error':'');}
  // Inspect only the signed-in master's current roster. A name match is never enough.
  function conversionCheck(request,driver,shift,admin,day){
    const stop=message=>({message,allowed:false});
    if(!driver||driver.name?.normalize('NFC').trim().replace(/\s+/g,' ')!==request.name||driver.status!=='재직'||!['양성','노선','예비'].includes(driver.driverType))return stop('재직 중인 기사를 확인하세요.');
    const errors=[];
    if(driver.empId&&driver.empId!==request.empId)errors.push('사번 변경');
    if(driver.route!==request.route)errors.push('노선 '+driver.route+'번 → '+request.route+'번');
    if(driver.shift!==shift)errors.push('근무조 '+driver.shift+'조 → '+shift+'조');
    if(!errors.length)return stop('');
    const diff=errors.join(' · ')+'. ';
    if(!driver.empId||driver.empId===request.empId||!driver.revision||!request.revision||!/^4\d{5}$/.test(request.empId)||!['양성','예비'].includes(driver.driverType))
      return stop(diff+'기존 기사정보와 발령 내역을 대조하세요.');
    if(!admin?.canManageAccounts||!Array.isArray(admin.workChanges)||!Array.isArray(admin.drivers)||!day)
      return stop(diff+'운영정보를 불러온 뒤 다시 확인하세요.');
    const matches=admin.drivers.filter(d=>d.driverId===driver.driverId);
    if(matches.length!==1||['name','empId','status','driverType','route','shift'].some(k=>matches[0][k]!==driver[k])||
       (admin.accounts||[]).some(a=>a.driverId===driver.driverId))return stop(diff+'원장과 신청 목록을 새로 확인하세요.');
    if(admin.drivers.some(d=>d.empId===request.empId))return stop(diff+'다른 기사가 사용 중인 사번입니다.');
    if(admin.workChanges.some(w=>w.driverId===driver.driverId&&w.type==='퇴직'&&w.date>=day))return stop(diff+'퇴직 이력을 먼저 확인하세요.');
    const records=admin.workChanges.filter(w=>['노선이동','재입사'].includes(w.type));
    if(records.some(w=>w.driverId!==driver.driverId&&w.newEmpId===request.empId&&w.date>=day))
      return stop(diff+'다른 발령에 등록된 사번입니다.');
    const history=records.filter(w=>w.driverId===driver.driverId&&(w.date>=day||w.newEmpId===request.empId));
    if(history.length){
      const event=history[0];
      if(history.length!==1||event.type!=='노선이동'||event.newEmpId!==request.empId||
         event.newRoute!==request.route||event.newShift!==shift)
        return stop(diff+'기존 발령과 충돌합니다. 근태 처리 이력을 확인하세요.');
      return stop(diff+event.date+' 발령 '+(event.date>day?'예정. 당일 03:30 이후 운영정보와 가입 목록을 새로 불러오세요.':'등록됨. 운영정보와 가입 목록을 새로 불러오세요.'));
    }
    return {allowed:true,message:diff+'정규직 전환이라면 본인과 발령 내용을 확인하고 기존 ID로 정규전환을 먼저 등록하세요.'};
  }
  async function verifyTransfer(draft,body){
    const session=cfg.token(),active=()=>cfg.role()==='MASTER'&&session===cfg.token()&&session===body.token;
    if(!active())return '마스터로 다시 로그인하세요.';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(body.date)||body.date<cfg.serviceDate())return '이번 운행일 이후의 적용 날짜를 직접 선택하세요.';
    const admin=await cfg.api({action:'managerAccountList',operation:'masterAdminBootstrap',token:session});
    if(!active()||!admin.ok)return '운영정보를 다시 확인하세요.';
    const list=await cfg.api({action:'managerAccountList',operation:'driverSignupList',token:session});
    if(!active()||!list.ok)return '가입 목록을 다시 확인하세요.';
    const r=list.requests.find(v=>v.requestId===draft.requestId&&v.status==='대기');
    const d=r?.candidates?.find(v=>v.driverId===draft.driverId);
    if(!d||d.revision!==draft.driverRevision||r.revision!==draft.revision||body.driverId!==d.driverId||
       r.empId!==body.newEmpId||r.route!==body.newRoute||body.newShift!==draft.shift||
       (r.shift&&r.shift!==body.newShift)||!['노선','예비'].includes(body.newDriverType)||
       list.requests.some(v=>v.requestId!==r.requestId&&v.status==='대기'&&v.empId===r.empId))
      return '신청·기사 정보가 달라졌거나 새 사번이 중복됩니다. 가입 목록에서 다시 대조하세요.';
    const result=conversionCheck(r,d,body.newShift,admin,cfg.serviceDate());
    return result.allowed?'':result.message||'이미 전환된 기사입니다. 가입 신청을 다시 확인하세요.';
  }
  async function loadMaster(refresh=false){
    if(!cfg||cfg.role()!=='MASTER'||masterBusy)return;
    byId('signupMasterList').replaceChildren();
    const own=cfg.token(),epoch=++masterGeneration;byId('signupMasterLoad').disabled=true;masterMessage('가입 신청을 불러오는 중입니다.');
    try{
      if(refresh&&cfg.refreshRoster){
        await cfg.refreshRoster();
        if(own!==cfg.token()||epoch!==masterGeneration||cfg.role()!=='MASTER')return;
      }
      const data=await cfg.api({action:'managerAccountList',operation:'driverSignupList',token:own});
      if(own!==cfg.token()||epoch!==masterGeneration||cfg.role()!=='MASTER')return;
      if(!data.ok){masterMessage(data.message||'목록을 불러오지 못했습니다.',true);return;}
      renderMaster(data.requests||[]);masterMessage('승인 대기 '+(data.requests||[]).filter(r=>r.status==='대기').length+'건');
    }catch(e){masterMessage('신청 목록을 불러오지 못했습니다. 다시 확인하세요.',true);}
    finally{byId('signupMasterLoad').disabled=false;}
  }
  function renderMaster(requests){
    const list=byId('signupMasterList'),session=cfg.token(),epoch=masterGeneration;list.replaceChildren();
    requests.forEach(r=>{
      const requested=r.shift||'';
      const title=r.route+'번 · '+(SHIFTS.includes(requested)?requested+'조':requested?'근무조 확인 필요':'근무조 미기재')+' 신청 · '+r.status;
      const card=node('article',null,'signup-request');card.append(node('h4',r.name+' · '+r.empId),node('p',title));
      if(r.status!=='대기'){card.append(node('p',r.reason||'처리 완료'));list.append(card);return;}
      const label=node('label','연결할 기사'),select=node('select');select.setAttribute('aria-label',r.name+' 연결 기사');
      select.append(new Option('확인 후 선택하세요',''));
      (r.candidates||[]).forEach(d=>select.add(new Option(d.name+' · '+(d.empId||'사번 미등록')+' · '+d.route+'번 '+(d.shift?d.shift+'조':'근무조 미기재')+(d.driverType?' · '+d.driverType:'')+' · '+d.status,d.driverId)));
      if(!(r.candidates||[]).length)select.add(new Option('기존 기사 없음 · 신규 등록','NEW'));
      label.append(select);card.append(label);
      // Legacy pending requests have no shift. Ask the reviewer instead of assuming B.
      const shiftLabel=node('label','확인한 근무조'),shift=node('select');
      shift.setAttribute('aria-label',r.name+' 확인한 근무조');
      ['',...SHIFTS].forEach(v=>shift.add(new Option(v?v+'조':'근무조 선택',v)));
      shift.value=requested;shiftLabel.hidden=Boolean(requested);shiftLabel.append(shift);card.append(shiftLabel);
      const reserveLabel=node('label','신규 기사구분을 예비로 등록','signup-confirm'),reserve=node('input');
      reserve.type='checkbox';reserveLabel.prepend(reserve);reserveLabel.hidden=true;card.append(reserveLabel);
      const warning=node('p',null,'notice error');warning.hidden=true;warning.setAttribute('role','status');card.append(warning);
      const confirm=node('label','성명·사원번호·노선·근무조와 연결 대상을 확인했습니다.','signup-confirm'),checked=node('input');checked.type='checkbox';confirm.prepend(checked);card.append(confirm);
      const candidateFor=()=> (r.candidates||[]).find(d=>d.driverId===select.value);
      function checkCandidate(){
        const deny=message=>({message,allowed:false});
        if(!validRoute(r.route)||(requested&&!SHIFTS.includes(requested)))return deny('신청 노선 또는 근무조를 확인하세요.');
        if(!select.value||!SHIFTS.includes(shift.value))return deny('연결할 기사와 근무조를 선택하세요.');
        if(requested&&requested!==shift.value)return deny('신청한 근무조와 다릅니다.');
        if(requests.some(v=>v.requestId!==r.requestId&&v.status==='대기'&&v.empId===r.empId))return deny('신청 사번이 중복됩니다. 대기 목록을 대조하세요.');
        const roster=cfg.roster?.(),day=cfg.serviceDate?.();
        if(roster?.drivers?.some(d=>d.driverId!==select.value&&d.empId===r.empId))return deny('다른 기사가 사용 중인 사번입니다.');
        if(roster?.workChanges?.some(w=>w.driverId!==select.value&&['노선이동','재입사'].includes(w.type)&&w.date>=day&&w.newEmpId===r.empId))
          return deny('다른 발령에 등록된 사번입니다. 처리 이력을 확인하세요.');
        if(select.value==='NEW')return deny((r.candidates||[]).length?'기존 기사정보를 확인하세요.':'');
        return conversionCheck(r,candidateFor(),shift.value,roster,day);
      }
      function changed(){
        checked.checked=false;reserveLabel.hidden=select.value!=='NEW';
        if(reserveLabel.hidden)reserve.checked=false;
        refreshControls();
      }
      function refreshControls(){
        const check=checkCandidate();
        warning.textContent=select.value?check.message:'';warning.hidden=!warning.textContent;
        approve.disabled=masterBusy||!!check.message||!checked.checked;
        transfer.hidden=!check.allowed||!cfg.openTransfer;
        transfer.disabled=masterBusy||transfer.hidden||!checked.checked;
      }
      [select,shift,reserve].forEach(el=>el.addEventListener('change',changed));
      checked.addEventListener('change',refreshControls);
      const transfer=node('button','정규전환 작성','secondary');transfer.type='button';card.append(transfer);
      transfer.addEventListener('click',()=>{
        if(masterBusy||!cfg.openTransfer||session!==cfg.token()||cfg.role()!=='MASTER'||epoch!==masterGeneration||!checked.checked||!checkCandidate().allowed)return;
        const d=candidateFor();
        cfg.openTransfer({driverId:d.driverId,driverRevision:d.revision,requestId:r.requestId,revision:r.revision,shift:shift.value,route:r.route,empId:r.empId,driverType:d.driverType});
        changed();
      });
      const reason=node('input');reason.type='text';reason.maxLength=200;reason.placeholder='반려 시 사유 입력';reason.setAttribute('aria-label','처리 사유');card.append(reason);
      const actions=node('div',null,'signup-actions'),approve=node('button','확인 후 승인'),reject=node('button','반려','secondary');approve.type=reject.type='button';actions.append(approve,reject);card.append(actions);
      async function review(decision){
        if(masterBusy||cfg.role()!=='MASTER'||session!==cfg.token()||epoch!==masterGeneration)return;
        if(decision==='승인'&&checkCandidate().message){masterMessage(checkCandidate().message,true);return;}
        if(!checked.checked){masterMessage('성명·사원번호·노선·근무조와 연결 대상을 먼저 확인하세요.',true);return;}
        if(decision==='반려'&&!reason.value.trim()){masterMessage('반려 사유를 입력하세요.',true);return;}
        const own=cfg.token(),candidate=candidateFor();masterBusy=true;approve.disabled=reject.disabled=true;
        try{const data=await cfg.api({action:'managerAccountUpsert',operation:'driverSignupReview',token:own,requestId:r.requestId,revision:r.revision,decision,confirmed:true,driverId:select.value,driverRevision:candidate?.revision||'',shift:shift.value,route:r.route,reserve:select.value==='NEW'&&reserve.checked,reason:reason.value.trim()});
          if(own!==cfg.token()||epoch!==masterGeneration||cfg.role()!=='MASTER')return;
          masterMessage(data.message||'처리를 확인하지 못했습니다.',!data.ok);
          if(data.ok){card.replaceChildren(node('h4',r.name+' · '+decision),node('p',data.message));cfg.updated();}
        }catch(e){masterMessage('처리 결과를 확인하지 못했습니다. 목록을 다시 불러와 확인하세요.',true);}
        finally{masterBusy=false;reject.disabled=false;refreshControls();}
      }
      refreshControls();
      approve.addEventListener('click',()=>review('승인'));reject.addEventListener('click',()=>review('반려'));list.append(card);
    });
    if(!requests.length)list.append(node('p','접수된 가입 신청이 없습니다.'));
  }
  root.Bus70Signup={start,clear:resetForm,loadMaster,verifyTransfer,resetMaster(){masterGeneration++;byId('signupMasterList').replaceChildren();byId('signupMasterStatus').textContent='';}};
})(window);
