// Reading and Speaking section tabs: Tests, Learn, Results, Notebook, Strategies.
import {CLASSES} from './masterclass-data.js';
import {TIPS} from './tips-data.js';
import {createNotebook} from './notebook-core.js';
import {TABLES} from './bands-core.js';
import {openFrom} from './nav.js';
const marks=s=>[['One mark per question','There are 40 questions, and your raw score out of 40 is converted to a band.'],['No negative marking','A wrong answer costs nothing, so answer every question.'],['Accuracy counts',s==='listening'?'Spelling must be correct and answers must keep to the word limit.':'Copy words accurately and keep to the word limit.'],['Approximate band guide',[6,7,8,9].map(band=>`Band ${band}: ${TABLES[s].find(x=>x[1]===band)[0]}/40`).join(', ')+'. The exact figures can vary between test versions.']];
const EVAL={
  listening:['See how Listening is marked and review your scores.','How scoring works',marks('listening')],
  reading:['See how Academic Reading is marked and review your scores.','How scoring works',marks('reading')],
  speaking:['Review a finished session and rate yourself against the four criteria.','The four criteria',[['Fluency and Coherence','Speak at length with few long pauses, and link your ideas clearly.'],['Lexical Resource','Use a range of words for the topic, and paraphrase when you need to.'],['Grammatical Range and Accuracy','Mix simple and complex structures and keep errors rare.'],['Pronunciation','Be easy to understand, with natural stress and intonation.']]]
};
const SHORT={tests:['Tests','M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3'],learn:['Learn','M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5'],results:['Evaluate','M4 6h16M4 12h10M4 18h7M15 17l2 2 4-5'],notebook:['Notebook','M6 3h13v18H6zM10 8h5M10 12h5M3 7h3M3 17h3'],tips:['Strategy','M5 4v16M10 4v16M14 5l5 15']};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// results: () => [{title,score,date}], read each time the tab opens
export function sectionTabs(root,skill,results){
  const [name,learn]={listening:['Listening','Learn to Listen'],reading:['Reading','Learn to Read'],speaking:['Speaking','Learn to Speak']}[skill];
  const NAV={tests:'Tests',learn,results:'Evaluation',notebook:'Notebook',tips:'Strategy Library'};
  const nav=document.createElement('nav');nav.className='wsec';nav.setAttribute('aria-label',name+' sections');
  nav.innerHTML=Object.entries(NAV).map(([k,t])=>`<button type="button" class="btn sec" data-rs="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SHORT[k][1]}"/></svg><span class="f">${t}</span><span class="s">${SHORT[k][0]}</span></button>`).join('');
  const box=document.createElement('section');box.className='wbox';
  root.classList.add('wst');
  root.querySelector('.seg').after(nav);nav.after(box);
  const tests=['.ltabs','.lbar','.sp-note','.sp-flash','.sp-ovwrap','.sp-stats','.cards'].map(s=>root.querySelector(s)).filter(Boolean);
  const page={
    learn:()=>`<h2>${learn}</h2><ol class="lw-list">${CLASSES.filter(c=>c.track===skill).map(c=>`<li><button type="button" data-go="masterclass-${c.id}"><span>${esc(c.title)}</span><span class="st av">${c.mins} min</span></button></li>`).join('')}</ol>`,
    results:()=>{const r=results(),[intro,head,rows]=EVAL[skill];return `<h2>${name} Evaluation</h2><p>${intro}</p><details><summary>${head}</summary><dl class="wcrit">${rows.map(([x,y])=>`<dt>${x}</dt><dd>${y}</dd>`).join('')}</dl></details><h3>Your attempts</h3>${r.length?r.map(a=>`<details><summary>${esc(a.title)} <small class="mute">${esc(a.score)}</small></summary><p>Completed ${esc(String(a.date).slice(0,10))}</p></details>`).join(''):`<p class="mute">${skill==='listening'?'Listening tests are not available yet, so there are no attempts.':'No completed attempts yet. Finish a test and it appears here.'}</p>`}${skill==='speaking'?'<p class="mute">Self-ratings are your own estimates, not official IELTS scores.</p>':''}`},
    notebook:()=>{const e=createNotebook().read().entries.filter(x=>x.skill===skill);return `<h2>${name} Notebook</h2>${e.length?e.map(x=>`<details><summary>${esc(x.title)}</summary><p><b>My mistake:</b> ${esc(x.myMistake)}</p><p><b>Correction:</b> ${esc(x.correction)}</p></details>`).join(''):'<h3>Saved mistakes</h3><p class="mute">Nothing here yet. Mistakes you save for this skill are kept here.</p>'}<p><a href="#notebook">Open the Error &amp; Revision Notebook</a></p>`},
    tips:()=>`<h2>${name} Strategy Library</h2><p>${esc(TIPS[skill].intro)}</p>${TIPS[skill].tips.map(t=>`<details><summary>${esc(t.t)} <small>${t.steps.length} step${t.steps.length===1?'':'s'}</small></summary><ol>${t.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>${t.trap?`<p><b>Common trap:</b> ${esc(t.trap)}</p>`:''}</details>`).join('')}`
  };
  const show=k=>{
    nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.rs===k));
    tests.forEach(x=>x.style.display=k==='tests'?'':'none');
    box.hidden=k==='tests';if(k!=='tests')box.innerHTML=page[k]();
  };
  nav.onclick=e=>{const b=e.target.closest('[data-rs]');if(b){history.replaceState({...history.state,tab:b.dataset.rs},'');show(b.dataset.rs)}};
  box.onclick=e=>{const b=e.target.closest('[data-go]');if(b){openFrom(b.dataset.go);scrollTo(0,0)}};
  show(NAV[history.state?.tab]?history.state.tab:'tests');
}
