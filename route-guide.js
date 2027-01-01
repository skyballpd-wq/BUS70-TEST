/* Foreground read-only guidance from ordered, server-checked GBIS occurrences.
   A vehicle reference is not proof of a GPS fix, arrival or duty event. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BusRouteGuide = api;
})(globalThis, function() {
  'use strict';

  const panels = new WeakMap(), voices = new WeakMap();
  const number = s => String(s.number || '').trim().replace(/^(\d{2})-(\d{3})$/, '$1$2');
  const ars = s => number(s).replace(/^(\d{2})(\d{3})$/, '$1-$2');
  const skipped = s => s.skip === true || /미정차/.test(s.name);
  const temporary = (s, date) => number(s) === '15346' && s.seoul && !skipped(s) &&
    date >= '2026-10-20' && date <= '2032-04-29';
  function profile(d) {
    const g = d.guide42, stops = g?.stops;
    if (!Array.isArray(stops) || stops.length < 3 || stops.length > 500) return null;
    if (!stops.every((s,i) => s && s.order === i+1 && typeof s.name === 'string' &&
      s.name.trim() && s.name.length <= 120 && String(s.externalStopId || '').trim() &&
      typeof s.seoul === 'boolean' && typeof s.skip === 'boolean' && typeof s.turnaround === 'boolean')) return null;
    const turns = stops.filter(s => s.turnaround);
    if (turns.length !== 1 || turns[0].order === 1 || turns[0].order === stops.length ||
        [turns[0],stops[0],stops.at(-1)].some(skipped)) return null;
    const turn = turns[0], seoul = stops.filter(s => s.seoul);
    if (!turn.seoul || !seoul.length || seoul.at(-1).order - seoul[0].order + 1 !== seoul.length) return null;
    const verified = g.verified === true && !stops.some(s => !s.skip && skipped(s));
    const line = Number.isSafeInteger(g.linePoints) && g.linePoints > 1 ? g.linePoints : 0;
    return {stops, turn, seoul, verified, line,
      key:JSON.stringify([d.date,verified,line,stops.map(s => [s.order,s.name,s.seoulName,number(s),s.externalStopId,s.turnaround,s.seoul,s.skip])])};
  }
  function add(host,tag,text,css) {
    const n = host.ownerDocument.createElement(tag);
    if (css) n.className = css;
    if (text) n.textContent = text;
    host.append(n);
    return n;
  }
  function label(s, date) {
    return s.name + (skipped(s) && !/미정차/.test(s.name) ? ' (미정차)' : '') +
      (number(s) ? ' · ' + ars(s) : '') + (s.turnaround ? ' · 회차 기준' : '') +
      (temporary(s,date) ? ' · 임시 이전' : '');
  }
  function list(panel,rows,title,date) {
    const {box,p,entries} = panel, details = add(box,'details'), pass = rows.filter(skipped).length;
    add(details,'summary',title+' · 정차 '+(rows.length-pass)+'곳 · 미정차 '+pass+'곳');
    for (const back of [false,true]) {
      const leg = rows.filter(s => (s.order > p.turn.order) === back);
      if (!leg.length) continue;
      add(details,'h4',back ? '회차 후 · '+p.stops.at(-1).name+' 방면' : p.turn.name+' 방면');
      const ol = add(details,'ol',null,'rg-list');
      for (const s of leg) {
        const alt = s.seoul && typeof s.seoulName === 'string' && s.seoulName !== s.name && s.seoulName.trim();
        const li = add(ol,'li',(s.seoul ? '서울 · ' : '')+label(s,date)+(alt ? ' (서울 표기 '+alt+')' : ''),skipped(s)?'rg-skip':'');
        li.value = s.order;
        if (!entries.has(s.order)) entries.set(s.order,[]);
        entries.get(s.order).push(li);
      }
    }
  }
  function build(box,d,p) {
    box.replaceChildren();
    const panel = {box,p,entries:new Map()};
    panels.set(box,panel);
    box.setAttribute('aria-label','70-2번 정류장 안내');
    add(box,'strong','70-2번 정류장 안내');
    if (!p) {
      add(box,'p','경로 자료 확인 중 · 정류장 음성 대기','rg-status');
      return panel;
    }
    const live = add(box,'div');
    live.setAttribute('aria-live','polite');
    live.setAttribute('aria-atomic','true');
    panel.current = add(live,'p',p.verified?'경기버스정보 · 위치 확인 중':'경로 대조 전 · 참고 목록','rg-current');
    panel.next = add(live,'p','다음 정차지 미확인','rg-next');
    panel.status = add(box,'small','정류장 음성 대기','rg-status');
    if (p.stops.some(s => temporary(s,d.date))) {
      add(box,'p','춘의동 방면 15-346 임시 이전 · 기존 위치에서 운행 반대 방향 약 100m. 현장 표지 확인 (2026.10.20~2032.04.29)','rg-temporary');
    }
    list(panel,p.seoul,'서울 구간',d.date);
    list(panel,p.stops,'전체 경로',d.date);
    add(box,'small',p.line ? '경로점 '+p.line+'개 · 정류장 순서 기준 안내' : '정류장 순서 기준 · 도로 경로 미확인');
    return panel;
  }
  function render(parent,d) {
    if (d?.route !== '70-2') return;
    const box = add(parent,'section',null,'route-guide');
    box.id = 'busRouteGuide';
    build(box,d,profile(d));
  }
  function text(node,value) {
    if (node.textContent !== value) node.textContent = value;
  }
  function highlight(panel,order) {
    if (panel.marked === order) return;
    for (const li of panel.entries.get(panel.marked) || []) li.removeAttribute('aria-current');
    for (const li of panel.entries.get(order) || []) li.setAttribute('aria-current','step');
    panel.marked = order;
  }
  // Reuse the current assignment's existing GBIS reads. Preserve provider query time
  // across dashboard ticks. The guide's separate 45 s speech gate still applies.
  function selectBus(d,fleet,binding,requestScope,now) {
    const none={bus:null,conflict:false}, conflict={bus:null,conflict:true};
    if (d?.route!=='70-2'||!d.date||!Number.isFinite(now)) return none;
    const p=profile(d);
    if (!p?.verified) return none;
    const shared=d.personalShared===true;
    if (!shared&&(!binding?.ready||!binding.vehicleId||!binding.dispatchId)) return none;
    function read(r,live) {
      if (!r||r.error||r.retained||r.stale||r.available===false) return none;
      const at=r.fetchedAt;
      if (!Number.isSafeInteger(at)||at<=0||at>now) return r.available===true?conflict:none;
      if (now-at>(live?60000:90000)) return none;
      if (r.status==='DIFFERENT') return conflict;
      if (r.available!==true) return none;
      const source=live?'GYEONGGI_BUS_LOCATION_V2':'GBIS';
      if (r.source!==source||(r.route!=null&&r.route!==d.route)||
          (r.date!=null&&r.date!==d.date)||(live&&r.date!==d.date)||
          ((live||r.dispatchId!=null)&&r.dispatchId!==binding?.dispatchId)||
          ((live||r.vehicleId!=null)&&r.vehicleId!==binding?.vehicleId)) return conflict;
      const seq=r.stationSeq,point=Number.isSafeInteger(seq)&&p.stops[seq-1];
      if (!point||!r.stationId||String(r.stationId)!==String(point.externalStopId)||
          (r.stationName&&r.stationName!==point.name)||(r.stopName&&r.stopName!==point.name)||
          ![0,1,2].includes(r.stateCd)) return conflict;
      if (live&&r.fleet!=null) {
        if (!Array.isArray(r.fleet)) return conflict;
        const mine=r.fleet.filter(x=>x&&(x.own||x.vehicleId===binding.vehicleId)),row=mine[0];
        if (mine.length!==1||row.own!==true||row.vehicleId!==binding.vehicleId||
            row.source!==source||row.positionBasis!=='PROVIDER_STOP_REFERENCE'||
            row.route!==d.route||row.date!==d.date||row.fetchedAt!==at||
            row.matchedStopOrder!==seq||row.stateCd!==r.stateCd) return conflict;
      }
      return {bus:{source:'GBIS',available:true,fetchedAt:at,stationSeq:seq,
        stationId:String(r.stationId),stationName:point.name,stateCd:r.stateCd},conflict:false};
    }
    if (shared) return read(d.personalBus,false);
    const scheduled=read(d.officialBus,false);
    if (scheduled.conflict||!requestScope||fleet?.requestScope!==requestScope||
        fleet.route!==d.route||fleet.date!==d.date||fleet.error||fleet.retained||fleet.managerView) return scheduled;
    const current=read(fleet.crossCheck,true);
    if (current.conflict||!scheduled.bus) return current;
    if (!current.bus) return scheduled;
    const [a,b]=current.bus.fetchedAt>=scheduled.bus.fetchedAt?[scheduled,current]:[current,scheduled];
    const delta=b.bus.stationSeq-a.bus.stationSeq;
    if (now-a.bus.fetchedAt<=45000&&(delta<0||delta>3||
        (a.bus.fetchedAt===b.bus.fetchedAt&&(delta!==0||a.bus.stateCd!==b.bus.stateCd)))) return conflict;
    return b;
  }

  function spokenName(name) {
    return name.replace(/KBS/g,'케이비에스').replace(/A$/,' 에이').replace(/B$/,' 비')
      .replace(/[.·]/g,', ');
  }
  function directionName(p,back) {
    if (back) return p.stops.at(-1).name.replace('춘의동차고지','춘의동 차고지');
    return /국회의사당역/.test(p.turn.name) ? '여의도' : p.turn.name;
  }
  function message(next,p,date) {
    const role = next.turnaround ? '회차 기준 정류장' : next.order === p.stops.length ? '종점' : '다음 정류장';
    return role+'은 '+spokenName(next.name)+'입니다.'+(temporary(next,date) ? ' 임시 이전 정류장입니다. 현장 표지를 확인하세요.' : '');
  }
  // Only reuse a live, confirmed course match. A course index can differ from
  // the route order (short starts, or an occurrence without coordinates).
  function gpsSample(p,input,now) {
    if (!input || !p.verified) return null;
    const {nav,position,trip}=input, c=position?.coords, i=nav?.matchedIndex;
    if (!nav?.configured || nav.retained || nav.waiting || !Number.isInteger(i) || i<0 ||
        !Number.isInteger(trip) || trip<=0 || nav.trip!==trip || !['GPS','GPS_GBIS'].includes(nav.matchSource) ||
        !Number.isFinite(nav.timestamp) || nav.timestamp!==position?.timestamp || now<nav.timestamp ||
        now-nav.timestamp>10000 || !Number.isFinite(c?.accuracy) || c.accuracy<0 || c.accuracy>30 ||
        !Number.isFinite(nav.nearestDistanceM) || nav.nearestDistanceM<0 || nav.nearestDistanceM>40 ||
        !Number.isFinite(nav.fraction) || Math.floor(nav.fraction)!==i || !Number.isFinite(nav.matchedMeters)) return null;
    const stop=nav.path?.stops?.[i], point=p.stops[stop?.order-1];
    if (!point || !Number.isInteger(stop.order) || !stop.externalStopId ||
        String(stop.externalStopId)!==String(point.externalStopId) || stop.name!==point.name ||
        temporary(point,input.date) || stop.provider!=='GYEONGGI_BUS_ROUTE_V2' ||
        (point.order>=p.turn.order)!==!!nav.returnConfirmed) return null;
    return {point,at:nav.timestamp,meters:nav.matchedMeters,away:!nav.currentStop &&
      nav.fraction-i>=.08 && Number.isFinite(c.speed) && c.speed>=1.5 && c.speed<40};
  }
  function advanceGPS(state,sample) {
    if (!sample) { state.gps=null;return false; }
    const last=state.gps;
    if (last && last.at>=sample.at) return false;
    state.gps=sample;
    const dt=sample.at-last?.at, delta=sample.point.order-last?.point.order;
    const moved=sample.meters-last?.meters;
    if (!last || dt>15000 || delta<0 || delta>2 || moved<0 || moved>dt*.04+20) return false;
    sample.base=last.base??last.meters;
    return sample.away && sample.meters-sample.base>=25;
  }
  function announce(state,point,next,p,date,options,speak) {
    const back=point.order>=p.turn.order;
    const useStop=options.stops!==false && !skipped(point) && next.order>state.spoken;
    const useDirection=options.direction && (state.lastLeg!==back || useStop ||
      point.order-state.lastDirection>=5);
    if (point.order<state.high || (!useDirection&&!useStop)) return;
    const words=[];
    if (useDirection) words.push((back && state.lastLeg===false?'회차 후 ':'')+
      spokenName(directionName(p,back))+' 방면입니다.');
    if (useStop) words.push(message(next,p,date));
    if (speak(words.join(' '),next.order)===true) {
      if (useStop) state.spoken=next.order;
      if (useDirection) { state.lastLeg=back;state.lastDirection=point.order; }
      state.high=point.order;
    }
  }
  function update(doc,d,now,scope,speak,options={}) {
    const box = doc.getElementById('busRouteGuide');
    if (!box || d?.route !== '70-2') {
      if (box) box.hidden = true;
      voices.delete(doc);
      return;
    }
    box.hidden = false;
    const p = profile(d);
    let view = panels.get(box);
    if (!view || view.p?.key !== p?.key) view = build(box,d,p);
    if (!p) { voices.delete(doc); return; }
    let state = voices.get(doc);
    if (!state || state.scope !== scope || state.key !== p.key || state.personal !== d.personalShared) {
      state = {scope,key:p.key,personal:d.personalShared,spoken:0,latest:0,high:0};
      voices.set(doc,state);
    }
    const bus = d.personalShared === true ? d.personalBus : d.officialBus;
    const age = now - bus?.fetchedAt;
    const station = Number.isSafeInteger(bus?.stationSeq) ? p.stops[bus.stationSeq-1] : null;
    const valid = p.verified && station && bus.available === true && bus.source === 'GBIS' &&
      [0,1,2].includes(bus.stateCd) && Number.isFinite(now) && Number.isFinite(bus.fetchedAt) &&
      age >= 0 && age <= 90000 && bus.fetchedAt >= state.latest &&
      (bus.fetchedAt !== state.latest || state.order === station.order) &&
      String(bus.stationId || '') === String(station.externalStopId) &&
      (!bus.stationName || bus.stationName === station.name);
    const sample=!d.personalShared && scope && gpsSample(p,options.gps,now);
    const conflict=options.conflict || (bus && !valid) || (valid && age<=45000 && sample &&
      (Math.abs(station.order-sample.point.order)>2 ||
       (station.order<p.turn.order)!==(sample.point.order<p.turn.order)));
    const point=!conflict && (sample?.point || (valid && station));
    highlight(view,point ? point.order : 0);
    if (!point) {
      state.previous=null;state.gps=null;
      text(view.current,p.verified ? '경기버스정보 · 위치 확인 중' : '경로 대조 전 · 참고 목록');
      text(view.next,'다음 정차지 미확인');
      text(view.status,'정류장 음성 대기');
      return;
    }
    const next = p.stops.slice(point.order).find(s => !skipped(s));
    const direction=directionName(p,point.order>=p.turn.order);
    text(view.current,(sample?'GPS 경로 기준 ':'경기버스정보 기준 ')+point.order+' · '+label(point,d.date));
    text(view.next,next ? direction+' 방면 · 다음 정차 '+label(next,d.date) : '종점 기준 · 다음 정차지 없음');
    text(view.status,Math.floor((sample?now-sample.at:age)/1000)+'초 전 '+(sample?'위치':'조회')+' · 실제 도착 여부는 별도 확인');
    const fresh=valid && bus.fetchedAt>state.latest;
    if (valid) { state.latest=bus.fetchedAt;state.order=station.order; }
    if (!scope || !next || doc.hidden || typeof speak!=='function' || (!sample && fresh && age>45000)) {
      state.previous=null;state.gps=null;
      return;
    }
    let departure=false;
    if (fresh && age<=45000) {
      const prev=state.previous, delta=station.order-prev?.order;
      const advanced=!!prev && bus.fetchedAt-prev.at<=90000 &&
        ((delta>=1 && delta<=3) || (delta===0 && prev.advanced));
      state.previous={order:station.order,at:bus.fetchedAt,advanced};
      departure=advanced && bus.stateCd===2 && point.order===station.order;
    }
    const moving=advanceGPS(state,sample);
    if ((departure || moving) && (!sample || sample.away)) announce(state,point,next,p,d.date,options,speak);
    return sample || age<=45000 ? next.order : null;
  }
  return {render,update,selectBus,verified:d=>profile(d)?.verified===true};
});
