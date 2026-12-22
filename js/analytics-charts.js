// Progress & Analytics, Step 1B: tiny inline-SVG chart builders. Pure string functions (no DOM, no libraries, no storage); colours come from the
// app's CSS variables so light and dark themes both work. Every chart has an aria-label summary and the page lists the same points in a table.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const W=560,H=220,L=36,R=16,T=14,B=30;
export const shortDay=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});

// x scale: the selected window for 7/30 Days, the span of the points for All Time (one point sits in the middle).
function xScale(pts,win){
  let a,b;
  if(win&&win.start){a=new Date(win.start+'T00:00:00').getTime();b=new Date(win.end+'T23:59:59').getTime()}
  else{const ts=pts.map(p=>p.t);a=Math.min(...ts);b=Math.max(...ts)}
  const x=t=>a===b?(L+W-R)/2:L+(t-a)/(b-a)*(W-L-R);
  return {x,a,b};
}
const frame=(label,body)=>`<svg class="an-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${body}</svg>`;
const path=(pts,x,y)=>pts.map((p,i)=>`${i?'L':'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');

// Band chart: full mock bands (solid), Band Score Engine estimates (dotted, hollow), target (thin line). Points need {t, band, day}.
export function bandChart({mock=[],engine=[],target=null,win=null}={}){
  const all=[...mock,...engine].filter(p=>p.t!==null&&p.t!==undefined);if(!all.length)return '';
  const vals=[...all.map(p=>p.band),...(target!==null?[target]:[])];
  let lo=Math.max(0,Math.floor(Math.min(...vals)-1)),hi=Math.min(9,Math.ceil(Math.max(...vals)+.5));
  while(hi-lo<3){if(hi<9)hi++;else if(lo>0)lo--;else break}
  const {x,a,b}=xScale(all,win),y=v=>H-B-(v-lo)/(hi-lo)*(H-B-T);
  let g='';for(let v=lo;v<=hi;v++)g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${v}</text>`;
  const tl=target!==null?`<line x1="${L}" x2="${W-R}" y1="${y(target)}" y2="${y(target)}" stroke="var(--acc)" stroke-width="1.5" stroke-dasharray="6 4" opacity=".7"/><text x="${W-R}" y="${y(target)-5}" text-anchor="end" class="an-tl">Target ${target.toFixed(1)}</text>`:'';
  const line=(pts,dash,col)=>pts.length>1?`<path d="${path(pts.map(p=>({t:p.t,v:p.band})),x,y)}" fill="none" stroke="${col}" stroke-width="2" ${dash?`stroke-dasharray="${dash}"`:''}/>`:'';
  const dots=(pts,fill,col,name)=>pts.map(p=>`<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.band).toFixed(1)}" r="4.5" fill="${fill}" stroke="${col}" stroke-width="2"><title>${esc(name)} ${p.band.toFixed(1)}, ${esc(shortDay(p.t))}</title></circle>`).join('');
  const m=[...mock].sort((p,q)=>p.t-q.t),e=[...engine].sort((p,q)=>p.t-q.t);
  const axis=`<text x="${L}" y="${H-8}">${esc(shortDay(a))}</text><text x="${W-R}" y="${H-8}" text-anchor="end">${esc(shortDay(b))}</text>`;
  return frame(`Band history: ${m.length} full mock band${m.length===1?'':'s'}, ${e.length} Band Score Engine estimate${e.length===1?'':'s'}${target!==null?', target '+target.toFixed(1):''}`,
    g+tl+line(m,'','var(--acc)')+line(e,'2 5','var(--ink2)')+dots(e,'var(--panel)','var(--ink2)','Engine estimate')+dots(m,'var(--acc)','var(--acc)','Full mock')+axis);
}

// Practice chart: accuracy % of each scored attempt (0 to 100). Full tests are drawn as larger rings. Points need {t, pct, full, score, total}.
export function practiceChart({points=[],win=null}={}){
  const pts=points.filter(p=>p.t!==null&&p.t!==undefined).sort((p,q)=>p.t-q.t);if(!pts.length)return '';
  const {x,a,b}=xScale(pts,win),y=v=>H-B-v/100*(H-B-T);
  let g='';for(const v of [0,25,50,75,100])g+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${v}%</text>`;
  const ln=pts.length>1?`<path d="${path(pts.map(p=>({t:p.t,v:p.pct})),x,y)}" fill="none" stroke="var(--acc)" stroke-width="1.5" opacity=".55"/>`:'';
  const dots=pts.map(p=>`<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.pct).toFixed(1)}" r="${p.full?6:4}" fill="${p.full?'var(--panel)':'var(--acc)'}" stroke="var(--acc)" stroke-width="2"><title>${p.full?'Full test':'Practice'} ${p.score}/${p.total} (${p.pct}%), ${esc(shortDay(p.t))}</title></circle>`).join('');
  return frame(`Practice accuracy: ${pts.length} scored attempt${pts.length===1?'':'s'}, latest ${pts.at(-1).pct}%`,g+ln+dots+`<text x="${L}" y="${H-8}">${esc(shortDay(a))}</text><text x="${W-R}" y="${H-8}" text-anchor="end">${esc(shortDay(b))}</text>`);
}

// CSS bar for a percentage cell (decorative: the number is always printed next to it).
export const bar=p=>`<span class="an-bar" aria-hidden="true"><i style="width:${Math.max(0,Math.min(100,+p||0))}%"></i></span>`;
