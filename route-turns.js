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
  const points=[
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
  ].map(([order,from,to,lat,lng,inbound,outbound,label,central,before=0])=>({
    id:'intersection-'+order,order,from,to,lat,lng,inbound,outbound,label,central,before,back:order>60
  }));
  const angle=(a,b)=>((a-b+540)%360)-180;
  function create(sites=points){
    let last=null,scope='';
    const done=new Set();
    return function check(input,speak){
      const prev=last;last=null;
      if(!input?.scope||!Number.isFinite(input.now))return null;
      if(input.scope!==scope){scope=input.scope;done.clear();}
      const point=sites.find(p=>p.order===input.order&&p.from===input.from&&p.to===input.to&&p.back===input.back);
      const c=input.position?.coords,t=input.position?.timestamp;
      if(!point||done.has(point.id)||!c||![c.latitude,c.longitude,c.heading,c.speed,c.accuracy,t].every(Number.isFinite)||
        input.now<t||input.now-t>5000||c.speed<1.5||c.speed>25||c.accuracy<0||c.accuracy>20||
        c.heading<0||c.heading>=360||Math.abs(angle(c.heading,point.inbound))>20)return null;
      const rad=Math.PI/180,a=point.inbound*rad;
      const x=(point.lng-c.longitude)*111200*Math.cos(point.lat*rad),y=(point.lat-c.latitude)*111200;
      const ahead=x*Math.sin(a)+y*Math.cos(a),side=x*Math.cos(a)-y*Math.sin(a);
      if(Math.abs(side)>22||ahead>260||ahead<Math.max(65,6*c.speed,(point.before||0)+30))return null;
      const delta=angle(point.outbound,point.inbound);
      if(Math.abs(delta)<50||Math.abs(delta)>125)return null;
      last={scope,id:point.id,t,ahead};
      if(prev?.scope===scope&&prev.id===point.id&&t<=prev.t){last=prev;return null;}
      if(!prev||prev.scope!==scope||prev.id!==point.id||t-prev.t<500||t-prev.t>6500||
         prev.ahead-ahead<2||prev.ahead-ahead>(t-prev.t)*.03+8||ahead>(point.before?215:190))return null;
      const message=(point.before?'다음 정류장을 지나 ':'전방 ')+point.label+', 노선은 '+
        (delta>0?'우회전':'좌회전')+'입니다.'+(point.central?' 다음은 중앙 정류장입니다.':'');
      if(speak&&!speak(message))return null;
      done.add(point.id);
      return {id:point.id,message};
    };
  }
  function supported(d){
    return Boolean(d?.route==='70-2'&&!d.personalShared&&d.guide42?.verified===true&&
      d.guide42.linePoints===784&&Array.isArray(d.guide42.stops)&&d.guide42.stops.length===115&&
      d.date>='2027-01-02'&&d.date<='2027-04-20');
  }
  function observation(d,gps,scope,now){
    if(!supported(d)||!gps||gps.date!==d.date||!scope)return null;
    const {nav,position,trip}=gps,i=nav?.matchedIndex;
    if(!nav?.configured||nav.retained||nav.waiting||!Number.isInteger(i)||i<0||
       nav.trip!==trip||!['GPS','GPS_GBIS'].includes(nav.matchSource)||
       !Number.isInteger(trip)||trip<=0||!Number.isFinite(position?.timestamp)||nav.timestamp!==position.timestamp)return null;
    const pair=Array.isArray(nav.path?.stops)?nav.path.stops.slice(i,i+2):null;
    if(pair?.length!==2||pair[1]?.order!==pair[0]?.order+1||!pair.every(s=>{
      const p=d.guide42.stops[s?.order-1];
      return p&&s?.externalStopId&&Number.isInteger(s.order)&&p.order===s.order&&p.name===s.name&&s.provider==='GYEONGGI_BUS_ROUTE_V2'&&
        String(p.externalStopId)===String(s.externalStopId);
    }))return null;
    return {scope,now,order:pair[0].order,from:String(pair[0].externalStopId),
      to:String(pair[1].externalStopId),back:!!nav.returnConfirmed,position};
  }
  return {create,supported,observation};
});
