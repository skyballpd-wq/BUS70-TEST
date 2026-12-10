// Read-only stop guidance. Route geometry is a sequence of stops, not road links.
(function(root){
  'use strict';
  const routes={'5':'#00766b','23':'#2857b8','70':'#783bb0'};
  const via=s=>/미정차|[（(]경유[）)]/.test(s.name)||s.passThrough===true;
  const routeOf=data=>String(data.route||data.vehicle?.route||'').replace(/번$/,'').trim();
  const service=(stops,i,step)=>{while(stops[i]&&via(stops[i]))i+=step;return stops[i]?i:-1};
  function neighbours(stops,i,atStop){
    if(!Number.isInteger(i)||!stops?.[i])return null;
    const next=service(stops,i+1,1),previous=service(stops,atStop?i-1:i,-1);
    return {next,previous,nextName:stops[next]?.name||'종점',previousName:stops[previous]?.name||'—'};
  }
  function model(input,now){
    const {route,trip,path,log={},nav={},position,live,waiting,blocked}=input;
    const stops=path?.stops||[],c=position?.coords;
    const returning=log.actualEnd&&trip.deadheadDestination&&!log.deadheadReturnedAt;
    if(!routes[route]||stops.length<2)return {reason:'정류장 좌표 또는 운행 구간 확인 필요',stops:[]};
    const i=nav.matchedIndex;
    const fresh=c&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude)&&Number.isFinite(c.accuracy)&&c.accuracy>=0&&c.accuracy<=60&&
      now-position.timestamp<=10000&&now-position.timestamp>=-5000&&position.timestamp===nav.timestamp;
    const reason=returning?'영업 종료 · '+trip.deadheadDestination+' 복귀':log.actualEnd?'운행 완료':
      !live?'노선 미리보기':blocked?'차량 확인 대기':waiting||nav.waiting?'출발 대기':
      !nav.configured||nav.retained||!fresh||Number(nav.trip)!==Number(trip.trip)||nav.path!==path||
      !Number.isInteger(i)||!stops[i]||!Number.isFinite(nav.fraction)||Math.floor(nav.fraction)!==i?
        nav.reason||'GPS 위치 확인 중':'';
    if(reason)return {reason,stops};
    const pivot=path.pivotIndex>=0?path.pivotIndex:path.turnIndex;
    const inbound=pivot>=0?i>=pivot:stops[i].direction==='회차→기점';
    const {next,previous}=neighbours(stops,i,!!nav.currentStop);
    const following=next>=0?service(stops,next+1,1):-1;
    const here={lat:c.latitude,lng:c.longitude};
    const distance=next<0?null:Math.round(root.Bus70Automation.distance(here,stops[next]));
    const direction=inbound?'하행':pivot>=0||stops[i].direction==='기점→회차'?'상행':'운행';
    const goal=inbound||pivot<0||pivot===stops.length-1?trip.serviceEndPlace||trip.endPlace:stops[pivot].name;
    return {stops,i,here,previous,next,following,distance,direction,goal,
      current:nav.currentStop&&!via(stops[i])?stops[i].name:'',
      progress:Math.floor(nav.fraction*100/(stops.length-1))};
  }
  let dialog,view,scope,wide=false,audio=false,lastSpoken=-1,utterance,signature;
  function draw(m,color){
    const canvas=view.map,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(2,root.devicePixelRatio||1);
    canvas.width=w*scale;canvas.height=h*scale;
    const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
    const all=wide||!!m.reason, start=all?0:Math.max(0,m.i-2), end=all?m.stops.length:Math.min(m.stops.length,Math.max(m.i+5,m.next+1));
    const stops=m.stops.slice(start,end),origin=m.here||stops[0];
    const xy=p=>[(p.lng-origin.lng)*Math.cos(origin.lat*Math.PI/180),origin.lat-p.lat];
    const pts=stops.map(xy),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x0=Math.min(...xs,0),x1=Math.max(...xs,0),y0=Math.min(...ys,0),y1=Math.max(...ys,0);
    const k=Math.min((w-60)/Math.max(.001,x1-x0),(h-55)/Math.max(.001,y1-y0));
    const pt=([x,y])=>[w/2+(x-(x0+x1)/2)*k,h/2+(y-(y0+y1)/2)*k];
    const points=pts.map(pt);
    ctx.lineCap='round';ctx.lineJoin='round';
    function dot(p,r,fill,border){
      ctx.beginPath();ctx.arc(...p,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();
      ctx.strokeStyle=border;ctx.lineWidth=2;ctx.stroke();
    }
    for(let j=1;j<points.length;j++){
      const past=start+j<=m.i;
      ctx.beginPath();ctx.moveTo(...points[j-1]);ctx.lineTo(...points[j]);
      ctx.strokeStyle=past?'#97a6b7':color;ctx.lineWidth=all?3:5;ctx.stroke();
    }
    // Direction of the ordered stop sequence, not a turn instruction.
    if(!all){
      const a=points[m.i-start],b=points[m.i-start+1];
      if(a&&b&&Math.hypot(b[0]-a[0],b[1]-a[1])>38){
        ctx.save();ctx.translate((a[0]+b[0])/2,(a[1]+b[1])/2);
        ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));ctx.fillStyle=color;
        ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-7,8);ctx.lineTo(-7,-8);ctx.closePath();ctx.fill();ctx.restore();
      }
    }
    points.forEach((p,j)=>{
      if(!all&&!via(stops[j]))dot(p,5,'white',color);
    });
    function label(i,text,fill){
      const p=points[i-start];if(!p)return;
      dot(p,7,fill,'white');ctx.font='bold 12px sans-serif';
      const width=Math.min(w-12,ctx.measureText(text).width+16);
      const x=Math.min(w-width-6,Math.max(6,p[0]-width/2)),y=p[1]<42?p[1]+11:p[1]-34;
      ctx.fillStyle=fill;ctx.fillRect(x,y,width,22);
      ctx.fillStyle='white';ctx.fillText(text,x+8,y+15,width-16);
    }
    if(all){
      const pivot=view.path.pivotIndex;
      if(pivot>0&&pivot<m.stops.length-1)label(pivot,'방향 전환',color);
      const a=points[0],b=points.at(-1);
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<48)label(0,'출발 · 도착','#243753');
      else {label(0,'출발','#243753');label(m.stops.length-1,'도착',color)}
    }else if(m.next>=0)label(m.next,'다음 · '+m.stops[m.next].name,color);
    if(m.here){const p=pt([0,0]);dot(p,13,'rgba(245,110,31,.2)','white');dot(p,8,'#e7530c','white')}
  }
  function paint(){
    if(!dialog?.open||!view)return;
    if(!view.path?.stops?.length)return close();
    const m=model(view,Date.now()),s=m.stops,paused=!!m.reason;
    const name=j=>s[j]?.name||'—';
    const {route,trip,path}=view;
    view.title.textContent=route+'번  ·  '+trip.trip+'탕  /  '+(m.reason||m.direction+' · '+m.goal+' 방면');
    view.label.textContent=paused?'운행 구간':m.next<0?'마지막 지점':'다음 정류장'+(s[m.next].number?'  ·  '+s[m.next].number:'');
    view.next.textContent=paused?trip.startPlace+' → '+(trip.serviceEndPlace||trip.endPlace):name(m.next<0?m.i:m.next);
    view.distance.textContent=m.distance==null?'':'직선 '+(m.distance<1000?m.distance+' m':(m.distance/1000).toFixed(1)+' km');
    view.previous.textContent=paused?'출발 예정 · '+(trip.startTime||'—'):m.current?'현재 · '+m.current:'지난 곳 · '+name(m.previous);
    view.following.textContent=paused?'도착 예정 · '+(trip.endTime||'—'):m.next<0?'도착 기록 확인':m.following<0?'다음은 영업 종료 지점':'이후 · '+name(m.following);
    const landmarks=[];
    if(trip.turnPlace)landmarks.push('회차 기준 '+trip.turnPlace+' '+(trip.turnTime||''));
    if(path.pivotIndex>=0&&path.pivotIndex!==path.turnIndex&&path.pivotIndex<path.stops.length-1)
      landmarks.push('방향 전환 '+path.stops[path.pivotIndex].name);
    if(trip.controlPoint)landmarks.push('중간 기준 '+trip.controlPoint+' '+(trip.controlTime||''));
    if(trip.deadheadDestination)landmarks.push('영업 종료 '+(trip.serviceEndPlace||trip.endPlace)+' → 회송 '+trip.deadheadDestination);
    view.note.textContent=landmarks.join('  ·  ');
    view.progress.textContent=paused?'계획 경로':(m.i+1)+' / '+s.length+' 지점 · '+m.progress+'%';
    view.zoom.disabled=paused;view.zoom.textContent=wide?'주변 보기':'전체 보기';
    view.voice.hidden=!view.live||!!view.log.actualEnd||!root.speechSynthesis||!root.SpeechSynthesisUtterance;
    view.voice.textContent=audio?'음성 끄기':'음성 켜기';
    view.voice.setAttribute('aria-pressed',String(audio));
    const key=[wide,route,view.path.stops.length,view.map.clientWidth,view.map.clientHeight,m.reason,m.i,m.here?.lat,m.here?.lng].join('|');
    if(key!==signature){draw(m,routes[route]);signature=key}
    if(audio&&view.log.actualStart&&!view.voice.hidden&&!document.hidden&&!paused&&m.next>lastSpoken&&m.distance<=250&&
       !root.speechSynthesis.speaking&&!root.speechSynthesis.pending){
      lastSpoken=m.next;
      utterance=new root.SpeechSynthesisUtterance('다음 정류장은 '+name(m.next)+'입니다.');
      utterance.lang='ko-KR';
      utterance.onerror=()=>{if(view&&audio){audio=false;view.voice.textContent='음성 재시도'}};
      root.speechSynthesis.speak(utterance);
    }
  }
  function close(){
    if(dialog?.open)dialog.close();
    if(view?.timer)clearInterval(view.timer);
    dialog?.remove();dialog=view=scope=signature=null;audio=wide=false;lastSpoken=-1;
    if(utterance)utterance.onerror=null;
    utterance=null;
  }
  function update(input){
    if(!dialog)return;
    if(scope!==input.key||input.route!==view.route||!input.path||!input.path.stops.length)return close();
    Object.assign(view,input);paint();
  }
  function open(input){
    close();scope=input.key;view={...input};
    dialog=document.createElement('dialog');dialog.className='route-guide';
    dialog.setAttribute('aria-label','노선 안내');dialog.style.setProperty('--route',routes[input.route]);
    dialog.innerHTML='<div class="rg-bar"><strong data-ui="title"></strong><button type="button" data-ui="exit">닫기</button></div>'+
      '<section><small data-ui="label"></small><b data-ui="next"></b><strong data-ui="distance"></strong>'+
      '<div><span data-ui="previous"></span><span data-ui="following"></span></div></section>'+
      '<article><canvas data-ui="map" aria-label="정류장 연결도"></canvas><small data-ui="progress"></small><small>북 ↑</small></article>'+
      '<p>정류장 연결도 · 주황색은 GPS 위치 · 도로 회전 안내 제외</p>'+
      '<aside data-ui="note"></aside><div class="rg-bar"><button type="button" data-ui="zoom"></button><button type="button" data-ui="voice"></button></div>';
    dialog.querySelectorAll('[data-ui]').forEach(n=>view[n.dataset.ui]=n);
    view.exit.onclick=close;dialog.oncancel=close;
    view.zoom.onclick=()=>{wide=!wide;paint()};
    view.voice.onclick=()=>{audio=!audio;paint()};
    document.body.append(dialog);dialog.showModal();paint();
    view.timer=setInterval(()=>{if(!document.querySelector(".rg-open"))close();else if(!document.hidden)paint()},1000);
  }
  const api={neighbours,isOpen:()=>Boolean(dialog?.open),model,routeOf,via,open,update,close,supports:r=>Object.prototype.hasOwnProperty.call(routes,r)};
  if(typeof module==='object')module.exports=api;
  else root.Bus70Guide=api;
})(globalThis);
