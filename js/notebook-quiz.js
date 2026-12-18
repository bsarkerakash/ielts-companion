// Error & Revision Notebook, Step 4A: Revision Quiz (inside #notebook). UI only; every write goes through notebook.review() in notebook-core.js.
// Queue state lives in sessionStorage 'ielts_notebook_quiz_v1' = {skill, ids:[...], res:{id:'l'|'m'}} so a refresh resumes the same queue. Only ids and outcomes are kept, never entry text. The revealed answer is not kept (a refresh hides it again).
import {SKILLS} from './notebook-core.js';
const SK='ielts_notebook_quiz_v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const BN=/[\u0980-\u09FF]/;
const load=()=>{try{const d=JSON.parse(sessionStorage.getItem(SK));if(!d||!Array.isArray(d.ids)||!d.res||typeof d.res!=='object'||Array.isArray(d.res))return null;
  const ids=[...new Set(d.ids.filter(x=>typeof x==='string'))],res={};for(const k of ids)if(d.res[k]==='l'||d.res[k]==='m')res[k]=d.res[k];
  return {skill:SKILLS.includes(d.skill)?d.skill:'all',ids,res}}catch{return null}};
const save=s=>{try{s?sessionStorage.setItem(SK,JSON.stringify(s)):sessionStorage.removeItem(SK)}catch{}};
export const hasSession=()=>!!load();

export function mountQuiz(host,{notebook,onExit=()=>{},toast=()=>{}}){
  let s=load(),shown=false;
  const prune=()=>{ // drop unanswered ids that were deleted or mastered elsewhere
    if(!s)return;const keep=s.ids.filter(id=>s.res[id]||notebook.get(id)?.status==='needs-review');
    if(keep.length!==s.ids.length){s.ids=keep;save(s)}
  };
  const startHtml=()=>{
    const all=notebook.queue('all');
    if(!all.length)return `<div class="nb-empty"><h2>Nothing to revise</h2><p>Errors marked <strong>needs review</strong> appear here. Save a mistake in the notebook first, or mark one as needs review.</p><button type="button" class="nb-b ghost" data-q="exit">Back to Notebook</button></div>`;
    const opts=['all',...SKILLS.filter(k=>notebook.queue(k).length)].map(k=>`<option value="${k}">${k==='all'?'All skills':cap(k)} (${k==='all'?all.length:notebook.queue(k).length})</option>`).join('');
    return `<div class="nbq-start"><h2>Revision Quiz</h2><p>Go through your needs-review errors one at a time. Read the mistake, try to recall the correct form, then reveal it.</p>
      <label class="nbq-sel">Skill<select name="qskill">${opts}</select></label><button type="button" class="nb-b pri" data-q="start">Start revision</button></div>`;
  };
  const doneHtml=()=>{
    const m=s.ids.filter(i=>s.res[i]==='m').length,l=s.ids.filter(i=>s.res[i]==='l').length,more=notebook.queue('all').length;
    return `<div class="nbq-done"><h2 tabindex="-1" data-focus>Revision complete</h2><p>${s.ids.length} reviewed this round.</p>
      <ul class="nbq-sum"><li><strong>${m}</strong><span>Mastered</span></li><li><strong>${l}</strong><span>Still learning</span></li></ul>
      <div class="nbq-acts"><button type="button" class="nb-b pri" data-q="finish">Return to Notebook</button>${more?'<button type="button" class="nb-b ghost" data-q="again">Start another round</button>':''}</div></div>`;
  };
  const cardHtml=(e,done,total)=>{
    const pct=Math.round(done/total*100);
    return `<div class="nbq-p"><div class="nbq-pt"><span>Item ${done+1} of ${total}</span><span>${done} done</span></div><div class="nbq-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" aria-label="Revision progress"><i style="width:${pct}%"></i></div></div>
    <article class="nbq-c ${['listening','reading','writing','speaking'].includes(e.skill)?e.skill:''}"><div class="nb-meta"><span class="nb-sk">${esc(cap(e.skill))}</span><span class="nb-rc">Reviewed ${e.reviewCount}\u00d7</span></div>
      <h3 class="nb-ti" tabindex="-1" data-focus>${esc(e.title)}</h3>
      <div class="nb-bad"><span class="nb-lb">\u2715 My mistake</span><p>${esc(e.myMistake)}</p></div>
      ${shown?`<div class="nb-good"><span class="nb-lb">\u2713 Correct form</span><p>${e.correction?esc(e.correction):'<em>No correct form was saved for this error.</em>'}</p></div>${e.note?`<p class="nb-note"${BN.test(e.note)?' lang="bn"':''}><span class="nb-lb">Hint</span>${esc(e.note)}</p>`:''}
      <div class="nbq-acts"><button type="button" class="nb-b ghost" data-q="learning">Still Learning</button><button type="button" class="nb-b pri" data-q="mastered">Mastered</button></div>`
      :`<div class="nbq-acts"><button type="button" class="nb-b pri" data-q="reveal">Show answer</button></div>`}
    </article><div class="nbq-acts nbq-leave"><button type="button" class="nb-b ghost sm" data-q="exit">Back to Notebook</button></div>`;
  };
  function render(focus=true){
    prune();
    if(s&&!s.ids.length){s=null;save(null)}
    let h;
    if(!s)h=startHtml();
    else{const pend=s.ids.filter(i=>!s.res[i]);
      if(!pend.length)h=doneHtml();
      else{const e=notebook.get(pend[0]);h=cardHtml(e,s.ids.length-pend.length,s.ids.length)}}
    host.innerHTML=h;if(focus)host.querySelector('[data-focus]')?.focus();
  }
  host.addEventListener('click',ev=>{
    const b=ev.target.closest('button[data-q]');if(!b)return;const a=b.dataset.q;
    if(a==='start'||a==='again'){
      const skill=a==='start'?host.querySelector('[name=qskill]').value:'all',ids=notebook.queue(skill).map(e=>e.id);
      if(!ids.length){render();return}
      s={skill,ids,res:{}};save(s);shown=false;render();
    }else if(a==='reveal'){shown=true;render(false);host.querySelector('.nbq-acts .nb-b.pri')?.focus()}
    else if(a==='learning'||a==='mastered'){
      const id=s.ids.find(i=>!s.res[i]),r=notebook.review(id,a);
      if(!r.ok&&r.code!=='not-found'){toast(r.message||'Could not save this review.','err');return}
      if(r.ok)s.res[id]=a==='mastered'?'m':'l';else s.ids=s.ids.filter(i=>i!==id);
      save(s);shown=false;render();
    }
    else if(a==='finish'){s=null;save(null);shown=false;onExit()}
    else if(a==='exit'){shown=false;onExit()}
  });
  render(false);
  return {show:()=>{shown=false;s=load();render(false)}};
}
