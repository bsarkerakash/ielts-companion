// Countdown watch skins for the Tongue Twisters arena. Each one is drawn from the time left, so pause and reset need no extra code.
let TOTAL=30;
const pol=(r,d,x=150,y=150)=>[x+r*Math.sin(d*Math.PI/180),y-r*Math.cos(d*Math.PI/180)];
const C=(r,a,x=150,y=150)=>`<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`;
const R=(x,y,w,h,f,rx=8,a='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${a}/>`;
const T=(x,y,s,f,v='',a='')=>`<text x="${x}" y="${y}" font-size="${s}" fill="${f}" ${a}>${v}</text>`;
const fmt=t=>t.toFixed(2).padStart(5,'0');
const hot=(t,c)=>t<=5?'#ff4d3d':c;
const set=(e,o)=>{for(const k in o)e.setAttribute(k,o[k])};
const gear=(x,y,r,col,c)=>`<g class="${c}">`+C(r,`fill="none" stroke="${col}" stroke-width="8" stroke-dasharray="${r*Math.PI/10}"`,x,y)+C(r-5,`fill="none" stroke="${col}" stroke-width="4"`,x,y)+`<path d="M${x-r+5} ${y}h${2*r-10}M${x} ${y-r+5}v${2*r-10}" stroke="${col}" stroke-width="3"/></g>`+C(3,'fill="#c0392b"',x,y);
const spin=(e,d,x,y)=>set(e,{transform:`rotate(${d} ${x} ${y})`});

/* split-flap tile: top, bottom, falling flap */
const half=(c,x,y,w,h,top,size)=>`<svg class="${c}" x="${x}" y="${top?y:y+h/2}" width="${w}" height="${h/2}" viewBox="0 ${top?0:h/2} ${w} ${h/2}">${R(0,0,w,h,top?'#25282d':'#17191c',7)}${T(w/2,h/2+2,size,'#f4efe2')}</svg>`;
const flap=(i,x,y,w,h,s)=>half('a'+i,x,y,w,h,1,s)+half('b'+i,x,y,w,h,0,s)+`<g class="g${i}">${half('f'+i,x,y,w,h,1,s)}</g><g class="h${i}">${half('k'+i,x,y,w,h,0,s)}</g><path d="M${x} ${y+h/2}h${w}" stroke="#000" stroke-width="2"/>`;
function doFlap(q,i,now,old,p,mid){
  const moving=now!==old&&p<1, put=(c,v)=>q('.'+c+i+' text').textContent=v;
  put('a',now);put('b',moving?old:now);put('f',old);put('k',now);
  const sc=(c,s)=>set(q('.'+c+i),{transform:`translate(0 ${mid}) scale(1 ${s}) translate(0 ${-mid})`,opacity:s>0?1:0});
  sc('g',moving&&p<.5?1-2*p:0);sc('h',moving&&p>=.5?2*p-1:0);
}
/* rolling drum */
const drum=(i,x,y,bg,ink)=>`<svg x="${x}" y="${y}" width="42" height="76" viewBox="0 0 42 76">${R(0,0,42,76,bg,5)}<g class="d${i}">${[9,0,1,2,3,4,5,6,7,8,9,0].map((n,k)=>T(21,38+(k-1)*60,48,ink,n)).join('')}</g>${R(0,0,42,14,'#000',0,'opacity=".25"')+R(0,62,42,14,'#000',0,'opacity=".25"')}</svg>`;
function roll(q,t){const h=t*100;[1000,100,10,1].forEach((p,i)=>{const v=h/p,f=v%1,pos=(Math.floor(v)%10)+Math.max(0,f*p-(p-1));set(q('.d'+i),{transform:`translate(0 ${-pos*60})`})})}

const wedge=(t,r)=>{const d=Math.min(t*360/TOTAL,359.99);return t>0?`M150 150V${150-r}A${r} ${r} 0 ${d>180?1:0} 1 ${pol(r,d)}Z`:''};
const pegs=(r,s)=>Array.from({length:30},(_,i)=>C(s,`class="p${i}"`,...pol(r,i*12+12))).join('');
const lit=(q,t,s,on,off)=>{for(let i=0;i<30;i++){const k=Math.max(0,Math.min(1,t*30/TOTAL-i));set(q('.p'+i),{fill:k>0?hot(t,on):off,r:s*(k>0&&k<1?1+.6*Math.abs(Math.sin(k*Math.PI*3)):1)})}};

const W=[
['Split-flap engine',
 R(138,38,24,24,'#666',4)+R(8,56,284,190,'#3a3d43',28)+[18,82].map((x,i)=>flap(i,x,92,60,100,76)).join('')+C(5,'fill="#f4efe2"',150,176)+[158,220].map((x,i)=>R(x,112,58,80,'#101113')+T(x+29,153,56,'#ffb648','',`class="c${i}"`)).join('')+gear(70,222,17,'#aab0b8','x')+gear(230,222,17,'#aab0b8','y')+gear(150,222,13,'#c49a4a','z'),
 (t,q)=>{const s=fmt(t),o=fmt(Math.min(TOTAL,Math.floor(t)+1)),p=(1-t%1)/.3;[0,1].forEach(i=>{doFlap(q,i,s[i],t>TOTAL-1?s[i]:o[i],p,142);q('.c'+i).textContent=s[i+3]});spin(q('.x'),t*90,70,222);spin(q('.y'),-t*120,230,222);spin(q('.z'),-t*180,150,222)}],

['Smooth brass odometer',
 C(142,'fill="#b8913f"')+C(128,'fill="#23201b" stroke="#ecd28c" stroke-width="3"')+'<path class="arc" fill="none" stroke-width="7" stroke-linecap="round"/>'+[55,101,160,206].map((x,i)=>drum(i,x,104,'#f3ead2','#1c1a15')).join('')+C(5,'fill="#ecd28c"',151.5,168)+'<g class="b">'+C(28,'fill="none" stroke="#ecd28c" stroke-width="5"',150,224)+'<path d="M122 224h56" stroke="#ecd28c" stroke-width="3"/></g>'+C(5,'fill="#c0392b"',150,224),
 (t,q)=>{roll(q,t);const d=Math.max(.01,Math.min(t*360/TOTAL,359.9));set(q('.arc'),{d:`M150 37A113 113 0 ${d>180?1:0} 1 ${pol(113,d)}`,stroke:hot(t,'#ecd28c'),opacity:t>0?1:0});spin(q('.b'),110*Math.sin(t*Math.PI*4),150,224)}],

['Wind-down with sweep',
 R(137,0,26,22,'#c0392b',4)+C(140,'fill="#fbf8f0" stroke="#c0392b" stroke-width="12"')+'<path class="w"/>'+Array.from({length:60},(_,i)=>`<path d="M${pol(122,i*6)}L${pol(131,i*6)}" stroke="#222" stroke-width="${i%5?1:3}"/>`).join('')+'<g class="m"><path d="M150 82V30" stroke="#222" stroke-width="3"/></g>'+C(68,'fill="#fbf8f0" stroke="#d8d2c2" stroke-width="3"')+T(150,140,68,'#222','','class="n"')+T(150,188,28,'#c0392b','','class="c"'),
 (t,q)=>{const s=fmt(t);set(q('.w'),{d:wedge(t,112),fill:t<=5&&t%1>.5?'#ff8a3d':'#e2503f'});spin(q('.m'),-(1-t%1)*360,150,150);q('.n').textContent=s.slice(0,2);q('.c').textContent='.'+s.slice(3)}],

['Popping peg ring',
 C(142,'fill="#12433d" stroke="#d9b45f" stroke-width="7"')+pegs(119,9)+'<g class="o">'+[0,1,2,3,4,5].map(i=>C(6-i*.8,`fill="#fff6dc" opacity="${1-i*.16}"`,...pol(95,i*9))).join('')+'</g>'+T(150,142,90,'#fff6dc','','class="n"')+T(150,205,34,'#f2cd72','','class="c"'),
 (t,q)=>{const s=fmt(t);lit(q,t,9,'#f2cd72','#08241f');spin(q('.o'),t*360,150,150);q('.n').textContent=s.slice(0,2);q('.c').textContent=s.slice(3)}],

['Odometer in a wind-down',
 C(142,'fill="#1f3a5f" stroke="#c9ced6" stroke-width="8"')+'<path class="w"/>'+C(112,'fill="#14263f"')+[55,101,160,206].map((x,i)=>drum(i,x,112,'#fff','#14263f')).join('')+C(5,'fill="#fff"',151.5,176)+gear(150,224,20,'#8fa6c4','x')+gear(150,80,14,'#8fa6c4','y'),
 (t,q)=>{roll(q,t);set(q('.w'),{d:wedge(t,134),fill:hot(t,'#ff9f43')});spin(q('.x'),t*120,150,224);spin(q('.y'),-t*180,150,80)}],

['Flip and peg',
 C(142,'fill="#2b2d31" stroke="#777d86" stroke-width="7"')+pegs(122,7)+[78,153].map((x,i)=>flap(i,x,86,69,104,84)).join('')+R(108,204,84,34,'#000',6)+T(150,222,26,'#7ee0c3','','class="c"'),
 (t,q)=>{const n=v=>String(v).padStart(2,'0'),now=n(Math.floor(t)),old=n(Math.min(TOTAL,Math.floor(t)+1)),p=(1-t%1)/.3;[0,1].forEach(i=>doFlap(q,i,now[i],t>TOTAL-1?now[i]:old[i],p,138));lit(q,t,7,'#7ee0c3','#14161a');q('.c').textContent='.'+fmt(t).slice(3)}]
];


const IDS=['flap', 'brass', 'sweep', 'pegs', 'drum-ring', 'flip-peg'];
export const WATCH_LIST=[['classic','Classic dial'],...W.map((w,i)=>[IDS[i],w[0]])];
// Draws skin `id` into `box`. Returns draw(secondsLeft, roundSeconds), or null for the classic dial.
export function mountWatch(box,id){
  const skin=W[IDS.indexOf(id)];
  if(!skin){box.innerHTML='';return null}
  box.innerHTML=`<svg viewBox="0 0 300 300" aria-hidden="true">${skin[1].replace(/class="/g,'class="ws-')}</svg>`;
  const cache={},q=s=>cache[s]||(cache[s]=box.querySelector(s.replace('.','.ws-'))||{setAttribute(){}});
  return (t,total)=>{TOTAL=total;skin[2](t,q)};
}
// Alarm volume, 0-100, remembered on the device. 100 is full loudness; 0 is silent.
export const VOLUME_DEFAULT=60;
export function readVolume(store=globalThis.localStorage){
  try{const v=store?.getItem('ttVolume');if(v!=null&&v!==''&&Number.isFinite(+v))return Math.min(100,Math.max(0,Math.round(+v)))}catch{}
  return VOLUME_DEFAULT;
}
export function saveVolume(v,store=globalThis.localStorage){try{store?.setItem('ttVolume',String(v))}catch{}}

// Three beeps. Call unlock() from a click so the browser allows sound later.
export function createBeeper(Ctx=globalThis.AudioContext||globalThis.webkitAudioContext,level=readVolume){
  let ctx=null,out=null,master=null,live=[];
  const unlock=()=>{try{ctx||=Ctx&&new Ctx();ctx?.resume?.()?.catch?.(()=>{})}catch{}};
  // A compressor lets the two layers play near full volume without crackling.
  // The volume control sits after it, so lowering it changes loudness only, not the tone.
  const bus=()=>{
    if(out)return out;
    master=ctx.createGain();master.connect(ctx.destination);
    if(!ctx.createDynamicsCompressor)return out=master;
    out=ctx.createDynamicsCompressor();out.threshold.value=-8;out.knee.value=4;out.ratio.value=12;out.attack.value=.002;out.release.value=.1;out.connect(master);return out;
  };
  const tone=(type,freq,peak,s,len)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(peak,s+.008);g.gain.setValueAtTime(peak,s+len-.04);g.gain.exponentialRampToValueAtTime(.0001,s+len);o.connect(g).connect(bus());o.start(s);o.stop(s+len);live.push(o)};
  const beep=()=>{try{
    const v=level()/100;
    // Stop a previous run first, so repeated Test clicks do not pile up.
    live.forEach(o=>{try{o.stop()}catch{}});live=[];
    if(v<=0)return;
    unlock();if(!ctx)return;
    bus();master.gain.value=v*v; // squared: the slider then sounds even from step to step
    [0,.32,.64].forEach((at,i)=>{const s=ctx.currentTime+at,last=i===2,f=last?1319:988,len=last?.8:.22;tone('square',f,.8,s,len);tone('sine',f*2,.4,s,len)});
  }catch{}};
  return {unlock,beep};
}
