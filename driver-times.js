/* Read-only time layers. Never use the timetable as a measurement. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.Bus70Times=api;
})(typeof window==='object'?window:this,function(){
  'use strict';
  const stages=[
    ['start','발차','startTime','startAt','actualStart'],
    ['turn','회차','turnTime','turnAt','actualTurn'],
    ['end','도착','endTime','endAt','actualEnd']
  ];
  function planned(time){
    const m=String(time||'').trim().match(/^([0-3]?\d|4[0-7]):([0-5]\d)(?::[0-5]\d)?$/);
    return m?(Number(m[1])>=24||Number(m[1])*60+Number(m[2])<210?'다음날 ':'')+String(Number(m[1])%24).padStart(2,'0')+':'+m[2]:'—';
  }
  function model(trip,raw,log,turn,journey,live,now,clock){
    const hasTurn=Boolean(trip.turnTime||trip.turnPlace);
    return stages.filter(([key])=>key!=='turn'||hasTurn).map(([key,label,plan,stamp,actual])=>{
      const at=log[stamp],row={key,label,planned:planned(trip[plan]),kind:'empty',text:'',hint:''};
      if(key==='end'&&(upboundOnly(trip)||hasReturn(trip)))row.label='영업종료';
      if(Number.isFinite(at)&&at>0){
        row.kind='actual';row.text='실제 '+clock(at,true);row.hint=raw[key+'RecordMode']||'기록 시각';
        row.at=at;return row;
      }
      if(raw[actual]||log.endAt||key==='start'&&log.turnAt){
        row.kind='missing';row.text=raw[actual]?'시각 확인':'미기록';return row;
      }
      if(!live||!log.startAt||key==='start')return row;
      const forecast=key==='turn'?turn?.estimatedAt:journey?.forecast?.at;
      const latest=key==='turn'?turn?.estimatedLatestAt:journey?.forecast?.latest;
      if(Number.isFinite(forecast)&&forecast>=now){
        row.kind='estimate';row.text='예상 '+clock(forecast,false);
        row.hint=(key==='turn'?'최근 정류장 통과 기준':journey.forecast.basis||'최근 운행 기준')+
          (Number.isFinite(latest)?' · '+clock(forecast,false)+'~'+clock(latest,false):'');
      }else{
        row.kind='waiting';row.hint=(key==='turn'?turn?.reason:journey?.reason)||'위치 확인 중';
        row.text=key==='end'&&hasTurn&&!log.turnAt?'회차 후 예상':row.hint==='통과 확인'?'통과 확인':'예상 대기';
      }
      return row;
    });
  }
  // The service type can survive a refresh that restores a complete round trip.
  function upboundOnly(trip){
    return !trip.turnTime&&!trip.turnPlace&&/^UPBOUND_/.test(trip.serviceEndType);
  }
  function hasReturn(trip){
    return Boolean(trip.deadheadDestination&&trip.deadheadDestination!==(trip.serviceEndPlace||trip.endPlace));
  }
  // Read only the selected trip. A terminal departure is not a turnaround,
  // and a passenger-service endpoint is not a depot arrival.
  function serviceRows(rows,trip,raw,log,live,clock,{first=false,away=false,controlLabel='통과 기준'}={}){
    const start=trip.startPlace,end=trip.serviceEndPlace||trip.endPlace;
    const inbound=!trip.turnTime&&!trip.turnPlace&&trip.serviceEndType==='RETURN_ONLY',outbound=upboundOnly(trip);
    const offsite=away||Boolean(start&&end&&start!==end);
    const firstLater=first&&Number(trip.trip)>1;
    const detail=Boolean(trip.controlPoint||hasReturn(trip));
    const result=rows.slice();
    if((!live||inbound||outbound||offsite||firstLater||detail)&&start){
      const label=inbound?(first?'하행 첫 발차':'하행 편도'):outbound?'상행 편도':firstLater?'첫 운행':away?'별도 발차지':'운행 구간';
      const destination=inbound||outbound||!trip.turnPlace?end:trip.turnPlace;
      const tail=destination&&destination!==start?' → '+destination+(trip.turnPlace&&!inbound&&!outbound?' 회차':''):'';
      result.unshift({key:'route',label,planned:start+' 발'+tail,kind:'route',text:''});
    }
    function extra(key,label,place,time,at,record,missing){
      const valid=Number.isFinite(at)&&at>0;
      const kind=valid?'actual':record?'missing':missing?'waiting':'empty';
      return {key,label,place,planned:planned(time),kind,at,
        text:valid?'실제 '+clock(at,true):record?'시각 확인':missing||'',hint:place};
    }
    if(trip.controlPoint){
      const control=extra('control',controlLabel,trip.controlPoint,trip.controlTime,log.controlAt,raw.actualControl,log.endAt?'미기록':'');
      result.splice(result.findIndex(r=>r.key==='end'),0,control);
    }
    if(hasReturn(trip)){
      // No return time can be inferred from the end of passenger service.
      const consistent=log.endAt>0&&log.returnAt>=log.endAt;
      result.push(extra('return','회송',trip.deadheadDestination,trip.returnTime,consistent?log.returnAt:null,
        raw.deadheadReturnedAt,log.endAt?(live?'복귀 확인 대기':'복귀 미기록'):''));
    }
    return result;
  }
  // The office call is a pre-departure reminder, never a call or a work record.
  function departureNotice({route,trip,index,raw,live,future,driver,waiting,moving}){
    if(!driver||String(route)!=='70'||index!==0||!trip||!raw||
       !/^송내역(?:[AB]|[(]?[남북]부[)]?)?$/.test(String(trip.startPlace||'').replace(/\s/g,''))||
       raw.actualStart||raw.actualTurn||raw.actualControl||raw.actualEnd||raw.deadheadReturnedAt)return '';
    if(future)return 'plan';
    return live&&waiting&&!moving?'ready':'';
  }
  // Auto-follow can select the next trip on the very same frame as arrival.
  function recentArrival(prior,at,now,clock){
    if(!prior||!Number.isFinite(at)||at<=0||at>now||now-at>15000)return null;
    return {key:'previous',label:prior.trip+'탕 도착',planned:planned(prior.endTime),kind:'actual',
      at,text:'실제 '+clock(at,true),hint:'직전 탕 도착 기록',trip:prior.trip};
  }
  const highlighted=new Map();
  function create(doc){
    const host=doc.createElement('div');host.className='k1-times';host.id='driverTripTimes';
    host.setAttribute('role','group');host.setAttribute('aria-label','발차·회차·도착 예정 및 운행 시각');
    return host;
  }
  function render(host,rows,now,emphasis=false,scope='',trip=''){
    if(!host)return;
    const doc=host.ownerDocument;
    const el=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;n.textContent=text;return n;};
    const shape=rows.map(r=>r.key).join('|');
    if(host.dataset.shape!==shape){
      host.replaceChildren();host.dataset.shape=shape;
      for(const row of rows){
        const line=el('div','k1-time','');line.dataset.phase=row.key;
        if(row.key==='turn')line.id='driverTurnTimes';
        const label=el('b','k1-phase',row.label),plan=el('b','k1-plan',''),layer=el('b','k1-layer','');
        line.append(label,plan,layer);host.append(line);
      }
    }
    for(const [i,row] of rows.entries()){
      const line=host.children[i],[label,plan,layer]=line.children;
      const previous=layer.dataset.kind,urgent=emphasis&&row.key==='end'&&row.kind==='estimate';
      const title=row.place?row.label+' · '+row.place:row.label;
      if(label.textContent!==title)label.textContent=title;
      line.dataset.unscheduled=row.place&&row.planned==='—'?'yes':'no';
      const fixed=row.key==='route'?row.planned:row.planned==='—'?(row.place?'':'시각 미기재'):'예정 '+row.planned;
      if(plan.textContent!==fixed)plan.textContent=fixed;
      if(layer.textContent!==row.text)layer.textContent=row.text;
      const newlyRecorded=row.kind==='actual'&&row.at<=now&&now-row.at<=15000&&previous!=='actual';
      const highlight=newlyRecorded||(urgent&&layer.dataset.urgent!=='yes');
      layer.dataset.kind=row.kind;layer.dataset.urgent=urgent?'yes':'no';
      layer.title=row.hint;line.setAttribute('aria-label',[title,fixed,row.text].filter(Boolean).join(' · '));
      const key=JSON.stringify([scope,row.trip??trip,row.key==='previous'?'end':row.key,row.at||'warning']);
      if(highlight&&layer.animate&&(!scope||!highlighted.has(key))){
        if(scope){
          for(const [id,at] of highlighted)if(now-at>60000||now<at)highlighted.delete(id);
          highlighted.set(key,now);
        }
        const reduced=doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const focus={backgroundColor:'#ffebc4',color:'#873009',transform:reduced?'none':'scale(1.10)'};
        layer.animate([{}, {...focus,offset:.12},{...focus,offset:.74},{}],{duration:2400,easing:'ease-in-out'});
      }
    }
  }
  return {model,serviceRows,departureNotice,render,create,planned,recentArrival};
});
