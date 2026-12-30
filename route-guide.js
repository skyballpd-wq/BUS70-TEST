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
  function message(next,p,date) {
    const place = next.name.replace(/KBS/g,'케이비에스').replace(/A$/,' 에이').replace(/B$/,' 비')
      .replace(/[.·]/g,', ');
    const role = next.turnaround ? '회차 기준 정류장' : next.order === p.stops.length ? '종점' : '다음 정류장';
    return role+'은 '+place+'입니다.'+(temporary(next,date) ? ' 임시 이전 정류장입니다. 현장 표지를 확인하세요.' : '');
  }
  function update(doc,d,now,scope,speak) {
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
      state = {scope,key:p.key,personal:d.personalShared,spoken:0,latest:0};
      voices.set(doc,state);
    }
    const bus = d.personalShared === true ? d.personalBus : d.officialBus;
    const age = now - bus?.fetchedAt;
    const point = Number.isSafeInteger(bus?.stationSeq) ? p.stops[bus.stationSeq-1] : null;
    const valid = p.verified && point && bus.available === true && bus.source === 'GBIS' &&
      [0,1,2].includes(bus.stateCd) && Number.isFinite(now) && Number.isFinite(bus.fetchedAt) &&
      age >= 0 && age <= 90000 && bus.fetchedAt >= state.latest &&
      (bus.fetchedAt !== state.latest || state.order === point.order) &&
      String(bus.stationId || '') === String(point.externalStopId) &&
      (!bus.stationName || bus.stationName === point.name);
    highlight(view,valid ? point.order : 0);
    if (!valid) {
      state.previous = null;
      text(view.current,p.verified ? '경기버스정보 · 위치 확인 중' : '경로 대조 전 · 참고 목록');
      text(view.next,'다음 정차지 미확인');
      text(view.status,'정류장 음성 대기');
      return;
    }
    const next = p.stops.slice(point.order).find(s => !skipped(s));
    const direction = point.order < p.turn.order ? p.turn.name : p.stops.at(-1).name;
    text(view.current,'경기버스정보 기준 '+point.order+' · '+label(point,d.date));
    text(view.next,next ? direction+' 방면 · 다음 정차 '+label(next,d.date) : '종점 기준 · 다음 정차지 없음');
    text(view.status,Math.floor(age/1000)+'초 전 조회 · 실제 도착 여부는 별도 확인');
    const fresh = bus.fetchedAt > state.latest;
    state.latest = bus.fetchedAt;
    state.order = point.order;
    if (!scope || !next || doc.hidden || typeof speak !== 'function' || (fresh && age > 45000)) {
      state.previous = null;
      return;
    }
    if (!fresh) return;
    // No speech on the first fix, jumps, reversals or a stationary first reading.
    // Keep a progression through multiple reports for the same occurrence.
    const prev = state.previous;
    const delta = point.order - prev?.order;
    const advanced = !!prev && bus.fetchedAt - prev.at <= 90000 &&
      ((delta >= 1 && delta <= 3) || (delta === 0 && prev.advanced));
    state.previous = {order:point.order,at:bus.fetchedAt,advanced};
    if (!advanced || skipped(point) || bus.stateCd !== 2 || next.order <= state.spoken) return;
    if (speak(message(next,p,d.date)) === true) state.spoken = next.order;
  }
  return {render,update};
});
