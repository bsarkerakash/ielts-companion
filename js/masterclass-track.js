// Track view for the four Masterclass modules. Read-only: lesson state stays in ielts_masterclass_v1.
import {LESSONS} from './masterclass-data.js';
import {classIcon} from './masterclass-icons.js';
const INFO={
listening:['Predict, follow and confirm answers in a recording that plays once.',['Recognise every question type','Predict answers before listening','Avoid distractors and paraphrase traps','Control spelling, plurals and word limits'],'Listen for corrections: the first answer you hear may be changed.','Format and scoring|Predict word type and meaning|Complete forms, notes and tables|Spell names and take numbers accurately|Choose between close options|Link items to options|Follow directions and label visuals|Complete sentences within limits|Wait for the final answer|Follow a lecture’s structure|Cope with accents and fast speech|Manage time and check answers'],
reading:['Locate evidence quickly and judge meaning accurately in academic passages.',['Skim and scan efficiently','Match synonyms and paraphrases','Separate False from Not Given','Choose headings without keyword traps'],'Read the questions, then find and check the evidence in the passage.','Format and scoring|Find gist and details quickly|Match question wording to the text|Test statements against facts|Test statements against the writer’s views|Choose a paragraph’s main idea|Find information and features|Choose between close options|Complete within word limits|Follow diagrams and flow charts|Identify opinion and implication|Divide the hour well'],
writing:['Plan, organise and check accurate responses for Task 1 and Task 2.',['Write a clear Task 1 overview','Select and compare key features','Build logical Task 2 paragraphs','Proofread for grammar and word choice'],'Plan before you write, and leave a few minutes to proofread.','Four marking criteria|Read titles, axes and units|Track trends over time|Compare categories and shares|Combine figures from two sources|Describe changes to a place|Describe stages in order|Write overviews and complete reports|Identify every part of the question|Generate and order ideas|Frame and close an argument|Develop one idea per paragraph|Present views clearly|Cover both questions fully|Link ideas naturally|Find and fix errors'],
speaking:['Build fluency, coherence, vocabulary, grammar and pronunciation across all three parts.',['Extend Part 1 answers naturally','Organise a Part 2 long turn','Develop Part 3 opinions','Avoid memorised answers'],'Answer the question, then add a reason or an example.','Format and marking|Answer familiar questions|Add reasons and examples|Use the preparation minute|Describe with clear detail|Tell events in order|State and support a view|Compare and suggest possibilities|Speak smoothly and link ideas|Use precise, natural words|Vary sentence structures|Use stress and intonation|Gain thinking time naturally|Practise all three parts']};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=n=>String(n).padStart(2,'0');
const ICONS={done:'<path d="M5 12l5 5 9-10"/>',go:'<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>',open:'<path d="M8 5l11 7-11 7z"/>',plan:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',soon:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'};
const icon=k=>`<svg class="mc-ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
export function trackView(t,s,art){
  const [overview,learn,tip,desc]=INFO[t.key],d=desc.split('|'),n=t.classes.filter(c=>s.done[c.id]).length,pct=Math.round(n/t.classes.length*100);
  const speak=t.key==='speaking',part=c=>(c.title.match(/^Part (\d)/)||[])[1]||'';
  const level=c=>c.no<=t.classes.length/3?'Beginner':c.no<=t.classes.length*2/3?'Intermediate':'Advanced';
  const started=c=>!s.done[c.id]&&(!!s.opened[c.id]||s.last===c.id||!!s.notes[c.id]||Object.keys(s.practice[c.id]||{}).length>0);
  const ready=t.classes.filter(c=>LESSONS[c.id]),next=ready.find(c=>started(c))||ready.find(c=>!s.done[c.id])||ready[0];
  const cta=!next?`<span class="mc-btn off">${t.classes.length}-class syllabus</span>`:`<a class="mc-btn gold" href="#masterclass-${next.id}">${LESSONS[next.id].preview?'Preview':n===ready.length?'Review':n||started(next)?'Continue Learning ·':'Start'} Class ${num(next.no)} →</a>`;
  const marks=Object.keys(s.saved),saved=t.classes.filter(c=>s.saved[c.id]).length;
  const goal=Math.min(t.classes.length,(Math.floor(n/3)+1)*3);
  const card=(h,body)=>`<section class="mc-box"><h3>${h}</h3>${body}</section>`,items=a=>a.map(([x,y])=>`<li><b>${x}</b><br><small>${y}</small></li>`).join('');
  const third=t.key==='writing'?card('Band Achievement Path',`<ol>${items([['Band 6','Address the task with a clear overall order'],['Band 7','Develop ideas and use varied vocabulary and grammar'],['Band 8+','Sequence ideas logically with precise, mostly error-free language']])}</ol><p class="mute">Targets to work towards. Finishing classes does not measure your band.</p>`)
    :speak?card('Band 8.0 Assessment Criteria',`<ul>${items([['Fluency and Coherence','Speaks fluently, with only occasional repetition or self-correction'],['Lexical Resource','Uses a wide vocabulary flexibly and precisely'],['Grammatical Range and Accuracy','Uses varied structures, mostly without errors'],['Pronunciation','Is easy to understand throughout']])}</ul>`)
    :!ready.length?card('Practise Now','<p>Guided lessons are not published yet.</p><a href="#reading">Open Reading tests →</a>')
    :card('Next Milestone',`<p>${n<t.classes.length?`Complete ${goal} classes`:'Track complete'}</p><progress max="${goal}" value="${n}" aria-label="Milestone progress"></progress> ${n} / ${goal}`);
  const row=c=>{const L=LESSONS[c.id],done=s.done[c.id],go=started(c),label=!L?'':done?'Review':L.preview?'Preview':go?'Resume':'Start Class';
    const state=done?'done':go?'go':L?'open':c.focus?'plan':'soon';
    const tags=[speak&&(part(c)?'Part '+part(c):'All parts'),level(c),c.mins+' min'].filter(Boolean).join(' · ');
    const action=label?`<a class="mc-btn" href="#masterclass-${c.id}" aria-label="${label}: ${esc(c.title)}">${label}</a>`:c.focus?'':'<small class="mc-tag">Coming soon</small>';
    return `<li data-text="${esc([c.title,d[c.no-1],...(c.focus||[])].join(' ').toLowerCase())}" data-f="${speak?part(c):level(c)}"><span class="mc-num mc-${state==='done'?'finished':state}">${classIcon(c.id)}<span class="mc-cue"><b>${num(c.no)}</b>${icon(state)}</span></span><div class="mc-info"><h4>${c.title}</h4><p>${d[c.no-1]}.</p><small class="mc-meta">${tags}</small>${c.focus&&!L?`<details><summary>Class outline</summary><ul>${c.focus.map(x=>`<li>${x}</li>`).join('')}</ul></details>`:''}</div><div class="mc-act">${done?'<small class="mc-tag done">Completed</small>':go?'<small class="mc-tag">Explored</small>':''}${action}</div></li>`};
  const opts=speak?[['1','Part 1'],['2','Part 2'],['3','Part 3']]:['Beginner','Intermediate','Advanced'].map(x=>[x,x]);
  return `<div class="mc-track mc-${t.key}"><nav class="mc-crumb" aria-label="Breadcrumb"><a href="#masterclass">IELTS Masterclass</a><span aria-hidden="true">/</span><span aria-current="page">${t.name}</span></nav><h1>${t.name} Masterclass</h1>
<section class="mc-hero"><div><h2>${t.name} Masterclass</h2><p>${t.blurb}</p><p>${t.classes.length} classes · About ${t.hrs} hours · ${t.level}</p><div class="mc-prog"><span class="mc-ring" style="--p:${pct}" role="img" aria-label="${n} of ${t.classes.length} completed">${n}/${t.classes.length}</span>${cta}</div></div><span class="mc-banner">${art}</span></section>
<div class="mc-cols"><div><section class="mc-box"><h3>Course Overview</h3><p>${overview}</p><h3>What You’ll Learn</h3><ul class="mc-check">${learn.map(x=>`<li>${x}</li>`).join('')}</ul></section>
<h3>All Lessons (${t.classes.length})</h3><div class="mc-filter"><input type="search" placeholder="Search lessons…" aria-label="Search lessons"><select aria-label="Filter by ${speak?'part':'level'}"><option value="">${speak?'All Parts':'All Levels'}</option>${opts.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></div>
<ul class="mc-list">${t.classes.map(row).join('')}</ul><p class="mute mc-none" role="status" hidden>No lessons match.</p></div>
<aside><details class="mc-rail"><summary>${t.key==='writing'?'Tips, revision and band path':speak?'Tips, revision and criteria':'Tips, revision and milestone'}</summary><section class="mc-box"><h3>Quick Tips</h3><p>${tip}</p><a class="mc-chip" href="#tips-${t.key}"><span>View ${t.name} Tips</span><span aria-hidden="true">→</span></a></section><section class="mc-box"><h3>Saved for Revision</h3><p><b>${saved}</b> in ${t.name} · ${marks.length} in all tracks</p><a class="mc-chip" href="#masterclass-revision"><span>Open Masterclass Revision Centre</span><span aria-hidden="true">→</span></a></section>${third}</details></aside></div></div>`;
}
export function wireTrack(box){
  const rail=box.querySelector('.mc-rail');let wide;
  // Re-sync on rotate or resize: above 900px the summary is hidden, so the rail must be open. Matches the CSS breakpoint.
  const fit=()=>{const w=box.clientWidth>900;if(w!==wide)rail.open=wide=w};
  fit();if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe(box);
  const run=()=>{const q=box.querySelector('input[type=search]').value.trim().toLowerCase(),f=box.querySelector('select').value;let shown=0;
    for(const li of box.querySelectorAll('.mc-list>li')){li.hidden=!(li.dataset.text.includes(q)&&(!f||li.dataset.f===f));if(!li.hidden)shown++}
    box.querySelector('.mc-none').hidden=shown>0};
  box.querySelector('input[type=search]').addEventListener('input',e=>{e.stopPropagation();run()});box.querySelector('select').addEventListener('change',run);
}
