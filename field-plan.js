/* BUS70 · Shared route board and planned trips. No storage or network of its own. */
(function (window) {
  'use strict';

  const cache = new WeakMap();
  const phases = {start: '출발', turn: '회차', end: '도착'};
  const html = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  const copy = value => JSON.parse(JSON.stringify(value));
  const positive = (v,max) => /^\d{1,2}$/.test(String(v)) && +v > 0 && +v <= max;
  const sorted = rows => [...rows].sort((a,b) => a.seq - b.seq);
  const numSort = (a,b) => a.no - b.no;
  const tripCount = rows => rows.reduce((sum,r) => sum + r.trips.length, 0);
  const clean = value => String(value ?? '').trim();
  function clock(input) {
    const value = clean(input);
    if (!value) return '';
    const match = /^(\d{1,2}):?([0-5]\d)$/.exec(value);
    if (!match || +match[1] > 23) return null;
    return match[1].padStart(2,'0') + ':' + match[2];
  }
  function invalid(message, focus) {
    throw Object.assign(new Error(message), {focus});
  }
  function checked(rows, vehicles, drivers) {
    if (!rows.length) invalid('순번을 한 줄 이상 입력해 주세요.');
    const seen = {seq:new Set(), vehicle:new Set(), driverId:new Set()};
    return sorted(rows.map((row,i) => {
      const seq = +row.seq, vehicle = clean(row.vehicle), driverId = clean(row.driverId);
      const where = 'r'+i;
      if (!positive(row.seq,99)) invalid((i+1)+'번째 줄의 순번을 1~99로 입력해 주세요.',where+'seq');
      if (!vehicles.includes(vehicle)) invalid(seq+'순 차량을 목록에서 선택해 주세요.',where+'vehicle');
      if (!drivers.has(driverId)) invalid(seq+'순 기사를 목록에서 선택해 주세요.',where+'driverId');
      for (const [key,value,label] of [['seq',seq,'순번'],['vehicle',vehicle,'차량'],['driverId',driverId,'기사']]) {
        if (seen[key].has(value)) invalid(seq+'순 '+label+' 항목이 앞줄과 겹칩니다.',where+key);
        seen[key].add(value);
      }
      const numbers = new Set();
      const trips = row.trips.map((trip,j) => {
        const pos = where+'t'+j, no = +trip.no;
        if (!positive(trip.no,20)) invalid(seq+'순 탕 번호를 1~20으로 입력해 주세요.',pos+'no');
        if (numbers.has(no)) invalid(seq+'순 '+no+'탕이 두 번 있습니다.',pos+'no');
        numbers.add(no);
        const t = {no};
        for (const key of Object.keys(phases)) {
          t[key] = clock(trip[key]);
          if (t[key] === null || (key === 'start' && !t.start))
            invalid(seq+'순 '+no+'탕 '+phases[key]+' 시각을 00:00~23:59로 입력해 주세요.',pos+key);
        }
        return t;
      }).sort(numSort);
      let last=-1;
      for (const trip of trips) {
        for (const key of Object.keys(phases)) {
          if (!trip[key]) continue;
          let minutes=+trip[key].slice(0,2)*60 + +trip[key].slice(3);
          if (minutes < 210) minutes+=1440;
          if (minutes<last) {
            const index=row.trips.findIndex(t=>+t.no===trip.no);
            invalid(seq+'순 '+trip.no+'탕 '+phases[key]+' 순서를 확인하세요. 운행일은 03:30부터입니다.',where+'t'+index+key);
          }
          last=minutes;
        }
      }
      return {seq,vehicle,driverId,trips};
    }));
  }

  // One assignment or trip per line. Only exact, unique roster names can be imported.
  function parseBulk(text, drivers, vehicles) {
    const bySeq = new Map();
    text.split(/\r\n?|\n/).forEach((line,index) => {
      if (!line.trim()) return;
      const fail = msg => invalid((index+1)+'행 · '+msg,'bulk');
      const cells = (line.includes('\t') ? line.split('\t') : line.includes(',') ? line.split(',') : line.trim().split(/\s+/)).map(clean);
      while (cells.length && !cells[cells.length-1]) cells.pop();
      if (cells.length !== 3 && (cells.length < 5 || cells.length > 7)) fail('3칸 또는 5~7칸이 필요합니다.');
      const [number,vehicle,name,no,start,turn='',end=''] = cells;
      if (!positive(number,99)) fail('순번은 1~99입니다.');
      if (!vehicles.includes(vehicle)) fail('이 노선의 차량번호를 확인해 주세요.');
      const candidates = [...drivers].filter(([,label]) => label === name);
      if (candidates.length !== 1) fail('기사명이 없거나 동명이인입니다. 명단에서 직접 선택해 주세요.');
      const driverId = candidates[0][0], seq = +number;
      const row = bySeq.get(seq) || {seq,vehicle,driverId,trips:[]};
      if (row.vehicle !== vehicle || row.driverId !== driverId) fail('같은 순번의 차량 또는 기사가 다릅니다.');
      if (no || start) {
        if (!positive(no,20) || row.trips.some(t => +t.no === +no)) fail('탕 번호는 중복 없이 1~20으로 입력해 주세요.');
        if (!clock(start) || clock(turn) === null || clock(end) === null) fail('시각을 확인해 주세요.');
        row.trips.push({no,start,turn,end});
      } else if (bySeq.has(seq) || cells.length !== 3) fail('탕 번호와 출발 시각을 확인해 주세요.');
      bySeq.set(seq,row);
    });
    try { return checked([...bySeq.values()], vehicles, drivers); }
    catch (error) { error.focus='bulk'; throw error; }
  }

  // Local comparison is for review. Only a new server snapshot can mark a plan matched.
  function compare(left,right) {
    const a = new Map(left.map(r=>[r.seq,r])), b = new Map(right.map(r=>[r.seq,r]));
    const diffs = [];
    const numbers=(x,y)=>[...new Set([...x.keys(),...y.keys()])].sort((u,v)=>u-v);
    for (const seq of numbers(a,b)) {
      const report=(field,driver,manager)=>diffs.push({seq,field,driver,manager});
      const one=a.get(seq), two=b.get(seq);
      if (!one || !two) {
        report('순차',one?'있음':'미입력',two?'있음':'미입력');
        continue;
      }
      if (one.vehicle!==two.vehicle) report('차량',one.vehicle,two.vehicle);
      if (one.driverId!==two.driverId) report('기사',one.driverId,two.driverId);
      const first=new Map(one.trips.map(t=>[t.no,t])),second=new Map(two.trips.map(t=>[t.no,t]));
      for (const no of numbers(first,second)) {
        const x=first.get(no), y=second.get(no);
        if (!x || !y) {
          report(no+'탕',x?'있음':'미입력',y?'있음':'미입력');
          continue;
        }
        for (const key of Object.keys(phases))
          if ((x[key]||'')!==(y[key]||'')) report(no+'탕 '+phases[key],x[key]||'미입력',y[key]||'미입력');
      }
    }
    return diffs;
  }

  const style = `
.bf-plan{color:#152e40;font-size:16px;line-height:1.5;overflow-wrap:anywhere;word-break:keep-all;font-variant-numeric:tabular-nums}
.bf-plan *{box-sizing:border-box;min-width:0}
.bf-plan button,.bf-plan select,.bf-plan input,.bf-plan textarea{font:inherit;font-size:16px;line-height:1.3;min-height:44px;color:#152e40;background:#fff;border:1px solid #aabec7;border-radius:9px;padding:8px;max-width:100%;margin:0}
.bf-plan select,.bf-plan input,.bf-plan textarea{width:100%}
.bf-plan button{cursor:pointer;width:auto;font-weight:650;color:#006d68;padding:9px 12px}
.bf-plan button.bp-primary,.bf-plan button[aria-pressed=true]{color:#fff;background:#006d68;border-color:#006d68}
.bf-plan button.bp-delete{color:#993820;border-color:#e7cac0}
.bf-plan button:disabled{opacity:.55;cursor:default}
.bf-plan :focus-visible{outline:3px solid #008b8766;outline-offset:2px}
.bf-plan .bp-flex{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:10px 0}
.bf-plan .bp-grow{flex:1 1 auto}
.bf-plan .bp-title{font-size:19px;line-height:1.35;letter-spacing:-.03em}
.bf-plan .bp-mark{border-radius:7px;color:#00645f;background:#e5f5f0;font-weight:750;font-size:14px;padding:4px 9px}
.bf-plan .bp-muted,.bf-plan label{display:block;font-size:14px;color:#496374;margin:4px 0}
.bf-plan .bp-card{margin:11px 0;padding:11px;border:1px solid #d5e2e6;border-radius:12px;background:white}
.bf-plan .bp-card>.bp-flex:first-child{margin-top:0}
.bf-plan .bp-card>.bp-flex:last-child{margin-bottom:0}
.bf-plan .bp-warn{padding:9px 11px;border-radius:9px;background:#fff2df;color:#84400e;margin:8px 0;font-size:15px}
.bf-plan .bp-warn[role=alert]{background:#ffede8;color:#912811}
.bf-plan .bp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));column-gap:12px;align-items:start}
.bf-plan .bp-board{display:grid;grid-template-columns:52px minmax(0,1fr) minmax(0,1.15fr);gap:5px}
.bf-plan .bp-trip{display:grid;grid-template-columns:42px repeat(3,minmax(0,1fr));gap:4px;align-items:end}
.bf-plan .bp-trip input,.bf-plan .bp-board input{padding:6px 1px;text-align:center}
.bf-plan .bp-trip button{padding:6px;grid-column:3/5;justify-self:end;font-size:16px}
.bf-plan .bp-trip label,.bf-plan .bp-board label{font-weight:600}
.bf-plan .bp-trip+.bp-trip{border-top:1px solid #dce7e9;margin-top:6px}
.bf-plan table{border-collapse:collapse;width:100%;table-layout:fixed;margin:4px 0;font-size:16px}
.bf-plan th,.bf-plan td{padding:6px 2px;text-align:center;border:0;border-bottom:1px solid #e2ebee;white-space:normal}
.bf-plan th{font-size:14px;color:#456071;background:#f4f8fa}
.bf-plan .bp-times th:first-child{width:15%}
.bf-plan .bp-times td:nth-child(2){color:#006d68;font-weight:750}
.bf-plan summary{padding:10px 0;min-height:44px;cursor:pointer;font-weight:650;color:#006d68}
.bf-plan .bp-scroll{max-height:45vh;overflow:auto}
.bf-plan .bp-scroll th{position:sticky;top:0}
.bf-plan .bp-actions{position:sticky;bottom:0;background:white;padding:8px 0;border-top:1px solid #d7e2e7;z-index:1}
.bf-plan textarea{resize:vertical;min-height:115px}
.bf-plan .bp-photo{position:sticky;top:0;z-index:2;background:white}
.bf-plan .bp-photo-view{max-height:30vh;overflow:auto;background:#edf4f5}
.bf-plan .bp-photo img{display:block;height:auto;max-width:none}
.bf-plan .bp-photo button{min-width:44px}
.bf-plan .bp-scan-pair{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}
.bf-plan .bp-scan-pair input{margin-top:4px}
.bf-plan .bp-confirm{display:flex;align-items:center;gap:9px;color:#79390b;font-weight:bold}
.bf-plan .bp-confirm input{width:24px;min-height:24px;flex-shrink:0}
.bf-plan .bp-weak{grid-column:1/-1;font-size:14px;color:#873a0c;background:#fff4dc;padding:3px 7px;border-radius:6px}
@media(max-width:370px){.bf-plan .bp-card{padding:7px}.bf-plan select{padding:5px 2px}.bf-plan button{padding:8px}.bf-plan .bp-trip{grid-template-columns:35px repeat(3,minmax(0,1fr))}}
`;

  function render(root,ctx) {
    const {role,office,route,date,shift,data} = ctx;
    const plan = data.plan, isDriver = role === 'driver';
    const editable = ['driver','manager','master'].includes(role);
    const own = isDriver ? plan.driver : plan.manager;
    const other = isDriver ? plan.manager : plan.driver;
    const title = isDriver ? '기사 공유표' : '관리자표', opposite = isDriver ? '관리자표' : '기사 공유표';
    const vehicles = data.vehicles.map(String);
    const drivers = new Map(data.drivers.map(d => [String(d.id),String(d.name)]));
    const scope = JSON.stringify([ctx.userId||'',role,office,route,date,shift]);
    const bucket = ctx.drafts || root;
    let state = cache.get(bucket);
    if (!state || state.scope !== scope) {
      state = {scope,query:'',source:'rows',editing:false,busy:false,draft:null,review:null,error:''};
      cache.set(bucket,state);
    }
    const previous = root.ownerDocument.activeElement;
    const focus = previous && root.contains(previous) && previous.dataset && previous.dataset.bpFocus;
    const selection = focus && [previous.selectionStart,previous.selectionEnd];
    root.innerHTML = '<style>'+style+'</style><div class="bf-plan"></div>';
    const shell = root.querySelector('.bf-plan');
    const $ = selector => shell.querySelector(selector);
    const active = () => root.contains(shell) && cache.get(bucket) === state;
    const button = (action,label,cls='',options='') =>
      `<button type="button" data-bp="${action}" class="${cls}" ${options}>${html(label)}</button>`;
    const muted = text => '<div class="bp-muted">'+html(text)+'</div>';
    const warn = text => '<div class="bp-warn">'+html(text)+'</div>';
    const driverName = id => drivers.get(String(id)) || '?';
    // A confirmed assignment can change independently of this event stream.
    const revision = JSON.stringify([plan.version, plan.driver, plan.manager, !!plan.ledger]);
    const isStale = () => state.draft && state.draft.revision !== revision;
    const count = rows => rows.length+'대 · '+tripCount(rows)+'탕';
    const status = {empty:'미등록',shared:'기사 공유 중',official:'관리자 등록',matched:'두 표 일치',conflict:'차이 확인 필요'};
    const sameName = new Set(), seen = new Set();
    for (const name of drivers.values()) { if (seen.has(name)) sameName.add(name); seen.add(name); }
    const roster = [...drivers].map(([id,name],i) => [id,sameName.has(name) ? name+' (목록 '+(i+1)+')' : name]);

    function diffBox(diffs,heading,left='기사',right='관리자') {
      if (!diffs.length) return '';
      const display = (field,value) => html((field === '기사' && drivers.get(String(value))) || value || '—');
      return `<details open class="bp-card"><summary>${html(heading)} · ${diffs.length}건</summary>
        <div class="bp-scroll"><table><thead><tr><th>순번 / 항목</th><th>${html(left)}</th><th>${html(right)}</th></tr></thead>
        <tbody>${diffs.map(d=>`<tr><td>${html(d.seq)}순<br>${html(d.field)}</td>
          <td>${display(d.field,d.driver)}</td><td>${display(d.field,d.manager)}</td></tr>`).join('')}</tbody></table></div></details>`;
    }
    function cards(rows) {
      return '<div class="bp-grid">'+rows.map(r=>`<div class="bp-card">
        <div class="bp-flex"><span class="bp-mark">${html(r.seq)}순</span><strong class="bp-grow">${html(r.vehicle)}호</strong><strong>${html(driverName(r.driverId))}</strong></div>
        ${!r.trips.length ? warn('시간표 미입력 · ?') :
        `<table class="bp-times"><thead><tr><th>탕</th><th>출발</th><th>회차</th><th>도착</th></tr></thead>
          <tbody>${r.trips.map(t=>`<tr><td>${html(t.no)}</td><td>${html(t.start||'?')}</td><td>${html(t.turn||'?')}</td><td>${html(t.end||'?')}</td></tr>`).join('')}</tbody></table>`}
        </div>`).join('')+'</div>';
    }
    function results() {
      const rows = sorted(plan[state.source]);
      const terms = state.query.trim().toLowerCase().split(/\s+/);
      const visible = rows.filter(r=>{
        const haystack = [r.seq+'순',r.vehicle+'호',driverName(r.driverId),...r.trips.map(t=>[t.no+'탕',t.start,t.turn,t.end].join(' '))].join(' ').toLowerCase();
        return terms.every(term=>haystack.includes(term) || haystack.replace(/:/g,'').includes(term));
      });
      return visible.length ? muted(count(visible)+' · 예정 시각')+cards(visible) : muted('검색 결과가 없습니다.');
    }
    function readBoard() {
      const available = plan.status === 'conflict' ? ['manager','driver'] : ['rows'];
      if (!available.includes(state.source)) state.source=available[0];
      const info = [plan.driver.length && ('기사 공유 · '+(plan.driverBy||'입력됨')), plan.manager.length && ('관리자 · '+(plan.managerBy||'입력됨'))].filter(Boolean);
      let out = `<div class="bp-flex"><strong class="bp-title bp-grow">상황판 · 일일 시간표</strong><span class="bp-mark">${html(status[plan.status])}</span></div>`;
      if (info.length) out += muted(info.join('　'));
      if (plan.status === 'empty') out += '<div class="bp-card"><strong>?　이 근무에 등록된 배차가 없습니다.</strong></div>';
      if (plan.status === 'shared') out += muted('관리자 등록 전에도 이 노선의 기사들이 함께 볼 수 있습니다.');
      if (plan.status === 'conflict') out += warn('기사 공유표와 관리자표가 다릅니다. 아래에서 두 표를 확인하세요.');
      if (plan.planned) out += warn('배차 원장은 예정 상태입니다.');
      if (plan.officialIncomplete) out += warn('확정 배차 또는 노선 명단을 다시 확인해야 합니다.');
      if (plan.priorManagerDiff) out += warn('이전 관리자 입력과 확정 원장이 달라 확정 원장을 표시합니다.');
      if (plan.partial) out += warn('일부 순번은 시간표가 없습니다.');
      if (plan.ledger && editable && !isDriver) out += muted('관리자표에는 확정 원장을 표시합니다. 변경하려면 기존 소장 배차 화면에서 정정하세요.');
      if (isDriver && data.mySeq && plan.status!=='conflict') out += muted('내 배차 · '+data.mySeq+'순');
      if (editable) out += '<div class="bp-flex">'+button('edit',state.draft?'초안 이어 쓰기':plan.ledger&&!isDriver?'확정 원장 대조':title+(own.length?' 수정':' 작성'),'bp-primary bp-grow')+'</div>';
      else out += muted('조회 전용');
      out += diffBox(plan.diffs,'다른 항목');
      if (plan.status !== 'empty') {
        if (available.length>1) out += '<div class="bp-flex">'+available.map(k=>button('source-'+k,k==='driver'?'기사 공유표':'관리자표','bp-grow','aria-pressed="'+(state.source===k)+'"')).join('')+'</div>';
        out += `<input type="search" autocomplete="off" data-bp-focus="search" value="${html(state.query)}" placeholder="순번, 차량, 기사, 시각 검색" aria-label="배차 검색">
          <div class="bp-results">${results()}</div>`;
      }
      return out;
    }
    function editorRow(r,i) {
      const pos = 'r'+i;
      function input(id,label,value,limit) {
        return `<label>${label}<input type="text" inputmode="numeric" autocomplete="off" data-bp-focus="${id}"
          value="${html(value)}" maxlength="${limit}" ${limit===5?'placeholder="시분"':''}></label>`;
      }
      function select(key,label,values) {
        const current=String(r[key]);
        return `<label>${label}<select data-bp-focus="${pos+key}"><option value="">선택</option>
          ${values.map(([id,name])=>`<option value="${html(id)}" ${current===id?'selected':''}>${html(name)}</option>`).join('')}</select></label>`;
      }
      return `<div class="bp-card" data-bp-row="${i}">
        ${r.boardQuestion||r.timeQuestion?warn([r.boardQuestion,r.timeQuestion].filter(Boolean).join(' · ')):''}
        <div class="bp-board">${input(pos+'seq','순번',r.seq,2)}
          ${select('vehicle','차량',vehicles.map(v=>[v,v]))}${select('driverId','기사',roster)}</div>
        ${r.trips.map((t,j)=>`<div class="bp-trip">
          ${t.flags?.length?'<div class="bp-weak">'+html(t.no+'탕 사진 확인 · '+t.flags.join(' · '))+'</div>':''}
          ${input(pos+'t'+j+'no','탕',t.no,2)}
          ${Object.keys(phases).map(k=>input(pos+'t'+j+k,phases[k],t[k],5)).join('')}
          ${button('removeTrip-'+i+'-'+j,'탕 삭제','bp-delete','aria-label="'+html(r.seq)+'순 '+html(t.no)+'탕 삭제"')}
        </div>`).join('')}
        <div class="bp-flex">${button('addTrip-'+i,'＋ 탕 추가','bp-grow',r.trips.length>=20?'disabled':'')}
          ${button('removeRow-'+i,'순번 삭제','bp-delete')}</div>
      </div>`;
    }

    // Keep a local reference only while the editor is visible. No file enters the plan payload.
    function reference(d) {
      if (!d.photo) return `<details class="bp-card"><summary>상황판 · 시간표 사진 보며 입력</summary>
        ${muted('사진은 이 화면에서만 보며 서버에 보내지 않습니다. 사진을 보고 아래 칸에 직접 입력하세요.')}
        <input type="file" data-bp-photo accept="image/jpeg,image/png,image/webp,image/heic,image/heif" aria-label="참고 사진 선택"></details>`;
      return `<div class="bp-photo"><div class="bp-flex">
        ${button('smaller','−','','aria-label="사진 축소"')}${button('larger','＋','','aria-label="사진 확대"')}
        <span class="bp-grow">${d.zoom}%</span>${button('removePhoto','사진 닫기')}</div>
        <div class="bp-photo-view"><img alt="이 기기에서 선택한 참고 사진"></div></div>`;
    }
    function showPhoto() {
      const img=$('.bp-photo img'), d=state.draft;
      if (!img || !d || !d.photo) return;
      const pane=img.parentElement;
      const url=window.URL.createObjectURL(d.photo);
      let live=true;
      const watch=new window.MutationObserver(()=>{
        if (!shell.isConnected) {
          dispose();
          if (state.disposePhoto===dispose) d.photo=null;
        }
      });
      function revoke() {
        if (live) window.URL.revokeObjectURL(url);
        live=false;
      }
      function dispose() {
        watch.disconnect();
        revoke();
        img.onload=img.onerror=null;
      }
      state.disposePhoto=dispose;
      watch.observe(root.ownerDocument.documentElement,{childList:true,subtree:true});
      pane.onscroll=()=>{ d.photoTop=pane.scrollTop; d.photoLeft=pane.scrollLeft; };
      img.onload=()=>{
        revoke();
        pane.scrollTop=d.photoTop||0;
        pane.scrollLeft=d.photoLeft||0;
      };
      img.onerror=()=>{
        dispose();
        d.photo=null;
        if (active()) { draw(); ctx.notify('사진을 열 수 없습니다. JPG 또는 PNG를 선택해 주세요.'); }
      };
      img.style.width=d.zoom+'%';
      if(d.photoAngle){
        img.style.transform='rotate('+90*d.photoAngle+'deg)';
        const loaded=img.onload;
        img.onload=()=>{
          if(d.photoAngle%2){
            const margin=(img.clientWidth-img.clientHeight)/2;
            img.style.margin=Math.max(0,margin)+'px '+Math.max(0,-margin)+'px';
          }
          loaded();
        };
      }
      img.src=url;
    }
    function scanner(d){
      if(!isDriver||!window.BusFieldScan||!window.BusTimePhoto?.printedCells)return '';
      const layout=own.length?own:other;
      const max=(list,key)=>Math.max(0,...list.map(r=>+r[key]))||'';
      const s=d.scanner||(d.scanner={first:'',columns:'',rows:max(layout,'seq'),groups:max(layout.flatMap(r=>r.trips),'no')});
      const options=(field,label,limit)=>`<label>${label}<input type="number" inputmode="numeric" min="1" max="${limit}" data-bp-layout="${field}" value="${html(s[field])}"></label>`;
      function pick(kind,label,left,right){
        const photo=s[kind+'Photo'];
        return `<label>${label}<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" data-bp-file="${kind}"></label>
          ${photo?'<div class="bp-flex"><span class="bp-mark">선택됨 · '+(s[kind+'Angle']||0)*90+'°</span>'+
            button('see-'+kind,'사진 보기')+button('rotate-'+kind,'90° 회전')+button('drop-'+kind,'빼기')+'</div>':''}
          <div class="bp-scan-pair">${left}${right}</div>`;
      }
      return `<details class="bp-card" data-bp-scanner ${s.open?'open':''}><summary>사진 자동 입력</summary>
        ${muted([route+'번',date,shift+'조'].join(' · ')+' 사진을 한 장씩 선택하세요. 이 기기에서만 판독하며 사진은 전송하지 않습니다.')}
        ${pick('board','상황판 사진',options('first','맨 왼쪽 순번',99),options('columns','빨간 띠 전체 칸 수',99))}
        ${muted('한 노선의 빨간 순번 띠 전체와 차량, 세로 이름표가 보여야 합니다. 빈칸도 세고, 노선 표지와 집게는 빼세요. A조는 위, B조는 아래 이름표를 읽습니다.')}
        ${pick('time','인쇄 시간표 사진',options('rows','시간표 마지막 순번',60),options('groups','최대 탕 번호',12))}
        ${muted('제목과 표 전체를 수평으로 찍어 주세요. 시간표에서는 시각만 읽습니다. 미판독 칸은 비워 두거나 기존 시각을 유지합니다. 수기 정정과 편도·익일 시각은 직접 대조하세요.')}
        ${button('scan','사진 읽고 초안 채우기','bp-primary')}${muted('한 종류만 선택해도 됩니다. 사진에 없는 기존 순번과 탕은 유지됩니다.')}
      </details>`+(d.scanned?warn(d.scanned):'');
    }
    function showScanPhoto(d,kind){
      const source=d.scanner[kind+'Photo'];
      if(!source)return;
      Object.assign(d,{photo:source,photoAngle:d.scanner[kind+'Angle']||0,zoom:100,photoTop:0,photoLeft:0});
    }
    async function runScanner(d) {
      const s=d?.scanner;
      if(!isDriver||!s||!window.BusFieldScan||!state.editing||state.review)return;
      if(d.bulk.trim())invalid('붙여넣기 입력칸부터 확인하세요.','bulk');
      if(!s.boardPhoto&&!s.timePhoto)invalid('상황판 또는 시간표 사진을 선택하세요.');
      if((d.dirty||d.rows.some(r=>r.vehicle||r.driverId||r.trips.length))&&
        !window.confirm('사진에서 읽은 순번의 차량·기사 또는 탕별 시각을 현재 초안에 반영할까요? 공유 전까지 저장되지 않습니다.'))return;
      state.scanning=true;
      draw();
      const current=()=>active()&&state.draft===d&&state.editing&&!isStale()&&(!ctx.active||ctx.active());
      try{
        await new Promise(done=>window.setTimeout(done,20));
        if(!current())return;
        const result=await window.BusFieldScan.scan(s,d.rows,{drivers,vehicles,shift},current);
        if(!current()||!result)return;
        d.rows=result.rows;d.dirty=true;s.open=false;s.pending=false;
        d.scanned=result.note+' 초안 '+count(d.rows)+' · 사진과 대조 후 빈칸·오독을 수정하고 저장 전 확인을 누르세요.';
        showScanPhoto(d,result.show);
      }catch(error){
        if(current())state.error=error.message||'사진을 다시 확인하세요.';
      }finally{
        state.scanning=false;
        if(state.draft===d&&!current())state.error='화면이나 공유표가 변경되어 판독을 중단했습니다. 최신 내용을 확인하세요.';
        state.redraw();
        if(active())shell.scrollIntoView({block:'start'});
      }
    }
    function editBoard() {
      const d = state.draft;
      let out = `<div class="bp-flex"><strong class="bp-title bp-grow">${title} 입력</strong>${button('close','표 보기')}</div>`;
      out += muted('상황판만 먼저 저장할 수 있습니다. 탕을 추가하면 출발은 필수이며 회차와 도착은 선택입니다.');
      out += muted('운행일은 03:30부터입니다. 자정 이후도 0005 또는 00:05로 입력하세요. 페이지를 닫거나 새로고침하면 초안이 사라집니다.');
      if (isStale()) out += warn('작성 중 새 표가 등록됐습니다. 초안은 유지됩니다. 저장 전에 최신 표와 비교하세요.');
      out += '<div class="bp-flex">';
      if (other.length) out += button('copy',opposite+' 복사','bp-grow');
      out += button('reset','초안 버리기','bp-delete')+'</div>';
      if(window.BusFieldVoice)out+='<div data-bp-dialog></div>';
      out += scanner(d);
      out += `<details class="bp-card" data-bp-bulk ${d.open?'open':''}><summary>여러 줄 붙여넣기</summary>
        ${muted('한 줄에 순번, 차량, 기사명 순으로 입력하세요. 시간표가 있으면 탕, 출발, 회차, 도착을 이어 쓰세요. 같은 순번의 여러 탕은 줄을 나눕니다.')}
        ${muted('엑셀에서 복사하거나 쉼표로 구분하세요. 적용하면 현재 초안 전체가 바뀝니다.')}
        <textarea data-bp-focus="bulk" aria-label="상황판과 시간표 붙여넣기" placeholder="1,0000,예시기사,1,0610,0710,0805&#10;1,0000,예시기사,2,0830,0930,1020">${html(d.bulk)}</textarea>
        <div class="bp-flex">${button('paste','초안에 적용','bp-grow')}${button('clearBulk','입력칸 비우기')}</div>
      </details>`;
      out += reference(d)+d.rows.map(editorRow).join('');
      out += '<div class="bp-flex bp-actions">'+button('addRow','＋ 순번','',d.rows.length>=99?'disabled':'')+
        button('review',isStale()?'최신 표와 비교':'저장 전 확인','bp-primary bp-grow')+'</div>';
      return out;
    }

    function reviewBoard() {
      const rows = state.review.rows, stale = isStale();
      const vsOther = !other.length ? [] : isDriver ? compare(rows,other) : compare(other,rows);
      const ownChanges = own.length ? compare(own,rows) : [];
      const missing = rows.filter(r=>!r.trips.length).map(r=>r.seq+'순');
      let out = `<div class="bp-flex"><strong class="bp-title bp-grow">${title} 확인</strong>${button('back','다시 수정')}</div>
        <strong>${html([office,route+'번',date,shift+'조'].join(' · '))}</strong>${muted(count(rows)+' · 운행 예정')}`;
      if (stale) {
        out += warn('작성 중 새 버전이 등록됐습니다. 변경된 내용을 확인하고 초안을 다시 검토하세요.');
        out += diffBox(compare(state.draft.base,own),'작성 중 바뀐 '+title,'이전','최신');
      }
      if (missing.length) out += warn(missing.join(', ')+' 시간표 미입력 · 상황판만 저장됩니다.');
      if (other.length) out += vsOther.length ? diffBox(vsOther,opposite+'와 다른 항목') : muted(opposite+'와 모든 입력 항목이 같습니다.');
      if (ownChanges.length) out += diffBox(ownChanges,'저장 시 바뀌는 '+title,'현재','초안');
      out += muted(title+' 전체를 저장합니다. '+opposite+'는 그대로 유지됩니다.');
      out += cards(rows);
      if (state.draft.scanned&&!stale) out += `<label class="bp-confirm"><input type="checkbox" data-bp-checked ${state.review.agreed?'checked':''}>
        사진 원본과 노선·날짜·근무조·순번·차량·기사 및 탕별 시각을 대조했습니다.</label>`;
      if (stale) {
        out += '<div class="bp-flex">'+button('restart','최신 표로 다시 작성')+
          button('rebase','차이 확인 후 초안 유지','bp-primary bp-grow')+'</div>';
      } else {
        out += '<div class="bp-flex bp-actions">'+button('back','수정')+
          button('save',isDriver?'노선 기사들과 공유':'관리자표 저장','bp-primary bp-grow',state.draft.scanned&&!state.review.agreed?'disabled':'')+'</div>';
      }
      return out;
    }

    function draw() {
      if (!active()) return;
      if (state.disposePhoto) { state.disposePhoto(); state.disposePhoto=null; }
      if (state.review && state.review.revision !== revision) state.review = null;
      const content = state.scanning ? '<div role="status" class="bp-card">기기에서 사진을 읽고 있습니다. 이 화면을 유지하세요.</div>' : state.busy ? '<div role="status" class="bp-card">저장 중입니다…</div>' :
        editable && state.editing ? state.review ? reviewBoard() : editBoard() : readBoard();
      shell.innerHTML = '<div class="bp-feedback"></div>'+content;
      const voice = $('[data-bp-dialog]');
      if(window.BusFieldVoice && voice && editable && state.editing && !state.review && state.draft){
        const draft=state.draft;
        const live=()=>active() && shell.contains(voice) && draft===state.draft && !state.busy &&
          !state.review && state.editing && !state.scanning && !ctx.busy?.() && !isStale();
        if(isStale())voice.textContent='최신 표와 비교한 뒤 대화 입력을 사용할 수 있습니다.';
        else window.BusFieldVoice.mount(voice,{
          active:live,drivers,vehicles,scope:[office,route+'번',date,shift+'조'].join(' · '),
          getRows:()=>draft.rows,validate:rows=>checked(rows,vehicles,drivers),
          commit:(rows,seq)=>{
            if(!live()) return;
            const first=draft.rows[0];
            if(!draft.dirty && !draft.base.length && draft.rows.length===1 && rows.length===2 &&
               first.seq===1 && !first.vehicle && !first.driverId && !first.trips.length)rows=rows.slice(1);
            draft.rows=rows; draft.dirty=true; state.error='';
            draw();editFocus('r'+rows.findIndex(r=>+r.seq===seq)+'vehicle');
          }
        });
      }
      showPhoto();
      const scan = state.draft?.scanner && $('[data-bp-scanner]');
      if (scan) scan.ontoggle = () => { if (state.draft?.scanner && shell.contains(scan)) state.draft.scanner.open=scan.open; };
      const bulk = $('[data-bp-bulk]');
      if (bulk) bulk.ontoggle = () => { if (state.draft && shell.contains(bulk)) state.draft.open=bulk.open; };
      if (state.error) feedback(state.error);
    }
    function feedback(message,id) {
      state.error=message;
      const target = $('.bp-feedback');
      if (!target) return;
      target.innerHTML = message ? '<div role="alert" class="bp-warn">'+html(message)+'</div>' : '';
      if (!message) return;
      if (id==='bulk' && $('[data-bp-bulk]')) $('[data-bp-bulk]').open=true;
      const input = id && $('[data-bp-focus="'+id+'"]');
      if (input) {
        input.focus();
        input.scrollIntoView({block:'center'});
      } else target.scrollIntoView({block:'nearest'});
    }
    function editFocus(id,selection) {
      const field = $('[data-bp-focus="'+id+'"]');
      if (!field) return;
      field.focus({preventScroll:true});
      if (selection && selection[0]!=null) field.setSelectionRange(...selection);
      else if (!selection) field.scrollIntoView({block:'center'});
    }
    function start(rows) {
      state.draft = {rows:copy(rows),base:copy(own),revision,bulk:'',open:false,dirty:false};
      state.review=null;
      state.editing=true;
      if (!state.draft.rows.length) state.draft.rows.push({seq:1,vehicle:'',driverId:'',trips:[]});
    }
    function change(field) {
      if (!active() || state.busy) return;
      const layout=field.dataset.bpLayout;
      if(layout&&['first','columns','rows','groups'].includes(layout)&&state.draft?.scanner){
        const scan=state.draft.scanner;
        if(scan[layout]!==field.value&&(scan.boardPhoto||scan.timePhoto))scan.pending=true;
        scan[layout]=field.value;
        return;
      }
      const key = field.dataset.bpFocus;
      if (key==='search') {
        state.query=field.value;
        $('.bp-results').innerHTML=results();
        return;
      }
      if (!editable || !state.editing || state.review || !state.draft) return;
      if (state.error) feedback('');
      const d=state.draft;
      if (key==='bulk') { d.bulk=field.value; return; }
      const parts=/^r(\d+)(?:t(\d+))?(seq|vehicle|driverId|no|start|turn|end)$/.exec(key);
      if (!parts) return;
      const row=d.rows[+parts[1]];
      const item=parts[2]===undefined ? row : row.trips[+parts[2]];
      item[parts[3]]=field.value;
      d.dirty=true;
    }
    shell.oninput = event => change(event.target);
    shell.onchange = event => {
      const field=event.target;
      if(field.dataset.bpChecked!==undefined && state.review && state.draft?.scanned){
        state.review.agreed=field.checked;
        const save=$('[data-bp="save"]');
        if(save)save.disabled=!field.checked;
        return;
      }
      if(field.dataset.bpFile && isDriver && state.draft?.scanner && state.editing && active() && !state.busy && !state.scanning){
        const file=field.files[0],kind=field.dataset.bpFile;
        if(!file||!['time','board'].includes(kind))return;
        if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)||file.size>20*1024*1024){
          field.value='';ctx.notify('20MB 이하 JPG, PNG 또는 WebP 사진을 선택하세요.');return;
        }
        const s=state.draft.scanner;
        if(state.draft.photo===s[kind+'Photo'])state.draft.photo=null;
        s[kind+'Photo']=file;s[kind+'Angle']=0;s.open=true;s.pending=true;
        draw();return;
      }
      if (field.dataset.bpPhoto!==undefined && state.draft && state.editing && active() && editable && !state.busy) {
        const file=field.files[0];
        if (!file) return;
        if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) {
          ctx.notify('JPG 또는 PNG 사진을 선택해 주세요.');
          field.value='';
          return;
        }
        Object.assign(state.draft,{photo:file,photoAngle:0,zoom:100,photoTop:0,photoLeft:0});
        draw();
        $('.bp-photo').scrollIntoView({block:'start'});
        return;
      }
      if (/(start|turn|end)$/.test(field.dataset.bpFocus)) {
        const value=clock(field.value);
        if (value!==null) field.value=value;
      }
      change(field);
    };
    function availableNumber(list,key,max) {
      const used = new Set(list.map(entry=>+entry[key]));
      const next=Math.max(0,...[...used].filter(n=>n<=max))+1;
      if (next<=max) return next;
      for (let n=1;n<=max;n++) if (!used.has(n)) return n;
    }

    async function submit() {
      const review = state.review;
      if (!review || isStale() || review.version !== plan.version || review.revision !== revision) return;
      if(state.draft.scanned&&!review.agreed)invalid('사진과 초안 대조를 확인하세요.');
      const rows = checked(state.draft.rows,vehicles,drivers);
      if (JSON.stringify(rows)!==JSON.stringify(review.rows)) {
        state.review=null;
        draw();
        return;
      }
      state.busy=true;
      draw();
      let ok=false;
      try { ok=await ctx.send('plan',{version:review.version,rows}); }
      catch (_) { if (active()) ctx.notify('저장 결과를 확인할 수 없습니다. 최신 표를 확인하세요.'); }
      finally {
        state.busy=false;
        state.review=null;
        if (ok) {
          state.draft=null;
          state.editing=false;
          state.query='';
          state.source='rows';
        } else state.error='저장 여부를 확인한 뒤 다시 검토하세요. 초안은 유지됩니다.';
        // The parent may already have replaced the root with the fresh server snapshot.
        state.redraw();
      }
    }
    shell.onclick = async event => {
      const el=event.target.closest('button[data-bp]');
      if (!el || !active() || state.busy || el.disabled) return;
      const [action,index,trip]=el.dataset.bp.split('-');
      if (action==='source' && ['driver','manager'].includes(index)) {
        state.source=index;
        draw();
        return;
      }
      if (!editable) return;
      const d=state.draft, row=d && d.rows[+index];
      let focusId;
      state.error='';
      try {
        switch (action) {
          case 'edit':
            if (!d) start(own);
            state.editing=true;
            break;
          case 'close': state.editing=false; state.review=null; d.photo=null; d.scanner=null; break;
          case 'scan': await runScanner(d); return;
          case 'see':
          case 'rotate':
          case 'drop': {
            if(!isDriver||!d?.scanner||!['board','time'].includes(index))return;
            const s=d.scanner;
            if(action==='drop'){
              if(d.photo===s[index+'Photo'])d.photo=null;
              s[index+'Photo']=null;
              if(!s.timePhoto&&!s.boardPhoto)s.pending=false;
              break;
            }
            if(action==='rotate'){s[index+'Angle']=((s[index+'Angle']||0)+1)%4;s.pending=true;}
            showScanPhoto(d,index);
            draw();$('.bp-photo')?.scrollIntoView({block:'start'});return;
          }
          case 'removePhoto': d.photo=null; break;
          case 'larger':
          case 'smaller':
            d.zoom=Math.max(100,Math.min(500,d.zoom+(action==='larger'?50:-50)));
            $('.bp-photo img').style.width=d.zoom+'%';
            $('.bp-photo span').textContent=d.zoom+'%';
            return;
          case 'reset':
          case 'restart':
            if (!window.confirm('이 초안을 버릴까요? 저장된 표는 그대로 유지됩니다.')) return;
            state.draft=null;
            state.review=null;
            state.editing=false;
            if (action==='restart') start(own);
            break;
          case 'copy':
            if (!other.length || !window.confirm(opposite+' 전체를 복사해 현재 초안을 바꿀까요?')) return;
            // Keep the original base version until any concurrent edits have been reviewed.
            d.rows=copy(other); d.scanned=''; d.dirty=true; d.bulk=''; d.open=false;
            break;
          case 'paste': {
            const parsed=parseBulk(d.bulk,drivers,vehicles);
            if ((own.length || d.dirty) && !window.confirm('기존 초안 전체를 붙여넣은 내용으로 바꿀까요?')) return;
            d.rows=parsed; d.scanned=''; d.dirty=true; d.bulk=''; d.open=false;
            break;
          }
          case 'clearBulk': d.bulk=''; d.open=true; focusId='bulk'; break;
          case 'addRow':
            if (d.rows.length>=99) return;
            d.rows.push({seq:availableNumber(d.rows,'seq',99),vehicle:'',driverId:'',trips:[]});
            d.dirty=true;
            focusId='r'+(d.rows.length-1)+'vehicle';
            break;
          case 'addTrip':
            if (row.trips.length>=20) return;
            row.trips.push({no:availableNumber(row.trips,'no',20),start:'',turn:'',end:''});
            d.dirty=true;
            focusId='r'+index+'t'+(row.trips.length-1)+'start';
            break;
          case 'removeRow':
            if ((row.vehicle || row.driverId || row.trips.length) && !window.confirm(row.seq+'순 전체를 초안에서 뺄까요?')) return;
            d.rows.splice(+index,1); d.dirty=true;
            break;
          case 'removeTrip':
            if (Object.keys(phases).some(k=>row.trips[+trip][k]) && !window.confirm(row.seq+'순 '+row.trips[+trip].no+'탕을 초안에서 뺄까요?')) return;
            row.trips.splice(+trip,1); d.dirty=true;
            break;
          case 'review': {
            if(d.scanner?.pending)invalid('사진 읽고 초안 채우기를 누르거나 선택한 사진을 빼 주세요.');
            if (d.bulk.trim()) invalid('붙여넣은 내용을 초안에 적용하거나 입력칸을 비워 주세요.','bulk');
            const rows=checked(d.rows,vehicles,drivers);
            if (!isDriver && plan.ledger && compare(rows,plan.manager).length)
              invalid('확정 원장과 다릅니다. 기존 소장 배차 화면에서 정정하세요.');
            state.review={version:plan.version,revision,rows};
            d.photo=null;
            break;
          }
          case 'rebase':
            if (!state.review || state.review.version!==plan.version || !isStale()) return;
            if (compare(d.base,own).length && !window.confirm('최신 표와 다른 항목을 확인했나요? 저장하면 현재 초안으로 '+title+' 전체가 바뀝니다.')) return;
            d.revision=revision; d.base=copy(own);
            state.review=null;
            break;
          case 'back': state.review=null; break;
          case 'save': await submit(); return;
          default: return;
        }
        draw();
        if (focusId) editFocus(focusId);
        else if (!['removeRow','removeTrip'].includes(action)) shell.scrollIntoView({block:'start'});
      } catch (error) {
        feedback(error.message,error.focus);
        ctx.notify(error.message);
      }
    };
    state.redraw=draw;
    draw();
    if (focus) editFocus(focus,selection);
  }
  window.BusFieldPlan={render};
})(window);
