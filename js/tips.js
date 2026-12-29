// Tips & Tricks: strategy cards for each module. Route #tips or #tips-<module>.
// Storage: IndexedDB kv record "tips:progress" = {id, done:{[tipId]:true}} (included in backup/restore).
import * as DB from './db.js';
import {canSpeak,speak,stop as stopSpeech} from './speech.js';
import {TIPS,ORDER,SPEAKING_EXTRA,WRITING_EXTRA,READING_EXTRA} from './tips-data.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='tips:progress';
const SPK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
// Listen button for a speaking model answer. It sits inside <summary>, so the click handler must stop the <details> from toggling.
const listenBtn=id=>canSpeak?`<button type="button" class="spk tspk" data-say="${esc(id)}" aria-pressed="false" aria-label="Listen to this model answer" title="Listen to this model answer">${SPK}<span class="t-go">Listen</span><span class="t-stop">Stop</span></button>`:'';
const IC={listening:'M4 15v-3a8 8 0 0116 0v3M4 14h3v6H4zM17 14h3v6h-3z',reading:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zv14',writing:'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',speaking:'M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
// Speaking tab only: four criteria cards (under the banner), and a pronunciation block (under the tips). Read-only; no saved state.
const critSection=(id,title,intro,list)=>`<section class="tsec" aria-labelledby="${id}"><header class="tsec-h"><h2 id="${id}">${esc(title)}</h2><p>${esc(intro)}</p></header>
  <div class="tcrit-grid">${list.map((c,i)=>`<article class="card tcrit"><div class="tip-h"><span class="tip-n">${i+1}</span><h3>${esc(c.t)}</h3></div><p class="tlabel">What strong performance needs</p><ul>${c.need.map(n=>`<li>${esc(n)}</li>`).join('')}</ul><p class="thabit"><b>Daily habit</b>${esc(c.habit)}</p><p class="bn tbn" lang="bn">${esc(c.bn)}</p></article>`).join('')}</div></section>
`;
const speakingCriteria=()=>critSection('tcrit','The 4 Speaking Criteria','Each criterion carries equal weight in your Speaking band. Here is what strong performance looks like, with one habit to build.',SPEAKING_EXTRA.criteria);
const writingCriteria=()=>critSection('twcrit','The 4 Writing Criteria','Each criterion carries equal weight in both Task 1 and Task 2. Here is what strong performance looks like, with one habit to build.',WRITING_EXTRA.criteria);
const wc=a=>a.join(' ').trim().split(/\s+/).length;
const exData=d=>!d?'':d.kind==='table'?`<div class="twrap"><table class="ttable"><caption>${esc(d.caption)}</caption><thead><tr>${d.cols.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r=>`<tr>${r.map((c,i)=>i?`<td>${esc(c)}</td>`:`<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<div class="tsteps"><p class="tlabel">${esc(d.caption)}</p><ol>${d.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ol></div>`;
const exCard=e=>`<article class="card tex"><div class="tex-h"><span class="tex-task">Task ${e.task}</span><span class="tex-type">${esc(e.type)}</span></div><p class="tq">${esc(e.q)}</p>${exData(e.data)}<details class="tmodel"><summary>Model answer · Band 8–9 style<small>${wc(e.answer)} words</small></summary><div class="tmodel-b">${e.answer.map(a=>`<p>${esc(a)}</p>`).join('')}</div></details><div class="tnotes"><p class="tlabel">Structure notes</p><ul>${e.notes.map(n=>`<li><b>${esc(n[0])}</b><span>${esc(n[1])}</span></li>`).join('')}</ul></div><p class="bn tbn" lang="bn">${esc(e.bn)}</p></article>`;
const writingExamples=()=>{const X=WRITING_EXTRA.examples,g=t=>X.filter(e=>e.task===t).map(exCard).join('');
  return `<section class="tsec" aria-labelledby="twex"><header class="tsec-h"><h2 id="twex">Examples</h2><p>Practice questions with model answers written in a Band 8–9 style. Try each question yourself first, then open the model answer to compare. The questions are invented for practice, and the answers show a standard to aim for rather than an official score.</p></header>
  <h3 class="tgrp">Task 1 · 150+ words</h3><div class="tex-grid">${g(1)}</div><h3 class="tgrp">Task 2 · 250+ words</h3><div class="tex-grid">${g(2)}</div></section>`};
const speakingPron=()=>{const P=SPEAKING_EXTRA.pron;
  return `<section class="tsec" aria-labelledby="tpron"><header class="tsec-h"><h2 id="tpron">Pronunciation Tips &amp; Common Mistakes</h2></header>
  <article class="card tpt"><h3>Pronunciation tips</h3><ol class="tpt-list">${P.tips.map(t=>`<li><b>${esc(t.t)}</b><span>${esc(t.d)}</span></li>`).join('')}</ol><p class="bn tbn" lang="bn">${esc(P.bn)}</p></article>
  <article class="card tmis"><h3>Common mistakes and quick fixes</h3><ul class="tmis-list">${P.mistakes.map(m=>`<li><b class="tmis-t">${esc(m.t)}</b><span class="tmis-fix"><small>Quick fix</small>${esc(m.fix)}</span><span class="bn tmis-bn" lang="bn">${esc(m.bn)}</span></li>`).join('')}</ul></article></section>`};
// Speaking tab only: Common Topics and Examples sub-views. Read-only; no saved state. Model answers sit behind a <details> so learners try first.
const topCard=g=>`<article class="card ttop"><h3>${esc(g.t)}</h3><ul>${g.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>${g.pat?`<p class="thabit"><b>Usual bullet pattern</b>${esc(g.pat)}</p>`:''}</article>`;
const speakingTopics=()=>{const T=SPEAKING_EXTRA.topics;
  return `<section class="tsec" aria-labelledby="tstop"><header class="tsec-h"><h2 id="tstop">Common Topics</h2><p>These areas come up often, but no exam is guaranteed to use any of them. Use the lists to collect ideas and vocabulary, and always answer from your real life.</p></header>
  <p class="thabit tsh"><b>Daily habit</b>Pick one topic a day and answer three of its questions aloud for about 30 seconds each. Say something different each time.</p>
  ${['part1','part2','part3'].map(k=>`<h3 class="tgrp">${esc(T[k].title)}</h3><p class="tgrp-i">${esc(T[k].intro)}</p><div class="ttop-grid">${T[k].groups.map(topCard).join('')}</div><p class="bn tbn ttop-bn" lang="bn">${esc(T[k].bn)}</p>`).join('')}</section>
`};
const spExCard=e=>`<article class="card tex tsx"><div class="tex-h"><span class="tex-task">Part ${e.part}</span><span class="tex-type">${esc(e.type)}</span></div>
  ${e.cue?`<div class="tq tcue"><b>${esc(e.cue.topic)}</b><span>You should say:</span><ul>${e.cue.points.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:`<p class="tq">${esc(e.q)}</p>`}
  ${e.thin?`<div class="tthin"><p class="tlabel">Too short</p><p>${esc(e.thin)}</p></div>`:''}
  <details class="tmodel"><summary>${e.thin?'Extended model answer':'Model answer'}${listenBtn(e.id)}<small>${wc(e.answer)} words</small></summary><div class="tmodel-b">${e.answer.map(a=>`<p>${esc(a)}</p>`).join('')}</div></details>
  <div class="tnotes tnotes-w"><p class="tlabel">${e.cue?'How the answer is built':'How the answer grows'}</p><ul>${e.notes.map(n=>`<li><b>${esc(n[0])}</b><span>${esc(n[1])}</span></li>`).join('')}</ul></div>
  <p class="thabit"><b>Make it yours</b>${esc(e.own)}</p><p class="bn tbn" lang="bn">${esc(e.bn)}</p></article>`;
const speakingExamples=()=>{const X=SPEAKING_EXTRA.examples,g=n=>X.filter(e=>e.part===n).map(spExCard).join('');
  return `<section class="tsec" aria-labelledby="tsex"><header class="tsec-h"><h2 id="tsex">Examples</h2><p>Say your own answer aloud first, then open the model. Each one shows how an answer grows: answer, reason, example, link. They are not scripts to memorise, because examiners notice rehearsed speech. Keep the shape, change the details. The questions and answers are invented for practice.</p></header>
  <h3 class="tgrp">Part 1 · Short answers, naturally extended</h3><div class="tex-grid">${g(1)}</div><h3 class="tgrp">Part 2 · The long turn (1–2 minutes)</h3><div class="tex-grid">${g(2)}</div><h3 class="tgrp">Part 3 · Discussion</h3><div class="tex-grid">${g(3)}</div></section>
`};
// Reading tab only: question-type tactics and two excerpt examples. Read-only; no saved state. Answers sit behind a <details> so learners try first.
const readingQTypes=()=>`<section class="tsec" aria-labelledby="trqt"><header class="tsec-h"><h2 id="trqt">Question Types</h2><p>Four question types appear often in Academic Reading. Each card gives short tactics, a common trap and a Bengali note.</p></header>
  <div class="tcrit-grid">${READING_EXTRA.qtypes.map((c,i)=>`<article class="card tcrit trq"><div class="tip-h"><span class="tip-n">${i+1}</span><h3>${esc(c.t)}</h3></div><p class="trq-tag">${esc(c.tag)}</p><p class="tlabel">Tactics</p><ul>${c.tactics.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="trap"><b>Common trap</b>${esc(c.trap)}</p><p class="bn tbn" lang="bn">${esc(c.bn)}</p></article>`).join('')}</div></section>
`;
const ROMAN=['i','ii','iii','iv','v','vi','vii','viii'];
const rxCard=e=>{let n=0;const sets=e.sets.map(s=>{const start=n;n+=s.qs.length;return {...s,start}}),total=n;
  return `<article class="card trx"><div class="tex-h"><span class="tex-task">Excerpt</span><span class="tex-type">${esc(e.topic)}</span></div><h3 class="trx-title">${esc(e.title)}</h3>
  <div class="tpass">${e.paras.map(p=>`<p><b>${esc(p[0])}</b><span>${esc(p[1])}</span></p>`).join('')}</div>
  ${sets.map(s=>`<div class="trx-set"><p class="tlabel">${esc(s.type)}</p><p class="trx-instr">${esc(s.instr)}</p>${s.list?`<ul class="trx-list">${s.list.map((h,i)=>`<li><b>${ROMAN[i]}</b><span>${esc(h)}</span></li>`).join('')}</ul>`:''}<ol class="trx-qs">${s.qs.map((q,i)=>`<li><span class="trx-n">${s.start+i+1}</span><span>${esc(q.q)}</span></li>`).join('')}</ol></div>`).join('')}
  <details class="tmodel"><summary>Model answers &amp; evidence<small>${total} questions</small></summary><div class="tmodel-b"><ol class="trx-ans">${sets.map(s=>s.qs.map((q,i)=>`<li><span class="trx-n">${s.start+i+1}</span><span class="trx-a">${esc(q.a)}</span><span class="trx-why">${esc(q.why)}</span></li>`).join('')).join('')}</ol></div></details>
  <p class="bn tbn" lang="bn">${esc(e.bn)}</p></article>`};
const readingExamples=()=>`<section class="tsec" aria-labelledby="trex"><header class="tsec-h"><h2 id="trex">Examples</h2><p>Two short academic-style excerpts with sample questions. Answer the questions yourself first, then open the model answers to check the evidence. The passages are invented for practice.</p></header>
  <div class="trx-grid">${READING_EXTRA.examples.map(rxCard).join('')}</div></section>
`;
// Sub-switchers (Reading, Speaking and Writing): one view at a time so the tab avoids long scrolling. The default view holds the numbered strategy cards.
const SUBS={speaking:[['criteria','Criteria'],['pron','Pronunciation'],['other','Tips'],['topics','Topics'],['examples','Examples']],writing:[['tips','Tips'],['criteria','Criteria'],['examples','Examples']],reading:[['tips','Tips'],['qtypes','Question types'],['examples','Examples']]};
const SUB0={speaking:'other',writing:'tips',reading:'tips'};
const subSwitch=(mod,sub)=>`<div class="tsub${SUBS[mod].length>4?' tsub-many':''}" role="group" aria-label="${TIPS[mod].name} sections">${SUBS[mod].map(([k,l])=>`<button type="button" data-sub="${k}" aria-pressed="${k===sub}">${esc(l)}</button>`).join('')}</div>`;
// Long cards become collapsed rows; one open at a time, remembered across redraws.
function fold(el,view,open){
  el.querySelectorAll('article.tip,article.tcrit,article.tex,article.trx,article.ttop,article.tpt,article.tmis').forEach((a,i)=>{
    const d=document.createElement('details'),s=document.createElement('summary'),b=document.createElement('div'),key=view+i;
    d.className=a.className+' tfold';s.className='tfold-s';b.className='tfold-b';
    s.append(a.firstElementChild);if(a.firstElementChild?.matches('.trx-title'))s.append(a.firstElementChild);
    b.append(...a.childNodes);d.append(s,b);d.open=open.key===key;a.replaceWith(d);
    d.addEventListener('toggle',()=>{if(d.open){open.key=key;el.querySelectorAll('details.tfold[open]').forEach(x=>{if(x!==d)x.open=false})}else if(open.key===key)open.key=''});
  });
}
export async function tips(el,initial){
  let P=(await DB.get('kv',KEY))||{id:KEY,done:{}};P.done||={};
  let cur=ORDER.includes(initial)?initial:'listening';const subs={...SUB0},open={key:''};
  const draw=()=>{
    stopSpeech();
    const m=TIPS[cur],n=m.tips.filter(t=>P.done[t.id]).length,sw=SUBS[cur],sub=subs[cur],listOn=!sw||sub===SUB0[cur];
    el.innerHTML=`<div class="tips ${cur}"><header class="thead"><span class="g-badge">Masterclass · Module</span><h1>Tips &amp; Tricks</h1><p>Practical strategies for each IELTS module. Read a tip, try it in practice, then mark it as done.</p></header>
    <div class="ttabs" role="group" aria-label="Module">${ORDER.map(k=>`<button type="button" data-m="${k}" class="${k}" aria-pressed="${k===cur}">${ico(k)}<span>${TIPS[k].name}</span><i>${TIPS[k].tips.filter(t=>P.done[t.id]).length}/${TIPS[k].tips.length}</i></button>`).join('')}</div>
    <section class="card tintro"><div><h2>${m.name}: how to crack it</h2><details class="tover"><summary>Overview</summary><p>${esc(m.intro)}</p><p class="bn tbn" lang="bn">${esc(m.bn)}</p></details></div>
    <div class="tprog"><b>${n}<small> / ${m.tips.length}</small></b><span>tips tried</span><div class="gbar" role="progressbar" aria-label="Tips tried" aria-valuemin="0" aria-valuemax="${m.tips.length}" aria-valuenow="${n}"><i style="width:${n/m.tips.length*100}%"></i></div></div></section>
    ${sw?subSwitch(cur,sub):''}${cur==='speaking'&&sub==='criteria'?speakingCriteria():''}${cur==='speaking'&&sub==='topics'?speakingTopics():''}${cur==='speaking'&&sub==='examples'?speakingExamples():''}${cur==='writing'&&sub==='criteria'?writingCriteria():''}${cur==='writing'&&sub==='examples'?writingExamples():''}${cur==='reading'&&sub==='qtypes'?readingQTypes():''}${cur==='reading'&&sub==='examples'?readingExamples():''}<div class="tlist"${listOn?'':' hidden'}>${m.tips.map((t,i)=>`<article class="card tip${P.done[t.id]?' is-done':''}"><div class="tip-h"><span class="tip-n">${i+1}</span><h3>${esc(t.t)}</h3></div><ul>${t.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>${t.ex?`<p class="thabit"><b>Example</b>${esc(t.ex)}</p>`:''}<p class="trap"><b>Common trap</b>${esc(t.trap)}</p>${t.bn?`<p class="bn tbn" lang="bn">${esc(t.bn)}</p>`:''}<button type="button" class="gbtn sm ${P.done[t.id]?'ghost':'pri'}" data-t="${t.id}" aria-pressed="${!!P.done[t.id]}">${P.done[t.id]?'✓ Tried · undo':'Mark as tried'}</button></article>`).join('')}</div>
    ${cur==='speaking'&&sub==='pron'?speakingPron():''}<div class="tcta"><a class="btn" href="#${cur}">Practise ${m.name} →</a><a class="btn sec" href="#grammar">Grammar Academy</a></div></div>`;
    fold(el,cur+subs[cur],open);
    el.querySelectorAll('.ttabs button').forEach(b=>b.onclick=()=>{cur=b.dataset.m;draw();el.querySelector(`.ttabs [data-m="${cur}"]`).focus()});
    el.querySelectorAll('.tsub button').forEach(b=>b.onclick=()=>{subs[cur]=b.dataset.sub;draw();el.querySelector(`.tsub [data-sub="${subs[cur]}"]`).focus()});
    el.querySelectorAll('[data-say]').forEach(b=>b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();const x=SPEAKING_EXTRA.examples.find(e=>e.id===b.dataset.say);if(x)speak(x.answer,b)});
    el.querySelectorAll('.tip button').forEach(b=>b.onclick=async()=>{const id=b.dataset.t;P.done[id]?delete P.done[id]:P.done[id]=true;try{await DB.put('kv',P)}catch{}draw();el.querySelector(`[data-t="${id}"]`)?.focus()});
  };
  draw();
}
