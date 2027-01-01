/* Driver-only, transient history. Project a fixed set of fields for both screen and paper. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.Bus70History=factory();
})(typeof window==='object'?window:this,function(){
  'use strict';
  const lengths={day:10,month:7,year:4};
  const valid=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&
    Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  const number=v=>Number.isInteger(v)&&v>0&&v<1000?v:'';
  const route=v=>typeof v==='string'&&/^\d{1,5}(-\d{1,3})?$/.test(v)?v:'';
  const clock=v=>typeof v==='string'&&/^(?:20\d\d-\d\d-\d\d )?(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(v)?v:'';
  const sameOwner=(r,id)=>['driverId','owner','uid'].every(k=>!(k in r)||r[k]===id);
  const invalid=()=>{throw Error('history');};
  function project(raw,id,period){
    if(!id||raw?.ok!==true||raw.historyVersion!==1||raw.owner!==id||raw.period!==period||
       !Array.isArray(raw.days)||raw.days.length>366||!Array.isArray(raw.warnings))invalid();
    const seen=new Set();
    const days=raw.days.map(r=>{
      if(!r||!sameOwner(r,id)||!valid(r.date)||!r.date.startsWith(period)||seen.has(r.date)||
         !Array.isArray(r.runs)||!Array.isArray(r.routes)||
         ['assigned','worked','leave','off'].some(k=>typeof r[k]!=='boolean'))invalid();
      seen.add(r.date);
      const runs=r.runs.map(t=>{
        if(!t||!sameOwner(t,id)||(t.date&&t.date!==r.date))invalid();
        return {sequence:number(t.sequence),trip:number(t.trip),start:clock(t.start),turn:clock(t.turn),
          end:clock(t.end),route:route(t.route)};
      }).sort((a,b)=>a.sequence-b.sequence||a.trip-b.trip);
      const {assigned,worked,leave,off,date}=r;
      const inAt=clock(r.inAt),outAt=clock(r.outAt);
      const state=[];
      if(worked)state.push('근무 기록');
      else if(assigned)state.push('배차 확정');
      if(leave)state.push('휴무');
      if(off&&!leave)state.push('조 비번');
      const conflict=(leave||off)&&(worked||assigned||inAt||outAt);
      if(conflict)state.push('중복 확인');
      return {date,assigned,worked,leave,off,conflict:!!conflict,state:state.join(' · ')||'출퇴근 기록',
        sequence:number(r.sequence),routes:r.routes.map(route).filter(Boolean),inAt,outAt,runs};
    }).sort((a,b)=>a.date.localeCompare(b.date));
    return {period,days,warning:raw.warnings.length>0};
  }
  function totals(rows){
    const n={assigned:0,worked:0,leave:0,off:0,conflict:0,runs:0};
    for(const d of rows){
      n.runs+=d.runs.length;
      if(d.assigned)n.assigned++;
      if(d.worked)n.worked++;
      if(d.conflict)n.conflict++;
      else if(d.leave)n.leave++;
      else if(d.off)n.off++;
    }
    return n;
  }
  const node=(doc,tag,value,cls)=>{
    const el=doc.createElement(tag);
    if(value!=null)el.textContent=value;
    if(cls)el.className=cls;
    return el;
  };
  function table(doc,title,headers,rows){
    const t=node(doc,'table'),head=node(doc,'thead'),body=node(doc,'tbody');
    const row=(values,tag)=>{
      const tr=node(doc,'tr');
      for(const text of values){
        const cell=node(doc,tag,String(text));if(tag==='th')cell.scope='col';tr.append(cell);
      }
      return tr;
    };
    head.append(row(headers,'th'));
    for(const values of rows)body.append(row(values,'td'));
    t.append(node(doc,'caption',title),head,body);
    return t;
  }
  function render(doc,report,paper,includeTrips){
    const {period,days}=report,wrap=node(doc,'section',null,'dh-sheet'),n=totals(days);
    const note=(s,cls)=>wrap.append(node(doc,'p',s,cls));
    wrap.append(node(doc,'h3',period+' 내 근무·휴무 내역'));
    if(report.warning)note('일부 시각을 확인하지 못했습니다. 집계에서 빠질 수 있습니다.','dh-warn');
    if(!days.length){note('이 기간에 본인으로 확인된 내역이 없습니다.');return wrap;}
    const summary=node(doc,'div',null,'dh-totals');
    for(const [k,label] of [['worked','근무 기록'],['leave','휴무'],['off','조 비번'],['assigned','확정 배차']]){
      const item=node(doc,'div',label);item.append(node(doc,'strong',n[k]+'일'));summary.append(item);
    }
    wrap.append(summary);
    note('배차일 기준 · 실제 업무 또는 운행 시각이 있는 날만 근무 기록으로 셉니다. 확정 배차는 별도 집계합니다.');
    note('본인으로 확인된 일정만 표시합니다. 월간 명단과 운행일이 모두 확정된 경우에만 조 비번을 표시합니다. 내역이 없는 날은 휴무로 집계하지 않습니다.');
    if(n.conflict)note('배차·근무와 휴무 또는 비번이 겹친 '+n.conflict+'일은 휴무·비번 합계에서 제외했습니다.','dh-warn');
    if(period.length===4){
      const rows=[];
      for(let m=1;m<=12;m++){
        const list=days.filter(r=>Number(r.date.slice(5,7))===m);
        if(!list.length)continue;
        const c=totals(list);
        rows.push([m+'월',c.worked,c.leave,c.off,c.assigned]);
      }
      wrap.append(table(doc,'월별 합계 (일)',['월','근무','휴무','비번','배차'],rows));
    }
    const when=d=>d.date.slice(5).replace('-','/');
    const byDate=days.map(d=>[when(d),d.state,
      [d.routes.map(v=>v+'번').join(' '),d.sequence?d.sequence+'순':''].filter(Boolean).join(' ')||'—',
      [d.inAt||'—',d.outAt||'—'].join('\n')]);
    wrap.append(table(doc,'일별 근무·휴무',['날짜','구분','노선·순차','출근 / 퇴근'],byDate));
    if(n.runs&&(!paper||includeTrips)){
      const records=days.flatMap(d=>d.runs.map(t=>[[when(d),t.route?t.route+'번':'',
        (t.sequence||'?')+'순 '+(t.trip||'?')+'탕'].filter(Boolean).join('\n'),t.start||'—',t.turn||'—',t.end||'—']));
      const trips=table(doc,'운행일지 · 실제 기록',['날짜·운행','발차','회차','도착'],records);
      if(paper||period.length===10)wrap.append(trips);
      else{
        const detail=node(doc,'details');detail.append(node(doc,'summary','탕별 실제 시각 보기 · '+n.runs+'건'),trips);wrap.append(detail);
      }
    }
    note('한국시간 기준 · — 표시는 미기록 또는 미확인입니다.');
    return wrap;
  }
  const printStyle='@page{size:A4 portrait;margin:12mm}body{font:10pt/1.4 sans-serif;color:#102636}h3{font-size:16pt;margin:0 0 10pt}p{margin:6pt 0}.dh-totals{display:flex;justify-content:space-between;border-block:1pt solid;padding:8pt 0}strong{margin-left:5pt}table{width:100%;border-collapse:collapse;margin:9pt 0;table-layout:fixed}caption{text-align:left;font-weight:bold;font-size:12pt;margin:4pt 0;break-after:avoid}thead{display:table-header-group}td,th{padding:4pt;border:.6pt solid #9ba8b3;text-align:center;white-space:pre-line}tr{break-inside:avoid}.dh-warn{font-weight:bold}';
  function mount({root,session,api,today}){
    const doc=root.ownerDocument;
    root.classList.add('dh');
    root.innerHTML='<h3>내 근무·휴무</h3><div class="dh-select" role="group" aria-label="조회 단위">'+
      '<button type="button" data-period="day">일별</button><button type="button" data-period="month">월별</button><button type="button" data-period="year">연간</button></div>'+
      '<label>기준일<input type="date" min="2000-01-01" max="2099-12-31" data-history-date></label>'+
      '<div class="dh-actions"><button type="button" data-history-read>내역 조회</button><button type="button" data-history-print disabled>내역 인쇄</button></div>'+
      '<label class="dh-check" hidden><input type="checkbox" data-history-trips> 인쇄에 탕별 실제 시각 포함</label>'+
      '<p class="dh-status" role="status"></p><div data-history-result></div>';
    const q=s=>root.querySelector(s),input=q('[data-history-date]'),read=q('[data-history-read]'),
      print=q('[data-history-print]'),status=q('[role=status]'),result=q('[data-history-result]'),
      trips=q('[data-history-trips]'),buttons=Array.from(root.querySelectorAll('[data-period]'));
    let mode='day',serial=0,active=null,frame=null;
    const ready=s=>!!(s?.verified===true&&s.token&&s.driverId&&!s.role);
    const requested=()=>valid(input.value)?input.value.slice(0,lengths[mode]):'';
    const current=x=>{
      const s=session();return !!x&&x.key===serial&&ready(s)&&x.token===s.token&&x.id===s.driverId&&x.period===requested();
    };
    function clear(){
      serial++;active=null;frame?.remove();frame=null;
      result.replaceChildren();status.textContent='';print.disabled=true;trips.parentNode.hidden=true;
      read.disabled=!ready(session())||!requested();
      read.textContent=requested()?requested()+' 조회':'내역 조회';
    }
    function select(kind){
      mode=kind;for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.period===mode));
      trips.checked=mode==='day';clear();
    }
    function reset(){input.value='';select('day');root.hidden=true;}
    function open(date){
      reset();if(!ready(session()))return;
      input.value=valid(date)?date:today();root.hidden=false;select('day');
    }
    for(const b of buttons)b.addEventListener('click',()=>select(b.dataset.period));
    input.addEventListener('input',clear);input.addEventListener('change',clear);
    read.addEventListener('click',async()=>{
      clear();
      const s=session(),period=requested();
      if(!ready(s)||!period)return;
      const x={id:s.driverId,token:s.token,key:serial,period};
      read.disabled=true;status.textContent='본인 내역을 조회하고 있습니다.';
      try{
        const data=await api({action:'session',operation:'personalHistory',token:s.token,period});
        if(!current(x))return;
        const report=project(data,x.id,period);
        result.replaceChildren(render(doc,report,false,true));
        status.textContent='';active={...x,report};print.disabled=!report.days.length;
        trips.parentNode.hidden=!report.days.some(d=>d.runs.length);
      }catch(e){
        if(current(x))status.textContent='본인 내역을 확인하지 못했습니다. 연결과 로그인을 확인한 뒤 다시 조회하세요.';
      }finally{
        if(current(x))read.disabled=false;
        else if(x.key===serial)reset();
      }
    });
    print.addEventListener('click',()=>{
      if(!current(active)){reset();return;}
      const fallback='인쇄 창이 열리지 않으면 휴대폰 브라우저 또는 PC에서 같은 계정으로 인쇄하세요.';
      if(doc.defaultView?.Bus70Android){status.textContent='인쇄하려면 휴대폰 브라우저나 PC에서 같은 계정으로 로그인해 주세요.';return;}
      frame?.remove();
      const f=frame=node(doc,'iframe');f.title='내 근무·휴무 내역 인쇄';
      f.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0';
      const close=()=>{f.remove();if(frame===f)frame=null;};
      try{
        doc.body.append(f);
        const w=f.contentWindow,d=w.document;
        d.documentElement.lang='ko';d.title='BUS70 '+active.period+' 근무·휴무';
        d.head.append(node(d,'style',printStyle));d.body.append(render(d,active.report,true,trips.checked));
        w.addEventListener('afterprint',close,{once:true});
        status.textContent=fallback;
        if(current(active))w.print();else reset();
        if(frame===f)doc.defaultView.setTimeout(close,120000);
      }catch(e){close();status.textContent=fallback;}
    });
    reset();
    return {reset,open};
  }
  return {mount,project,totals};
});
