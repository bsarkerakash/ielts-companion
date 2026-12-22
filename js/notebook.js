// Error & Revision Notebook (#notebook). Loaded on demand by the router in app.js, like grammar.js and pronunciation.js.
// Step 1A: shell, live 4-stat overview, Add Error modal. Step 2B: polished cards. Step 2A: combined status + skill pills and a text search (in-memory, nothing new is stored). Step 1B: every saved error is listed with Edit (same modal form), Delete (confirmation) and a needs-review / mastered toggle.
// Storage and rules live in notebook-core.js (localStorage 'ielts_error_notebook_v1', no IndexedDB). Step 4A: Revision Quiz tab (notebook-quiz.js).
import {notebook,SKILLS,LIMITS,NOTEBOOK_EVENT,filterEntries} from './notebook-core.js';
import {mountQuiz,hasSession} from './notebook-quiz.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const BOOK='M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14';
const MODS=['listening','reading','writing','speaking'];
const STATS=[['total','Total'],['needsReview','Needs Review'],['mastered','Mastered'],['totalReviews','Total Reviews']];

export const statsHtml=s=>`<ul>${STATS.map(([k,l])=>`<li><strong data-stat="${k}">${s[k]}</strong><span>${l}</span></li>`).join('')}</ul>`;
const date=iso=>{const d=new Date(iso);return Number.isNaN(+d)?'':d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})};
// Step 2B card: compact metadata row, then the mistake and the correct form side by side in strong contrast, then an optional note.
// Notes use the hint font (Hind Siliguri); a note containing Bengali script is also tagged lang="bn". Last-reviewed is not stored yet (Step 4), so the dates are created and, when different, updated.
// Step 4A: Save to Library. Copies the card into the Personal Library (kind note); the notebook entry, its status and review data are never written.
const libFb=new Map(),LIB_MSG={saved:'Saved',exists:'Already in Library',error:'Could not save',off:'Library unavailable'};
const LIB_SKILL={listening:'Listening',reading:'Reading',writing:'Writing',speaking:'Speaking',grammar:'Grammar',vocabulary:'Vocabulary',pronunciation:'Speaking'};
const libItem=e=>({kind:'note',skill:LIB_SKILL[e.skill]||'General',title:e.title,content:['Mistake: '+e.myMistake,e.correction&&'Correction: '+e.correction,e.note&&'Explanation: '+e.note].filter(Boolean).join('\n\n'),tags:['mistake'],sourceModule:'notebook',sourceId:e.id});
const libSave=e=>{let r;try{r=window.IELTSLibrary?window.IELTSLibrary.saveMaterial(libItem(e)):{status:'off'}}catch{r={status:'error'}}const s=LIB_MSG[r.status]?r.status:'error';libFb.set(e.id,s);return s};
const BN=/[\u0980-\u09FF]/,nice=t=>cap(String(t||'').replace(/[-_]+/g,' ').trim());
const row=e=>{const m=e.status==='mastered',ed=e.updatedAt!==e.createdAt,src=nice(e.sourceModule);
  return `<li class="nb-r ${MODS.includes(e.skill)?e.skill:''}${m?' is-mastered':''}" data-id="${esc(e.id)}">
  <div class="nb-meta"><span class="nb-sk">${esc(cap(e.skill))}</span>${src?`<span class="nb-src" title="Source">${esc(src)}</span>`:''}<span class="nb-st ${m?'ok':'rev'}">${m?'Mastered':'Needs review'}</span><span class="nb-rc" title="Times reviewed">Reviewed ${e.reviewCount}\u00d7</span><time class="nb-dt" datetime="${esc(e.createdAt)}">Added ${esc(date(e.createdAt))}</time>${e.lastReviewedAt?`<time class="nb-dt" datetime="${esc(e.lastReviewedAt)}">Last reviewed ${esc(date(e.lastReviewedAt))}</time>`:''}${ed?`<time class="nb-dt" datetime="${esc(e.updatedAt)}">Updated ${esc(date(e.updatedAt))}</time>`:''}</div>
  <h3 class="nb-ti">${esc(e.title)}</h3>
  <div class="nb-cmp${e.correction?'':' solo'}"><div class="nb-bad"><span class="nb-lb">\u2715 My mistake</span><p>${esc(e.myMistake)}</p></div>${e.correction?`<div class="nb-good"><span class="nb-lb">\u2713 Correct form</span><p>${esc(e.correction)}</p></div>`:''}</div>
  ${e.note?`<p class="nb-note"${BN.test(e.note)?' lang="bn"':''}><span class="nb-lb">Note</span>${esc(e.note)}</p>`:''}
  <div class="nb-acts"><button type="button" class="nb-b ghost sm" data-a="toggle">${m?'Mark needs review':'Mark mastered'}</button><button type="button" class="nb-b ghost sm" data-a="edit">Edit</button><button type="button" class="nb-b ghost sm dng" data-a="delete">Delete</button><button type="button" class="nb-b ghost sm" data-a="tolib">Save to Library</button><span class="lib-fb ${libFb.get(e.id)||''}" role="status">${libFb.has(e.id)?LIB_MSG[libFb.get(e.id)]:''}</span></div></li>`};
const STATUS_PILLS=[['all','All'],['needs-review','Needs Review'],['mastered','Mastered']];
const SKILL_PILLS=[['all','All Skills'],...['listening','reading','writing','speaking','grammar','vocabulary','pronunciation'].map(k=>[k,cap(k)])];
const pills=(name,list,cur,label)=>`<div class="nb-pills" role="group" aria-label="${label}">${list.map(([v,l])=>`<button type="button" class="nb-pill" data-a="pill" data-f="${name}" data-v="${v}" aria-pressed="${v===cur}">${l}</button>`).join('')}</div>`;
const controlsHtml=f=>`${pills('status',STATUS_PILLS,f.status,'Filter by status')}${pills('skill',SKILL_PILLS,f.skill,'Filter by skill')}<input type="search" class="nb-q" name="q" value="${esc(f.q)}" placeholder="Search title, mistake, correction or note" aria-label="Search errors" autocomplete="off">`;
const listHtml=(shown,total,active)=>shown.length
  ?`<h2>Saved errors</h2>${active?`<p class="nb-cnt">Showing ${shown.length} of ${total}</p>`:''}<ol class="nb-l">${shown.map(row).join('')}</ol>`
  :`<div class="nb-empty"><h2>No matching errors</h2><p>Nothing saved matches the current filters or search.</p><button type="button" class="nb-b ghost" data-a="reset">Reset Filters</button></div>`;
const emptyHtml=addBtn=>`<div class="nb-empty"><h2>No errors saved yet</h2><p>Add a mistake you made in practice, with the correct version, so you can revise it later.</p><p class="bn" lang="bn">প্র্যাকটিসে করা ভুল সঠিক উত্তরসহ এখানে যোগ করুন, পরে আবার দেখার জন্য।</p>${addBtn}</div>`;

const formHtml=(e)=>`<form class="nb-form" novalidate><div class="nb-mh"><h2 id="nb-mt">${e?'Edit error':'Add error'}</h2><button type="button" class="nb-x" data-a="close" aria-label="Close">✕</button></div>
  <div class="nb-mb">
    <label>Skill<select name="skill">${SKILLS.map(s=>`<option value="${s}"${e&&e.skill===s?' selected':''}>${cap(s)}</option>`).join('')}</select></label>
    <label>Title<input name="title" maxlength="${LIMITS.title}" autocomplete="off" required placeholder="e.g. Missed a plural in a sentence completion" value="${esc(e?.title)}"></label>
    <label>What I got wrong<textarea name="myMistake" maxlength="${LIMITS.myMistake}" required placeholder="What you wrote, said or chose">${esc(e?.myMistake)}</textarea></label>
    <label>Correct answer <small>(optional)</small><textarea name="correction" maxlength="${LIMITS.correction}">${esc(e?.correction)}</textarea></label>
    <label>Why it was wrong <small>(optional)</small><textarea name="note" maxlength="${LIMITS.note}">${esc(e?.note)}</textarea></label>
  </div>
  <div class="nb-mf"><p role="alert"></p><button type="button" class="nb-b ghost" data-a="close">Cancel</button><button type="submit" class="nb-b pri">${e?'Save changes':'Save error'}</button></div></form>`;
const confirmHtml=e=>`<div class="nb-form nb-conf"><div class="nb-mh"><h2 id="nb-mt">Delete this error?</h2><button type="button" class="nb-x" data-a="close" aria-label="Close">✕</button></div><div class="nb-mb"><p><strong>${esc(e.title)}</strong></p><p>This removes it from your notebook. It can\u2019t be undone.</p></div><div class="nb-mf"><button type="button" class="nb-b ghost" data-a="close">Cancel</button><button type="button" class="nb-b dng-pri" data-a="confirm-delete">Delete</button></div></div>`;

export async function notebookPage(el,{toast=()=>{}}={}){
  const addBtn='<button type="button" class="nb-b pri" data-a="add">+ Add Error</button>';
  el.innerHTML=`<div class="nb speaking">
  <header class="nb-h"><span class="ib" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${BOOK}"/></svg></span>
    <div class="nb-t"><h1>Error &amp; Revision Notebook</h1><p>Keep every mistake in one place, with the correct version, so you can revise it before the exam.</p><p class="bn" lang="bn">আপনার ভুলগুলো এক জায়গায় রাখুন এবং পরীক্ষার আগে আবার দেখুন।</p></div>
    ${addBtn}</header>
  <section class="card nb-ov" aria-label="Overview" aria-live="polite"></section>
  <div class="nb-tabs" role="group" aria-label="Notebook view"><button type="button" class="nb-pill" data-a="tab" data-v="list" aria-pressed="true">Notebook</button><button type="button" class="nb-pill" data-a="tab" data-v="quiz" aria-pressed="false">Revision Quiz</button></div>
  <section class="card nb-body" aria-label="Saved errors"><div class="nb-fc" hidden></div><div class="nb-res" aria-live="polite"></div></section>
  <section class="card nb-quiz" aria-label="Revision Quiz" hidden></section>
  <dialog class="nb-modal" id="nb-dlg" aria-labelledby="nb-mt"></dialog></div>`;
  const root=el.querySelector('.nb'),dlg=root.querySelector('#nb-dlg'),ov=root.querySelector('.nb-ov'),body=root.querySelector('.nb-body'),fc=body.querySelector('.nb-fc'),res=body.querySelector('.nb-res');
  let opener=null,editId=null,delId=null;
  const F0={status:'all',skill:'all',q:''};let flt={...F0};
  fc.innerHTML=controlsHtml(flt);const qIn=fc.querySelector('.nb-q');
  const syncCtl=()=>{fc.querySelectorAll('.nb-pill').forEach(b=>b.setAttribute('aria-pressed',String(flt[b.dataset.f]===b.dataset.v)));if(qIn.value!==flt.q)qIn.value=flt.q};
  // Overview always counts every saved error; filters only change which cards are listed. The search box is never re-rendered, so typing keeps focus.
  const paint=()=>{
    const all=notebook.list();ov.innerHTML=statsHtml(notebook.stats());
    fc.hidden=!all.length;
    res.innerHTML=all.length?listHtml(filterEntries(all,flt),all.length,flt.status!=='all'||flt.skill!=='all'||!!flt.q.trim()):emptyHtml(addBtn);
  };
  paint();
  // Step 4A: tabs. The quiz is built on first visit and resumes its queue after a refresh (sessionStorage).
  const qz=root.querySelector('.nb-quiz');let quiz=null;
  const tab=v=>{const q=v==='quiz';body.hidden=q;qz.hidden=!q;root.querySelectorAll('[data-a=tab]').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.v===v)));
    if(q){if(quiz)quiz.show();else quiz=mountQuiz(qz,{notebook,toast,onExit:()=>tab('list')})}else paint()};
  if(hasSession())tab('quiz');
  const show=(html,btn,focus)=>{opener=btn||null;dlg.innerHTML=html;dlg.showModal();dlg.querySelector(focus)?.focus()};
  const open=(btn,entry)=>{editId=entry?entry.id:null;show(formHtml(entry),btn,'[name=title]')};
  dlg.addEventListener('close',()=>{dlg.innerHTML='';editId=delId=null;opener?.isConnected&&opener.focus()});
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  dlg.addEventListener('submit',e=>{
    e.preventDefault();const f=e.target.closest('.nb-form');if(!f)return;
    const msg=f.querySelector('[role=alert]'),v=Object.fromEntries([...f.querySelectorAll('[name]')].map(i=>[i.name,i.value]));
    const bad=r=>{msg.textContent=r.message||'Could not save.';if(r.code==='invalid')f.querySelector(v.title.trim()?'[name=myMistake]':'[name=title]').focus()};
    if(editId){
      const r=notebook.update(editId,v);
      if(r.code==='not-found'){dlg.close();paint();toast('That error no longer exists.');return}
      if(!r.ok){if(r.code==='duplicate')msg.textContent='Another saved error already matches this. Nothing was changed.';else bad(r);return}
      dlg.close();paint();toast(r.unchanged?'No changes to save.':'Error updated.');return;
    }
    const r=notebook.add({...v,sourceModule:'manual'});
    if(!r.ok){bad(r);return}
    if(r.duplicate){msg.textContent='That error is already saved.';return}
    dlg.close();paint();toast('Error saved.');
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button[data-a]');if(!b)return;
    const a=b.dataset.a,id=b.closest('[data-id]')?.dataset.id,en=id?notebook.get(id):null;
    if(a==='tab')tab(b.dataset.v);
    else if(a==='add')open(b);
    else if(a==='close')dlg.close();
    else if(a==='pill'){flt[b.dataset.f]=b.dataset.v;syncCtl();paint()}
    else if(a==='reset'){flt={...F0};syncCtl();paint();qIn.focus()}
    else if(a==='confirm-delete'){
      const r=notebook.remove(delId);dlg.close();paint();
      toast(r.ok?'Error deleted.':r.code==='not-found'?'That error was already deleted.':(r.message||'Could not delete.'));
    }else if(!id)return;
    else if(!en){paint();toast('That error no longer exists.')}
    else if(a==='tolib'){const s=libSave(en),fb=b.parentElement.querySelector('.lib-fb');fb.className='lib-fb '+s;fb.textContent=LIB_MSG[s]}
    else if(a==='edit')open(b,en);
    else if(a==='delete'){delId=id;show(confirmHtml(en),b,'[data-a=close].ghost')}
    else if(a==='toggle'){
      const r=notebook.update(id,{status:en.status==='mastered'?'needs-review':'mastered'});
      paint();toast(r.ok?(r.entry.status==='mastered'?'Marked as mastered.':'Marked as needs review.'):(r.message||'Could not update.'));
    }
  });
  qIn.addEventListener('input',()=>{flt.q=qIn.value;paint()});
  // Stats stay live when an error is added elsewhere (another tab, or a later auto-hook).
  const sync=()=>{if(!el.isConnected){removeEventListener(NOTEBOOK_EVENT,sync);removeEventListener('storage',onStore);return}if(!dlg.open)paint();else ov.innerHTML=statsHtml(notebook.stats())};
  const onStore=e=>{if(e.key==null||e.key==='ielts_error_notebook_v1')sync()};
  addEventListener(NOTEBOOK_EVENT,sync);addEventListener('storage',onStore);
}
