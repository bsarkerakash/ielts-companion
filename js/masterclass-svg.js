// Reusable inline SVG components for Masterclass lessons. Pure strings: no assets, no network, nothing saved.
// All text is escaped. Width is 320 units so figures stay readable on phones.
import {diagram,branch} from './masterclass-disclosure.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const C=['#4F46E5','#0E7490','#15803D','#C2410C','#7C3AED'];
const svg=(h,label,body,w=320)=>`<svg class="mc-fig" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" font-size="12">${body}</svg>`;
// Splits text into at most `max` lines of about `n` characters; the last line keeps the rest.
function lines(s,n,max=2){
  const out=[''];
  for(const w of String(s).split(/\s+/)){const i=out.length-1;if(out[i]&&(out[i]+' '+w).length>n&&out.length<max)out.push(w);else out[i]=out[i]?out[i]+' '+w:w}
  return out;
}
const text=(x,y,s,n,extra='',fill='currentColor')=>{const l=lines(s,n);return `<text x="${x}" y="${y-(l.length-1)*7}" fill="${fill}" ${extra}>${l.map((t,i)=>`<tspan x="${x}" dy="${i?14:0}">${esc(t)}</tspan>`).join('')}</text>`};
const node=(x,y,w,s,c)=>`<rect class="mc-node${c===C[0]?'':' alt'}" x="${x}" y="${y}" width="${w}" height="40" rx="10" fill="${c}"/>${text(x+w/2,y+24,s,Math.floor(w/6.5),'text-anchor="middle" font-weight="600"','#fff')}`;
const line=d=>`<path class="mc-link" d="${d}" fill="none" stroke="#94A3B8" stroke-width="2"/>`;

// items: [[title, detail]]
export const timeline=(items,label='Timeline')=>diagram(items.map(([t,d=''])=>({title:esc(t),detail:esc(d)})),label);

// steps: [string], top to bottom; details: optional text per step
export const flow=(steps,label='Flow chart',details=[])=>diagram(steps.map((s,i)=>({title:esc(s),detail:esc(details[i]||'')})),label,{tone:i=>i%C.length});

// pairs: [[from, to]]
export const mapping=(pairs,label='Mapping')=>branch(pairs.map(([a,b])=>{const d=`<b>${esc(a)}</b> matches <b>${esc(b)}</b>.`;return [{title:esc(a),detail:d},{title:esc(b),detail:d}]}),esc(label),{arrow:true});

const ICON={correct:['#15803D','M7 12l3 3 7-7'],wrong:['#B91C1C','M8 8l8 8M16 8l-8 8'],warning:['#B45309','M12 6v7M12 17h.01'],
  info:['#1D4ED8','M12 11v6M12 7h.01'],star:['#7C3AED','M12 6l2 4 4 .5-3 3 1 4.5-4-2-4 2 1-4.5-3-3 4-.5z']};
// A round sign with an optional visible label.
export function badge(kind,label=''){
  const [c,d]=ICON[kind]||ICON.info;
  return `<span class="mc-badge"><svg viewBox="0 0 24 24" ${label?'aria-hidden="true"':`role="img" aria-label="${esc(kind)}"`}><circle cx="12" cy="12" r="11" fill="${c}"/><path class="mc-link" d="${d}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(label)}</span>`;
}

// rows: [[label, value]], scaled against max
export const scoreBars=(rows,max=40,label='Scores')=>svg(rows.length*34,`${label}: ${rows.map(([a,v])=>`${a} ${v} of ${max}`).join('; ')}`,
  rows.map(([a,v],i)=>{const y=i*34+8,w=Math.max(0,Math.min(1,v/max||0))*170;return `${text(4,y+13,a,14)}<rect x="96" y="${y}" width="170" height="18" rx="9" fill="#94A3B8" fill-opacity=".25"/><rect x="96" y="${y}" width="${w}" height="18" rx="9" fill="${C[i%C.length]}"/>${text(274,y+13,`${v}/${max}`,9)}`}).join(''));

// branches: up to 3 [condition, result] pairs under one question
export const tree=(q,branches,label='Decision tree')=>{
  const way=([c,r])=>`<b>${esc(c)}</b> leads to <b>${esc(r)}</b>.`;
  return branch([[{title:esc(q),detail:branches.map(way).join('<br>')}],branches.map(x=>({title:esc(x[0]),detail:way(x)})),branches.map(x=>({title:esc(x[1]),detail:way(x)}))],esc(label));
};

// Cue card: a topic with four prompts around it
export const cueMap=(topic,points,label='Cue card map')=>{
  const n=points.map((p,i)=>({title:esc(p),detail:`Prompt ${i+1} of ${points.length} for <b>${esc(topic)}</b>.`}));
  return branch([n.slice(0,2),[{title:esc(topic),detail:n.map(x=>x.title).join('<br>')}],n.slice(2)],esc(label));
};

// Four writing criteria as cards; `focus` is the one this class trains.
export function criteriaCard(task,focus,note){
  const c=[[task===1?'Task Achievement':'Task Response',task===1?'Clear overview; key features selected and supported.':'All parts answered; position clear and developed.'],['Coherence and Cohesion','Logical paragraphs and natural linking.'],['Lexical Resource','Precise, varied words with few slips.'],['Grammatical Range and Accuracy','Varied structures, often error-free.']];
  return `<ul class="mc-crit">${c.map(([h,d],i)=>`<li${i===focus?' class="on"':''}><b>${h}</b><span>${d}</span>${i===focus?`<em>Focus here: ${esc(note)}</em>`:''}</li>`).join('')}</ul><p class="mute">Each criterion is a quarter of the task score. Task 2 counts twice as much as Task 1.</p>`;
}
