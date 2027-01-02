// Directional cues from the public GBIS line, never from straight chords
// between stops. An intersection is bound to one ordered stop pair per leg.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BusRouteTurns=api;
})(globalThis,function(){
  'use strict';
  // GBIS 210000012, 2026-12-30. Inbound/outbound bearings clockwise
  // from north. Last optional field is the distance of an intervening stop.
  const line=[
    [9,"210000150","210000149",37.48502,126.78909,190,283,"소명사거리",false],
    [106,"210000465","210000140",37.48502,126.78909,100,12,"소명여고사거리",false],
    [20,"210000355","210000376",37.51869,126.78473,359,63,"도당사거리",false],
    [95,"212000138","210000349",37.51869,126.78473,239,182,"도당사거리",false],
    [27,"212000030","212000029",37.516,126.8035,110,32,"성곡삼거리",false],
    [89,"212000015","212000014",37.516,126.8035,209,291,"성곡삼거리",false,39],
    [29,"212000028","212000027",37.5241,126.80488,359,90,"원종사거리",false,127],
    [87,"212000051","212000016",37.5241,126.80488,270,182,"원종사거리",false],
    [32,"212000054","212000099",37.52409,126.81563,90,10,"수주도서관 방면",false],
    [84,"212000053","212000070",37.52409,126.81563,188,271,"부강아파트 방면",false,97],
    [46,"115000043","115000589",37.55593,126.85239,23,115,"강서구청사거리",true],
    [71,"115000588","115000044",37.55593,126.85239,292,208,"강서구청사거리",false]
  ];
  // Route-wide occurrences, not the index within a shortened trip.
  // Shared turns require the same approach AND exit. In particular, where
  // the next stop precedes the turn also pin the stop after it.
  const circuits={'5':[114,58],'23':[93,48],'70':[106,55],'70-2':[115,57]};
  function site(route,row,exit){
    const [order,from,to,lat,lng,inbound,outbound,label,central,before=0]=row;
    return {id:route+'-intersection-'+order,route,order,from,to,lat,lng,inbound,outbound,
      label,central,before,back:order>=circuits[route][1],exit};
  }
  function shared(route,order,source,exit){
    const [, ...fields]=line.find(row=>row[0]===source);
    return site(route,[order,...fields],exit);
  }
  // GBIS 210000060 and 210000034. Only shared, ordered segments.
  // 210000014 uses the same junction locations but a different path.
  // A null exit bearing permits a location cue only, never "go straight"
  // or any maneuver inferred from a chord between stops.
  const points=[
    ...line.map(row=>site('70-2',row)),
    site('23',[21,'212000070','212000052',37.52409,126.81563,188,271,'부강아파트 방면',false]),shared('23',23,87),shared('23',70,29,'212000055'),shared('23',73,32),
    shared('70',23,89,'212000013'),shared('70',85,27),
    site('5',[11,'212000070','212000069',37.52409,126.81563,188,null,'간대미사거리']),
    site('5',[30,'210000186','210000185',37.48502,126.78909,280,null,'소명사거리',false,117]),
    site('5',[84,'210000271','210000173',37.48502,126.78909,100,null,'소명사거리']),
    site('5',[102,'212000101','212000100',37.52409,126.81563,10,null,'간대미사거리',false,74])
  ];
  const angle=(a,b)=>((a-b+540)%360)-180;
  function create(sites=points){
    let last=null,scope='';
    const done=new Set();
    return function check(input,speak){
      const prev=last;last=null;
      if(!input?.scope||!Number.isFinite(input.now))return null;
      if(input.scope!==scope){scope=input.scope;done.clear();}
      const point=sites.find(p=>(!p.route||p.route===input.route)&&p.order===input.order&&
        p.from===input.from&&p.to===input.to&&p.back===input.back&&(!p.exit||p.exit===input.exit));
      const c=input.position?.coords,t=input.position?.timestamp;
      if(!point||done.has(point.id)||!c||![c.latitude,c.longitude,c.heading,c.speed,c.accuracy,t].every(Number.isFinite)||
        input.now<t||input.now-t>5000||c.speed<1.5||c.speed>25||c.accuracy<0||c.accuracy>20||
        c.heading<0||c.heading>=360||Math.abs(angle(c.heading,point.inbound))>20)return null;
      const rad=Math.PI/180,a=point.inbound*rad;
      const x=(point.lng-c.longitude)*111200*Math.cos(point.lat*rad),y=(point.lat-c.latitude)*111200;
      const ahead=x*Math.sin(a)+y*Math.cos(a),side=x*Math.cos(a)-y*Math.sin(a);
      if(Math.abs(side)>22||ahead>260||ahead<Math.max(65,6*c.speed,(point.before||0)+30))return null;
      const locationOnly=point.outbound===null;
      const delta=angle(point.outbound,point.inbound);
      if(!locationOnly&&(!Number.isFinite(delta)||Math.abs(delta)<50||Math.abs(delta)>125))return null;
      last={scope,id:point.id,t,ahead};
      if(prev?.scope===scope&&prev.id===point.id&&t<=prev.t){last=prev;return null;}
      if(!prev||prev.scope!==scope||prev.id!==point.id||t-prev.t<500||t-prev.t>6500||
         prev.ahead-ahead<2||prev.ahead-ahead>(t-prev.t)*.03+8||ahead>(point.before?215:190))return null;
      const message=(point.before?'다음 정류장을 지나 ':'전방 ')+point.label+
        (locationOnly?'입니다.':', 노선은 '+(delta>0?'우회전':'좌회전')+'입니다.')+
        (point.central?' 다음은 중앙 정류장입니다.':'');
      if(speak&&!speak(message))return null;
      done.add(point.id);
      return {id:point.id,message};
    };
  }
  function supported(d){
    if(!d||d.personalShared||!/^2027-\d{2}-\d{2}$/.test(d.date)||d.date<'2027-01-02'||
       d.date>'2027-04-20'||!Object.hasOwn(circuits,d.route))return false;
    if(d.route==='70-2')return Boolean(d.guide42?.verified===true&&d.guide42.linePoints===784&&
      Array.isArray(d.guide42.stops)&&d.guide42.stops.length===115);
    const g=d.routeProfile,rows=g?.stops,[count,pivot]=circuits[d.route];
    return Boolean(g?.route===d.route&&g.verified!==false&&Array.isArray(rows)&&rows.length===count&&
      (!g.storage?.stopSource||g.storage.stopSource==='ROUTE_DB')&&
      rows.every((p,i)=>p?.order===i+1&&p.provider==='GYEONGGI_BUS_ROUTE_V2'&&
        (!p.route||p.route===d.route)&&p.turnaround===(i+1===pivot))&&
      points.some(p=>p.route===d.route&&String(rows[p.order-1].externalStopId)===p.from&&
        String(rows[p.order].externalStopId)===p.to&&(!p.exit||String(rows[p.order+1].externalStopId)===p.exit)));
  }
  function observation(d,gps,scope,now){
    if(!supported(d)||!gps||gps.date!==d.date||!scope)return null;
    const {nav,position,trip}=gps,i=nav?.matchedIndex;
    if(!nav?.configured||nav.conflict||nav.retained||nav.waiting||(nav.route&&nav.route!==d.route)||!Number.isInteger(i)||i<0||
       nav.trip!==trip||!['GPS','GPS_GBIS'].includes(nav.matchSource)||
       !Number.isInteger(trip)||trip<=0||!Number.isFinite(position?.timestamp)||nav.timestamp!==position.timestamp)return null;
    const rows=(d.route==='70-2'?d.guide42:d.routeProfile).stops;
    const pair=Array.isArray(nav.path?.stops)?nav.path.stops.slice(i,i+2):null;
    if(pair?.length!==2||pair[1]?.order!==pair[0]?.order+1||!pair.every(s=>{
      const p=rows[s?.order-1];
      return p&&(!s.route||s.route===d.route)&&s?.externalStopId&&Number.isInteger(s.order)&&p.order===s.order&&p.name===s.name&&s.provider==='GYEONGGI_BUS_ROUTE_V2'&&
        String(p.externalStopId)===String(s.externalStopId);
    }))return null;
    const point=points.find(p=>p.route===d.route&&p.order===pair[0].order);
    const exit=nav.path.stops[i+2];
    if(point?.exit&&(!exit||exit.order!==pair[0].order+2||exit.provider!=='GYEONGGI_BUS_ROUTE_V2'||
       (exit.route&&exit.route!==d.route)||String(exit.externalStopId)!==point.exit||
       String(rows[exit.order-1]?.externalStopId)!==point.exit||rows[exit.order-1].name!==exit.name))return null;
    return {scope,now,route:d.route,...(point?.exit?{exit:point.exit}:{}),order:pair[0].order,from:String(pair[0].externalStopId),
      to:String(pair[1].externalStopId),back:!!nav.returnConfirmed,position};
  }
  return {create,supported,observation};
});
