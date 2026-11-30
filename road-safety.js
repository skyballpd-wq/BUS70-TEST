/* Foreground assistance for verified, dated route hazards. No invented speed limits. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Bus70RoadSafety=api;})(typeof window==='object'?window:this,function(){
  'use strict';
  const number=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
  const rad=v=>v*Math.PI/180;
  function distance(a,b){const v=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2;return 6371000*2*Math.atan2(Math.sqrt(v),Math.sqrt(Math.max(0,1-v)));}
  const angle=(a,b)=>Math.abs(((a-b+540)%360)-180);
  function readiness(data){
    if(Array.isArray(data?.zones)&&data.zones.length)return {ready:true,message:'안전구간 자료 준비됨'};
    if(data?.advisories?.length)return {ready:false,message:'도로 안전정보 미확인 · 음성 대기'};
    const count=Math.max(0,Number(data?.diagnostics?.candidateCount)||0);
    return {ready:false,message:data?.diagnostics?.reason==='LOAD_ERROR'?'실제 경고 중지 · 안전구간 연결 오류':'실제 경고 중지 · 검증 구간 0건'+(count?' / 후보 '+count+'건':'')};
  }
  function evaluate(input,state={}){
    const p=input.position,c=p?.coords||{},now=input.now,nav=input.navigation,zones=input.data?.zones||[],scope=input.scope;
    const heading=number(c.heading)&&c.heading>=0&&c.heading<360?Number(c.heading):nav?.timestamp===p?.timestamp&&number(nav.heading)&&nav.heading>=0&&nav.heading<360&&number(nav.nearestDistanceM)&&nav.nearestDistanceM<=50?Number(nav.heading):null;
    const out={status:'대기',warning:null,notify:false,state};
    if(!input.active||!scope){out.status='운행 중에 안내';return out;}
    // Older servers/caches may still supply facility points. Those points do
    // not establish that the current road is a school zone or camera approach.
    if(!zones.length){out.status=readiness(input.data).message;return out;}
    if(!p||!number(p.timestamp)||now-p.timestamp>6000||p.timestamp>now||!number(c.accuracy)||c.accuracy<0||c.accuracy>30||!number(c.speed)||c.speed<0||c.speed>55||(number(c.speedAccuracy)&&c.speedAccuracy>2.5)||!number(c.latitude)||Math.abs(c.latitude)>90||!number(c.longitude)||Math.abs(c.longitude)>180||heading===null||!nav?.configured||nav.retained){out.status='안전경고 GPS 확인 중';return out;}
    const scopeKey=[scope.route,scope.date,scope.dispatchId,scope.trip].join('|');
    if(state.scopeKey!==scopeKey)state={scopeKey,notices:{}};
    out.state=state;out.status='안전구간 감시 중';
    const here={lat:Number(c.latitude),lng:Number(c.longitude)},speed=Number(c.speed)*3.6;
    const at=new Date(now+9*3600000),minute=at.getUTCHours()*60+at.getUTCMinutes(),today=at.toISOString().slice(0,10);
    const candidates=[];
    for(const z of zones){
      if(!z.id||!['SCHOOL','CAMERA'].includes(z.type)||z.positionBasis==='FACILITY_POINT')continue;
      if(!z.verified||String(z.route)!==String(scope.route)||!z.source||!z.validFrom||!z.validThrough||today<z.validFrom||today>z.validThrough||!number(z.lat)||!number(z.lng)||Math.abs(z.lat)>90||Math.abs(z.lng)>180||!number(z.bearing)||z.bearing<0||z.bearing>=360||!number(z.speedLimit)||z.speedLimit<10||z.speedLimit>120||!number(z.stopOrder)||!number(input.stopOrder))continue;
      if(angle(heading,z.bearing)>40||Math.abs(Number(input.stopOrder)-Number(z.stopOrder))>1)continue;
      if(z.startMinute!=null&&z.endMinute!=null){const inside=z.startMinute<=z.endMinute?minute>=z.startMinute&&minute<z.endMinute:minute>=z.startMinute||minute<z.endMinute;if(!inside)continue;}
      const d=distance(here,z),lat=rad(z.lat-here.lat)*6371000,lng=rad(z.lng-here.lng)*6371000*Math.cos(rad(here.lat)),forward=lat*Math.cos(rad(heading))+lng*Math.sin(rad(heading)),lateral=Math.abs(-lat*Math.sin(rad(heading))+lng*Math.cos(rad(heading)));
      if(forward< -15||lateral>35||d>Math.max(180,Math.min(400,speed/3.6*15)))continue;
      candidates.push({...z,distanceM:Math.round(d),speedKmh:Math.round(speed),overspeed:speed>z.speedLimit});
    }
    candidates.sort((a,b)=>Number(b.overspeed)-Number(a.overspeed)||a.distanceM-b.distanceM);
    const z=candidates[0];if(!z)return out;
    out.warning=z;out.status=(z.type==='SCHOOL'?'어린이보호구역':'속도제한 구간')+' '+z.speedLimit+'km/h · '+z.distanceM+'m 전방';
    const key=z.id+'|'+(z.overspeed?'over':'approach'),last=state.notices[key];
    out.notify=!number(last)||now-last> (z.overspeed?20000:180000);
    out.key=key;out.message=z.overspeed?'제한속도 '+z.speedLimit+'킬로미터입니다. 속도를 줄여 주세요.':(z.type==='SCHOOL'?'전방 어린이보호구역입니다. ':'전방 속도제한 구간입니다. ')+'제한속도 '+z.speedLimit+'킬로미터입니다.';
    return out;
  }
  function notified(result,now){if(result.notify&&result.key)result.state.notices[result.key]=now;}
  return {evaluate,notified,readiness};
});
