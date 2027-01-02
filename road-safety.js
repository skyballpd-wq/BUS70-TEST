/* Foreground assistance for verified, dated route hazards. No invented speed limits. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Bus70RoadSafety=api;})(typeof window==='object'?window:this,function(){
  'use strict';
  const number=v=>(typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isFinite(Number(v));
  const rad=v=>v*Math.PI/180;
  function distance(a,b){const v=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lng-a.lng)/2)**2;return 6371000*2*Math.atan2(Math.sqrt(v),Math.sqrt(Math.max(0,1-v)));}
  const angle=(a,b)=>Math.abs(((a-b+540)%360)-180);
  function validDate(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
    const at=new Date(value+'T00:00:00Z');
    return Number.isFinite(at.getTime())&&at.toISOString().slice(0,10)===value;
  }
  const positiveInt=v=>number(v)&&Number.isSafeInteger(Number(v))&&Number(v)>0;
  const minuteOfDay=v=>number(v)&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<1440;
  const cameraRoutes=new Set(['5','23','70','70-2']);
  // Route-local dispatch and camera IDs can overlap. Keep evidence and
  // cooldowns local to this driver, assignment, vehicle and trip in memory.
  const dutyKey=s=>JSON.stringify([s.route,s.date,s.dispatchId,s.driverId,s.vehicleId,Number(s.trip)]);
  function verified(z,route,today){
    return Boolean(z&&z.verified===true&&typeof z.id==='string'&&z.id.trim()&&
      ['SCHOOL','CAMERA'].includes(z.type)&&z.positionBasis!=='FACILITY_POINT'&&
      typeof z.source==='string'&&z.source.trim()&&String(z.route??'').trim()&&
      (route===undefined||String(z.route)===String(route))&&
      validDate(z.validFrom)&&validDate(z.validThrough)&&today>=z.validFrom&&today<=z.validThrough&&
      number(z.lat)&&Math.abs(z.lat)<=90&&number(z.lng)&&Math.abs(z.lng)<=180&&
      number(z.bearing)&&z.bearing>=0&&z.bearing<360&&positiveInt(z.stopOrder)&&
      positiveInt(z.speedLimit)&&z.speedLimit>=10&&z.speedLimit<=120&&
      ((z.startMinute==null&&z.endMinute==null)||
        (minuteOfDay(z.startMinute)&&minuteOfDay(z.endMinute)&&Number(z.startMinute)!==Number(z.endMinute))));
  }
  // Use the same eligibility checks for the status and the actual warning.
  // The clock follows Korean civil time even during a trip past midnight.
  function coverage(data,route,now){
    const result={ready:false,message:'',cameraCount:0,schoolCount:0};
    const zones=[];
    const clock=new Date(Number(now)+9*3600000);
    const reason=data?.diagnostics?.reason;
    if(reason==='LOAD_ERROR')result.message='실제 경고 중지 · 안전구간 연결 오류';
    else if(!number(now)||!Number.isFinite(clock.getTime()))result.message='실제 경고 중지 · 시각 확인 필요';
    else {
      const today=clock.toISOString().slice(0,10),minute=clock.getUTCHours()*60+clock.getUTCMinutes();
      let inactive=0;
      for(const z of Array.isArray(data?.zones)&&data.available!==false?data.zones:[]){
        if(!verified(z,route,today))continue;
        if(z.startMinute!=null){
          const start=Number(z.startMinute),end=Number(z.endMinute);
          if(!(start<end?minute>=start&&minute<end:minute>=start||minute<end)){inactive++;continue;}
        }
        zones.push(z);
        if(z.type==='CAMERA')result.cameraCount++;else result.schoolCount++;
      }
      result.ready=zones.length>0;
      if(result.ready)result.message='안전구간 자료 준비됨';
      else if(inactive)result.message='실제 경고 중지 · 적용 시간 외';
      else if(reason==='OUTSIDE_VALIDITY')result.message='실제 경고 중지 · 적용 기간 외';
      else if(data?.advisories?.length)result.message='도로 안전정보 미확인 · 음성 대기';
      else {
        const count=data?.diagnostics?.candidateCount;
        result.message='실제 경고 중지 · 검증 구간 0건'+(positiveInt(count)?' / 후보 '+Number(count)+'건':'');
      }
    }
    return {result,zones};
  }
  function readiness(data,route,now=Date.now()){return coverage(data,route,now).result;}
  function evaluate(input,state={}){
    const p=input.position,c=p?.coords||{},now=input.now,nav=input.navigation,scope=input.scope;
    const heading=number(c.heading)&&c.heading>=0&&c.heading<360?Number(c.heading):nav&&p&&nav.timestamp===p.timestamp&&number(nav.heading)&&nav.heading>=0&&nav.heading<360&&number(nav.nearestDistanceM)&&nav.nearestDistanceM>=0&&nav.nearestDistanceM<=50?Number(nav.heading):null;
    const out={status:'대기',warning:null,notify:false,state};
    if(!input.active||!String(scope?.route??'').trim()){out.status='운행 중에 안내';return out;}
    // Older servers/caches may still supply facility points. Those points do
    // not establish that the current road is a school zone or camera approach.
    const {result,zones}=coverage(input.data,scope.route,now);
    if(!zones.length){out.status=result.message;return out;}
    if(!p||!number(p.timestamp)||now-p.timestamp>6000||p.timestamp>now||!number(c.accuracy)||c.accuracy<0||c.accuracy>30||!number(c.speed)||c.speed<0||c.speed>55||(number(c.speedAccuracy)&&c.speedAccuracy>2.5)||!number(c.latitude)||Math.abs(c.latitude)>90||!number(c.longitude)||Math.abs(c.longitude)>180||heading===null||!nav?.configured||nav.retained||!positiveInt(input.stopOrder)){out.status='안전경고 GPS 확인 중';return out;}
    const scopeKey=dutyKey(scope);
    if(state.scopeKey!==scopeKey)state={scopeKey,notices:{}};
    out.state=state;out.status='안전구간 감시 중';
    const here={lat:Number(c.latitude),lng:Number(c.longitude)},speed=Number(c.speed)*3.6;
    const candidates=[];
    for(const z of zones){
      if(angle(heading,z.bearing)>40||Math.abs(Number(input.stopOrder)-Number(z.stopOrder))>1)continue;
      const d=distance(here,z),lat=rad(z.lat-here.lat)*6371000,lng=rad(z.lng-here.lng)*6371000*Math.cos(rad(here.lat)),forward=lat*Math.cos(rad(heading))+lng*Math.sin(rad(heading)),lateral=Math.abs(-lat*Math.sin(rad(heading))+lng*Math.cos(rad(heading)));
      if(forward< -15||lateral>35||d>Math.max(180,Math.min(400,speed/3.6*15)))continue;
      candidates.push({...z,distanceM:Math.round(d),speedKmh:Math.round(speed),overspeed:speed>z.speedLimit});
    }
    candidates.sort((a,b)=>Number(b.overspeed)-Number(a.overspeed)||a.distanceM-b.distanceM);
    const z=candidates[0];if(!z)return out;
    // A registered camera does not establish whether recording is active.
    const schoolCamera=z.type==='CAMERA'&&/어린이\s*보호\s*구역/.test(String(z.name||''));
    const label=z.type==='SCHOOL'?'어린이보호구역':(schoolCamera?'어린이보호구역 ':'')+'교통 단속 카메라';
    out.warning=z;out.status=label+' '+z.speedLimit+'km/h · '+z.distanceM+'m 전방';
    const key=z.id+'|'+(z.overspeed?'over':'approach'),last=state.notices[key];
    out.notify=!number(last)||now-last> (z.overspeed?20000:180000);
    out.key=key;out.message='전방 '+label+'입니다. 제한속도 '+Number(z.speedLimit)+'킬로미터입니다.'+(z.overspeed?' 속도를 줄여 주세요.':'');
    return out;
  }
  // The installed app separately announces the speed limit at the nearer
  // threshold. This advance cue never queues a late or speculative warning.
  function cameraAhead(){
    const announced=new Set();
    let previous=null;
    return function check(input,speak){
      const prior=previous;
      previous=null;
      const {scope,position:p,navigation:nav,data,stopOrder,now}=input||{};
      const c=p?.coords;
      if(!input?.active||input.conflict||!cameraRoutes.has(scope?.route)||!validDate(scope.date)||!scope.dispatchId||
        !positiveInt(scope.trip)||data?.available!==true||typeof speak!=='function'||
        !nav?.configured||nav.waiting||nav.retained||nav.conflict||!positiveInt(stopOrder)||!c||
        nav.trip!==Number(scope.trip)||!['GPS','GPS_GBIS'].includes(nav.matchSource)||
        (nav.route!=null&&nav.route!==scope.route)||(data.route!=null&&data.route!==scope.route)||
        !Number.isFinite(now)||!Number.isFinite(p.timestamp)||nav.timestamp!==p.timestamp||
        now<p.timestamp||now-p.timestamp>4000||!Number.isFinite(c.heading)||c.heading<0||c.heading>=360||
        !Number.isFinite(c.accuracy)||c.accuracy<0||c.accuracy>25||
        !Number.isFinite(c.latitude)||Math.abs(c.latitude)>90||!Number.isFinite(c.longitude)||Math.abs(c.longitude)>180||
        !Number.isFinite(c.speed)||c.speed<2||c.speed>22||
        (c.speedAccuracy!=null&&(!Number.isFinite(c.speedAccuracy)||c.speedAccuracy<0||c.speedAccuracy>2.5))||
        (nav.nearestDistanceM!=null&&(!number(nav.nearestDistanceM)||nav.nearestDistanceM<0||nav.nearestDistanceM>85)))return false;
      const {zones}=coverage(data,scope.route,now);
      if(!zones.length||evaluate(input).warning)return false;
      const today=new Date(now+9*3600000).toISOString().slice(0,10);
      const here={lat:c.latitude,lng:c.longitude},theta=rad(c.heading);
      const near=Math.max(180,c.speed*15);
      const earliestEnd=near+c.speed*(4+(now-p.timestamp)/1000);
      let best=null;
      for(const z of zones){
        if(z.type!=='CAMERA'||z.source!=='https://www.data.go.kr/data/15028200/standard.do'||
          !validDate(z.verifiedAt)||z.verifiedAt>today||
          angle(c.heading,z.bearing)>25||Math.abs(stopOrder-z.stopOrder)>1)continue;
        const d=distance(here,z);
        if(d<215||d>320||d<=earliestEnd||(best&&best.d<=d))continue;
        const north=rad(z.lat-here.lat)*6371000,east=rad(z.lng-here.lng)*6371000*Math.cos(rad(here.lat));
        if(north*Math.cos(theta)+east*Math.sin(theta)<=0||
          Math.abs(east*Math.cos(theta)-north*Math.sin(theta))>30)continue;
        // The chord joining two stops can cut across a corner. In that
        // case require a tight match to the directional camera axis too.
        const axis=rad(z.bearing);
        if(nav.nearestDistanceM>45&&(angle(c.heading,z.bearing)>8||
          Math.abs(east*Math.cos(axis)-north*Math.sin(axis))>12))continue;
        best={d,z};
      }
      if(!best)return false;
      const {z,d}=best;
      const key=JSON.stringify([dutyKey(scope),z.id]);
      if(announced.has(key))return false;
      const at=p.timestamp;
      if(prior?.key===key&&at===prior.at){previous=prior;return false;}
      const definition=JSON.stringify([z.lat,z.lng,z.bearing,z.stopOrder,z.name,z.verifiedAt]);
      previous={at,key,d,order:Number(stopOrder),speed:c.speed,definition};
      if(prior?.key!==key||prior.definition!==definition||stopOrder<prior.order||stopOrder-prior.order>1)return false;
      const dt=(at-prior.at)/1000,progress=prior.d-d;
      if(dt<.5||dt>6||progress<4||progress>Math.max(c.speed,prior.speed)*dt+15)return false;
      const message=/어린이\s*보호\s*구역/.test(String(z.name||''))?
        '전방 어린이 보호구역 단속 카메라입니다.':'전방 단속 카메라입니다.';
      if(speak(message)!==true)return false;
      announced.add(key);
      return true;
    };
  }
  function notified(result,now){if(result.notify&&result.key)result.state.notices[result.key]=now;}
  return {evaluate,notified,readiness,cameraAhead};
});
