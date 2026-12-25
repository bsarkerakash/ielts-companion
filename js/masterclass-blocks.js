// Reusable lesson blocks: callouts, core-note cards and multi-step worked examples. Markup only; nothing is saved.
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
// type: [heading, optional lesson field, icon]
export const CALLOUTS={
booster:['Band Booster','booster',icon('<path d="M12 20V5M6 11l6-6 6 6"/>')],
trap:['Common Trap','trap',icon('<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>')],
insight:['Examiner Insight','insight',icon('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>')],
tip:['Pro Tip','tip',icon('<path d="M9 18h6M10 21h4M8 14a6 6 0 118 0c-1 1-1 2-1 2H9s0-1-1-2z"/>')],
remember:['Remember','takeaway',icon('<path d="M6 3h12v18l-6-4-6 4z"/>')]};
export function callout(type,text){
  if(!text)return '';
  const [title,,art]=CALLOUTS[type];
  return `<div class="mc-call mc-co mc-co-${type}" role="note"><p class="mc-co-h">${art}<b>${title}</b></p><p>${esc(text)}</p></div>`;
}
// A callout as its own Contents section; absent lesson fields produce nothing.
export function calloutSection(type,L){
  const [title,field]=CALLOUTS[type];
  return L[field]?`<div data-sec="${title}" tabindex="-1">${callout(type,L[field])}</div>`:'';
}
export const noteCards=notes=>`<dl class="mc-terms">${notes.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;

// An example is [question, clue, answer, reason] or {steps:[[label,html]], reveal:[[label,html]], summary}.
function toSteps(ex){
  if(!Array.isArray(ex))return ex;
  const [q,a,ans,why]=ex;
  if(q==='Worked task')return {steps:[['Task',a]],reveal:[[ans,why]],summary:'Show model report'};
  return {steps:[['Question',q],['Work it out',a]],reveal:[['Answer',`<strong>${ans}</strong>`],['Why it works',why]],summary:'Show answer and examiner explanation'};
}
const stepList=list=>`<ol class="mc-steps">${list.map(([label,html])=>`<li><b>${label}</b><div>${html}</div></li>`).join('')}</ol>`;
export function workedExample(ex,i,total){
  const {steps,reveal=[],summary='Show answer and examiner explanation',title}=toSteps(ex);
  return `<article class="mc-ex"><h4>${title||`Worked example${total>1?` ${i+1} of ${total}`:''}`}</h4>${stepList(steps)}${reveal.length?`<details><summary>${summary}</summary>${stepList(reveal)}</details>`:''}</article>`;
}

// Canonical lesson payload. L.expansion wins; legacy L.details, then the original lesson fields, fill any gap.
export function canonical(L){
  if(!L||L.preview)return L;
  const e=L.expansion||{},d=L.details&&typeof L.details==='object'?L.details:{},pick=(k,old)=>e[k]??d[k]??L[old];
  const x={mechanics:pick('mechanics','notes'),examples:pick('examples','examples'),booster:pick('booster','booster'),trap:pick('trap','trap'),nodes:pick('nodes','nodes')||{}};
  return {...L,expansion:x,notes:x.mechanics,examples:x.examples,booster:x.booster,trap:x.trap};
}
