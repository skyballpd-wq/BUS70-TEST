// Private, per-request output. No roster, photo or timetable is cached by this module.
(function(root) {
  'use strict';
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const time = value => /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(value)) ? String(value).padStart(5,'0') : '';
  const stamp = value => !value ? '—' : esc(value)+(value<'03:30'?'<sup>+1</sup>':'');
  const fail = message => {throw new Error(message);};
  function different(wanted, actual) {
    const keys = new Set(wanted.concat(actual).map(a=>Number(a.sequence)));
    return [...keys].filter(n=>{
      const a=wanted.filter(v=>Number(v.sequence)===n),b=actual.filter(v=>Number(v.sequence)===n);
      return a.length!==1 || b.length!==1 || !a[0].driverId || !a[0].vehicleId ||
        a[0].driverId!==b[0].driverId || a[0].vehicleId!==b[0].vehicleId;
    }).sort((a,b)=>a-b);
  }
  function rows(data, timetable, shift, wanted, templateDate) {
    const route=String(data.route), date=data.date, template=Boolean(templateDate);
    if(!data.ok || !timetable.ok || !/^\d+$/.test(route) || String(timetable.route)!==route ||
       !/^\d{4}-\d{2}-\d{2}$/.test(date) || timetable.date!==(templateDate||date) ||
       !['A','B'].includes(shift) || data.operatingShift && data.operatingShift!==shift ||
       !template && timetable.shift && timetable.shift!==shift) fail('노선·날짜·근무조가 일치하지 않습니다.');
    if(template && (!/^\d{4}-\d{2}-\d{2}$/.test(templateDate) || templateDate>=date ||
       data.serviceClass && timetable.serviceClass!==data.serviceClass)) fail('이전의 같은 운행 유형 날짜만 대조할 수 있습니다.');
    if(timetable.predicted || timetable.phaseInference?.managerReviewRequired || timetable.adjustmentConflicts?.length ||
       !template && (data.schedulePrediction?.predicted || data.source==='LEGACY_SCHEDULE' ||
        !data.scheduleVersion || data.scheduleVersion!==timetable.scheduleVersion))
      fail('시간표가 미확정이거나 버전이 다릅니다. 전체 시간표를 확인하세요.');
    const saved=(data.assignments||[]).filter(v=>v.shift===shift&&v.dispatchId&&!v.predicted&&!v.reference);
    const diff=different(wanted,saved);
    if(diff.length)fail(diff.join(', ')+'순차가 현재 저장값과 다릅니다. 저장하거나 다시 불러오세요.');
    const trips=timetable.trips||[], seqs=new Set(trips.map(t=>Number(t.sequence)));
    if(!wanted.length || seqs.size!==wanted.length || Object.keys(data.departures||{}).length!==wanted.length ||
       new Set(wanted.map(a=>a.vehicleId)).size!==wanted.length || new Set(wanted.map(a=>a.driverId)).size!==wanted.length)
      fail('순차 수 또는 기사·차량 중복을 확인하세요.');
    return wanted.slice().sort((a,b)=>a.sequence-b.sequence).map(a=>{
      const s=Number(a.sequence), driver=data.drivers.find(d=>d.id===a.driverId), vehicle=data.vehicles.find(v=>v.id===a.vehicleId);
      const car=String(vehicle?.no||'').trim(), name=String(driver?.name||'').trim();
      if(!name || !/^\d{4}$/.test(car))fail(s+'순차의 기사명과 차량번호 네 자리를 확인하세요.');
      const group=trips.filter(t=>Number(t.sequence)===s).sort((a,b)=>a.trip-b.trip);
      const expected=(data.tripNumbersBySequence?.[s]||[]).map(Number).sort((a,b)=>a-b);
      if(!seqs.has(s) || !data.departures[s] || !expected.length || expected.length!==group.length ||
        group.some((t,i)=>Number(t.trip)!==expected[i] || !Number.isInteger(expected[i]) || expected[i]<1 || expected[i]>50 || expected[i]===expected[i-1]))
        fail(s+'순차의 탕 수 또는 탕 번호가 다릅니다.');
      return {s,name,car,trips:group.map(t=>{
        const start=time(t.startTime),end=time(t.endTime),turn=time(t.turnTime),point=time(t.controlTime);
        const single=/^(RETURN_ONLY|UPBOUND_ONLY|UPBOUND_LAST)$/.test(t.serviceEndType||'');
        if(!start || !end || t.turnTime&&!turn || t.controlTime&&!point || !turn&&!point&&!single)
          fail(s+'순차 '+t.trip+'탕 시각이 부족합니다. 전체 시간표를 확인하세요.');
        return {n:Number(t.trip),start,end,via:turn||point,from:t.startPlace||'',to:t.endPlace||'',
          middle:turn?t.turnPlace||'회차':point?t.controlPoint||'기준지':'',point:!turn&&!!point,
          note:turn&&point?(t.controlPoint||'기준지')+' '+point:'',single};
      })};
    });
  }
  const css = `
    *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;background:#edf2f6;color:#153247;font:15px/1.4 system-ui,'Malgun Gothic',sans-serif;font-variant-numeric:tabular-nums}
    .paper{margin:14px auto;padding:20px;background:white;max-width:1450px;overflow:auto}h1{font-size:22px;margin:0 0 6px}p{font-size:14px;margin:5px 0 12px}
    small{font-weight:500;color:#405769}table{border-collapse:collapse;width:100%;text-align:center}th,td{border:1px solid #b6c7d0;padding:5px 4px;white-space:nowrap}
    thead th{background:#153e58;color:white}tbody th{background:#dce9f0}tbody tr:nth-child(even){background:#f3f7fa}
    .board{display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:6px;margin-bottom:16px}
    .card{text-align:center;border:1px solid #b7cac5;display:grid;line-height:1.65}.card b{background:#125949;color:#fff}.card strong{color:#174881}
    .trip{font-size:14px;line-height:1.35;display:flex;align-items:center;justify-content:center;gap:.35em}
    .trip b{color:#09588c}.trip em{font-style:normal;font-weight:bold;color:#af2529}sup{font-size:.68em}td small{display:block;font-size:11px}
    .draft{background:#fff1d8;color:#7d3a00;border:1px solid #da9d51;padding:8px;font-weight:bold}
    .tools{position:sticky;top:0;background:#153e58;color:#fff;padding:12px;z-index:2}button{padding:9px 15px;margin:2px;border:none;border-radius:6px;cursor:pointer;font-weight:bold}
    @page{size:A4 landscape;margin:8mm}
    @media print{body{background:white;font-size:9pt}.paper{padding:0;margin:0;overflow:visible;break-before:page;max-width:none}.paper:first-of-type{break-before:auto}
      h1{font-size:14pt}p{font-size:8.5pt;margin:2mm 0}.board{gap:1mm;grid-template-columns:repeat(14,1fr);margin-bottom:3mm}
      .card{font-size:8.5pt;line-height:1.3}.trip{font-size:8.2pt;gap:.25em}td small{font-size:6.8pt}th,td{padding:.6mm .25mm}
      .long .trip{font-size:7.6pt}.long .board{display:none}.long th,.long td{padding:.35mm .2mm}
      tr{break-inside:avoid}.tools{display:none!important}thead{display:table-header-group}}
  `;
  function render(list,route,date,shift,templateDate='') {
    const nums=[...new Set(list.flatMap(x=>x.trips.map(t=>t.n)))].sort((a,b)=>a-b);
    const count=list.reduce((n,x)=>n+x.trips.length,0);
    const draft=templateDate?'<p class="draft">대조용 초안 · '+esc(templateDate)+' 시간표를 표시합니다. 선택일에 저장되지 않았습니다. 운행용 사용 금지</p>':'';
    const cards=list.map(a=>'<div class="card"><b>'+esc(a.s)+'순차</b><strong>'+esc(a.car)+'</strong><span>'+esc(a.name)+'</span></div>').join('');
    const info=t=>{
      if(!t)return '—';
      const note=[t.single?t.from+' → '+t.to:'',t.point?t.middle+' 기준':'',t.note].filter(Boolean).join(' · ');
      return '<div class="trip"><b>'+stamp(t.start)+'</b><span>'+stamp(t.via)+'</span><em>'+stamp(t.end)+'</em></div>'+(note?'<small>'+esc(note)+'</small>':'');
    };
    const body=list.map(a=>'<tr><th>'+esc(a.s)+'</th><td>'+esc(a.car)+'</td><td>'+esc(a.name)+'</td>'+nums.map(n=>'<td>'+info(a.trips.find(t=>t.n===n))+'</td>').join('')+'</tr>').join('');
    const places=[...new Set(list.flatMap(a=>a.trips.map(t=>!t.point&&t.middle||'').filter(Boolean)))];
    return '<section class="paper'+(list.length>20?' long':'')+'"><h1>'+esc(route)+'번 배차상황판 · 시간표　'+esc(date)+'　'+esc(shift)+'조</h1>'+draft+
      '<p>'+list.length+'대 · '+count+'탕　|　발차 / 회차 / 도착 순서　·　빨강은 도착, +1은 다음 날　·　회차지 '+esc(places.join(', ')||'개별 표기')+'</p>'+
      '<div class="board">'+cards+'</div><table><thead><tr><th>순차</th><th>차량</th><th>기사</th>'+nums.map(n=>'<th>'+esc(n)+'탕</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>'+
      '<p>안전운행　·　친절운행　·　간격 준수　·　전착 금지　 /　내부용 예정표</p>'+draft+'</section>';
  }
  function documentHtml(content) {
    return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>배차상황판 및 시간표</title><style>'+css+'</style></head><body>'+content+'</body></html>';
  }
  root.BusManagerPrint={rows,render,documentHtml,different};
})(globalThis);
