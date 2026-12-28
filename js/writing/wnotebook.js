// Writing Notebook: a view over Writing Studio data (IndexedDB) and writing/grammar rows of the Error & Revision Notebook,
// which still owns those rows (its storage, schema and de-duplication). Nothing is copied between the two.
import {notebook as errors} from '../notebook-core.js';
import * as Bank from '../qbank/writing/index.js';
import {newId} from './store.js';
import {esc} from './visual.js';

const KINDS={vocab:['Vocabulary note','note'],grammar:['Grammar mistake'],pair:['Sentence pair','correction'],obs:['Personal observation','note']};
const item=(title,body,extra='')=>`<details><summary>${esc(title)}</summary><p class="wpre">${esc(body)}</p>${extra}</details>`;
const text=r=>Object.values(r||{}).map(x=>x.text).filter(Boolean).join('\n\n');

export function mountNotebook(panel,ui,store,snap,reload){
  const box=document.createElement('section');box.className='wbox';
  const draw=()=>{
    const r=errors.list(),errs=(Array.isArray(r)?r:r.entries).filter(e=>e.skill==='writing'||e.sourceModule==='writing-studio');
    const kind=n=>/^wnote-(bm|vocab|pair|obs)-/.exec(n.id)?.[1]||'other';
    const notes=k=>snap.notes.filter(n=>kind(n)===k).map(n=>item(n.title||n.type,n.text,`<button type="button" class="clr" data-del="${esc(n.id)}">Delete</button>`));
    const review=id=>snap.attempts.some(a=>a.attemptId===id)?`<button type="button" class="clr" data-review="${esc(id)}">Open review</button>`:'';
    const name=a=>a.meta?.title||a.custom?.title||snap.prompts.find(p=>p.questionId===a.questionId)?.title||Bank.getQuestion(a.questionId)?.title||Bank.listFullTests().find(f=>f.id===a.questionId)?.title||'Essay';
    const groups={
      'Saved drafts':snap.drafts.map(d=>item(`${name(d)} (${d.mode})`,text(d.responses)||'Notes only so far.')),
      'Completed essays':snap.attempts.map(a=>item(`${name(a)} (${a.mode}, ${a.submittedAt.slice(0,10)})`,text(a.responses),review(a.attemptId))),
      'Revised versions':snap.revisions.map(x=>item('Sentence revision',`Original: ${x.original}\nImproved: ${x.revised}${x.note?'\nNote: '+x.note:''}`,review(x.attemptId))),
      'Sentence pairs':notes('pair'),'Vocabulary notes':notes('vocab'),
      'Writing and grammar mistakes':errs.map(e=>item(e.title,`${e.myMistake}${e.correction?'\nCorrection: '+e.correction:''}`)),
      'Personal observations':notes('obs'),'Library bookmarks':notes('bm'),'Other notes':notes('other')};
    box.innerHTML=`<h2>Writing Notebook</h2>
    <details><summary>Add an entry</summary><div class="lw-add"><select name="kind" aria-label="Entry type">${Object.entries(KINDS).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('')}</select>
    <input name="title" maxlength="120" placeholder="Short title" aria-label="Short title"><textarea name="body" rows="3" maxlength="500" placeholder="Note, mistake or original sentence" aria-label="Note, mistake or original sentence"></textarea>
    <textarea name="fix" rows="2" maxlength="500" placeholder="Correction or improved sentence (optional)" aria-label="Correction or improved sentence"></textarea>
    <button type="button" class="go" data-add>Save entry</button><p class="werr" role="alert"></p></div></details>
    ${Object.entries(groups).filter(([,v])=>v.length).map(([k,v])=>`<h3>${k} (${v.length})</h3>${v.join('')}`).join('')||'<p>Nothing here yet. Add an entry, bookmark a library example or write an essay.</p>'}
    <p class="mute">Grammar mistakes are kept in the <a href="#notebook">Error &amp; Revision Notebook</a>, which app backups do not include.</p>`;
  };
  box.addEventListener('click',async e=>{
    const del=e.target.closest('[data-del]');
    if(del){if(!del.dataset.sure){del.dataset.sure=1;del.textContent='Confirm delete';return}
      try{await store.deleteNote(del.dataset.del);snap=await reload();draw()}catch(err){del.textContent=`Not deleted: ${err.message}`}return}
    if(!e.target.closest('[data-add]'))return;
    const v=n=>box.querySelector(`[name=${n}]`).value.trim(),kind=v('kind'),title=v('title'),body=v('body'),fix=v('fix'),err=box.querySelector('.werr');
    if(!title||!body){err.textContent='Add a title and the text.';return}
    try{
      if(kind==='grammar'){const res=errors.add({skill:'grammar',sourceModule:'writing-studio',title,myMistake:body,correction:fix});
        if(!res.ok)throw new Error(res.message);if(res.duplicate){err.textContent='This mistake is already saved.';return}}
      else await store.saveNote({id:newId('wnote-'+kind),type:KINDS[kind][1],title,text:fix?`${kind==='pair'?'Original: ':''}${body}\n${kind==='pair'?'Improved: ':''}${fix}`:body});
      snap=await reload();draw();
    }catch(x){err.textContent=`Not saved: ${x.message}`}
  });
  draw();panel.replaceChildren(box);
}
