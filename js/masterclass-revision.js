// Masterclass Revision Centre. Read-only view over ielts_masterclass_v1 and the Error Notebook.
import {CLASSES,LESSONS} from './masterclass-data.js';
import {takeaways} from './masterclass-drills.js';
import {notebook} from './notebook-core.js';
const SKILL=['all','listening','reading','writing','speaking'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cap=s=>s[0].toUpperCase()+s.slice(1);
export function revision(s,f='all'){
  const list=CLASSES.filter(c=>f==='all'||c.track===f),by=Object.fromEntries(list.map(c=>[c.id,c]));
  const row=(c,extra='',btn='')=>`<li class="mc-${c.track}"><span>${cap(c.track)} ${c.no}</span><div><a href="#masterclass-${c.id}">${esc(c.title)}</a>${extra}</div>${btn}</li>`;
  const sec=(h,rows,empty)=>`<section class="mc-box"><h2>${h} (${rows.length})</h2>${rows.length?`<ul class="mc-list">${rows.join('')}</ul>`:`<p class="mute">${empty}</p>`}</section>`;
  const saved=list.filter(c=>s.saved[c.id]).map(c=>row(c,'',`<button type="button" data-unsave="${c.id}" aria-label="Remove bookmark: ${esc(c.title)}">Remove</button>`));
  const notes=list.filter(c=>String(s.notes[c.id]||'').trim()).map(c=>row(c,`<p class="mute">${esc(String(s.notes[c.id]).slice(0,160))}</p>`));
  const hard=notebook.read().entries.filter(e=>e.sourceModule==='masterclass'&&e.status!=='mastered'&&by[e.attemptId]).map(e=>row(by[e.attemptId],`<p class="mute">${esc(e.myMistake)}</p>`));
  const checks=list.filter(c=>LESSONS[c.id]?.practice&&(s.practice[c.id]||s.history[c.id])).map(c=>{
    const q=LESSONS[c.id].practice,got=s.practice[c.id]||{},done=Object.keys(got).length,ok=q.filter((x,i)=>got[i]===x[2]).length;
    const h=Array.isArray(s.history[c.id])?s.history[c.id]:[];
    return row(c,`<p class="mute">Current: ${ok}/${done} correct, ${done} of ${q.length} answered${h.length?`<br>Past checks: ${h.slice(-5).reverse().map(x=>`${esc(String(x.at).slice(0,10))} ${+x.score}/${+x.total}`).join(' · ')}`:''}</p>`)});
  const keys=list.filter(c=>(s.done[c.id]||s.saved[c.id])&&LESSONS[c.id]&&takeaways(LESSONS[c.id])).map(c=>row(c,`<ul>${takeaways(LESSONS[c.id])}</ul>`));
  return `<a class="mc-back" href="#masterclass">← Masterclass</a><header class="mc-lhero${f==='all'||f==='listening'?'':' mc-t-'+f}"><div class="mc-lhero-text"><span class="mc-pill">${cap(f)} skills</span><h1>Masterclass Revision Centre</h1><ul><li>${saved.length} bookmarked</li><li>${notes.length} with notes</li><li>${hard.length} difficult concepts</li></ul></div></header>
<p class="mc-skills" role="group" aria-label="Filter by skill">${SKILL.map(k=>`<button type="button" data-filter="${k}" aria-pressed="${k===f}"${k===f?'':' class="alt"'}>${cap(k)}</button>`).join(' ')}</p>
${sec('Saved and bookmarked lessons',saved,'Choose Bookmark lesson inside a lesson.')}${sec('Key takeaways',keys,'Complete or bookmark a lesson to collect its takeaways.')}${sec('My notes',notes,'No lesson notes yet.')}${sec('Difficult concepts',hard,'Use Add to Revision on anything you find hard.')}${sec('Knowledge-check history',checks,'Answer a Practice Zone check to start.')}
<p><a href="#pronunciation">Pronunciation Academy</a> · <a href="#speaking">Speaking Tests</a> · <a href="#notebook">Error &amp; Revision Notebook</a></p>`;
}
