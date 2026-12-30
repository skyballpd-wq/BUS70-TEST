// Display only the current service's projection. No staff directory, credentials or local persistence.
(function(global){
  'use strict';
  const kinds={dispatch:'배차 지원',maintenance:'정비 의뢰',loan:'대차 지원'};
  const states={requested:'요청',accepted:'접수',offered:'차량 제안',approved:'인수 확인 대기',active:'대차 중',
    completed:'조치 완료',returning:'원차 확인 대기',closed:'종결',rejected:'반려',cancelled:'취소'};
  const actions={open:'요청 등록',comment:'답글',accept:'접수',reject:'반려',offer:'지원 차량 제안',
    approve:'대차 승인',ack:'대차 실차 확인',finish:'조치 완료',return:'원차 복귀 승인',returned:'원차 실차 확인',cancel:'요청 취소'};
  const roles={driver:'기사',manager:'소장',center:'정비부',master:'마스터'};
  const inspectionStates={submitted:'점검 제출',received:'정비 접수',working:'정비 중',done:'정비 완료'};
  const inspectionItems=['제동장치','조향장치','등화장치','판금할 곳','도색할 곳','유리 파손','냉·난방장치','소화기','안전망치','카메라'];
  const needsText=new Set(['comment','reject','cancel','finish']);
  const label=(map,key)=>Object.prototype.hasOwnProperty.call(map,key)?map[key]:'';
  const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const brief=c=>[c.source+' → '+c.target,c.route+'번',c.seq?c.seq+'순':'',c.trip?c.trip+'탕':''].filter(Boolean).join(' · ');
  function render(root,ctx){
    const {data,role}=ctx;
    const driver=role==='driver',staff=role==='manager'||role==='center';
    const availableKinds=role==='manager'?Object.keys(kinds):role==='center'?['maintenance']:[];
    const state=ctx.drafts.office||(ctx.drafts.office={opened:new Set(),drafts:new Map()});
    const current=()=>ctx.active()&&root.contains(panel);
    const prev=root.ownerDocument.activeElement;
    const prevKey=prev&&root.contains(prev)&&prev.dataset.boKey;
    const saved=prevKey?[prev.selectionStart,prev.selectionEnd]:null;
    const draft=(key,initial={})=>{
      if(!state.drafts.has(key))state.drafts.set(key,initial);
      return state.drafts.get(key);
    };
    const select=(name,title,items,value,key,format=v=>v)=>
      `<label>${esc(title)}<select name="${name}" data-bo-key="${esc(key+'-'+name)}" required>
        <option value="">선택</option>${items.map(v=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(format(v))}</option>`).join('')}
      </select></label>`;
    const note=(key,value,title,limit=500)=>`<label>${title}<textarea name="text" rows="2" data-bo-key="${esc(key+'-text')}" maxlength="${limit}">${esc(value)}</textarea></label>`;
    const button=(action,title,extra='')=>`<button type="submit" value="${action}" ${extra}>${title}</button>`;
    const detail=(key,title,body)=>`<details data-bo-id="${esc(key)}" ${state.opened.has(key)?'open':''}><summary>${title}</summary>${body}</details>`;
    function parking(){
      const p=data.parking;
      if(!p?.location)return '';
      const rows=p.vehicles||[];
      return `<section class="bo-park"><h2>야간 차박</h2><strong>${esc(p.location)}</strong>
        <div class="bo-hint">${esc(p.effective)}부터 · 주차 확인은 정비 입고나 운행 종료를 대신하지 않습니다.</div>
        ${rows.map((v,i)=>{
          const key='park-'+v.vehicle;
          return `<div class="bo-vehicle"><b>${esc(v.vehicle)}호</b><span>${v.parked?'주차 확인 · '+esc(v.at):'미확인'}</span></div>
            ${v.parked&&v.note?`<p>${esc(v.note)}</p>`:''}
            ${driver&&p.canConfirm!==false&&!v.parked?`<form data-park="${i}">${note(key,draft(key).text,'주차 메모 (선택)',180)}
              ${button('park',esc(v.vehicle)+'호 주차 확인')}</form>`:''}`;
        }).join('')}
        ${!rows.length&&driver?'<p>이 근무의 배정 차량을 확인해 주세요.</p>':''}
      </section>`;
    }
    const vehiclesFor=k=>(k==='loan'?data.loanVehicles:data.vehicles)||[];
    function newRequest(){
      if(!staff||!data.targetOffice||!data.vehicles?.length)return '';
      const d=draft('create',{kind:availableKinds[0]});
      const list=vehiclesFor(d.kind),loan=d.kind==='loan';
      return detail('create',esc(data.targetOffice)+' 영업소에 협조 요청',
        `<form data-open>
          <div class="bo-grid">${select('kind','업무',availableKinds,d.kind,'create',k=>kinds[k])}
          ${select('vehicle','요청 차량',list,d.vehicle,'create',v=>v+'호')}
          <label>적용 탕${loan?' (필수)':' (선택)'}<input type="number" name="trip" min="1" max="20" step="1" inputmode="numeric" data-bo-key="create-trip" value="${esc(d.trip)}" ${loan?'required':''}></label></div>
          ${loan?'<div class="bo-hint">확정 배차가 있는 차량만 대차를 요청할 수 있습니다.</div>':''}
          ${note('create',d.text,'요청 내용 (필수)')}
          ${button('open','협조 요청 보내기',list.length?'':'disabled')}
        </form>`);
    }
    const allowed=c=>(c.actions||[]).filter(a=>a!=='open'&&label(actions,a)&&
      (driver?['ack','returned'].includes(a):staff&&!['ack','returned'].includes(a)));
    function card(c,i){
      const key='case-'+c.id, d=draft(key), options=allowed(c);
      const inspect=!driver&&c.inspection&&label(inspectionStates,c.inspection.status);
      const defects=inspect?(c.inspection.defects||[]).map(n=>inspectionItems[n-1]).filter(Boolean):[];
      const history=(c.history||[]).map(h=>`<li><strong>${esc(label(actions,h.action))}</strong>
        <small>${esc([h.office,label(roles,h.role),driver?'':h.name,h.at].filter(Boolean).join(' · '))}</small>
        ${!driver&&h.text?`<p>${esc(h.text)}</p>`:''}</li>`).join('');
      const title=`<span class="bo-status">${esc(label(states,c.status))}</span>${esc(label(kinds,c.kind))} · ${esc(c.vehicle)}호${c.offerVehicle?' → '+esc(c.offerVehicle)+'호':''}
        <small>${esc(brief(c))}</small>${inspect?`<small>일일점검 · ${esc(inspect)}${defects.length?' · '+esc(defects.join(', ')):''}</small>`:''}`;
      const offer=options.includes('offer'), free=data.freeVehicles||[];
      const editor=options.length?`<form data-case="${i}">
        ${offer?select('offerVehicle','제안할 지원 차량',free,d.offerVehicle,key,v=>v+'호').replace(' required>','>'):''}
        ${offer&&!free.length?'<p>지금 제안할 수 있는 차량이 없습니다.</p>':''}
        ${driver?'<p>탑승할 차량의 번호를 직접 확인한 후 진행하세요.</p>':note(key,d.text,'답글 또는 처리 내용')}
        <div class="bo-buttons">${options.map(a=>button(a,actions[a],a==='offer'&&!free.length?'disabled':'')).join('')}</div>
      </form>`:'';
      return detail(key,title,`<ol>${history}</ol>${editor}`);
    }
    const cases=data.cases||[];
    root.innerHTML=`<div class="bf-office">
      ${parking()}
      <section><h2>${driver?'내 차량 지원 내역':'영업소 간 업무 협조'} <span>${cases.length}건</span></h2>
      <div class="bo-hint">${driver?'대차 승인 후 차량을 직접 확인하세요.':'업무에 필요한 내용만 입력하세요. 담당 영업소끼리 공유되며 확정 배차와 운행기록은 그대로 유지됩니다.'} 긴급한 경우 기존 비상 연락 절차를 이용하세요.</div>
      ${newRequest()}${cases.map(card).join('')||'<p>표시할 협조 내역이 없습니다.</p>'}</section></div>`;
    const panel=root.querySelector('.bf-office');
    for(const el of panel.querySelectorAll('[data-bo-id]'))el.ontoggle=()=>{
      if(!current())return;
      if(el.open)state.opened.add(el.dataset.boId);else state.opened.delete(el.dataset.boId);
    };
    for(const form of panel.querySelectorAll('form')){
      const parkingRow=Object.prototype.hasOwnProperty.call(form.dataset,'park')&&data.parking.vehicles[form.dataset.park];
      const request=Object.prototype.hasOwnProperty.call(form.dataset,'case')&&cases[form.dataset.case];
      const key=parkingRow?'park-'+parkingRow.vehicle:request?'case-'+request.id:'create';
      const d=draft(key);
      form.oninput=form.onchange=e=>{
        const el=e.target;
        if(!current()||!['vehicle','kind','trip','text','offerVehicle'].includes(el.name))return;
        d[el.name]=el.value;
        if(el.name==='kind'&&e.type==='change'){
          if(!vehiclesFor(d.kind).includes(d.vehicle))d.vehicle='';
          state.opened.add('create');ctx.redraw();
        }
      };
      form.onsubmit=async event=>{
        event.preventDefault();
        if(!current())return;
        const action=event.submitter?.value;
        const text=String(d.text||'').trim();
        let body,question;
        if(parkingRow){
          if(action!=='park'||!driver||data.parking.canConfirm===false||parkingRow.parked)return;
          body={vehicle:parkingRow.vehicle,note:text};
          question=body.vehicle+'호의 주차를 확인하시겠습니까?\n'+data.parking.location;
        }else if(request){
          if(!allowed(request).includes(action))return;
          if(needsText.has(action)&&!text)return ctx.notify('답글이나 처리 내용을 입력하세요.');
          body={action,caseId:request.id,version:request.version};
          if(!driver&&text)body.text=text;
          if(action==='offer'){
            if(!data.freeVehicles?.includes(d.offerVehicle))return ctx.notify('제안할 차량을 선택하세요.');
            body.offerVehicle=d.offerVehicle;
          }
          const loan=body.offerVehicle||request.offerVehicle;
          if(action!=='comment')question=brief(request)+'\n원차 '+request.vehicle+'호'+(loan?' · 대차 '+loan+'호':'')+'\n'+actions[action]+' 처리하시겠습니까?';
        }else{
          if(action!=='open'||!staff||!availableKinds.includes(d.kind))return;
          if(!vehiclesFor(d.kind).includes(d.vehicle))return ctx.notify('요청 차량을 확인하세요.');
          if(!text)return ctx.notify('업무 요청 내용을 입력하세요.');
          body={action,kind:d.kind,vehicle:d.vehicle,text};
          if(d.trip||d.kind==='loan'){
            if(!/^([1-9]|1[0-9]|20)$/.test(d.trip||''))return ctx.notify('탕 번호는 1~20으로 입력하세요.');
            body.trip=Number(d.trip);
          }
          question=data.targetOffice+' 영업소에 '+body.vehicle+'호 '+kinds[d.kind]+' 요청을 보내시겠습니까?';
        }
        if(question&&!global.confirm(data.date+' · '+data.shift+'조\n'+question))return;
        if(await ctx.send(parkingRow?'park':'case',body)){
          state.drafts.delete(key);
          if(key==='create')state.opened.delete(key);
          if(ctx.active())ctx.redraw();
        }
      };
    }
    if(saved){
      const field=[...panel.querySelectorAll('[data-bo-key]')].find(el=>el.dataset.boKey===prevKey);
      if(field){field.focus({preventScroll:true});if(saved[0]!=null)field.setSelectionRange(...saved);}
    }
  }
  global.BusFieldOffice={render};
})(window);
