// Local reader for printed dispatch grids. No network, storage or roster access.
(function(root) {
'use strict';

const clamp = (v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const round = Math.round;

// Accumulate dark horizontal or vertical rules, ignoring page colour and broad shadows.
// Intercepts are measured at the centre of the scan.
function rules(img,vertical,from,to){
  const {w,h,g}=img, size=vertical?w:h, along=vertical?w:1, across=vertical?1:w;
  const mid=(from+to)/2, span=to-from, stride=Math.max(1,Math.floor(span/640));
  const off=Math.max(3,round(w/390)), lines=[], linesFound=[], hist=new Int32Array(size+2);
  for(let i=from;i<to;i+=stride){
    const edge=[];
    for(let j=off,k=along*i+j*across;j<size-off;j++,k+=across){
      const darkness=Math.min(g[k-off*across],g[k+off*across])-g[k];
      if(darkness>31)edge.push(j);
    }
    lines.push({edge,x:i-mid});
  }
  const scores=new Float32Array(size),slopes=new Float32Array(size);
  for(let d=-Math.ceil(span*.15);d<=Math.ceil(span*.15);d+=2){
    hist.fill(0);
    for(const {edge,x} of lines){
      const delta=round(x*d/span);
      for(let j=0;j<edge.length;j++)hist[edge[j]-delta]++;
    }
    for(let j=1;j<size-1;j++){
      const n=hist[j]+.68*(hist[j-1]+hist[j+1]);
      if(n>scores[j]){scores[j]=n;slopes[j]=d/span;}
    }
  }
  for(let i=off;i<size-off;i++){
    if(scores[i]<lines.length*.17||scores[i]<=scores[i-1]||scores[i]<scores[i+1])continue;
    const slope=slopes[i];
    linesFound.push({p:i,slope,score:scores[i]/lines.length,at:x=>i+slope*(x-mid)});
  }
  return linesFound.sort((a,b)=>b.score-a.score).filter((v,i,a)=>!a.slice(0,i).some(q=>Math.abs(v.p-q.p)<off));
}

// Match the whole lattice, including the title row above sequence 1.
// The quadratic term compensates for perspective along either axis.
function lattice(lines,n,min,max,warp,vertical=false){
  let best=null;
  const strong=lines.slice(0,n*2+10), candidates=lines.slice(0,n*4+10);
  for(const a of strong)for(const b of strong){
    const span=b.p-a.p, step=span/n;
    if(span<min||span>max||Math.abs(a.slope-b.slope)>.26)continue;
    for(let k=-warp;k<=warp;k++){
      let score=0;
      if(!vertical&&strong.some(v=>Math.abs((a.p-v.p)/step-1)<.19&&v.score>a.score*.66))score-=n*.55;
      const grid=[];
      for(let i=0;i<=n;i++){
        const t=i/n, p=a.p+span*(t+k*.005*t*(1-t)), angle=a.slope*(1-t)+b.slope*t;
        let peak=null,high=0;
        for(const line of candidates){
          const dist=Math.abs(line.p-p)/step;
          if(dist>.19||Math.abs(line.slope-angle)>.038)continue;
          const rank=Math.min(line.score,1.45)*(1-3*dist);
          if(rank>high){high=rank;peak=line;}
        }
        if(!peak)break;
        score+=high;
        grid.push(peak);
      }
      if(grid.length===n+1&&grid.slice(1).every((v,i)=>Math.abs((v.p-grid[i].p)/step-1)<(i ? .215 : .35))&&(!best||score>best.score))best={grid,score};
    }
  }
  if(!best)throw Error('표 전체의 가로·세로 선과 순차 수를 확인하세요. 제목과 마지막 줄까지 수평으로 촬영해 주세요.');
  return best.grid;
}
function detect(img,rows,groups,draft=false){
  const {w,h}=img;
  const H=rules(img,false,0,w);
  // A final notes row may be cut off if the last printed times are intact.
  const end=H.filter(a=>a.p>h-w*.02&&a.score>.55).sort((a,b)=>b.score-a.score)[0];
  if(end){
    const prev=H.filter(a=>a.p<end.p-w*.015&&a.p>end.p-w*.055&&a.score>end.score*.82).sort((a,b)=>b.p-a.p)[0];
    if(prev&&end.p+(end.p-prev.p)*.42<h)H.unshift({...end,p:end.p*2-prev.p,at:x=>2*end.at(x)-prev.at(x)});
  }
  const y=lattice(H,rows+1,(rows+1)*Math.max(15,w*.014),h+w*.04,40).slice(1);
  const top=y[0].p,bottom=Math.min(h,y[rows].p);
  const V=rules(img,true,top,bottom);
  let x=lattice(V.filter(l=>l.p>w*.16),groups,w*.53,w*.95,32,true);
  // A wide vehicle/name column can look like a full trip. Check for a
  // complete ruled trip immediately to the right before accepting the fit.
  if(draft){
    const end=x[groups].p,step=(end-x[0].p)/groups;
    const right=V.find(q=>q.score>.8&&Math.abs((q.p-end)/step-1)<.14);
    if(right&&[.36,.67].every(f=>V.some(q=>q.score>.36&&Math.abs((q.p-end)/step-f)<.085))){
      const shifted=x.slice(1).concat(right);
      const trip=(a,b)=>[.36,.67].every(f=>
        V.some(q=>q.score>.33&&Math.abs((q.p-a.p)/(b.p-a.p)-f)<.088));
      const fits=shifted.slice(1).every((b,i)=>trip(shifted[i],b));
      if(!fits||trip(x[0],x[1]))throw Error('탕 번호와 표의 우측 끝을 확인하세요.');
      x=shifted;
    }
  }
  const cols=[];
  for(let i=0;i<groups;i++){
    const a=x[i],b=x[i+1],dist=b.p-a.p;
    cols.push(a);
    for(const ratio of [.36,.67]){
      const line=V.find(v=>v.score>.47&&Math.abs((v.p-a.p)/dist-ratio)<.064&&Math.abs(v.slope-a.slope)<.04);
      const f=ratio===.67 ? .65 : ratio;
      cols.push(line||{at:y=>a.at(y)*(1-f)+b.at(y)*f});
    }
  }
  cols.push(x[groups]);
  // The lower boundary sometimes belongs to another printed sequence.
  // Ignore unfilled rows reserved for notes on weekday sheets.
  const step=y[rows].p-y[rows-1].p;
  const next=H.find(q=>Math.abs(q.p-y[rows].p-step)<step*.13&&Math.abs(q.slope-y[rows].slope)<.018);
  if(next&&next.p<=h+step*.55){
    const extra={x:cols,y:[y[rows],next]};
    let n=0;
    for(let i=0;i<groups*3;i++){
      const rect=box(extra,0,i);
      if(readNumber(img,rect,0)?.score>2&&readNumber(img,rect,1)?.score>2)n++;
    }
    if(n>=4)throw Error('사진에 원장보다 많은 순차가 있습니다. 날짜·노선과 운행 유형을 확인하세요.');
  }
  return {x:cols,y};
}
function box(grid,row,col){
  const a=grid.y[row],b=grid.y[row+1],l=grid.x[col],r=grid.x[col+1];
  const mid=(l.at(a.p)+r.at(a.p))/2, top=a.at(mid);
  return [l.at(top),top,r.at(top)-l.at(top),(b.at(mid)-top)/2,a.slope];
}

// Isolate hours and minutes independently. Paper prints "5 0", "11 4", etc.
// Grey values are normalised per region, including coloured or highlighted cells.
function numberPatch(img,rect,part,variant=0){
  const [x,y0,w,h,tilt]=rect;
  // Correct local line curvature at the page edges.
  let y=y0,light=Infinity;
  for(let d=-round(h*.23);d<=round(h*.23);d++){
    let sum=0;
    for(let i=2;i<w-2;i+=2)sum+=img.g[round(y0+d+(i-w/2)*tilt)*img.w+round(x+i)]??255;
    if(sum<light){light=sum;y=y0+d;}
  }
  const width=round(w*.5),height=round(h),v=[], start=x+part*w/2;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const px=round(start+i),py=round(y+j+(px-x-w/2)*tilt);
    v.push(img.g[py*img.w+px]??255);
  }
  const inner=[];
  const edge=Math.max(2,round(h*[.14,.12,.16,.15,.13][variant])), pad=variant===1?3:variant===2?1:2,
    border=Math.max(pad,round(w*[.041,.07,.026,.052,.06][variant])),
    left=part?pad:border,right=width-(part?border:pad-1);
  for(let j=edge;j<height-edge;j++)for(let i=left;i<right;i++)inner.push(v[j*width+i]);
  inner.sort((a,b)=>a-b);
  const bg=inner[Math.floor(inner.length*.72)],dark=inner[Math.floor(inner.length*.014)];
  if(!(bg-dark>51))return null;
  const ink=v.map(z=>clamp((bg-z)/(bg-dark),0,1));
  let l=width,r=-1,t=height,b=-1;
  for(let i=left;i<right;i++){
    let sum=0;
    for(let j=edge;j<height-edge;j++)sum+=ink[j*width+i];
    if(sum<height*.08)continue;
    if((i<=left+1||i>=right-2)&&sum>(height-edge*2)*.71)continue;
    for(let j=edge;j<height-edge;j++)if(ink[j*width+i]>[.42,.36,.5,.53,.46][variant]){
      l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);b=Math.max(b,j);
    }
  }
  if(b-t<height*.27||r-l<0)return null;
  if(variant!==2){
    const area=(a,z,j)=>ink.slice(j*width+a,j*width+z+1).reduce((sum,n)=>sum+(n>.45?1:0),0);
    while(t<b&&area(l,r,t)>(r-l+1)*.85&&r-l>height*.8)t++;
    while(t<b&&area(l,r,b)>(r-l+1)*.85&&r-l>height*.8)b--;
  }
  return {ink,width,l,r,t,b};
}
function features({ink,width,l,r,t,b}){
  const high=b-t+1,wide=r-l+1;
  const vector=[wide/high];
  for(let j=0;j<10;j++)for(let i=0;i<7;i++){
    const x=clamp(l+(i+.5)*wide/7-.5,l,r),y=clamp(t+(j+.5)*high/10-.5,t,b);
    const a=Math.floor(x),q=Math.floor(y),dx=x-a,dy=y-q;
    const pick=k=>(1-dx)*ink[k]+dx*(ink[k+1]||0);
    vector.push(pick(q*width+a)*(1-dy)+pick((q+1)*width+a)*dy);
  }
  return vector;
}


function split(p){
  if(!p)return [];
  let {l,r,t,b,ink,width}=p;
  const column=x=>{
    let total=0;
    for(let i=t;i<=b;i++)total+=ink[i*width+x];
    return total;
  };
  // Ignore isolated rule fragments separated by a wide margin.
  const h=b-t+1;


  while(l<r&&column(l)<h*.11)l++;
  while(l<r&&column(r)<h*.11)r--;
  const w=r-l+1;
  if(w/h<.76)return [features({...p,l,r})];
  let best=Infinity,mid;
  for(let i=Math.floor(l+.32*w);i<=Math.floor(l+.65*w);i++){
    const d=column(i)/h+.65*Math.abs((i-l+.5)/w-.5);
    if(d<best){mid=i;best=d;}
  }
  if(w/h<.9&&best>.17)return [features({...p,l,r})];
  let a=mid-1,c=mid+1;
  while(a>l&&column(a)<h*.16)a--;
  while(c<r&&column(c)<h*.16)c++;
  return [features({...p,l,r:a}),features({...p,l:c,r})];
}


// Quantised 7x10 glyph classifier (ReLU, scale 256). Input contains only one digit and its aspect ratio.
const hiddenWeights=[[-45,23,7,36,45,17,10,10,24,19,14,11,-7,20,36,27,-3,-29,-40,-19,-7,-11,26,-17,-9,19,17,-19,-44,4,32,74,108,96,27,-10,-13,23,37,50,58,64,28,-10,-71,-33,-11,3,34,38,-16,-73,-78,-54,-41,-7,39,-27,-7,1,-2,-18,-1,-6,-26,-10,32,34,-17,-27,-37],
  [-5,64,66,48,60,28,14,58,115,78,52,55,34,35,54,56,4,-28,-50,-4,74,54,2,-8,-34,-68,-25,102,37,-61,-56,-40,-39,-54,-43,-7,-96,2,66,38,34,-14,3,-84,9,42,19,25,-14,-31,-36,-42,-7,-8,-2,-40,-44,11,-5,24,18,12,-35,-39,7,11,51,28,-28,-54,-42],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [83,72,18,27,11,11,36,56,69,58,46,43,55,82,75,-10,4,-29,15,43,97,65,-72,-90,-93,-25,6,16,-4,-64,-94,-107,-19,7,-25,-21,-80,-110,-70,7,9,-17,0,-79,-39,-51,-49,-17,-44,-19,-59,-14,-29,-29,-6,-42,-22,-37,-16,-40,-29,-35,-51,-46,-2,-12,-25,-2,-35,-52,-25],
  [-188,65,14,36,27,18,41,68,37,66,83,20,1,-10,41,25,55,48,31,35,19,34,14,7,39,96,57,-56,-27,21,9,36,90,69,-39,-41,37,18,13,53,31,-22,-5,6,32,19,25,38,-14,-6,-18,49,53,40,34,-6,8,-30,34,44,9,3,-37,-13,-14,33,38,35,10,-37,-40],
  [41,6,-13,13,-8,-31,-13,-12,-12,23,58,31,-4,-31,8,8,61,77,53,-3,-50,-27,6,43,53,32,0,-42,-23,11,26,56,77,64,-1,-34,35,-36,-32,5,-4,-3,-18,-2,-102,-97,-63,-62,-9,53,12,-28,-39,-42,-40,16,56,13,2,1,-11,-10,13,37,36,10,3,-5,23,18,33],
  [-153,2,1,15,28,25,18,29,11,21,22,4,-8,-16,-12,17,41,58,56,24,-6,36,3,-3,15,54,41,6,54,16,-15,-11,11,27,3,-2,16,-13,3,52,38,-12,-18,-22,-19,23,49,29,-13,-11,-12,-4,18,51,45,11,11,18,-6,-18,30,39,-4,-6,22,0,-13,25,35,-7,-8],
  [44,-72,38,45,57,23,-21,-31,38,39,-8,-4,-1,2,-36,49,34,-11,-50,-67,-55,-39,-10,51,31,-60,-39,63,31,-127,-5,69,38,41,64,4,-97,1,31,7,71,68,-29,-15,-10,27,6,-3,17,-30,51,-27,-16,-67,-79,-29,-34,81,25,-3,-26,-19,33,14,71,8,-7,19,14,35,51],
  [3,-37,19,8,25,-10,-16,7,39,30,-17,3,-14,-23,-35,66,69,26,-8,-42,-43,-28,25,27,12,-20,-25,40,49,-59,1,-1,-26,3,50,23,-104,13,70,39,68,59,1,-96,-39,44,45,37,31,6,-12,-58,-45,-65,-55,-4,9,90,21,-12,-12,-14,33,21,74,7,-19,16,2,2,23],
  [42,-79,-76,-38,-14,5,22,-3,-86,-44,-23,-18,-1,16,-1,1,19,29,20,20,-3,-14,40,16,27,28,15,-42,-7,28,58,65,55,76,60,13,44,52,21,7,32,58,16,63,0,14,35,15,29,56,16,-2,16,34,11,50,65,-43,-22,-10,15,4,40,38,-28,-25,-64,-42,-9,17,26],
  [-18,-27,-11,9,10,-4,-46,-57,-24,-12,-13,-11,22,27,12,-16,-29,-35,-43,21,55,28,-56,9,-2,-37,29,67,-7,-62,5,29,37,30,14,-31,3,-2,-32,-32,-9,16,-17,90,48,-31,-41,-16,22,2,58,54,5,-22,-2,19,44,-17,35,19,-12,23,44,37,-30,0,23,20,23,33,11],
  [35,-48,-17,23,23,33,-8,-42,-61,-20,4,-14,-2,34,10,-38,-29,-35,-26,-18,-3,4,-36,-69,-59,-9,-23,-59,-54,-3,-11,38,63,42,27,-12,36,29,35,29,27,44,1,119,69,42,29,-9,11,-16,50,43,5,9,-26,-7,11,-46,26,29,29,6,43,26,-36,-2,15,14,4,33,27],
  [-61,37,-29,-26,-23,-17,4,67,-22,-34,-19,14,28,34,7,-47,-36,-5,41,65,59,10,-87,-87,-16,43,95,93,41,-59,-84,-1,89,80,29,-33,-29,-94,-38,32,45,58,19,-17,-88,-49,6,37,81,115,-10,-85,-43,22,34,101,155,-17,-94,-96,-34,10,77,90,16,-64,-56,-3,6,7,8],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [29,62,47,29,31,21,39,62,-18,-14,-2,39,20,3,46,-45,-42,-38,-46,-26,-31,-49,42,21,22,6,5,-15,-57,26,46,49,16,34,7,-16,-22,22,43,18,9,3,-24,-56,-80,-27,-5,3,17,15,-23,-68,-50,-21,-4,15,-16,10,-5,22,30,-8,-18,-51,-11,19,57,23,-28,-51,-66],
  [103,8,-33,-47,-50,-30,8,-2,-38,-41,-43,-50,15,66,31,-32,-43,-74,-70,55,102,33,40,80,46,-11,41,43,-18,6,64,94,17,0,-18,-38,105,122,67,-16,-61,-66,-66,137,179,77,-29,-65,-57,-71,86,143,89,-61,-94,-47,-44,62,91,38,-92,-72,-44,-18,36,71,19,-55,-54,-25,0],
  [82,5,-13,-30,-26,44,58,-9,-109,-66,-16,27,50,17,-17,-106,-35,11,63,35,-71,-72,19,27,31,54,-15,-144,-73,115,63,18,1,-15,-24,-22,108,18,-27,-11,-55,-41,-19,46,38,-33,-56,-22,13,24,-6,71,30,13,74,78,19,-37,-2,-3,-16,31,26,-5,-17,8,-11,-29,48,65,-13],
  [36,-29,14,20,5,9,-36,-56,-22,-11,7,4,20,5,-27,-5,-16,13,31,-1,11,36,-26,-23,-30,-14,-20,44,28,34,-30,-60,-41,-56,0,37,38,-30,-21,9,-23,-9,31,32,45,10,-9,-21,0,-20,28,26,4,17,14,-12,-7,11,38,15,15,48,26,24,-8,16,45,41,63,62,27],
  [24,7,2,0,-2,-1,3,3,5,1,-2,-4,0,7,5,5,1,-2,-2,3,10,9,4,3,1,-4,-1,7,10,2,2,0,-7,-3,5,9,1,0,-3,-7,-3,4,9,-2,-2,-3,-6,-3,1,10,-2,-1,-1,-5,-4,3,11,0,-1,-2,-4,-5,0,9,4,0,-2,-4,-3,1,11],
  [-4,-61,-17,6,45,77,25,-18,-78,-87,-42,-4,47,55,2,-39,-77,-39,-71,-18,63,31,29,54,28,-77,-34,79,55,31,52,20,-102,-53,81,90,23,78,60,-8,23,57,60,30,81,94,44,39,22,-21,-21,8,30,18,24,-13,-69,-38,-12,29,33,42,2,-57,-68,3,59,43,30,23,-32],
  [-3,0,-2,0,1,-1,0,0,0,-7,-3,1,-1,0,1,1,0,0,0,0,0,-2,0,0,0,0,-1,0,-1,0,0,0,0,-1,1,-2,0,0,0,2,2,-1,0,0,0,-1,1,0,0,0,-1,-1,-1,0,0,0,0,-1,-1,0,-2,-1,0,0,0,-1,-1,-3,0,-1,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [-28,17,-19,-5,-8,-5,7,14,0,-13,-3,11,-10,-7,6,35,9,13,35,40,53,46,52,-8,-9,20,17,8,43,103,24,-64,-58,-38,-8,61,42,31,20,24,-17,-9,69,-50,-16,-6,5,18,11,59,-47,-42,-31,17,41,20,41,-39,-22,-14,16,28,-9,3,-48,0,-1,2,11,-10,-35],
  [3,-9,14,21,23,-12,-52,-40,20,1,-8,15,1,-38,-18,41,-4,1,-26,-18,1,-15,18,67,50,-23,11,106,40,-31,30,33,27,26,52,34,-31,1,4,15,21,48,33,-35,-75,-68,-37,-10,48,56,10,-72,-74,-41,-11,32,29,18,-24,-32,-11,14,17,-7,-13,-8,22,23,25,7,-17],
  [39,21,10,12,21,58,94,70,-77,-16,41,62,35,-7,4,-82,20,45,41,-22,-112,-94,36,26,26,34,-30,-136,-88,81,44,47,15,16,-24,-49,31,-11,-6,-33,-41,-27,-19,-33,-52,-59,-82,-57,19,51,-7,-6,-44,-61,-10,52,22,35,38,31,9,22,41,2,34,32,13,-8,24,28,-25],
  [25,-8,-30,-29,-29,-30,-44,-10,5,-2,-16,-44,-7,16,17,18,-24,-15,-7,42,79,48,-67,-27,28,13,51,74,17,-91,-8,72,84,57,10,-29,7,18,-17,-29,3,24,-10,106,64,33,29,14,22,26,51,46,66,62,3,12,75,-29,-12,-13,-8,-26,9,42,-11,-30,-34,-18,-42,-27,20],
  [-1,24,43,30,32,12,9,15,55,29,11,18,-1,-5,-9,26,21,6,3,-17,-9,3,-9,-11,-22,-15,-13,27,19,-14,-29,-50,-49,-33,-2,12,-46,-18,18,19,23,5,6,-63,-15,12,8,16,1,-17,-14,-27,-30,-33,-13,-14,-17,42,15,-5,-4,7,9,2,30,16,19,26,16,8,1],
  [-106,-59,-20,22,33,12,17,49,22,51,56,10,-11,-31,12,78,81,71,31,11,6,8,38,114,86,46,43,48,16,-51,50,82,73,78,21,-12,-22,14,6,22,48,28,20,-7,-9,-5,34,22,5,7,6,-7,-2,24,3,-3,-6,-8,0,-15,8,24,-5,-4,-16,0,-15,4,10,-14,-1],
  [-2,-1,25,7,-10,5,-26,-33,32,18,2,-10,9,2,-28,21,13,20,35,13,45,71,-47,-8,-26,-26,-8,66,83,-3,-59,-93,-69,-76,-16,28,20,-51,-47,-13,-26,-30,18,16,68,17,-14,-8,-16,-28,34,67,45,19,22,-17,-18,49,46,-1,-15,34,0,21,32,27,18,36,63,45,33],
  [56,-51,3,37,50,32,8,-46,-5,21,10,14,-10,-21,-36,46,51,22,-8,-46,-57,-36,87,53,9,-2,-37,-48,13,66,53,10,-12,11,48,48,3,31,53,44,38,48,39,-47,-54,-9,-1,-11,21,29,-10,-48,-64,-61,-41,9,-1,34,22,8,7,21,39,12,13,27,10,6,39,40,16],
  [52,2,-17,6,4,32,18,-55,-22,-2,37,41,24,-8,-13,12,14,28,28,14,1,9,86,73,31,10,-22,-46,13,148,67,-57,-78,-66,-24,54,112,8,-44,-16,-66,-44,53,-7,-18,-81,-78,-36,-14,43,-45,-7,-48,-16,47,29,0,-61,-11,-5,-6,47,-7,-28,-74,9,31,5,71,39,-23],
  [49,30,55,48,32,16,-53,-85,30,21,-15,-12,-9,-9,-11,-22,-49,-68,-33,-31,17,50,-66,-133,-111,-29,-19,26,28,-62,-122,-62,0,12,7,-12,-93,-91,23,66,53,-5,-44,-58,-11,29,21,11,-44,-55,10,20,14,18,13,-40,-36,61,42,60,74,42,4,-27,62,32,49,68,12,-7,-10],
  [73,-72,-21,11,15,26,23,-36,-52,-27,-31,-51,-13,42,-22,18,16,-23,-58,-37,39,65,67,36,-68,-90,-62,-4,56,76,41,-45,-94,-39,30,38,78,60,13,-9,14,-1,17,61,80,44,3,-23,-41,-53,50,65,18,-29,-45,-42,-67,59,84,55,11,10,-16,-35,1,50,30,19,18,8,0],
  [31,-68,-36,35,53,14,-8,-18,-85,-12,-20,-32,-37,29,43,-3,10,-46,-99,-74,-36,-28,60,-53,-76,-39,-52,-113,-87,39,73,105,97,120,94,9,14,136,141,100,136,167,62,35,-43,42,83,40,63,54,-25,-100,-99,-46,-81,3,52,-58,-9,10,18,-74,23,-8,-23,14,28,20,-46,-18,-15],
  [57,32,-10,-27,-31,-4,29,11,-4,-8,8,44,31,-10,-3,-7,26,43,54,40,-18,-25,48,55,59,39,19,-38,-1,72,49,-16,-26,-9,-23,-9,34,-16,-38,-22,-47,-46,-19,-71,-57,-56,-50,-10,-5,48,-55,-20,-3,-6,49,45,25,-22,-35,-32,-24,15,-16,-19,5,-8,-32,-27,21,3,-24],
  [1,67,34,18,13,10,31,61,23,17,14,10,9,19,48,-22,-21,-30,-31,1,17,11,-11,-18,-19,-6,12,7,-6,-17,-29,-26,-5,9,-7,-7,-25,-28,-15,0,1,-19,-10,-24,-18,-2,13,19,-8,-10,-33,-26,6,23,16,-11,-16,-37,-25,15,23,-8,-30,-24,-44,-16,26,21,-20,-37,-35],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [28,42,27,-24,-24,-35,-24,30,86,38,-17,-15,-6,-8,-15,34,26,3,16,15,28,16,-98,-59,-7,-6,47,100,40,-116,-66,-19,8,12,11,-29,-88,-42,-6,-18,19,20,-31,-45,21,48,47,52,23,16,20,25,51,28,20,28,63,61,-7,-39,-25,-14,28,51,79,-18,-53,6,-23,-21,19],
  [-11,68,67,22,17,24,34,61,88,88,74,88,83,24,39,26,67,59,37,30,26,26,4,103,91,9,-1,75,51,-65,-13,-4,-1,-51,-64,-48,-55,-46,-31,-12,-42,-89,-69,-91,-43,-40,-23,-14,-31,-28,-28,-19,26,-7,25,1,-45,53,0,10,-21,19,-33,-39,45,14,17,-1,9,-23,-9],
  [7,-21,33,37,47,16,-27,-16,50,27,-6,-36,-13,30,3,34,-16,-40,-51,-26,53,45,-46,-42,-57,-54,-11,88,35,-81,-58,-2,9,4,26,16,-51,3,38,14,52,48,19,49,76,75,44,17,-3,-50,59,42,26,7,-39,-56,-45,42,50,26,12,-12,4,12,18,17,28,44,-1,4,29],
  [-85,30,15,7,0,-7,-2,17,13,7,11,8,2,-8,4,-8,-1,12,24,27,8,11,-12,-14,2,33,32,4,8,4,-1,7,30,21,-12,-13,2,-1,13,31,17,-12,-10,-17,-13,5,20,18,-1,-2,-16,-14,6,23,24,12,13,-2,-8,0,13,11,-1,3,15,2,-2,2,-2,-11,-6],
  [21,6,32,49,39,56,8,-36,-33,-4,20,8,40,49,33,-49,-76,-59,-30,1,51,58,0,-30,-50,-8,-8,10,-3,72,-12,-33,-12,-42,-5,40,78,14,13,21,-18,-16,38,89,104,34,6,-10,-13,-53,24,57,13,30,17,-36,-60,-34,52,67,49,47,9,-17,-63,37,100,56,51,47,-10],
  [15,-18,-24,-5,-3,20,-6,-56,-55,-20,9,24,56,35,4,-47,-13,8,11,15,-14,-41,-47,-8,21,9,10,-25,-59,-42,10,63,94,85,31,-65,26,-22,-44,-12,12,28,-48,86,-2,-53,-52,-24,34,28,49,44,1,-45,-8,46,49,-13,18,9,-21,24,70,40,4,5,3,8,44,66,31],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [67,-59,23,55,53,28,-29,-71,-7,25,27,-5,1,-24,-40,48,39,30,-12,-57,-50,-15,31,75,34,-27,-45,23,32,2,9,29,19,-1,27,26,34,-20,-24,-14,-3,21,26,35,-26,-51,-39,-54,5,8,45,-11,-36,-38,-50,-11,-3,36,38,24,4,30,30,27,6,29,54,42,69,73,63],
  [34,-55,-34,-37,-8,-6,30,67,10,-4,-18,16,8,-9,2,91,66,59,22,17,-8,-27,86,105,91,4,23,59,55,-42,60,55,-12,12,34,29,-61,36,25,-13,22,37,28,-85,-89,-11,26,25,29,51,-24,-78,-15,-8,-11,27,16,23,-57,-43,-36,-15,-13,-22,12,-30,-73,-60,-21,-27,-8]];
const hiddenBias=[60,152,-21,-38,366,-20,96,5,-74,63,-72,-4,-68,202,-4,29,-132,-32,92,36,-131,12,-48,147,-9,-10,20,216,-173,154,-32,41,110,-134,-123,123,0,-49,232,116,65,58,-42,-6,-42,-34,-32,12];
const outWeights=[[-159,-39,0,0,-2,-9,28,-12,-137,-174,-52,91,-5,-136,0,-66,42,134,128,-10,138,0,0,57,20,34,-56,-24,-84,135,-17,215,-14,92,-264,57,-11,0,-148,71,-50,3,184,34,0,0,89,-100],
  [1,-10,0,0,180,228,68,192,-114,-1,1,-61,-158,245,0,-128,73,-119,-67,43,-212,-2,0,104,23,-199,42,18,185,45,-34,60,-106,55,-213,86,-11,0,111,72,-68,81,-175,-76,0,0,-48,91],
  [-143,69,0,0,39,-91,-102,22,129,117,-137,-48,-25,-195,0,-88,-37,-30,51,4,30,0,0,-97,-121,34,-86,111,-70,154,-2,-126,195,94,-182,-75,-36,0,127,69,134,-42,19,-82,0,0,27,-46],
  [110,22,0,0,92,-83,65,-62,63,73,-55,85,80,138,0,20,-376,-104,63,-9,-136,0,0,-25,74,-22,32,66,-118,31,0,-136,94,-197,128,-95,-74,0,120,-82,71,24,-8,84,0,0,36,-127],
  [-97,-93,0,0,-122,-144,-117,-49,-57,-53,133,88,69,188,0,-64,69,112,-10,-9,82,0,0,-5,-80,-82,189,-103,-65,12,-123,-50,99,-63,-73,12,-5,0,128,-101,-7,-6,-2,88,0,0,-135,7],
  [43,-80,0,0,-67,-66,176,-21,63,89,28,-80,-98,5,0,116,-191,115,-85,-9,-137,0,0,-10,111,192,-146,23,-4,-116,118,77,-96,-171,21,176,-16,0,-22,143,-190,-30,-182,75,0,0,57,139],
  [51,-257,0,0,-70,73,43,-14,-69,-121,143,-14,162,-178,0,10,63,137,-61,-3,5,2,0,-25,-136,145,-42,-78,-15,-129,68,52,-38,124,243,-17,1,0,-214,-262,-65,11,68,84,0,0,-1,-99],
  [52,180,0,0,199,116,-72,-40,-103,-79,-178,-32,-47,-22,0,137,172,31,-90,-13,-6,0,0,-19,-29,40,-15,44,-94,-43,-189,-39,87,-130,-27,-8,158,0,52,117,24,20,53,-66,0,0,-203,-135],
  [56,-3,0,0,-249,-30,26,-103,200,45,43,96,38,-60,0,-24,134,-184,-66,2,46,0,0,-132,85,-107,108,-33,161,-58,11,-140,-227,44,85,-121,-1,0,-13,-6,113,-45,-27,48,0,0,113,108],
  [46,124,0,0,-92,-81,-119,2,4,105,7,-117,-44,-98,0,71,-177,-129,-8,-3,201,0,0,153,79,-95,-124,70,29,-49,128,58,-17,69,159,-20,-12,0,-72,-81,13,-14,29,-201,0,0,-29,127]];
const outBias=[-72,126,-19,41,18,39,-10,117,-170,-85];

function layer(input,weights,bias){
  return weights.map((row,i)=>{
    let sum=bias[i];
    for(let j=0;j<row.length;j++)sum+=row[j]*input[j];
    return sum/256;
  });
}
function recognize(input){
  input[0]*=4;
  const hidden=layer(input,hiddenWeights,hiddenBias).map(n=>Math.max(0,n));
  const logits=layer(hidden,outWeights,outBias);
  const peak=Math.max(...logits);
  return {digit:logits.indexOf(peak),confidence:1/logits.reduce((s,v)=>s+Math.exp(v-peak),0)};
}
// A sans-serif 1 with a wide foot can resemble a 3 to the condensed
// print classifier. Require a straight central stem and a full baseline.
function draftDigit(input){
  const ink=(x,y)=>input[1+y*7+x]>.5;
  const mid=[2,3,4,5,6,7];
  if([2,3,4].some(x=>mid.every(y=>ink(x,y)))&&
     mid.every(y=>!ink(0,y)&&(!ink(6,y)||(!ink(1,y)&&!ink(2,y))))&&
     [8,9].every(y=>[1,2,3,4,5].every(x=>ink(x,y))))
    return {digit:1,confidence:.91};
  return recognize(input);
}
function readNumber(img,rect,part,classify=recognize){
  const votes=new Map();
  for(let i=0;i<5;i++){
    const digits=split(numberPatch(img,rect,part,i)).map(classify);
    if(!digits.length||digits.length>1&&!digits[0].digit)continue;
    const value=Number(digits.map(v=>v.digit).join(''));
    if(value>(part?59:23))continue;
    const confidence=digits.reduce((s,d)=>s*d.confidence,1);
    votes.set(value,(votes.get(value)||0)+Math.pow(confidence,1.25));
  }
  const sorted=Array.from(votes).sort((a,b)=>b[1]-a[1]);
  return sorted.length?{value:sorted[0][0],score:sorted[0][1]}:null;
}
const pad=v=>String(v).padStart(2,'0');
const valid=value=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
function minutes(value){
  if(!valid(value))return NaN;
  const m=Number(value.slice(0,2))*60+Number(value.slice(3));
  return m<210?m+1440:m;
}
// Paper uses a 12-hour clock. Only the half-day may come from a reference.
// Neither the printed hour nor the minutes are filled from the database.
function clock(hour,minute,reference,previous){
  if(!Number.isInteger(hour)||hour<0||hour>23||!Number.isInteger(minute)||minute<0||minute>59)return '';
  const choices=hour>0&&hour<=12?[hour%12,hour%12+12]:[hour];
  const times=choices.map(h=>pad(h)+':'+pad(minute));
  if(valid(reference))times.sort((a,b)=>Math.abs(minutes(a)-minutes(reference))-Math.abs(minutes(b)-minutes(reference)));
  else times.sort((a,b)=>minutes(a)-minutes(b));
  return valid(reference)?times[0]:times.find(t=>minutes(t)>previous)||'';
}
function phases(t){
  const start=['발차','startTime',t.startPlace],end=['도착','endTime',t.endPlace];
  if(t.serviceEndType==='RETURN_ONLY')return [null,start,end];
  if(/^UPBOUND_(ONLY|LAST)$/.test(t.serviceEndType))return [start,end,null];
  return [start,t.controlTime&&!t.turnTime?['기준','controlTime',t.controlPoint]:['회차','turnTime',t.turnPlace],end];
}
function layout(trips){
  if(!trips?.length)throw Error('탕별 운행 구성이 없습니다.');
  const seen=new Set(),sequence=new Set(),cells=[];
  let groups=0,rows=0;
  for(const t of trips.slice().sort((a,b)=>a.sequence-b.sequence||a.trip-b.trip)){
    const s=Number(t.sequence),n=Number(t.trip);
    if(!Number.isInteger(s)||!Number.isInteger(n)||s<1||s>60||n<1||n>12||seen.has(s+'-'+n))
      throw Error('순차·탕 번호가 잘못되었거나 중복되었습니다.');
    seen.add(s+'-'+n);sequence.add(s);
    groups=Math.max(groups,n);rows=Math.max(rows,s);
    phases(t).forEach((phase,j)=>{
      if(!phase)return;
      const [label,field,place]=phase;
      cells.push({s,n,col:(n-1)*3+j,label,field,place:place||'',before:t[field]||''});
    });
  }
  if(sequence.size!==rows)throw Error('원장에 빠진 순차가 있습니다.');
  return {rows,groups,cells};
}
function scan(img,trips){
  const {rows,groups,cells}=layout(trips);
  const grid=detect(img,rows,groups);
  const occupied=new Set(cells.map(c=>c.s+'|'+c.col));
  for(let s=1;s<=rows;s++)for(let col=0;col<3*groups;col++){
    if(occupied.has(s+'|'+col))continue;
    const rect=box(grid,s-1,col);
    if(readNumber(img,rect,0)?.score>3&&readNumber(img,rect,1)?.score>3)
      throw Error(s+'순차 '+(Math.floor(col/3)+1)+'탕에 원장 구성과 다른 인쇄 시각이 있습니다. 운행 유형을 확인하세요.');
  }
  let previous=209,sequence=0,found=0;
  for(const c of cells){
    if(c.s!==sequence){previous=209;sequence=c.s;}
    const rect=box(grid,c.s-1,c.col);
    c.rect=rect;
    const h=readNumber(img,rect,0),m=readNumber(img,rect,1);
    c.value=h&&m?clock(h.value,m.value,c.before,previous):'';
    c.weak=!c.value||h.score<3.45||m.score<3.45||!valid(c.before);
    if(c.value){found++;previous=minutes(c.value);}
    c.original=c.value;
  }
  if(found<cells.length*.7)throw Error('표의 방향·노선·순차 수를 확인하세요. 표 테두리와 숫자가 선명해야 합니다.');
  return {rows,groups,cells};
}
function validate(cells){
  let prev=209,s=0;
  const changes=[];
  for(const c of cells){
    if(c.s!==s){prev=209;s=c.s;}
    const m=minutes(c.value),name=c.s+'순차 '+c.n+'탕 '+c.label;
    if(!Number.isFinite(m))return {error:name+' 시각을 확인하세요.',cell:c};
    if(m<=prev)return {error:name+' 시각이 앞 시각보다 늦어야 합니다.',cell:c};
    prev=m;
    if(c.before===c.value)continue;
    if(c.field==='controlTime')return {error:name+' 시각 변경은 별도 기준지 검토가 필요합니다.',cell:c};
    changes.push({sequence:c.s,trip:c.n,phase:c.label,before:c.before,after:c.value});
  }
  return {changes};
}
function same(trips,cells,key='value'){
  const actual=layout(trips).cells;
  return actual.length===cells.length&&actual.every((v,i)=>{
    const c=cells[i];
    return v.s===c.s&&v.n===c.n&&v.field===c.field&&v.place===c.place&&v.before===c[key];
  });
}
// Trace each printed horizontal rule outwards from its reliable centre.
// The edges of a bent sheet can be displaced by more than half a time cell.
function traceRow(image,grid,row,cols){
  const rects=Array.from({length:cols},(_,col)=>box(grid,row,col));
  const mid=Math.floor(cols/2),deltas=[];
  for(const dir of [1,-1]){
    let previous=0;
    for(let col=mid;col>=0&&col<cols;col+=dir){
      const [x,y,w,h,slope]=rects[col],cx=x+w/2,span=Math.round(w*.68);
      const radius=Math.max(2,Math.round(h*.20));
      let best=Infinity,delta=previous;
      for(let d=previous-radius;d<=previous+radius;d++){
        if(Math.abs(d)>h*.95)continue;
        let sum=0;
        for(let dx=-span;dx<=span;dx+=2){
          const k=Math.round(y+d+dx*slope)*image.w+Math.round(cx+dx);
          sum+=image.g[k]??255;
        }
        const score=sum/(span+1)+Math.abs(d-previous)*2;
        if(score<best){best=score;delta=d;}
      }
      deltas[col]=previous=delta;
    }
  }
  return rects.map(([x,y,w,h,slope],i)=>{
    const left=Math.max(i-1,0),right=Math.min(i+1,cols-1);
    const tangent=slope+(deltas[right]-deltas[left])/(rects[right][0]-rects[left][0]);
    return [x,y+deltas[i],w,h,tangent];
  });
}

// Driver drafts may precede the official timetable. Expose raw printed cells
// without assuming that every row has the same trips or a reference clock.
function printedCells(image, rows, groups) {
  if (!Number.isInteger(rows) || rows < 1 || rows > 60 ||
      !Number.isInteger(groups) || groups < 1 || groups > 12)
    throw Error('시간표 순차 수와 최대 탕 번호를 확인하세요.');
  const grid = detect(image, rows, groups, true);
  return Array.from({length:rows}, (_,row) => traceRow(image,grid,row,groups*3).map(rect=>{
    const hour = readNumber(image,rect,0,draftDigit), minute = readNumber(image,rect,1,draftDigit);
    const votes=Math.min(hour?.score||0,minute?.score||0);
    return {hour:hour?.value, minute:minute?.value,
      uncertain:votes<3.7,weak:votes<4.15};
  }));
}
const api={scan,layout,validate,same,clock,minutes,printedCells};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.BusTimePhoto=api;
})(globalThis);
