/* Device-only OCR of vertical dispatch tags and printed timetable cells.
 * The scanner never contacts a service, persists a photo or saves a plan.
 */
(function(root){
  'use strict';
  const labels=['start','turn','end'];
  const copy=value=>JSON.parse(JSON.stringify(value));
  const present=c=>c!=null&&(c.hour!=null||c.minute!=null);
  const printed=()=>root.BusTimePhoto;
  const blank=seq=>({seq,vehicle:'',driverId:'',trips:[]});
  const within=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;

  // Read the three printed time columns together, independently of handwritten
  // driver names. The order, not the device's current hour, selects AM/PM.
  function timetable(matrix, reader=printed()) {
    let recognized=0,total=0;
    const rows=matrix.map((cells,i)=>{
      const row=blank(i+1);
      let last=209;
      for(let col=0;col<cells.length;col+=3){
        const slice=cells.slice(col,col+3);
        if(!slice.some(present))continue;
        const trip={no:1+col/3,start:'',turn:'',end:'',flags:[]};
        const values=slice.map(c=>{
          if(!present(c))return '';
          total++;
          const value=reader.clock(c.hour,c.minute,'',last);
          if(value){
            const minutes=reader.minutes(value);
            if(minutes-last>240 && last!==209)trip.flags.push('시각 간격');
            last=minutes;
            recognized++;
          }
          if(c.weak||!value)trip.flags.push('흐린 숫자');
          return value;
        });
        // A return-only first trip uses the middle + last printed columns.
        // For an outbound-only last trip there is no return to the depot.
        if(!present(slice[0])&&present(slice[1])&&present(slice[2])){
          trip.start=values[1]; trip.end=values[2];
          trip.flags.push('첫 칸 공란 · 편도 확인');
        }else if(!present(slice[2])&&present(slice[0])&&present(slice[1])){
          trip.start=values[0]; trip.end=values[1];
          trip.flags.push('끝 칸 공란 · 편도 확인');
        }else{
          labels.forEach((key,j)=>{trip[key]=values[j]||'';});
          if(values.some(v=>!v))trip.flags.push('빈칸');
        }
        if(trip.no!==row.trips.length+1)trip.flags.push('앞 탕 누락');
        trip.flags=[...new Set(trip.flags)];
        row.trips.push(trip);
      }
      if(!row.trips.length)row.question='시간표 미판독';
      return row;
    });
    if(!recognized||recognized<total*.5)
      throw Error('시간표의 숫자를 읽기 어렵습니다. 제목과 표 끝이 나오도록 선명하게 다시 촬영하세요.');
    return rows;
  }

  // Merge by numbered position only. Gaps never shift the remaining tags.
  // Updating one photograph cannot silently remove unrelated draft entries.
  function merge(draft,board,times){
    const map=new Map();
    for(const row of copy(draft)){
      const seq=Number(row.seq);
      if(!within(seq,1,99)||map.has(seq))throw Error('현재 초안의 순번과 중복을 확인하세요.');
      if(row.vehicle||row.driverId||row.trips.length)map.set(seq,row);
    }
    const get=n=>map.get(n)||blank(n);
    if(board)for(const item of board){
      const row=get(item.seq);
      if(!item.vehicle&&!item.driverId&&!item.tag)continue;
      // Do not leave a stale driver beside a newly recognized vehicle.
      row.vehicle=item.vehicle||'';row.driverId=item.driverId||'';
      row.boardQuestion=item.question||'';
      map.set(item.seq,row);
    }
    if(times)for(const item of times){
      const row=get(item.seq);
      row.timeQuestion=item.question||'';
      const byNumber=new Map(row.trips.map(t=>[+t.no,t]));
      if(byNumber.size!==row.trips.length)throw Error('현재 초안에 중복된 탕이 있습니다.');
      for(const t of item.trips)byNumber.set(t.no,t);
      if([...byNumber.keys()].some(n=>!item.trips.some(t=>t.no===n)))
        row.timeQuestion='사진에 없는 기존 탕 유지 · 대조 필요';
      row.trips=[...byNumber.values()].sort((a,b)=>a.no-b.no);
      map.set(item.seq,row);
    }
    const rows=[...map.values()].sort((a,b)=>a.seq-b.seq);
    if(!rows.length)throw Error('읽어 낸 순번이 없습니다.');
    return rows;
  }

  // Locate the red number rail, including slightly tilted images. A sparse
  // projection over candidate slopes is sufficient even with white lettering.
  function rail({w,h,color}) {
    const step=Math.max(2,Math.floor(Math.max(w,h)/700));
    const pixels=[];
    for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
      const k=(y*w+x)*4,r=color[k],g=color[k+1],b=color[k+2];
      if(r>67&&r-g>36&&r-b>21&&r>1.36*g&&g<159)pixels.push([x,y]);
    }
    let best=0,slope=0,intercept=0;
    for(let m=-15;m<=15;m++){
      const hist=new Int32Array(h+2*step);
      for(const [x,y] of pixels){
        const k=Math.round((y-(x-w/2)*m/100)/step);
        if(k>0&&k<h/step)hist[k]++;
      }
      for(let k=1;k<h/step;k++){
        const score=hist[k]+hist[k-1]+hist[k+1];
        if(score>best||score===best&&Math.abs(m/100)<Math.abs(slope)){best=score;slope=m/100;intercept=k*step;}
      }
    }
    const pack=pixels.filter(([x,y])=>Math.abs(y-intercept-(x-w/2)*slope)<w*.06);
    if(!pack.length)throw Error('빨간 순번 띠를 찾지 못했습니다. 해당 노선만 가로로 촬영하세요.');
    const band=new Int32Array(w);
    for(const [x] of pack)band[x]++;
    let l=-1,prev=-1,start=0,end=0;
    for(let x=0;x<w;x+=step){
      if(band[x]<2)continue;
      if(l<0||x-prev>w*.046)l=x;
      prev=x;
      if(x-l>end-start){start=l;end=x;}
    }
    if(end-start<w*.35)throw Error('순번 띠의 좌우 끝과 모든 칸을 포함해 다시 촬영하세요.');
    const inside=pack.filter(([x])=>x>=start&&x<=end);
    const mx=inside.reduce((s,q)=>s+q[0],0)/inside.length;
    const my=inside.reduce((s,q)=>s+q[1],0)/inside.length;
    const cov=inside.reduce((s,[x,y])=>s+(x-mx)*(y-my),0);
    const variance=inside.reduce((s,[x])=>s+(x-mx)**2,0);
    slope=cov/variance;
    return {start,end:end+step,slope,at:x=>my+(x-mx)*slope};
  }

  // Normalize a single character to a grayscale patch and compare with locally
  // rendered glyphs. The only possible words are the authorized route roster.
  const dim=14;
  function feature(data,width,height){
    let l=width,t=height,r=-1,b=-1;
    for(let i=0;i<data.length;i++){
      if(data[i]<.45)continue;
      const x=i%width,y=Math.floor(i/width);
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
    }
    if(r-l<1||b-t<3)return null;
    const patch=new Float32Array(dim*dim+1);
    patch[dim*dim]=(r-l+1)/(b-t+1)*2;
    for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
      let sum=0;
      for(let i=0;i<2;i++)for(let j=0;j<2;j++){
        const u=l+Math.floor((x+.25+i*.5)*(r-l+1)/dim);
        const v=t+Math.floor((y+.25+j*.5)*(b-t+1)/dim);
        sum+=data[v*width+u];
      }
      patch[y*dim+x]=sum*.25;
    }
    return patch;
  }
  function templates(chars,makeCanvas){
    const result=new Map(),cv=makeCanvas(48,48),ctx=cv.getContext('2d',{willReadFrequently:true});
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const char of new Set(chars)){
      const patches=[];
      for(const font of ['bold 36px "Noto Sans CJK KR", sans-serif','36px "Noto Sans CJK KR", sans-serif','900 36px "Noto Sans CJK KR", sans-serif']){
        ctx.fillStyle='white';ctx.fillRect(0,0,48,48);
        ctx.font=font;ctx.fillStyle='black';ctx.fillText(char,24,24);
        const data=ctx.getImageData(0,0,48,48).data;
        const patch=feature(Float32Array.from({length:48*48},(_,i)=>1-data[i*4]/255),48,48);
        if(patch)patches.push(patch);
      }
      result.set(char,patches);
    }
    return result;
  }
  function compare(a,b){
    let sum=0;
    for(let i=0;i<a.length;i++)sum+=(a[i]-b[i])**2;
    return sum/(dim*dim);
  }
  function identify(glyphs,candidates,fonts){
    if(!glyphs.length||glyphs.includes(null))return '';
    const ranking=[];
    for(const [id,text] of candidates){
      if(text.length!==glyphs.length)continue;
      const errors=glyphs.map((g,i)=>Math.min(...(fonts.get(text[i])||[]).map(p=>compare(g,p))));
      if(errors.some(e=>!Number.isFinite(e)))continue;
      ranking.push({id,score:errors.reduce((s,e)=>s+e,0)/errors.length,peak:Math.max(...errors)});
    }
    ranking.sort((a,b)=>a.score-b.score);
    const [winner,other]=ranking;
    if(!winner||winner.score>.204||winner.peak>.28||other&&other.score-winner.score<.012)return '';
    return winner.id;
  }

  function strip(image,axis,x,unit,kind) {
    const {w,h,g}=image;
    const names=kind!=='vehicle';
    const base={vehicle:2.8,A:-.65,B:5.85}[kind];
    const width=Math.round(unit*.72), height=Math.round(unit*(names?1.93:1.95));
    const px=(dx,y)=>{
      const xx=Math.round(x+dx-axis.slope*(y-axis.at(x)));
      return xx<0||xx>=w||y<0||y>=h?0:g[y*w+xx];
    };
    // Find the bright rectangular plate and adjust for local perspective.
    const predicted=Math.round(axis.at(x)+base*unit);
    const offsets=[], values=[];
    for(let k=-Math.round(unit*.72);k<=Math.round(unit*.72);k++){
      const sample=[];
      for(let dy=Math.floor(height*.12);dy<height;dy+=2)sample.push(px(k,predicted-dy));
      sample.sort((a,b)=>a-b);
      offsets.push(k);values.push(sample[Math.floor(sample.length*.79)]);
    }
    let best=-Infinity,dx=0;
    const half=Math.floor(width/2);
    for(let j=half;j<values.length-half;j++){
      let score=0;
      for(let k=-half;k<=half;k++)score+=Math.min(172,values[j+k]);
      score/=2*half+1;
      score-=Math.abs(offsets[j])/unit*42;
      if(score>best){dx=offsets[j];best=score;}
    }
    if(best<94)return {visible:false,glyphs:[]};
    function bright(y){
      let n=0;
      for(let k=-half;k<=half;k++)if(px(dx+k,y)>125)n++;
      return n/(2*half+1);
    }
    let bottom=predicted, edge=-Infinity;
    const sample=Math.max(1,Math.round(unit*.05));
    for(let y=predicted-Math.round(unit*.52);y<=predicted+Math.round(unit*.52);y++){
      const score=bright(y-sample)+bright(y-2*sample)+bright(y-3*sample)
        -bright(y+1)-bright(y+sample)-bright(y+2*sample)-Math.abs(y-predicted)/unit;
      if(score>edge){edge=score;bottom=y;}
    }
    const start=bottom-Math.max(1,Math.round(unit*.055))-height;
    const data=[];
    for(let j=0;j<height;j++)for(let i=0;i<width;i++)data.push(px(dx+i-half,start+j));
    const sorted=data.slice().sort((a,b)=>a-b);
    const light=sorted[Math.floor(sorted.length*.78)],dark=sorted[Math.floor(sorted.length*.08)];
    if(light-dark<41||light<118)return {visible:true,glyphs:[]};
    const ink=data.map(v=>Math.min(1,Math.max(0,(light-v)/(light-dark))));
    const ranges=[];
    let from=null;
    for(let j=0;j<=height;j++){
      let strokes=0;
      if(j<height)for(let i=0;i<width;i++)if(ink[j*width+i]>.53)strokes++;
      if(strokes>=Math.max(1,Math.floor(width*.08))){
        if(from===null)from=j;
      }else if(from!==null){
        if(j-from>unit*.075)ranges.push([from,j]);
        from=null;
      }
    }
    if(ranges.length&&ranges[0][0]===0&&ranges[0][1]<unit*.16)ranges.shift();
    // Rejoin Korean component strokes that are separated by a narrow gap.
    while(ranges.length>3){
      let index=-1,cost=Infinity;
      for(let j=1;j<ranges.length;j++){
        const span=ranges[j][1]-ranges[j-1][0],gap=ranges[j][0]-ranges[j-1][1];
        if(span<unit*.72&&gap+span*.16<cost){index=j;cost=gap+span*.16;}
      }
      if(index<0)break;
      ranges[index-1][1]=ranges[index][1];ranges.splice(index,1);
    }
    const glyphs=ranges.filter(([a,b])=>b-a>unit*.20&&b-a<unit*.76)
      .map(([a,b])=>feature(ink.slice(a*width,b*width),width,b-a));
    return {visible:true,glyphs};
  }

  function board(image,{first,columns,shift,drivers,vehicles},makeCanvas=canvas){
    if(!within(columns,1,99)||!within(first,1,columns)||!['A','B'].includes(shift))
      throw Error('빨간 띠의 맨 왼쪽 순번과 전체 칸 수, 근무조를 확인하세요.');
    const axis=rail(image),unit=(axis.end-axis.start)/columns;
    if(unit<18)throw Error('상황판의 이름표가 작습니다. 해당 노선만 선명하게 촬영하세요.');
    const driverTags=[...drivers].map(([id,name])=>[id,name.replace(/\s/g,'')]);
    const vehicleTags=vehicles.map(id=>[id,String(id).slice(-3)]);
    const fonts=templates(driverTags.map(([,name])=>name).join('')+'0123456789',makeCanvas);
    const result=[];
    for(let i=0;i<columns;i++){
      const x=axis.start+(i+.5)*unit;
      const v=strip(image,axis,x,unit,'vehicle'),d=strip(image,axis,x,unit,shift);
      const vehicle=v.glyphs.length===3?identify(v.glyphs,vehicleTags,fonts):'';
      const driverId=d.glyphs.length>=2?identify(d.glyphs,driverTags,fonts):'';
      const seq=(first+i-1)%columns+1;
      result.push({seq,vehicle,driverId,tag:v.visible||d.visible,
        question:(!driverId||!vehicle)?'상황판의 차량·기사 직접 선택':''});
    }
    if(!result.some(r=>r.vehicle||r.driverId))
      throw Error('상황판의 차량·기사표를 읽지 못했습니다. 빨간 띠와 이름표가 모두 나오게 한 노선씩 촬영하세요.');
    return result;
  }

  function canvas(w,h){
    const cv=root.document.createElement('canvas');
    cv.width=w;cv.height=h;return cv;
  }

  async function decode(file,angle) {
    if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)||file.size>20*1024*1024)
      throw Error('사진은 20MB 이하 JPG, PNG 또는 WebP를 권장합니다.');
    const img=new root.Image(),url=root.URL.createObjectURL(file);
    try{
      await new Promise((resolve,reject)=>{
        img.onload=resolve;
        img.onerror=()=>reject(Error('사진을 열지 못했습니다. JPG 또는 PNG로 다시 선택하세요.'));
        img.src=url;
      });
      const w=img.naturalWidth,h=img.naturalHeight;
      if(w*h>52000000||Math.min(w,h)<180)throw Error('사진 크기를 확인하세요. 표 전체가 선명해야 합니다.');
      const scale=Math.min(1,2048/Math.max(w,h));
      const cv=canvas(Math.round((angle%2?h:w)*scale),Math.round((angle%2?w:h)*scale));
      const c=cv.getContext('2d',{willReadFrequently:true});
      c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);
      c.translate(cv.width/2,cv.height/2);c.rotate(angle*Math.PI/2);
      c.drawImage(img,-w*scale/2,-h*scale/2,w*scale,h*scale);
      const color=c.getImageData(0,0,cv.width,cv.height).data;
      const g=new Uint8Array(color.length/4);
      for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=Math.round(.299*color[j]+.587*color[j+1]+.114*color[j+2]);
      return {w:cv.width,h:cv.height,g,color};
    }finally{root.URL.revokeObjectURL(url);}
  }

  async function scan(settings,draft,scope,current){
    const {boardPhoto,timePhoto}=settings;
    if(!boardPhoto&&!timePhoto)throw Error('상황판이나 시간표 사진을 선택하세요.');
    let tags=null,times=null;
    const notes=[];
    if(boardPhoto){
      try{
        const image=await decode(boardPhoto,settings.boardAngle||0);
        if(!current())return;
        tags=board(image,{first:+settings.first,columns:+settings.columns,...scope});
        notes.push('상황판 · '+tags.filter(r=>r.vehicle&&r.driverId).length+'칸 차량·기사 판독');
      }catch(error){notes.push('상황판 보류 · '+error.message);}
    }
    if(timePhoto){
      try{
        const image=await decode(timePhoto,settings.timeAngle||0);
        if(!current())return;
        times=timetable(printed().printedCells(image,+settings.rows,+settings.groups));
        notes.push('시간표 · '+times.length+'줄 판독');
      }catch(error){notes.push('시간표 보류 · '+error.message);}
    }
    if(!current())return;
    const note=notes.join(' / ');
    if(!tags&&!times)throw Error(note);
    return {rows:merge(draft,tags,times),note,show:tags?'board':'time'};
  }
  const api={scan,board,timetable,merge};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.BusFieldScan=api;
})(globalThis);
