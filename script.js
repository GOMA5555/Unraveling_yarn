const cv=document.getElementById('c'),g=cv.getContext('2d');
const $=id=>document.getElementById(id);
const COLORS=['#d9485f','#e5a321','#2f86a6','#6a9a45','#8a5bb5','#e57a9f','#8c6246','#3f4fa8'];
const TOTAL=30;
let level=1,unlocked=1,yarns=[],W=0,H=0,drag=null,crosses=[],solved=false;
// unlocked: 遊べる最後のステージ(TOTAL+1なら全クリア)
try{unlocked=Math.min(TOTAL+1,Math.max(1,parseInt(localStorage.getItem('keito-level'))||1))}catch(e){}
level=Math.min(unlocked,TOTAL);
// ステージ番号から決まる乱数(同じステージは同じ絡まり方)
function seeded(a){return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}}
function showStages(){
  drag=null;
  const box=$('stages');box.textContent='';
  for(let i=1;i<=TOTAL;i++){
    const b=document.createElement('button');
    b.textContent=i;b.disabled=i>unlocked;
    if(i<unlocked){b.className='cleared';b.setAttribute('aria-label',`ステージ${i} クリア済み`)}
    b.onclick=()=>{level=i;box.hidden=true;cv.style.visibility='';$('list').hidden=false;$('again').hidden=false;make()};
    box.appendChild(b);
  }
  // 進み具合のリセット(2回押しで実行)
  const r=document.createElement('button');
  r.className='reset';r.textContent='ステージをリセット';
  r.onclick=()=>{
    if(!r.dataset.sure){r.dataset.sure='1';r.textContent='もう一度押すと、クリア記録が消えます';return}
    unlocked=level=1;
    try{localStorage.setItem('keito-level',1)}catch(e){}
    make();showStages();
  };
  r.onblur=()=>{delete r.dataset.sure;r.textContent='ステージをリセット'};
  box.appendChild(r);
  box.hidden=false;cv.style.visibility='hidden';$('list').hidden=true;$('done').hidden=true;$('again').hidden=true;
  $('info').textContent=`クリア ${unlocked-1}/${TOTAL}`;
}

function make(){
  const rnd=seeded(level*7919);
  const n=Math.min(3+Math.floor((level-1)/8),6);
  const k=Math.min(6+Math.floor((level-1)/6),9);
  let tries=0;
  do{
    yarns=Array.from({length:n},(_,i)=>({color:COLORS[i],pts:Array.from({length:k},()=>({x:.07+rnd()*.86,y:.07+rnd()*.8}))}));
    // 序盤は一部の玉だけを散らして易しくする
    const mix=Math.min(.65+level*.05,1);
    yarns.forEach((s,i)=>s.pts.forEach((p,j)=>{
      if(rnd()>mix){p.x=.08+j*.84/(k-1);p.y=.1+(i+.5)*.76/n}
    }));
    check();
  }while(crosses.length<Math.min(8+level*3,30)&&++tries<30);
  solved=false;drag=null;$('done').hidden=true;
  update();draw();
}
const px=p=>({x:p.x*W,y:p.y*H});
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
// なめらかな糸の形を細かい線分にする(見た目と交差判定で共通)
function shape(s){
  const p=s.pts.map(px),out=[p[0]];
  let from=mid(p[0],p[1]);out.push(from);
  for(let i=1;i<p.length-1;i++){
    const to=mid(p[i],p[i+1]);
    for(let t=1;t<=6;t++){
      const u=t/6,v=1-u;
      out.push({x:v*v*from.x+2*v*u*p[i].x+u*u*to.x,y:v*v*from.y+2*v*u*p[i].y+u*u*to.y});
    }
    from=to;
  }
  out.push(p[p.length-1]);
  return out;
}
function hit(a,b,c,d){
  const den=(b.x-a.x)*(d.y-c.y)-(b.y-a.y)*(d.x-c.x);
  if(!den)return null;
  const t=((c.x-a.x)*(d.y-c.y)-(c.y-a.y)*(d.x-c.x))/den;
  const u=((c.x-a.x)*(b.y-a.y)-(c.y-a.y)*(b.x-a.x))/den;
  return t>=0&&t<1&&u>=0&&u<1?{x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)}:null;
}
function check(){
  if(!W)return;
  const seg=[];
  yarns.forEach((s,n)=>{const q=shape(s);for(let i=1;i<q.length;i++)seg.push([q[i-1],q[i],n,i])});
  crosses=[];
  for(let i=0;i<seg.length;i++)for(let j=i+1;j<seg.length;j++){
    const A=seg[i],B=seg[j];
    if(A[2]===B[2]&&Math.abs(A[3]-B[3])<3)continue;
    const h=hit(A[0],A[1],B[0],B[1]);
    if(h&&!crosses.some(c=>Math.hypot(c.x-h.x,c.y-h.y)<4))crosses.push(h);
  }
}
function update(){$('info').textContent=`ステージ${level}・絡まり ${crosses.length}か所`}
function line(q,color,w){
  g.beginPath();q.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));
  g.strokeStyle=color;g.lineWidth=w;g.stroke();
}
function dot(p,r,color){g.beginPath();g.arc(p.x,p.y,r,0,7);g.fillStyle=color;g.fill()}
function draw(){
  g.clearRect(0,0,W,H);g.lineCap=g.lineJoin='round';
  // つかんでいる毛糸は手前に描き、ほかは薄くする
  const held=drag&&yarns.find(s=>s.pts.includes(drag.p));
  [...yarns].sort((a,b)=>(a===held)-(b===held)).forEach(s=>{
    g.globalAlpha=held&&s!==held?.3:1;
    const q=shape(s);
    line(q,'rgba(0,0,0,.18)',11);
    line(q,s.color,8);
    // 撚り目
    g.setLineDash([2,7]);line(q,'rgba(255,255,255,.55)',4);g.setLineDash([]);
    s.pts.forEach((p,j)=>{
      const end=j===0||j===s.pts.length-1;
      dot(px(p),end?10:8,s.color);dot(px(p),end?4:3,'#fff');
    });
  });
  g.globalAlpha=1;
  if(drag){
    // つかんでいる玉を大きな輪で示す
    const p=px(drag.p),ink=getComputedStyle(document.body).color;
    dot(p,15,held.color);dot(p,5,'#fff');
    g.beginPath();g.arc(p.x,p.y,27,0,7);g.strokeStyle=ink;g.lineWidth=3;g.stroke();
  }
  if(!solved)crosses.forEach(c=>{
    g.beginPath();g.arc(c.x,c.y,6,0,7);g.strokeStyle=getComputedStyle(document.body).color;g.lineWidth=2;g.stroke();
  });
}
// クリア時の言葉(自由に追加できます)
const MESSAGES=['するっと、ほどけました','きれいに、ほどけました','おみごと!すっきりです','ふう、ひと息つけますね','根気の勝利です','指先が冴えています','毛糸もほっとしています','さあ、何を編みましょうか','猫もびっくりの手さばき','こんがらがりが消えました','ていねいな仕事ですね','気持ちまで軽くなりました'];
let lastMessage=0;
function praise(){
  // 同じ言葉が続かないように選ぶ
  lastMessage=(lastMessage+1+Math.floor(Math.random()*(MESSAGES.length-1)))%MESSAGES.length;
  document.querySelector('#done p').textContent=MESSAGES[lastMessage];
}
// 編み針が触れ合う「カチッ」という音(音声ファイル不要)
let audio=null,muted=false,lastClick=0;
function wakeAudio(){
  try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}
}
function needle(){
  if(muted||!audio||performance.now()-lastClick<120)return;
  lastClick=performance.now();
  [0,.07].forEach((delay,i)=>{
    [2300,3700,5200].forEach((f,j)=>{
      const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+delay;
      o.frequency.value=f*(i?1.12:1);
      v.gain.setValueAtTime(.12/(j+1),t);
      v.gain.exponentialRampToValueAtTime(.001,t+.06);
      o.connect(v).connect(audio.destination);
      o.start(t);o.stop(t+.07);
    });
  });
}
$('sound').onclick=()=>{
  muted=!muted;
  $('sound').textContent=muted?'音:オフ':'音:オン';
};
const pos=e=>{const r=cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
cv.onpointerdown=e=>{
  if(solved||drag)return;
  wakeAudio();
  const m=pos(e);let best=32;
  yarns.forEach(s=>s.pts.forEach(p=>{
    const d=Math.hypot(p.x*W-m.x,p.y*H-m.y);
    if(d<best){best=d;drag={p,id:e.pointerId}}
  }));
  if(drag){cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';draw()}
};
cv.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const m=pos(e);
  drag.p.x=Math.min(.97,Math.max(.03,m.x/W));
  drag.p.y=Math.min(.97,Math.max(.03,m.y/H));
  const before=crosses.length;
  check();update();draw();
  if(crosses.length<before)needle();
};
cv.onpointerup=cv.onpointercancel=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  drag=null;cv.style.cursor='';draw();
  if(!crosses.length){solved=true;
    unlocked=Math.max(unlocked,level+1);
    try{localStorage.setItem('keito-level',unlocked)}catch(e){}
    praise();
    $('next').textContent=level<TOTAL?'次のステージへ':'ステージ一覧へ';$('done').hidden=false;draw()}
};
$('next').onclick=()=>{
  if(level<TOTAL){level++;make()}else showStages();
};
$('list').onclick=showStages;
$('again').onclick=make;
new ResizeObserver(()=>{
  const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;
  W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0);
  if(!yarns.length){make();showStages()}else{check();if($('stages').hidden)update();draw()}
}).observe(cv);
