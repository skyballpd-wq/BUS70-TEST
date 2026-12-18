/* Private route-wide view. No customer records enter persistent browser storage. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.Bus70ManagerLive=api;})(typeof window==='object'?window:this,function(root){
  'use strict';
  let cfg,epoch=0,timer,paintTimer,opened=false,busy=false,data=new Map(),errors=new Map(),retry=new Map(),alerts=new Map(),preferences={},voice=false,speaking=null;
  const policy=typeof module==='object'&&module.exports?require('./manager-gap-alerts'):root.Bus70GapAlerts;
  function model(value,now){
    const age=value.fetchedAt?(now-Number(value.fetchedAt))/1000:NaN,fresh=value.available&&!value.error&&age>=0&&age<=60;
    const stops=value.stops||[],vehicles=age>=0&&age<=180?(value.vehicles||[]):[],legs=[];
    for(const direction of [...new Set(stops.map(s=>s.direction).filter(Boolean))]){
      const routeStops=stops.filter(s=>s.direction===direction).sort((a,b)=>a.order-b.order),groups=[];
      for(const stop of routeStops){const buses=vehicles.filter(v=>v.direction===direction&&Number(v.matchedStopOrder)===Number(stop.order));if(buses.length)groups.push({stop,buses,index:routeStops.indexOf(stop)});}
      groups.forEach((g,i)=>{
        const front=groups[i+1];g.fresh=fresh;g.sameStop=g.buses.length>1;
        g.gap=fresh&&front&&g.buses.length===1&&front.buses.length===1?front.index-g.index:null;
        const observed=g.buses[0]?.front;g.minutes=g.gap!==null&&observed?.gapEstimateBasis==='OBSERVED_STOP_INTERVAL'&&Number.isFinite(observed.estimatedGapMinutes)?observed.estimatedGapMinutes:null;
      });
      legs.push({direction,stops:routeStops,start:routeStops[0]?.name,end:routeStops.at(-1)?.name,groups:groups.reverse()});
    }
    const missing=(value.roster||[]).filter(r=>!fresh||!vehicles.some(v=>v.vehicleId===r.vehicleId));
    return {fresh,age:Number.isFinite(age)?Math.max(0,Math.floor(age)):null,legs,missing,count:vehicles.length,unmapped:Number(value.unmappedCount)||0};
  }
  const node=(tag,text,cls)=>{const n=root.document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const session=()=>cfg?.session()||{},allowed=()=>opened&&session().token&&['MASTER','MANAGER'].includes(session().role);
  // The live board owns a separate filter. Dispatch, attendance and notice forms keep their own route.
  let scope=null,office='ALL',choice='ALL',filters,original,heading,identity='';
  const officeLabel=name=>name==='ALL'?'전체 영업소':name==='미지정'?'소속 확인 필요':name==='본사'?name:name+'영업소';
  const observation=r=>scope?.observations.includes(r);
  const ownerOf=r=>scope.offices.find(o=>o.routes.includes(r)).name;
  function validScope(s){
    if(!s?.ok||s.scopeVersion!==1||s.role!==session().role||!Array.isArray(s.offices)||!s.offices.length||!Array.isArray(s.observations))return false;
    if(s.role==='MANAGER'&&(s.offices.length!==1||s.offices[0]?.name==='미지정'))return false;
    const seen=new Set(),names=new Set();
    for(const o of s.offices){
      if(!o||!o.name||o.name==='ALL'||names.has(o.name)||!Array.isArray(o.routes))return false;
      names.add(o.name);
      for(const r of o.routes){
        if(typeof r!=='string'||!/^[A-Z]?\d+(?:-\d+)?$/.test(r)||seen.has(r))return false;
        seen.add(r);
      }
    }
    return s.observations.every(r=>seen.has(r))&&(!seen.has('75')||s.observations.includes('75'));
  }
  function liveRoutes(s,officeName,selection){
    const list=(s?.offices||[]).filter(o=>officeName==='ALL'||o.name===officeName).flatMap(o=>o.routes);
    return list.filter(r=>selection==='ALL'||selection===r);
  }
  const routes=()=>liveRoutes(scope,office,choice);
  const panel=()=>root.document.getElementById('managerLivePanel');
  const signedIn=()=>allowed()&&identity===JSON.stringify(session());
  function resetView(){
    ++epoch;busy=false;alerts.clear();data.clear();errors.clear();retry.clear();
    if(speaking){root.speechSynthesis?.cancel();speaking=null;}
    resize?.disconnect();panel()?.replaceChildren();
  }
  function loadFilters(){
    filters.replaceChildren();
    if(heading)heading.el.textContent=officeLabel(office);
    const add=(id,title,items,value,change)=>{
      const label=node('label',title),select=node('select');label.htmlFor=select.id=id;
      for(const [key,text] of items){const o=node('option',text);o.value=key;select.append(o);}
      select.value=value;select.style.cssText='width:100%;min-height:44px;box-sizing:border-box';
      select.onchange=()=>{if(signedIn()&&scope){change(select.value);resetView();loadFilters();render();restartPolling();}};
      filters.append(label,select);
    };
    if(scope.role==='MASTER')add('managerLiveOffice','영업소',
      [['ALL','전체 영업소'],...scope.offices.map(o=>[o.name,officeLabel(o.name)+' · '+o.routes.length+'개 노선'])],
      office,v=>{office=v;choice='ALL';});
    const items=liveRoutes(scope,office,'ALL');
    add('managerLiveRoute','관리 노선',[['ALL','전체 노선 현황'],...items.map(r=>[r,r+'번'+(observation(r)?' · 차량 조회':'')+(office==='ALL'?' · '+officeLabel(ownerOf(r)):'')])],choice,v=>{choice=v;});
  }
  function unavailable(){
    resetView();scope=null;filters.replaceChildren(node('p','관리 노선 확인 필요'));
    const again=node('button','관제 권한 다시 확인');again.type='button';again.onclick=()=>poll();
    panel().append(node('p','영업소와 조회 권한을 확인할 수 없습니다. 연결 또는 계정의 영업소 설정을 확인하세요.'),again);
  }
  function observationLink(){
    const a=node('a','75번 경기버스정보 열기 ↗');
    a.href='https://www.gbis.go.kr/gbis2014/schBus.action?cmd=mainSearchText&gubun=busInfo&searchText=75&routeId=210000038';
    a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
    a.style.cssText='display:inline-block;padding:8px 0;color:#125892;font-weight:bold';
    return a;
  }
  function validObservation(value){
    return value?.observationOnly===true&&value.source==='GYEONGGI_BUS_LOCATION_V2'
      &&Array.isArray(value.stops)&&Array.isArray(value.vehicles);
  }
  function preference(route){try{return policy.settings(preferences[route]);}catch(ignore){return policy.settings();}}
  function preferenceKey(){return 'bus70-manager-gap-settings-'+session().driverId;}
  function controls(host){
    if(host.querySelector('.manager-live-data'))return;
    host.replaceChildren(node('h2',officeLabel(office)+' · '+(choice==='ALL'?'전체 차량 간격':choice+'번 차량 간격')));
    host.append(node('p','오늘 운행 차량을 45초마다 조회합니다. 차량 전용 노선은 배차·기사 정보가 표시되지 않습니다.','manager-live-meta'));
    host.append(node('p','점 하나는 정류장 하나입니다. 차량번호 옆 숫자는 앞차까지의 정류장 수입니다. 노선을 누르면 상세 위치가 열립니다.','manager-live-meta'));
    if(routes().includes('75'))host.append(observationLink());
    if(office==='미지정'||(office==='ALL'&&scope.offices.some(o=>o.name==='미지정'&&o.routes.length)))host.append(node('p','소속 확인 필요로 표시된 노선은 마스터만 조회할 수 있습니다.','manager-live-meta'));
    const tools=node('div',undefined,'inline-actions'),refresh=node('button','새로고침'),audio=node('button','경고 음성 켜기');refresh.type=audio.type='button';refresh.onclick=()=>{if(!busy){retry.clear();poll();}};
    audio.onclick=()=>{voice=!voice;audio.textContent=voice?'경고 음성 끄기':'경고 음성 켜기';if(!voice&&speaking){root.speechSynthesis?.cancel();speaking=null;}if(voice)announce();};tools.append(refresh,audio);host.append(tools);
    const details=node('details'),summary=node('summary','노선별 경고 기준'),form=node('form',undefined,'manager-gap-settings');details.append(summary,form);
    const select=node('select');select.setAttribute('aria-label','경고 기준 노선');routes().filter(r=>!observation(r)).forEach(route=>{const o=node('option',route+'번');o.value=route;select.append(o);});form.append(select);details.hidden=audio.hidden=!select.options.length;
    const inputs={};for(const [key,label,min,max] of [['holdSeconds','지속 시간(초)',60,1800],['closeStops','가까움 정류장 수',0,10],['minMinutes','좁음 시간(분)',0,60],['maxMinutes','벌어짐 시간(분)',0,120]]){const wrap=node('label',label),input=node('input');input.type='number';input.min=min;input.max=max;input.step=key.includes('Minutes')?'0.5':'1';input.required=true;wrap.append(input);form.append(wrap);inputs[key]=input;}
    const fill=()=>{const p=preference(select.value);Object.keys(inputs).forEach(k=>inputs[k].value=p[k]);};select.onchange=fill;fill();
    form.append(node('p','초기값: 2정류장 이하가 180초 지속. 시간 간격 기준은 노선에 맞춰 설정하세요. 0은 해당 조건을 끕니다.'));
    const save=node('button','기준 적용'),message=node('p');save.type='submit';form.append(save,message);form.onsubmit=e=>{e.preventDefault();try{const p=policy.settings(Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,Number(n.value)])));preferences[select.value]=p;alerts.delete(select.value);try{root.localStorage.setItem(preferenceKey(),JSON.stringify(preferences));}catch(ignore){}message.textContent='이 기기에 적용했습니다. 새 관측부터 지속 시간을 계산합니다.';render();}catch(error){message.textContent=error.message;}};host.append(details);
    const body=node('div',undefined,'manager-live-data');host.append(body);
  }
  function compose(alert,audience,driver){
    const value=data.get(alert.route),current=alerts.get(alert.route)?.[alert.key];
    if(observation(alert.route)||!signedIn()||!routes().includes(alert.route)||!current?.active||!current.acknowledged||!value||!model(value,Date.now()).fresh)return;
    if(audience==='DRIVER'&&!driver?.driverId)return;
    cfg.compose?.(policy.draft(current,audience,driver));
  }
  function announce(){
    if(!voice||!signedIn()||root.document.hidden||speaking||!root.speechSynthesis||root.speechSynthesis.speaking||root.speechSynthesis.pending)return;
    const now=Date.now(),candidate=[...alerts.values()].flatMap(a=>Object.values(a)).find(a=>a.active&&!a.acknowledged&&now-a.lastAt<=60000&&(!a.spokenAt||now-a.spokenAt>=600000));
    if(!candidate)return;const e=epoch,speech=new root.SpeechSynthesisUtterance(candidate.route+'번 차량 간격 '+(candidate.kind==='CLOSE'?'좁음':'벌어짐')+' 상태가 지속됩니다. 운행 상황을 확인해 주세요.');speech.lang='ko-KR';
    speaking=speech;speech.onstart=()=>{if(e!==epoch||!allowed()||!voice||root.document.hidden){root.speechSynthesis.cancel();return;}candidate.spokenAt=Date.now();};speech.onend=speech.onerror=()=>{if(speaking===speech)speaking=null;};root.speechSynthesis.speak(speech);
  }
  function renderAlerts(box,route,fresh){
    for(const alert of Object.values(alerts.get(route)||{}).filter(a=>a.active)){
      const card=node('article',undefined,'manager-gap-warning');card.setAttribute('role','status');
      const number=v=>String(v.vehicleNo||'').match(/\d{4}$/)?.[0]||'번호 미확인';
      card.append(node('strong',(alert.kind==='CLOSE'?'간격 좁음':'간격 벌어짐')+' 주의 · '+Math.floor((alert.lastAt-alert.since)/1000)+'초 지속'),node('p',number(alert.bus)+'호 ↔ '+number(alert.peer)+'호 · '+alert.stop+' · '+alert.gap+'정류장'+(alert.minutes===null?'':' · 관측 약 '+alert.minutes+'분')));
      const actions=node('div',undefined,'inline-actions'),ack=node('button',alert.acknowledged?'확인함':'소장 확인');ack.type='button';ack.disabled=!fresh||alert.acknowledged;ack.onclick=()=>{alert.acknowledged=true;render();};actions.append(ack);
      for(const bus of [alert.bus,alert.peer]){const b=node('button',number(bus)+'호 기사 공지');b.type='button';b.disabled=!fresh||!alert.acknowledged||!bus.driverId;b.title=bus.driverId?'현재 배차 대상을 다시 확인한 뒤 공지 작성':'현재 기사 배차 확인 필요';b.onclick=()=>compose(alert,'DRIVER',bus);actions.append(b);}
      for(const [audience,label] of [['ROUTE','이 노선 공지'],['WORKING','전체 노선 공지']]){const b=node('button',label);b.type='button';b.disabled=!fresh||!alert.acknowledged;b.onclick=()=>compose(alert,audience);actions.append(b);}card.append(actions);box.append(card);
    }
  }
  function indicator(g,p){
    if(g.gap===null)return '';
    if((p.closeStops&&g.gap<=p.closeStops)||(p.minMinutes&&g.minutes!==null&&g.minutes<=p.minMinutes))return '좁음';
    return p.maxMinutes&&g.minutes!==null&&g.minutes>=p.maxMinutes?'벌어짐':'';
  }
  // Positions use the stop occurrence in this direction, never the stop name.
  function stopLine(leg,pref){
    const line=node('span',undefined,'stop-line');
    const percent=i=>leg.stops.length===1?50:100*i/(leg.stops.length-1);
    const at=new Map(leg.groups.map(g=>[g.index,g]));
    leg.stops.forEach((st,i)=>{
      const group=at.get(i),x=percent(i),kind=group&&indicator(group,pref);
      const dot=node('span',undefined,'stop-dot'+(group?' occupied':'')+(kind?' flagged':''));
      dot.style.left=x+'%';dot.title=(i+1)+' · '+st.name;dot.setAttribute('aria-hidden','true');
      line.append(dot);
      if(!group)return;
      if(kind){
        const seg=node('span',undefined,'stop-segment');
        seg.style.left=x+'%';seg.style.width=(percent(i+group.gap)-x)+'%';line.append(seg);
      }
      for(const v of group.buses){
        const plate=String(v.vehicleNo||'').match(/\d{4}$/)?.[0]||'미상';
        const badge=node('span',undefined,'route-pair'+(kind?' flagged':''));
        badge.dataset.x=String(x);
        const text=group.sameStop?'동일':group.gap===null?'':String(group.gap);
        badge.append(node('b',plate,'route-bus'));
        if(text)badge.append(node('span',text,'gap-tag'));
        badge.title=plate+'호 · '+st.name+(group.sameStop?' · 같은 정류장':group.gap===null?'':' · 앞차까지 '+group.gap+'정류장 '+kind);
        badge.setAttribute('aria-label',badge.title);
        const stem=node('span',undefined,'stop-stem');stem.style.left=x+'%';
        line.append(stem,badge);
      }
    });
    return line;
  }
  // Keep dots fixed. Stagger nearby plates and clamp the endpoint labels inside the panel.
  function pack(line){
    const w=line.clientWidth,ends=[];
    if(!w)return;
    const labels=Array.from(line.querySelectorAll('.route-pair'),b=>[b,b.offsetWidth]);
    for(const [badge,width] of labels){
      const x=Number(badge.dataset.x)*w/100,left=Math.max(0,Math.min(x-width/2,w-width));
      let lane=0;
      while(ends[lane]>left-4)lane++;
      ends[lane]=left+width;
      badge.style.left=left+'px';badge.style.top=(14+lane*26)+'px';
      badge.previousElementSibling.style.height=(14+lane*26)+'px';
    }
    line.style.height=(18+26*ends.length)+'px';
  }
  let resize;
  function overview(body,route,m,box){
    const tile=node('button',undefined,'route-snapshot'),pref=preference(route);
    tile.type='button';
    tile.onclick=()=>{box.scrollIntoView({block:'start'});box.focus({preventScroll:true})};
    const groups=m?.legs.flatMap(l=>l.groups)||[];
    const counts=['좁음','벌어짐'].map(k=>groups.filter(g=>indicator(g,pref)===k).length);
    tile.append(node('strong',route+'번'),node('span',!m?(errors.get(route)||'조회 중'):!m.fresh?'간격 미수신':m.count+'대 · '+m.age+'초 전'));
    if(scope.role==='MASTER')tile.append(node('span',officeLabel(ownerOf(route))));
    if(observation(route))tile.append(node('span','경기버스정보 · 차량 전용'));
    if(m?.fresh){
      const n=groups.filter(g=>g.gap!==null).length;
      tile.append(node('b',n?(pref.closeStops||pref.minMinutes?'좁음 '+counts[0]+'곳':'좁음 기준 꺼짐')+(pref.maxMinutes?' · 벌어짐 '+counts[1]+'곳':''):'간격 비교 대기',counts.some(Boolean)?'attention':''));
      if(m.missing.length||m.unmapped)tile.append(node('span','위치 미확인 '+m.missing.length+'대 · 미매칭 '+m.unmapped+'대'));
      for(const leg of m.legs){
        const strip=node('span',undefined,'route-strip');
        strip.append(node('span',leg.start+' → '+leg.end+'　·　'+leg.stops.length+'개 정류장','route-bound'));
        strip.append(stopLine(leg,pref));
        if(!leg.groups.length)strip.append(node('span','위치 수신 차량 없음'));
        tile.append(strip);
      }
    }
    body.append(tile);
  }
  function render(){
    const host=root.document.getElementById('managerLivePanel');if(!host||!opened)return;
    if(!signedIn()){close();return;}
    if(!scope)return;
    resize?.disconnect();
    controls(host);const c=cfg.context(),body=host.querySelector('.manager-live-data');body.replaceChildren();
    if(!routes().length){body.append(node('p','이 영업소에 확정된 관리 노선이 없습니다.'));return;}
    if(c.date!==c.today){body.append(node('p','오늘 날짜를 선택하면 전체 운행 차량 위치를 확인할 수 있습니다.'));return;}
    const deck=node('div',undefined,'route-deck');
    deck.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%,455px),1fr))';
    const current=routes(),fresh=current.map(r=>data.get(r)).filter(v=>v&&model(v,Date.now()).fresh);
    const total=fresh.reduce((sum,v)=>sum+(v.vehicles||[]).length,0);
    body.append(node('p','위치 수신 '+fresh.length+' / '+current.length+'개 노선 · '+(fresh.length?total+'대 표시':'조회 대기')+' · 미수신 노선은 합계에서 제외','manager-live-meta'),deck);
    for(const route of routes()){
      const value=data.get(route),box=node('section',undefined,'manager-live-route');box.append(node('h3',route+'번'));
      box.tabIndex=-1;
      if(scope.role==='MASTER')box.append(node('p',officeLabel(ownerOf(route)),'manager-live-meta'));
      if(observation(route)&&route!=='75')box.append(node('p','경기버스정보 · 차량 위치만 조회합니다.','manager-live-meta'));
      if(route==='75')box.append(node('p','경기버스정보 · 오전·오후 교대 노선 · 차량 위치만 조회합니다.','manager-live-meta'));
      if(!value){overview(deck,route,null,box);box.append(node('p',errors.get(route)||'차량 위치 조회 중'));body.append(box);continue;}
      const m=model(value,Date.now());overview(deck,route,m,box);box.classList.toggle('stale',!m.fresh);
      box.append(node('p',(m.fresh?'조회 차량 '+m.count+'대':'이전 위치 · 현재 간격 미확인')+' · '+(m.age===null?'조회 시각 없음':m.age+'초 전 조회')+(errors.get(route)?' · '+errors.get(route):''),'manager-live-meta'));
      if(m.fresh&&!observation(route))renderAlerts(box,route,true);const legs=node('div',undefined,'manager-live-legs');
      for(const leg of m.legs){const area=node('div');area.append(node('h4',leg.start+' → '+leg.end));const list=node('ol',undefined,'manager-live-track');
        for(const g of leg.groups){const row=node('li');row.append(node('strong',g.stop.name));
          for(const v of g.buses){row.append(node('span',(String(v.vehicleNo||'').match(/\d{4}$/)?.[0]||'번호 미확인')+'호'+(observation(route)?'':' · '+(v.sequence?v.sequence+'순차 · ':'')+(v.driverName||'기사 확인 중'))));}
          let gap=!m.fresh?'이전 위치 · 간격 표시 중지':g.sameStop?'같은 정류장 · 앞뒤 순서 확인 중':g.gap===null?'앞쪽 간격 확인 대기':'앞쪽 '+g.gap+'정류장 · '+(g.minutes===null?'통과시각 관측 중':'관측 약 '+g.minutes+'분');
          row.append(node('small',gap,'manager-live-gap'+(indicator(g,preference(route))?' close':'')));list.append(row);
        }
        if(!leg.groups.length)area.append(node('p','현재 표시할 위치 없음'));area.append(list);legs.append(area);
      }box.append(legs);
      if(!observation(route)&&m.missing.length)box.append(node('p','배차 차량 중 위치 미확인: '+m.missing.map(r=>(String(r.vehicleNo).match(/\d{4}$/)?.[0]||'번호 미확인')+'호').join(', ')+' · 미수신만으로 고장·운행 종료를 판단하지 않습니다.','manager-live-missing'));
      if(m.unmapped)box.append(node('p','정류장·운행상태 확인 필요 '+m.unmapped+'대','manager-live-missing'));
      body.append(box);
    }
    if(!resize&&root.ResizeObserver)resize=new root.ResizeObserver(entries=>entries.forEach(e=>pack(e.target)));
    deck.querySelectorAll('.stop-line').forEach(line=>{pack(line);resize?.observe(line)});
    announce();
  }
  async function poll(){
    if(!signedIn()||root.document.hidden||busy)return;
    const context=cfg.context(),cycleStart=Date.now(),e=epoch;busy=true;
    const current=()=>e===epoch&&signedIn()&&cfg.context().date===context.date;
    const request=extra=>cfg.api({action:'managerAccountUpsert',operation:'managerRouteLive',token:session().token,date:context.date,...extra});
    try{
      let next;
      try{next=await request({route:'ALL',scopeOnly:true});}catch(ignore){}
      if(!current())return;
      if(!validScope(next)){unavailable();return;}
      if(JSON.stringify(scope)!==JSON.stringify(next)){
        if(scope){open();return;}
        scope=next;office=scope.role==='MASTER'?'ALL':scope.offices[0].name;
        choice='ALL';loadFilters();render();
      }
      if(context.date!==context.today)return;
      const selected=routes();
      const worker=async()=>{
        while(selected.length&&current()&&!root.document.hidden){
          const route=selected.shift();
          if((retry.get(route)||0)>cycleStart)continue;
          try{
            const r=await request({route});
            if(!current())return;
            if(!r?.ok||r.route!==route||r.date!==context.date){
              if(!r?.ok){unavailable();return;}
              throw Error('Mismatched route or date');
            }
            if(observation(route)&&!validObservation(r))throw Error('Invalid observation');
            if(r.available&&!r.error)data.set(route,r);
            else {const old=data.get(route);data.set(route,old?{...old,error:r.error||'UNAVAILABLE'}:r);}
            errors.set(route,r.error||!r.available?r.message||'위치 미수신':'');
            const value=data.get(route);
            if(!observation(route))alerts.set(route,policy.update(alerts.get(route)||{},route,model(value,Date.now()),Number(value.fetchedAt),Date.now(),preference(route)));
            retry.set(route,Math.max(cycleStart+45000,Number(r.retryAt)||0));
          }catch(error){
            if(!current())return;
            alerts.delete(route);errors.set(route,'연결 지연 · 다시 확인 중');
            const old=data.get(route);if(old)data.set(route,{...old,error:'NETWORK'});
            retry.set(route,cycleStart+45000);
          }
          render();
        }
      };
      await Promise.all(Array.from({length:Math.min(2,selected.length)},worker));
    }finally{if(e===epoch){busy=false;render();}}
  }
  function close(){
    opened=false;identity='';scope=null;voice=false;
    clearInterval(timer);clearInterval(paintTimer);resetView();
    filters?.remove();filters=null;
    if(original)original.el.hidden=original.hidden;
    if(heading)heading.el.textContent=heading.text;
    original=null;heading=null;
  }
  function open(){
    close();opened=true;
    if(!allowed()||!panel()){opened=false;return;}
    identity=JSON.stringify(session());
    preferences={};try{preferences=JSON.parse(root.localStorage.getItem(preferenceKey())||'{}');}catch(ignore){}
    const field=root.document.getElementById('managerRoute')?.parentElement;
    const title=root.document.querySelector('#managerWorkspace .workspace-heading .eyebrow');
    if(title){heading={el:title,text:title.textContent};title.textContent='관제 영업소 확인 중';}
    filters=node('div');filters.id='managerLiveFilters';filters.style.minWidth='0';
    if(field){original={el:field,hidden:field.hidden};field.hidden=true;field.before(filters);}
    else panel().before(filters);
    filters.append(node('p','관리 노선 조회 중'));
    panel().append(node('p','영업소별 관제 권한을 확인하고 있습니다.'));
    paintTimer=setInterval(render,5000);
    return restartPolling();
  }
  function restartPolling(){
    clearInterval(timer);timer=setInterval(poll,45000);
    return poll();
  }
  function init(config){cfg=config;root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden){alerts.clear();if(speaking){root.speechSynthesis?.cancel();speaking=null;}}else{render();poll();}});}
  return {model,init,open,close,poll,liveRoutes,valid75:validObservation,validScope};
});
