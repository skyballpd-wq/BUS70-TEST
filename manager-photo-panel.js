// Manager-only photo review. The image stays in this page. Only approved planned times go to the server.
(function(root){
'use strict';
const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls;
  return n;
};
const reader=root.BusTimePhoto;
let session=null;
const active=s=>s===session&&s.token===authToken&&s.route===$('managerRoute').value&&s.date===$('managerDate').value&&
  s.shift===$('managerShift').value&&s.request===managerRequestId;
const needs=c=>!c.checked&&(c.weak||c.before!==c.value||c.original!==c.value);
function status(text,bad=false){
  $('photoStatus').textContent=text;
  $('photoStatus').classList.toggle('problem',bad);
}
function clear(hide=false,keepFile=false){
  session=null;
  $('photoPanel').hidden=hide;
  $('photoTable').replaceChildren();
  $('photoSource').replaceChildren();
  $('photoReview').hidden=true;
  $('photoControls').hidden=true;
  $('photoFields').disabled=false;
  $('photoStamp').textContent='';
  $('photoConfirm').checked=false;
  if(!keepFile)$('managerTimePhoto').value='';
  $('managerTimePhoto').disabled=false;
  $('photoSave').disabled=false;
  status('');
}
function reset(hide){
  clear(hide);
  $('managerBoardPhoto').value='';
  $('managerOcr').disabled=false;
  $('managerOcr').textContent='상황판 기사·차량 대조';
}
function busy(s,value){
  s.busy=value;
  $('managerTimePhoto').disabled=value;
  $('photoRotate').disabled=value;
  $('photoDiscard').disabled=value;
  $('photoFields').disabled=value;
}
function manual(){
  const drafts=managerTimetableChanges();
  return drafts.invalid||drafts.changes.length||$('managerTimetableSave').disabled||
    $('managerTimetableLoad').disabled||$('managerSave').disabled;
}
function load(s){
  return apiPost({token:s.token,route:s.route,date:s.date,action:'managerAccountUpsert',operation:'routeTimetableEditorLoad'},45000);
}
function verify(s,data){
  if(!data?.ok)throw Error(data?.message||'해당 날짜의 시간표 구성을 불러오지 못했습니다.');
  if(String(data.route)!==s.route||data.date!==s.date||data.shift&&data.shift!==s.shift||
    !data.scheduleVersion||!data.trips?.length||data.adjustmentConflicts?.length)
    throw Error('원장의 노선·운행일·근무조·시간표 버전 또는 조정 이력을 확인하세요.');
}
function decode(file){
  return new Promise((resolve,reject)=>{
    const img=new Image(),source=new FileReader();
    source.onerror=img.onerror=()=>reject(Error('사진을 열지 못했습니다. JPG, PNG 또는 WebP로 선택하세요.'));
    img.onload=()=>resolve(img);
    source.onload=()=>{img.src=source.result;};
    source.readAsDataURL(file);
  });
}
function pixels(s){
  const image=s.image,w=image.naturalWidth,h=image.naturalHeight;
  const scale=Math.min(1,2048/Math.max(w,h));
  const canvas=node('canvas'),sideways=s.angle%2;
  canvas.width=Math.round((sideways?h:w)*scale);
  canvas.height=Math.round((sideways?w:h)*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.rotate(s.angle*Math.PI/2);
  ctx.drawImage(image,-w*scale/2,-h*scale/2,w*scale,h*scale);
  s.canvas=canvas;
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data,g=new Uint8Array(data.length/4);
  for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=Math.round(.299*data[j]+.587*data[j+1]+.114*data[j+2]);
  return {w:canvas.width,h:canvas.height,g};
}
function show(s,c){
  s.selected=c;
  const [x,y,w,h]=c.rect,cv=node('canvas');
  cv.width=260;cv.height=106;
  cv.getContext('2d').drawImage(s.canvas,x-w*.04,y-h*.1,w*1.08,h*1.2,0,0,260,106);
  const title=node('div');
  title.append(node('strong',c.s+'순차 '+c.n+'탕 '+c.label+' '+c.place),
    node('div','사진 '+(c.original||'미판독')+' · 원장 '+(c.before||'미등록')));
  $('photoSource').replaceChildren(cv,title);
  $('photoCheck').disabled=!needs(c)||s.saved;
  $('photoRestore').disabled=!c.before||s.saved;
}
function paint(c){
  c.wrap.dataset.flag=needs(c)?'review':c.value===c.before?'same':'change';
  c.note.textContent=(c.value&&reader.minutes(c.value)>=1440?'익일 ':'')+
    (needs(c)?(c.value===c.before?'저신뢰':c.value?'차이':'미판독'):c.value!==c.before?'변경':'');
}
function count(s){
  const cells=s.result.cells,remain=cells.filter(needs).length,changed=cells.filter(c=>c.before!==c.value).length;
  $('photoTotals').textContent='확인할 칸 '+remain+' · 변경 '+changed+' · 전체 '+cells.length;
  $('photoNext').disabled=!remain;
  $('photoSave').textContent=changed?'확인한 시각 '+changed+'개 저장 · 재조회':'원장과 전체 시각 재확인';
  $('photoSave').disabled=s.saved||!!remain||!$('photoConfirm').checked;
}
function jump(s){
  const c=s.result.cells.find(needs);
  if(c){c.input.focus();c.input.scrollIntoView({block:'nearest',inline:'nearest'});show(s,c);}
}
function edit(s,c,value){
  if(s.saved||s.busy)return;
  s.awaitAssignment=false;c.value=value;c.checked=false;
  $('photoConfirm').checked=false;
  paint(c);show(s,c);count(s);
}
function render(s){
  const {cells,groups,rows}=s.result;
  const root=$('photoTable'),head=node('thead'),body=node('tbody'),line=node('tr');
  line.append(node('th','순차'));
  for(let n=1;n<=groups;n++)line.append(node('th',n+'탕'));
  head.append(line);
  for(let seq=1;seq<=rows;seq++){
    const row=node('tr'),who=node('th',seq+'순차');
    who.dataset.photoSeq=seq;
    row.append(who);
    for(let n=1;n<=groups;n++){
      const td=node('td');
      for(const c of cells.filter(c=>c.s===seq&&c.n===n)){
        c.wrap=node('label',undefined,'photoTime');
        const input=c.input=node('input');
        input.type='text';input.inputMode='numeric';input.maxLength=5;input.placeholder='--:--';input.value=c.value;
        input.autocomplete='off';input.setAttribute('aria-label',seq+'순차 '+n+'탕 '+c.label);
        input.addEventListener('focus',()=>show(s,c));
        input.addEventListener('input',e=>{formatDirectTimeInput(e);edit(s,c,input.value);});
        c.note=node('small');
        c.wrap.append(node('span',c.label),input,c.note);
        paint(c);td.append(c.wrap);
      }
      if(!td.childElementCount)td.textContent='—';
      row.append(td);
    }
    body.append(row);
  }
  root.replaceChildren(head,body);
  labels();
  $('photoReview').hidden=false;
  $('photoStamp').textContent=s.date+' · '+s.route+'번 '+s.shift+'조 · '+rows+'순차 '+s.base.trips.length+'탕'+
    (s.base.predicted?' · 예측 기준 대조':'');
  count(s);show(s,cells.find(needs)||cells[0]);
}
function labels(){
  if(!session||!managerData)return;
  const selected=managerAssignments();
  document.querySelectorAll('[data-photo-seq]').forEach(th=>{
    const n=Number(th.dataset.photoSeq),a=selected.find(v=>v.sequence===n);
    const driver=managerData.drivers.find(v=>v.id===a?.driverId),car=managerData.vehicles.find(v=>v.id===a?.vehicleId);
    th.replaceChildren(node('strong',n+'순차'),node('div',driver?.name||'미배정'),node('div',car?.no||'—'));
  });
}
async function read(s){
  busy(s,true);
  s.result=null;s.saved=false;
  $('photoReview').hidden=true;
  $('photoConfirm').checked=false;
  $('photoTable').replaceChildren();$('photoSource').replaceChildren();
  status('사진에서 순차·탕별 숫자를 읽고 있습니다.');
  try{
    await new Promise(resolve=>setTimeout(resolve,35));
    if(!active(s))return;
    const img=pixels(s);
    s.result=reader.scan(img,s.base.trips);
    render(s);
    status('시각을 누르면 원본이 확대됩니다. 사진과 다른 값은 수정하고 표시된 칸을 하나씩 확인하세요.');
  }catch(e){
    if(active(s))status(e.message+' 옆으로 찍힌 사진은 90°씩 돌려 보세요.',true);
  }finally{if(active(s))busy(s,false);}
}
async function choose(){
  const file=$('managerTimePhoto').files[0];
  if(!file)return;
  if(!authToken||!managerData||managerData.mode==='SUMMARY'||manual()){
    $('managerTimePhoto').value='';
    return status('기사·차량을 불러온 뒤 기존 시간 수정 또는 저장을 먼저 마쳐 주세요.',true);
  }
  if(session?.result&&!session.saved&&!confirm('검토 중인 사진과 수정한 시각을 지우고 새 사진을 읽을까요?')){
    $('managerTimePhoto').value='';return;
  }
  clear(false,true);
  const s=session={token:authToken,request:managerRequestId,date:managerData.date,route:String(managerData.route),
    shift:$('managerShift').value,angle:0};
  if(!active(s)||!['A','B'].includes(s.shift))return reset(true);
  resetDispatchPrint(false);
  busy(s,true);status('운행일과 탕 구성을 확인하고 있습니다.');
  try{
    [s.image,s.base]=await Promise.all([decode(file),load(s)]);
    if(!active(s))return;
    verify(s,s.base);
    $('photoControls').hidden=false;
    await read(s);
  }catch(e){
    if(active(s)){clear();status(e.message+' 기사·차량과 운행 유형을 다시 확인하세요.',true);}
  }
}
function apply(s,fresh){
  const first={};
  for(const t of fresh.trips.slice().sort((a,b)=>a.trip-b.trip)){
    if(!first[t.sequence])first[t.sequence]={time:t.startTime,place:t.startPlace};
  }
  managerTimetableRequestId++;
  renderManagerTimetableEditor(fresh);
  $('managerTimetableReason').value='';
  managerData={...managerData,departures:first,scheduleVersion:fresh.scheduleVersion,schedulePrediction:null,phaseReview:null};
  managerImageBlob=null;$('managerOutput').hidden=true;
  s.saved=true;
  $('photoFields').disabled=true;
  $('photoRotate').disabled=true;
  $('photoStamp').textContent+=' · 원장 일치';
  status('원장 재조회 완료 · '+fresh.trips.length+'탕의 예정시각이 일치합니다. 기사·차량 변경은 배차 저장으로 확정하세요.');
  managerNotice($('photoStatus').textContent);
}
async function save(){
  const s=session;
  if(!s||!active(s)||!s.result||s.busy||s.saved||!$('photoConfirm').checked)return;
  if(manual())return status('다른 시간 수정 또는 저장을 먼저 마쳐 주세요.',true);
  const cells=s.result.cells;
  if(cells.some(needs))return jump(s);
  const {error,changes,cell}=reader.validate(cells);
  if(error){cell.input.focus();return status(error,true);}
  if(changes.length&&!confirm(s.date+' '+s.route+'번 '+s.shift+'조의 예정시각 '+changes.length+'개를 변경합니다. 기사 화면의 시간표에 적용할까요?'))return;
  const revision=managerTimetableRequestId;
  const unchanged=()=>!manual()&&revision===managerTimetableRequestId;
  const stale='원장 또는 편집 화면이 바뀌었습니다. 다시 불러와 대조하세요.';
  busy(s,true);status('선택한 날짜의 전체 시간표를 재조회하고 있습니다.');
  let sent=false;
  try{
    const now=await load(s);
    if(!active(s))return;
    verify(s,now);
    if(!unchanged()||now.scheduleVersion!==s.base.scheduleVersion||now.reviewKey!==s.base.reviewKey||
      !!now.predicted!==!!s.base.predicted||!reader.same(now.trips,cells,'before'))throw Error(stale);
    let fresh=now;
    if(changes.length){
      sent=true;status('예정시각을 원장에 저장하고 있습니다.');
      const result=await apiPost({action:'managerAccountUpsert',operation:'routeTimetableBulkSave',token:s.token,
        route:s.route,date:s.date,reviewedPattern:now.reviewKey||'',changes,
        reason:'배차 시간표 사진 원본 대조 후 관리자 확인',sourceEvidence:'순차·탕별 시간표 사진 확인',announcementChannel:'단톡방'},60000);
      if(!active(s))return;
      if(!result?.ok)throw Error(result?.message||'시간표 저장 실패');
      if(!result.data||String(result.data.route)!==s.route||result.data.date!==s.date)throw Error(stale);
      status('저장 후 전체 탕을 다시 확인하고 있습니다.');
      fresh=await load(s);
      if(!active(s))return;
      verify(s,fresh);
      if(fresh.scheduleVersion!==result.data.scheduleVersion)throw Error(stale);
    }
    if(!unchanged()||!reader.same(fresh.trips,cells))throw Error(stale);
    if(fresh.predicted||fresh.phaseInference?.managerReviewRequired){
      if(changes.length)throw Error('시간표가 아직 확정되지 않았습니다.');
      renderManagerTimetableEditor(fresh);
      s.awaitAssignment=true;
      return status('모든 시각이 초안과 일치합니다. 기사·차량을 확인하고 배차 저장을 눌러 시간표를 함께 확정하세요.');
    }
    apply(s,fresh);
  }catch(e){
    if(active(s))status((sent?'저장 결과 미확인 · 재시도 전에 원장을 확인하세요. ':'')+e.message,true);
  }finally{if(active(s)&&!s.saved)busy(s,false);
    else if(active(s)){s.busy=false;$('managerTimePhoto').disabled=false;$('photoDiscard').disabled=false;}}
}
async function afterDispatch(){
  const s=session;
  if(s?.saved||!s?.awaitAssignment||!active(s)||s.busy)return;
  try{
    busy(s,true);
    const fresh=await load(s);
    if(!active(s))return;
    verify(s,fresh);
    if(fresh.predicted||fresh.phaseInference?.managerReviewRequired||!reader.same(fresh.trips,s.result.cells))
      throw Error('확정 시간표와 사진이 일치하지 않습니다. 원장을 다시 확인하세요.');
    apply(s,fresh);
  }catch(e){if(active(s))status(e.message,true);}
  finally{if(active(s)){busy(s,false);if(s.saved){$('photoFields').disabled=true;$('photoRotate').disabled=true;}}}
}
function pending(){
  return !!session&&(session.busy||!!session.result&&!session.saved&&!session.awaitAssignment);
}
function bind(){
  $('managerTimePhoto').addEventListener('change',choose);
  $('photoDiscard').addEventListener('click',()=>clear());
  $('photoRotate').addEventListener('click',()=>{
    if(!session||session.busy||session.saved)return;
    if(session.result&&!confirm('편집 중인 값을 지우고 사진을 돌려 다시 읽을까요?'))return;
    session.angle=(session.angle+1)%4;session.awaitAssignment=false;read(session);
  });
  $('photoNext').addEventListener('click',()=>jump(session));
  $('photoCheck').addEventListener('click',()=>{
    const s=session,c=s.selected;
    if(!Number.isFinite(reader.minutes(c.value))){c.input.focus();return status('네 자리 시각을 입력하세요. 예시 0730',true);}
    c.checked=true;paint(c);count(s);show(s,c);jump(s);
  });
  $('photoRestore').addEventListener('click',()=>{
    const s=session,c=s.selected;c.input.value=c.before;edit(s,c,c.before);
  });
  $('photoConfirm').addEventListener('change',()=>{session.awaitAssignment=false;count(session);});
  $('photoSave').addEventListener('click',save);
  $('managerTimetableRows').addEventListener('input',()=>{if(session?.saved||session?.awaitAssignment)clear();});
  $('managerRows').addEventListener('change',labels);
  $('managerCrossRoute').addEventListener('change',labels);
}
root.BusPhotoPanel={bind,reset,pending,afterDispatch};
})(globalThis);
