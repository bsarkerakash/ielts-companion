// Benchmark lesson layouts. A class listed here replaces Introduction, Core notes and figure; notes and checks still drive drills.
import {scoreBars,flow} from './masterclass-svg.js';
import {tray,fields} from './masterclass-disclosure.js';
const ic=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const sec=(name,body,cls='mc-sec')=>`<div class="${cls}" data-sec="${name}" tabindex="-1">${body}</div>`;
const PARTS=[['Everyday social','2 speakers','Form and note completion, such as a booking','M4 5h16v11H9l-5 4z'],
['Everyday social','1 speaker','Monologue, map or tour of a local facility','M3 10v4h4l9 5V5l-9 5zM19 9v6'],
['Educational','2 to 4 speakers','Students and tutor discussing study work','M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 000-6M17 14a6 6 0 014 6'],
['Academic lecture','1 speaker','Talk on an academic subject','M5 4h14l-2 6H7zM12 10v10M8 20h8']];
const MECH=[['Scoring system','One mark per question, 40 in total. No negative marking, so never leave a blank.','M12 4v16M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z'],
['Audio constraints','The audio plays once only. Spelling and plurals must be correct.','M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l3 2M9 2h6'],
['Band 8.0+ score guide','About 30/40 is Band 7, 35 is Band 8 and 39 is Band 9. Aim for 36+ in practice.','M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8z']];

export const BENCH={'listening-1':{
subtitle:'Master the 4 parts, 40 questions and the scoring thresholds for Band 8.0+.',
body:sec('Introduction & Overview','<h3>Section 1: Test structure overview</h3><p>The Listening test takes about 30 minutes: 40 questions across four parts. Each recording is played once only.</p>')
+sec('The 4-part timeline',`<h3>The 4-part listening timeline</h3><ol class="mc-parts" data-disc-one>${PARTS.map(([t,s,d,p],i)=>`<li><small>Part ${i+1}</small>${ic(p)}<b>${t}</b>${tray(`Part ${i+1}, ${t}`,`<span>${s}</span><span>${d}</span><em>10 questions</em>`)}</li>`).join('')}</ol><p class="mc-transfer">Computer test: about 2 minutes to check answers at the end. Paper IELTS, with its 10-minute transfer, was withdrawn in most places from mid-2026.</p>`,'mc-sec mc-deep')
+sec('Core mechanics & scoring',`<h3>Section 2: Band scoring and core mechanics</h3><div class="mc-mech">${MECH.map(([h,t,p])=>`<div>${ic(p)}<b>${h}</b>${tray(h,`<p>${t}</p>`)}</div>`).join('')}</div>`)
+sec('Band score thresholds',`<h3>Band score thresholds (approximate)</h3>${scoreBars([['Band 7',30],['Band 8',35],['Band 9',39]])}`,'mc-sec mc-deep'),
example:{title:'Worked example · Band gap calculation',summary:'Show examiner explanation',
steps:[['The question','You score 33 correct on a practice test. What band is this, and what is the gap to Band 8.0?'],['The breakdown','33/40 is about Band 7.5. Band 8.0 usually starts at about 35, so you need 2 more marks.']],
reveal:[['Examiner explanation','Two avoidable spelling or plural slips can be the whole difference between 7.5 and 8.0. Exact boundaries vary by test.']]}}};

// Shared layout for every other class: overview, core mechanics from the notes, then the lesson figure (or a map of the notes).
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function lessonBody(L){
  const notes=L.notes||[],own=typeof L.figure==='string'&&L.figure;
  const map=own||(notes.length?flow(notes.map(n=>n[0].replace(/<[^>]*>/g,'')),'Lesson map',notes.map(n=>n[1])):'');
  return sec('Introduction',`<h3>Section 1: Overview</h3><p>${L.intro}</p>`,'mc-sec mc-intro')
    +(map?sec('Diagram',map,'mc-sec mc-deep'):'')
    +(notes.length?sec('Core mechanics',`<h3>Section 2: Core mechanics</h3><div class="mc-mech">${notes.map(([a,b,x],i)=>`<div>${ic(MECH[i%MECH.length][2])}<b>${a}</b>${tray(a,`<p>${esc(b)}</p>${fields(x)}`)}</div>`).join('')}</div>`):'');
}
