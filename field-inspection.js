/* BUS70 daily inspections. The array order is also the server's marks[] order. */
(function () {
  'use strict';
  const items = [
    ['제동장치', '정상', '불량'], ['조향장치', '정상', '불량'], ['등화장치', '정상', '불량'],
    ['판금할곳', '양호', '있다'], ['도색할곳', '양호', '있다'], ['유리파손', '양호', '있다'],
    ['냉·난방장치', '청결', '불량'], ['소화기', '양호', '불량'], ['안전망치', '양호', '불량'], ['카메라', '정상', '불량']
  ];
  const captions = {submitted:'제출', received:'접수', working:'정비 중', done:'정비 완료'};
  const options = ['O', 'X', 'T'];
  const labels = ['○', '×', '△'];
  const choice = (row, i) => i === 2 ? '기타' : row[i + 1];
  function escape(value) {
    return String(value == null ? '' : value).replace(/[<>&"']/g, c => ({
      '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&#39;'
    })[c]);
  }
  // Driver inspections have already been restricted to the current account on the server.
  function roster(ctx) {
    const driver = ctx.role === 'driver';
    const records = ctx.data.inspections || [];
    const vehicles = Array.from(new Set((driver ? ctx.data.myVehicles || [] : ctx.data.vehicles || []).map(String)));
    const byVehicle = new Map();
    for (const record of records) {
      const v = String(record.vehicle);
      if (!byVehicle.has(v)) byVehicle.set(v, []);
      byVehicle.get(v).push(record);
      if (!vehicles.includes(v)) vehicles.push(v);
    }
    return {vehicles, records, byVehicle};
  }

  const styles = `
.bf-ins{color:#152e40;line-height:1.45;font-size:16px;overflow-wrap:anywhere;--teal:#006d68;--line:#d4e1e4}
.bf-ins *{box-sizing:border-box}
.bf-ins :is(h2,h3,p,ul){margin:0}
.bf-ins h2{font-size:21px;font-weight:800}
.bf-ins h3{font-size:18px;font-weight:750}
.bf-ins .bi-top,.bf-ins .bi-flex{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.bf-ins .bi-top{padding:4px 0 14px}
.bf-ins :is(button,textarea,select){font:inherit;font-size:16px;min-height:44px;max-width:100%;padding:9px 12px;line-height:1.4;background:#fff;color:#152e40;border:1px solid #aebfc5;border-radius:9px}
.bf-ins button{font-weight:700;cursor:pointer;touch-action:manipulation;min-width:0}
.bf-ins button.bi-action{color:#fff;background:var(--teal);border-color:var(--teal)}
.bf-ins button:disabled{opacity:.6;cursor:wait}
.bf-ins :focus-visible,.bf-ins input:focus-visible+span{outline:3px solid #3889bc;outline-offset:2px}
.bf-ins .bi-muted{color:#486371;font-size:14px}
.bf-ins .bi-context{background:#edf6f5;padding:12px 14px;border-radius:12px}
.bf-ins .bi-context strong{font-size:20px}
.bf-ins .bi-check{display:grid;grid-template-columns:minmax(82px,1fr) repeat(3,minmax(0,1fr));gap:5px;align-items:center;border-bottom:1px solid var(--line);padding:7px 0}
.bf-ins .bi-check b{font-size:15px;letter-spacing:-.4px;word-break:keep-all}
.bf-ins .bi-check label{position:relative;cursor:pointer}
.bf-ins .bi-check input{position:absolute;opacity:0;margin:0;width:100%;height:100%;cursor:pointer;left:0;top:0;min-width:0}
.bf-ins .bi-check span{display:flex;justify-content:center;align-items:center;min-height:44px;border:1px solid var(--line);border-radius:9px;font-size:16px;letter-spacing:-.6px;color:#355364}
.bf-ins .bi-check input:checked+span{background:var(--teal);border-color:var(--teal);color:white;font-weight:700}
.bf-ins .bi-check input[value=X]:checked+span{background:#ac312c;border-color:#ac312c}
.bf-ins .bi-check input[value=T]:checked+span{background:#8b5400;border-color:#8b5400}
.bf-ins textarea{width:100%;display:block;min-height:94px;resize:vertical;margin:7px 0 10px;white-space:pre-wrap}
.bf-ins .bi-field{display:block;margin-top:15px;font-weight:700}
.bf-ins .bi-field small{font-weight:400;color:#486371}
.bf-ins .bi-actions{display:flex;gap:8px;flex-wrap:wrap}
.bf-ins .bi-actions button{flex:auto}
.bf-ins .bi-message{padding:18px 8px;color:#486371;text-align:center}
.bf-ins .bi-card{background:#fff;border:1px solid var(--line);border-radius:12px;margin:12px 0;padding:0;overflow:visible}
.bf-ins summary{display:block;cursor:pointer;padding:14px;list-style:none}
.bf-ins summary::-webkit-details-marker{display:none}
.bf-ins .bi-toggle{font-size:14px;font-weight:700;color:var(--teal);margin-top:10px}
.bf-ins .bi-toggle::after{content:'상세 보기 ⌄'}
.bf-ins details[open] .bi-toggle::after{content:'상세 접기 ⌃'}
.bf-ins .bi-card .bi-name{font-size:19px;font-weight:750}
.bf-ins .bi-status{font-weight:700;border-radius:7px;padding:4px 9px;font-size:14px;background:#e7eff7;color:#234479}
.bf-ins .bi-status.done{background:#e4f4ed;color:#00634e}
.bf-ins .bi-status.working{background:#fff0d6;color:#804a00}
.bf-ins .bi-status.submitted{background:#edf0f3;color:#394e61}
.bf-ins .bi-note,.bf-ins .bi-result{margin-top:8px;white-space:pre-wrap}
.bf-ins .bi-result{padding:10px 12px;background:#edf6f5;border-radius:8px}
.bf-ins .bi-result b{display:block;color:#005a57;margin-bottom:3px}
.bf-ins .bi-problem{color:#a23226;margin-top:7px;font-weight:700}
.bf-ins .bi-detail{border-top:1px solid var(--line);padding:12px 14px 14px}
.bf-ins .bi-marks{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:5px 18px;font-size:15px}
.bf-ins .bi-marks div{display:flex;justify-content:space-between;gap:6px;padding:4px 0}
.bf-ins .bi-marks .bi-problem{margin:0}
.bf-ins .bi-events{padding:0;list-style:none;margin:10px 0 0;font-size:14px}
.bf-ins .bi-events li{border-top:1px solid var(--line);padding:7px 0;white-space:pre-wrap}
.bf-ins .bi-count{margin:10px 0 4px}
.bf-ins .bi-roster{padding:12px 0;line-height:1.9;word-spacing:7px}
@media(max-width:365px){.bf-ins .bi-check{gap:3px;grid-template-columns:80px repeat(3,minmax(0,1fr))}.bf-ins .bi-check span{font-size:15px}.bf-ins .bi-check b{font-size:14px}.bf-ins summary{padding:11px}}
`;

  function markText(rec, i) {
    const idx = options.indexOf((rec.marks || [])[i]);
    return idx < 0 ? '미입력' : labels[idx] + ' ' + choice(items[i], idx);
  }

  function driverForm(vehicle, draft) {
    const checks = items.map((row, i) => `
      <div class="bi-check" role="radiogroup" aria-label="${row[0]}">
        <b>${row[0]}</b>
        ${options.map((value, j) => `<label><input type="radio" name="check${i}" data-index="${i}" value="${value}" required ${draft.marks[i] === value ? 'checked' : ''} aria-label="${row[0]} ${choice(row,j)}"><span>${labels[j]} ${choice(row,j)}</span></label>`).join('')}
      </div>`).join('');
    return `<form data-inspect="${escape(vehicle)}">
      <div class="bi-count bi-flex"><b>차량 상태</b><span data-counter aria-live="polite"></span></div>
      <p class="bi-muted">각 항목을 확인하고 상태를 선택해 주세요.</p>
      ${checks}
      <label class="bi-field" for="bi-note">점검내역 <small>불량·파손 또는 기타 선택 시 필수</small></label>
      <textarea id="bi-note" maxlength="500" rows="3" placeholder="이상이 있는 위치와 증상을 적어 주세요.">${escape(draft.note)}</textarea>
      <div class="bi-actions"><button type="submit" class="bi-action">점검표 제출</button></div>
    </form>`;
  }

  function serviceForm(rec, draft, index) {
    const actions = {submitted:['received'], received:['working','done'], working:['done']}[rec.status];
    if (!actions) return '';
    const verbs = {received:'정비 접수', working:'정비 시작', done:'정비 완료'};
    return `<form data-service="${index}">
      <label class="bi-field" for="bi-work-${index}">정비 내용 및 결과 <small>완료 시 필수</small></label>
      ${draft && draft.version !== rec.version ? '<p class="bi-problem">처리 상태가 변경되었습니다. 작성 중인 내용을 다시 확인해 주세요.</p>' : ''}
      <textarea id="bi-work-${index}" maxlength="500" rows="3" placeholder="작업 내용과 조치 결과를 적어 주세요.">${escape(draft ? draft.result : rec.result)}</textarea>
      <div class="bi-actions">${actions.map((status,i) => `<button type="submit" value="${status}" class="${i===0 ? 'bi-action' : ''}">${verbs[status]}</button>`).join('')}</div>
    </form>`;
  }

  function recordCard(rec, index, role, state) {
    const issues = items.map((r, i) => (rec.marks || [])[i] === 'O' ? '' : r[0] + ' ' + markText(rec,i)).filter(Boolean);
    const marks = items.map((r, i) => `<div><span>${r[0]}</span><b class="${(rec.marks || [])[i] === 'O' ? '' : 'bi-problem'}">${markText(rec,i)}</b></div>`).join('');
    const entries = rec.history || [];
    const history = entries.map(e => `<li><b>${escape(captions[e.status])}</b> · ${escape(e.name)} <span class="bi-muted">${escape(e.at)}</span>${e.result ? '<br>'+escape(e.result) : ''}</li>`).join('');
    const id = String(rec.id);
    const opened = state.open.has(id) ? state.open.get(id) : role === 'driver';
    return `<details class="bi-card" data-record="${index}" ${opened ? 'open' : ''}>
      <summary>
        <span class="bi-flex"><span><span class="bi-name">${escape(rec.vehicle)}호</span> · ${escape(rec.name)}</span>
        <span class="bi-status ${escape(rec.status)}">${escape(captions[rec.status])}</span></span>
        ${issues.length ? '<div class="bi-problem">'+issues.join(' · ')+'</div>' : '<div class="bi-muted">10개 항목 모두 정상</div>'}
        ${rec.note ? '<div class="bi-note">'+escape(rec.note)+'</div>' : ''}
        ${rec.result ? '<div class="bi-result"><b>정비 내용 및 결과</b>'+escape(rec.result)+'</div>' : ''}
        <div class="bi-toggle"></div>
      </summary>
      <div class="bi-detail">
        <div class="bi-marks">${marks}</div>
        ${history ? '<ul class="bi-events" aria-label="처리 이력">'+history+'</ul>' : ''}
        ${role === 'center' ? serviceForm(rec,state.work.get(id),index) : ''}
      </div>
    </details>`;
  }
  function render(root, ctx) {
    const driver = ctx.role === 'driver';
    const {vehicles, records, byVehicle} = roster(ctx);
    const drafts = ctx.drafts || (ctx.drafts = {});
    const key = JSON.stringify([ctx.role,ctx.office,ctx.route,ctx.date,ctx.shift]);
    if (!drafts.inspection || drafts.inspection.key !== key) {
      drafts.inspection = {key, vehicle:'', filter:'all', forms:new Map(), work:new Map(), open:new Map(), busy:new Set()};
    }
    const state = drafts.inspection;
    const old = root.querySelector('.bf-ins');
    const focus = document.activeElement;
    const saved = old && old.contains(focus) && focus.tagName === 'TEXTAREA'
      ? {id:focus.closest('form').dataset.ref, start:focus.selectionStart, end:focus.selectionEnd, top:focus.scrollTop} : null;
    let content = '';
    if (driver) {
      if (!vehicles.includes(state.vehicle)) state.vehicle = vehicles.find(v => !byVehicle.has(v)) || vehicles[0] || '';
      const v = state.vehicle;
      if (v) {
        content += '<div class="bi-context bi-flex"><b>점검 차량</b>';
        content += vehicles.length === 1 ? '<strong>'+escape(v)+'호</strong>'
          : '<select aria-label="점검 차량" data-vehicle>'+vehicles.map(num => {
              const rec = (byVehicle.get(num) || [])[0];
              return `<option value="${escape(num)}" ${num===v?'selected':''}>${escape(num)}호 · ${rec ? escape(captions[rec.status]) : '미제출'}</option>`;
            }).join('')+'</select>';
        content += '</div>';
        if (ctx.data.fromShared && !byVehicle.has(v)) {
          content += '<p class="bi-muted bi-count">공유 상황판에 등록된 차량입니다. 제출 전 차량번호를 확인해 주세요.</p>';
        }
        if (byVehicle.has(v)) {
          content += byVehicle.get(v).map(rec => recordCard(rec, records.indexOf(rec), ctx.role, state)).join('');
        } else {
          if (!state.forms.has(v)) state.forms.set(v, {marks:items.map(() => ''),note:''});
          content += driverForm(v, state.forms.get(v));
        }
      } else {
        content += '<p class="bi-message">배정된 차량이 없습니다. 운행일과 노선, 근무조를 확인해 주세요.</p>';
      }
    } else {
      const pending = vehicles.filter(v => !byVehicle.has(v));
      const display = records.filter(r => state.filter === 'all' || state.filter === r.status);
      const counts = Object.keys(captions).map(s => `<option value="${s}" ${state.filter===s ? 'selected' : ''}>${captions[s]} ${records.filter(r=>r.status===s).length}건</option>`).join('');
      content += `<div class="bi-context bi-flex">
        <div><b>점검 차량 ${byVehicle.size} / ${vehicles.length}대</b><div class="bi-muted">미제출 ${pending.length}대</div></div>
        <select data-status aria-label="처리 상태"><option value="all">전체 ${records.length}건</option>${counts}</select></div>`;
      content += display.length ? display.map(r => recordCard(r,records.indexOf(r),ctx.role,state)).join('')
        : '<p class="bi-message">'+(records.length ? '선택한 상태의 점검표가 없습니다.' : '제출된 점검표가 없습니다.')+'</p>';
      if (pending.length) content += '<details class="bi-roster" '+(state.missing ? 'open' : '')+'><summary>미제출 차량 '+pending.length+'대 보기</summary>'+pending.map(escape).join(' ')+'</details>';
    }
    root.innerHTML = `<section class="bf-ins"><style>${styles}</style><div class="bi-top"><h2>차량 일일점검</h2>
      ${vehicles.length ? '<button type="button" data-print>점검표 인쇄</button>' : ''}</div>${content}</section>`;
    const panel = root.querySelector('.bf-ins');
    const find = selector => panel.querySelector(selector);
    const on = (selector, event, fn) => {const el = find(selector); if (el) el.addEventListener(event,fn);};
    on('[data-print]', 'click', () => print(ctx));
    on('[data-vehicle]', 'change', e => {state.vehicle = e.target.value; render(root,ctx);});
    on('[data-status]', 'change', e => {state.filter = e.target.value; render(root,ctx);});
    on('.bi-roster', 'toggle', e => {state.missing = e.target.open;});
    for (const el of panel.querySelectorAll('[data-record]')) {
      const id = String(records[el.dataset.record].id);
      el.addEventListener('toggle', () => {if (el.isConnected) state.open.set(id,el.open);});
    }

    function pending(form, value) {
      form.setAttribute('aria-busy',String(value));
      for (const elem of form.elements) elem.disabled = value;
    }
    async function send(form, op, body, done) {
      const ref = form.dataset.ref;
      if (state.busy.has(ref)) return;
      state.busy.add(ref);
      pending(form,true);
      try {
        if (await ctx.send(op,body)) done();
      } catch (err) {
        ctx.notify('저장하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');
      } finally {
        state.busy.delete(ref);
        // A polling refresh or the parent's send() may already have replaced this form.
        if (drafts.inspection === state && root.contains(panel)) pending(form,false);
        else if (drafts.inspection === state && root.querySelector('.bf-ins')) {
          for (const current of root.querySelectorAll('.bf-ins form')) {
            if (current.dataset.ref === ref) pending(current,false);
          }
        }
      }
    }
    for (const form of panel.querySelectorAll('form')) {
      const input = form.querySelector('textarea');
      if (form.hasAttribute('data-inspect')) {
        const v = form.dataset.inspect;
        const draft = state.forms.get(v);
        form.dataset.ref = 'vehicle:'+v;
        const count = () => {
          const n = draft.marks.filter(Boolean).length;
          find('[data-counter]').textContent = n+' / '+items.length+'개 확인';
          input.required = draft.marks.some(m => m==='X' || m==='T');
        };
        count();
        form.addEventListener('change', e => {
          if (e.target.type === 'radio') { draft.marks[Number(e.target.dataset.index)] = e.target.value; count(); }
        });
        input.addEventListener('input', () => {draft.note = input.value;});
        form.addEventListener('submit', e => {
          e.preventDefault();
          if (draft.marks.some(m => !options.includes(m))) return ctx.notify('10개 항목을 모두 확인해 주세요.');
          if (input.required && !input.value.trim()) {input.focus(); return ctx.notify('점검내역을 적어 주세요.');}
          send(form,'inspect',{vehicle:v,marks:draft.marks.slice(),note:input.value.trim()},() => state.forms.delete(v));
        });
      } else {
        const rec = records[form.dataset.service];
        const id = String(rec.id);
        form.dataset.ref = 'service:'+id;
        input.addEventListener('input', () => {
          state.open.set(id,true);
          state.work.set(id,{version:rec.version,result:input.value});
        });
        form.addEventListener('submit', e => {
          e.preventDefault();
          const status = e.submitter && e.submitter.value;
          if (!status) return;
          const result = input.value.trim();
          if (status === 'done' && !result) {input.focus();return ctx.notify('정비 결과를 적어 주세요.');}
          send(form,'service',{id:rec.id,version:rec.version,status,result},() => {
            state.work.delete(id);
            // send() may synchronously render the returned server state before resolving.
            if (drafts.inspection === state) {
              for (const current of root.querySelectorAll('.bf-ins form')) {
                if (current.dataset.ref === form.dataset.ref) {
                  const warning = current.querySelector('.bi-problem');
                  if (warning) warning.remove();
                }
              }
            }
          });
        });
      }
      if (state.busy.has(form.dataset.ref)) pending(form,true);
      if (saved && saved.id === form.dataset.ref && !input.disabled) {
        input.focus({preventScroll:true});
        input.setSelectionRange(saved.start,saved.end);
        input.scrollTop = saved.top;
      }
    }
  }

  // 17 vehicles per A4 landscape page, matching the office form's paired cells.
  const paperStyles = `
@page{size:A4 landscape;margin:9mm 11mm}
*{box-sizing:border-box}
html,body{margin:0;padding:0;color:black;font-family:"Malgun Gothic","Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif}
.sheet{break-after:page;width:100%;page-break-inside:avoid}
.sheet:last-child{break-after:auto}
header{display:grid;grid-template-columns:35% 21% 44%;align-items:center;text-align:center;height:20mm;font-size:11pt;font-weight:700}
header h1{font-size:19pt;margin:0;letter-spacing:.2pt}
header h2{font-size:16pt;margin:0 0 1mm}
header section{display:flex;flex-direction:column;gap:2mm}
header section p{display:flex;justify-content:space-evenly;margin:0}
table{border-collapse:collapse;width:100%;table-layout:fixed;border:.4mm solid black}
tr{height:8.95mm}
th,td{font-size:10.5pt;border:.23mm solid black;text-align:center;padding:0;line-height:1.14;white-space:nowrap}
th{letter-spacing:-.45pt;border-bottom:.4mm solid black}
th:nth-child(9){font-size:10pt;letter-spacing:-.85pt}
td:first-child{font-weight:bold;font-size:12pt}
td.name{white-space:normal;overflow-wrap:anywhere;font-size:10pt}
td.small{font-size:8pt}
td.mark{font-size:8.8pt}
td.mark b{display:inline-block;border:.48mm solid #000;border-radius:50%;padding:.85mm .25mm;line-height:1}
td.other{font-weight:bold}
td.note{white-space:normal;overflow-wrap:anywhere;font-size:8.6pt;text-align:left;padding:0 1mm;line-height:1.14}
footer{display:grid;grid-template-columns:1fr 1fr 1fr;font-size:11pt;padding-top:2mm}
footer b{text-align:center}footer span:last-child{text-align:right}
.appendix{font-size:11pt;break-before:page}
.appendix h2{font-size:16pt}
.appendix article{break-inside:avoid;border-top:1px solid black;padding:3mm 0}
.appendix p{white-space:pre-wrap;overflow-wrap:anywhere;margin:2mm 0}
`;

  function printRow(row, appendix) {
    const r = row.record || {};
    const marks = items.map((item,i) => {
      const value = (r.marks || [])[i];
      if (value === 'T') return '<td class="other" colspan="2">△ 기타</td>';
      return ['O','X'].map((s,j) => '<td class="mark">'+
        (value === s ? '<b>'+item[j+1]+'</b>' : item[j+1])+'</td>').join('');
    }).join('');
    let note = String(r.note || '');
    if (note.length > 22 || /[\n\r]/.test(note)) {
      appendix.push(r);
      note = '별지 '+appendix.length+'번 참조';
    }
    return `<tr><td>${escape(row.vehicle)}</td><td class="name ${String(r.name || '').length > 4 ? 'small' : ''}">${escape(r.name)}</td>${marks}<td class="note">${escape(note)}</td></tr>`;
  }

  function paper(ctx, rows) {
    const office = escape(ctx.office);
    const route = escape(String(ctx.route).replace(/-/g,'~'));
    const [y,m,d] = String(ctx.date).split('-').map(Number);
    const date = y+'년 '+m+'월 '+d+'일';
    const title = route+'번차량 일일점검표';
    const appendix = [];
    let html = '';
    for (let begin=0;begin<rows.length;begin+=17) {
      const body = Array.from({length:17},(_,i)=>printRow(rows[begin+i] || {},appendix)).join('');
      html += `<div class="sheet">
        <header><h1>${title}</h1>
          <div><h2>${office} 영업소</h2>자료보관 ${office} 정비부</div>
          <section>※ 당일 승무자님 께서는 차량상태를 점검해 주세요.
            <p><span>정상(○)　불량(×)　기타(△)</span><span>${date}</span></p>
          </section>
        </header>
        <table><colgroup><col style="width:6.4%"><col style="width:6.9%"><col span="20" style="width:3.56%"><col style="width:15.5%"></colgroup>
          <thead><tr><th>차량번호</th><th>점검기사</th>${items.map(t=>'<th colspan="2">'+t[0]+'</th>').join('')}<th>점검내역 (불량)</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
        <footer><span>오늘도 안전운전 하세요.</span><b>${begin/17+1}페이지</b><span>수집 ${office} 정비부</span></footer>
      </div>`;
    }
    if (appendix.length) {
      html += '<section class="appendix"><h2>'+title+' · 점검내역 별지</h2><p>'+office+' 영업소　'+date+'</p>'+
        appendix.map((r,i)=>`<article><b>${i+1}번　${escape(r.vehicle)}호　${escape(r.name)}</b><p>${escape(r.note)}</p></article>`).join('')+'</section>';
    }
    return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>'+title+' '+date+'</title><style>'+paperStyles+'</style></head><body>'+html+'</body></html>';
  }

  function print(ctx) {
    const {vehicles, byVehicle} = roster(ctx);
    const rows = vehicles.flatMap(v => (byVehicle.get(v) || [null]).map(record => ({vehicle:v, record})));
    if (!rows.length) { ctx.notify('인쇄할 차량이 없습니다.'); return; }
    const frame = document.createElement('iframe');
    frame.title = '차량 일일점검표 인쇄';
    frame.setAttribute('aria-hidden','true');
    frame.style.cssText = 'position:fixed;left:-400mm;top:0;width:297mm;height:210mm;border:0;pointer-events:none;';
    document.body.appendChild(frame);
    const remove = () => { if (frame.isConnected) frame.remove(); };
    const failed = () => { remove(); ctx.notify('인쇄 창을 열 수 없습니다. 브라우저에서 다시 시도해 주세요.'); };
    try {
      const doc = frame.contentDocument;
      doc.open();
      doc.write(paper(ctx,rows));
      doc.close();
      const w = frame.contentWindow;
      w.addEventListener('afterprint', () => setTimeout(remove,500), {once:true});
      setTimeout(remove,300000);
      Promise.resolve(doc.fonts && doc.fonts.ready).then(() => {
        if (frame.isConnected) { w.focus(); w.print(); }
      }).catch(failed);
    } catch (err) { failed(); }
  }

  window.BusFieldInspection = {render,print};
})();
