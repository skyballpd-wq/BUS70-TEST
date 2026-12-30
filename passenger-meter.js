/* A head count and a GBIS category are different measurements. Never map a
 * category to a number of riders. All input times are epoch milliseconds. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Bus70PassengerMeter=api;
})(typeof window==='object'?window:this,function(){
  'use strict';
  const levels=['','여유','보통','혼잡','매우혼잡'];
  // Four ordinal GBIS categories on a five-person strip. These are visual
  // steps only. They never enter the ten-rider count scale or seat arithmetic.
  const gradeIcons=[0,1,2,4,5];
  function gradeCode(value){
    if(typeof value==='string')value=value.trim();
    return typeof value==='string'&&/^[1-4]$/.test(value)?Number(value):
      Number.isInteger(value)&&value>=1&&value<=4?value:null;
  }
  const integer=v=>{
    const n=typeof v==='string'&&/^\d+$/.test(v.trim())?Number(v):v;
    return Number.isSafeInteger(n)&&n>=0?n:null;
  };
  const timely=(at,now)=>integer(at)>0&&Number.isFinite(now)&&at<=now&&now-at<=60000;
  const unknown=(kind='unknown')=>({
    kind,count:null,fills:[],label:kind==='stale'?'혼잡 지연':kind==='invalid'?'인원 확인':'혼잡 미수신',
    description:kind==='stale'?'최신 탑승 인원을 확인할 수 없습니다.':kind==='invalid'?'승하차 집계 확인이 필요합니다.':'혼잡 정보 미수신'
  });
  function model(vehicle,now=Date.now(),fallbackFetchedAt){
    const v=vehicle||{},snapshot=v.fetchedAt??fallbackFetchedAt;
    if(v.fresh===false||v.error)return unknown('stale');
    if(v.positionDisagreement||v.passengerAmbiguous)return unknown();
    let count=null,reason='unknown';
    const totals=v.passengerTotals;
    if(v.passengerCount!=null){
      const at=v.passengerCountAt===undefined?snapshot:v.passengerCountAt;
      if(!timely(at,now))reason='stale';
      else {
        count=integer(v.passengerCount);
        if(count===null)reason='invalid';
      }
    }else if(totals){
      // Totals must be a single server-verified snapshot from one counting
      // interval. Do not accumulate deltas from refreshes or assume an empty bus.
      const initial=integer(totals.initial),up=integer(totals.boarded),down=integer(totals.alighted);
      if(totals.verified!==true||[initial,up,down].includes(null)||!Number.isSafeInteger(initial+up)||initial+up<down)reason='invalid';
      else if(!timely(totals.at,now))reason='stale';
      else count=initial+up-down;
    }
    if(count!==null){
      const fills=Array.from({length:5},(_,i)=>Math.min(10,Math.max(0,count-i*10))*10);
      return {kind:'count',count,fills,label:count+'명',
        description:'현재 탑승 '+count+'명 · 한 칸 10명 · 50명 기준'+(count>50?' · 기준 초과 '+(count-50)+'명':'')};
    }
    const grade=gradeCode(v.crowded),level=levels[grade];
    if(level){
      if(!timely(snapshot,now))return unknown('stale');
      return {kind:'grade',grade,count:null,fills:[],label:level,description:'경기버스정보 혼잡 등급 '+level+' · 탑승 인원 미확인'};
    }
    return unknown(reason);
  }
  // A clipped copy of the same silhouette fills from the bottom. No SVG IDs
  // are shared by the many vehicle rows on the route board.
  const shape='M6 0a2.8 2.8 0 1 1 0 5.6A2.8 2.8 0 0 1 6 0ZM3.5 6.2h5a3 3 0 0 1 3 3v5a1.1 1.1 0 0 1-2.2 0V10h-.5v10.6a1.2 1.2 0 0 1-2.4 0V15h-.8v5.6a1.2 1.2 0 0 1-2.4 0V10h-.5v4.2a1.1 1.1 0 0 1-2.2 0v-5a3 3 0 0 1 3-3Z';
  function renderModel(doc,reading,{showUnmeasured=false}={}){
    const wrap=doc.createElement('span');
    wrap.className='bus70-passengers';
    wrap.dataset.kind=reading.kind;
    wrap.title=reading.description;
    wrap.setAttribute('role','img');
    wrap.setAttribute('aria-label',reading.description);
    const measured=reading.kind==='count',graded=reading.kind==='grade';
    if(graded)wrap.dataset.grade=String(reading.grade);
    if(measured||showUnmeasured){
      const people=doc.createElement('span');
      // Only measured counts expose data-fill. Missing grades stay hollow.
      people.className=measured?'passenger-meter bus70-people':'bus70-unmeasured bus70-people';
      people.setAttribute('aria-hidden','true');
      const svg=tag=>doc.createElementNS('http://www.w3.org/2000/svg',tag);
      for(let i=0;i<5;i++){
        const percent=measured?reading.fills[i]:null;
        const person=svg('svg'),outline=svg('path');
        person.setAttribute('viewBox','0 0 12 22');
        person.setAttribute('width','10');
        person.setAttribute('height','18');
        outline.setAttribute('d',shape);
        if(measured){
          person.setAttribute('data-fill',String(percent));
          outline.setAttribute('fill','#ced9e2');
        }else if(graded&&i<gradeIcons[reading.grade]){
          outline.setAttribute('fill','currentColor');
        }else{
          outline.setAttribute('fill','none');
          outline.setAttribute('stroke','#586f86');
          outline.setAttribute('stroke-width','1.25');
        }
        person.append(outline);
        if(percent){
          const active=svg('path');
          active.setAttribute('d',shape);
          active.setAttribute('fill','currentColor');
          active.style.clipPath='inset('+(100-percent)+'% 0 0 0)';
          person.append(active);
        }
        people.append(person);
      }
      wrap.append(people);
    }
    const value=doc.createElement('span');
    value.className='bus70-load-label';
    value.textContent=reading.label;
    wrap.dataset.level=reading.kind==='grade'?reading.label:'';
    if(reading.count>=50)wrap.classList.add('bus70-full');
    wrap.append(value);
    return wrap;
  }
  function render(doc,vehicle,now,fallbackFetchedAt){
    return renderModel(doc,model(vehicle,now,fallbackFetchedAt));
  }
  return {model,render,renderModel,gradeCode};
});
