(() => {
const get=id=>document.getElementById(id);
const canvas=get('cloud'), g=canvas.getContext('2d');
const modes=['before','estimate','truth'];
const buttons=document.querySelectorAll('[data-mode]');
let yaw=0,pitch=-.22,zoom=1,mode='before',timer,clouds,center,scale,frame;
function decode(encoded){
  const raw=atob(encoded);
  if(!raw.length || raw.length%6 || raw.length>600000) throw Error();
  const bytes=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
  return Array.from({length:raw.length/6},(_,i)=>[0,2,4].map(k=>bytes.getInt16(6*i+k,true)/1000));
}
function transform(P,T){
  if(T.length!==4 || !T.every(row=>row.length===4 && row.every(Number.isFinite))) throw Error();
  return P.map(([x,y,z])=>T.slice(0,3).map(([a,b,c,t])=>a*x+b*y+c*z+t));
}
function setup(data){
  const before=decode(data.source),target=decode(data.target);
  const estimate=transform(before,data.estimate),truth=transform(before,data.truth);
  if(!Number.isFinite(data.re)||!Number.isFinite(data.te)) throw Error();
  const all=before.concat(estimate,truth,target);
  center=[0,1,2].map(k=>all.reduce((a,p)=>a+p[k],0)/all.length);
  scale=365/Math.max(all.map(([x,y,z])=>Math.hypot(x-center[0],y-center[1],z-center[2])).sort((a,b)=>a-b)[Math.floor(all.length*.98)],.01);
  clouds={before,target,estimate,truth};
  get('case').textContent=data.title+' · '+before.length.toLocaleString('en-US')+' source / '+target.length.toLocaleString('en-US')+' target points shown.';
  get('error').textContent='After: RE '+data.re.toFixed(3)+'° · TE '+(100*data.te).toFixed(3)+' cm';
  get('issue').textContent='';
  get('viewer').classList.add('loaded');
  stop();reset();select('before');
}
function draw(){
  if(!clouds)return;
  g.clearRect(0,0,1440,780);
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch),k=scale*zoom;
  g.globalCompositeOperation='lighter';
  for(const key of ['target',mode]){
    g.fillStyle=key==='target'?'rgba(255,123,43,.61)':'rgba(44,178,255,.63)';
    for(const p of clouds[key]){
      const x=p[0]-center[0],y=p[1]-center[1],z=p[2]-center[2];
      g.fillRect(720+k*(c*x+s*z),390+k*(a*y+b*(c*z-s*x)),3.7,3.7);
    }
  }
}
function render(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
function select(key){
  mode=key;
  buttons.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.mode===key)));
  render();
}
function stop(){clearInterval(timer);timer=null;get('play').textContent='▶ Play'}
buttons.forEach(btn=>btn.onclick=()=>{stop();select(btn.dataset.mode)});
get('play').onclick=()=>{
  if(timer)return stop();
  const next=()=>select(modes[(modes.indexOf(mode)+1)%3]);
  next();timer=setInterval(next,2500);get('play').textContent='Ⅱ Pause';
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
function reset(){yaw=0;pitch=-.22;zoom=1;render()}
function magnify(f){zoom=Math.min(6,Math.max(.35,zoom*f));render()}
get('home').onclick=reset;
get('minus').onclick=()=>magnify(1/1.2);
get('plus').onclick=()=>magnify(1.2);
canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-.001*e.deltaY))},{passive:false});
const touches=new Map();
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)};
canvas.onlostpointercapture=e=>touches.delete(e.pointerId);
canvas.onpointermove=e=>{
  const old=touches.get(e.pointerId);if(!old)return;
  const other=[...touches.values()].find(p=>p.pointerId!==e.pointerId);
  if(other){
    const dist=p=>Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
    magnify(dist(e)/dist(old));
  }else{
    yaw+=(e.clientX-old.clientX)*.008;pitch+=(e.clientY-old.clientY)*.008;render();
  }
  touches.set(e.pointerId,e);
};
canvas.onkeydown=e=>{
  const k=e.key;
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-'].includes(k))return;
  e.preventDefault();
  yaw+=.1*((k==='ArrowRight')-(k==='ArrowLeft'));
  pitch+=.1*((k==='ArrowDown')-(k==='ArrowUp'));
  magnify(k==='-'?1/1.2:k.length===1?1.2:1);
};
get('replay').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{if(file.size>3000000)throw Error();setup(JSON.parse(await file.text()))}
  catch{get('issue').textContent='Invalid replay. Choose an exported registration JSON file.'}
};
if(window.registrationReplay)setup(window.registrationReplay);
})();
