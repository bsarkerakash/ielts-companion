// Post-submission review: comparison, four-criteria self-evaluation and sentence revisions. Loaded on demand by review.js.
// The submitted answer is never editable. Only the self-evaluation, notes and revisions are written.
import {writingStore as store} from './db-store.js';
import {countWords,hasPlan,LIMITS} from './store.js';
import * as C from './criteria.js';
import {tasksOf,titleOf,reviewStatus,duration,day} from './history.js';
import {DEVICES} from './reference.js';
import {visualHtml,bindVisualFallback,esc} from './visual.js';
import {PLAN_FIELDS} from './engine.js';
import * as Bank from '../qbank/writing/index.js';
import {notebook,LIMITS as NB,norm} from '../notebook-core.js';
import {enterSub} from '../nav.js';

let current=null;
const tn=t=>t==='task1'?'Task 1':'Task 2';
const band=v=>v===null||v===undefined?'Not rated':v.toFixed(1);
const inNotebook=(entries,sentence)=>entries.find(e=>e.skill==='writing'&&norm(e.myMistake)===norm(sentence.slice(0,NB.myMistake).trim()));

export async function mountReview(attemptId,{el,back}={}){
  current?.destroy();
  if(!el)return back?.();
  const route=location.hash;
  let a,ev,all;
  try{[a,ev,all]=await Promise.all([store.getAttempt(attemptId),store.getEvaluation(attemptId),store.revisions()])}
  catch(e){el.innerHTML=`<div class="lib wst"><section class="wbox" role="alert"><h1>This attempt could not be opened</h1><p>${esc(e.message)}</p><button type="button" class="go" data-back>Back to Writing Studio</button></section></div>`;el.querySelector('[data-back]').onclick=()=>back?.();return}
  if(location.hash!==route)return; // the person moved on while it was loading
  if(!a)return back?.();

  const tasks=tasksOf(a),m=a.meta||{};
  const state={criteria:structuredClone(ev?.criteria||{}),detail:structuredClone(ev?.detail||{}),comment:ev?.comment||'',status:ev?.status||'in-progress'};
  let locked=!!ev&&ev.status!=='in-progress',active=tasks[0].id,editing=null,selection='';
  const mine=()=>all.filter(r=>r.attemptId===a.attemptId).sort((x,y)=>String(x.updatedAt).localeCompare(String(y.updatedAt)));
  const cell=(task,key)=>((state.detail[task]??={})[key]??={checks:{},notes:'',weaknesses:'',actions:''});
  const saved=(task,key)=>state.detail[task]?.[key]||{checks:{}};

  const promptHtml=t=>{
    const q=a.custom?null:Bank.getQuestion(t.id),visual=a.custom?.visualAsset||q?.visualAsset;
    const plan=a.plans?.[t.id],note=a.responses[t.id]?.notes;
    return `<details class="wr-card"><summary>Question</summary><p class="wprompt">${esc(t.promptText)}</p>${visualHtml(visual)}</details>
      ${hasPlan({p:plan||{}})||note?.trim()?`<details class="wr-card"><summary>Your planning notes</summary>${(PLAN_FIELDS[t.task]||[]).filter(([k])=>plan?.[k]?.trim()).map(([k,l])=>`<h4>${esc(l)}</h4><p class="wpre">${esc(plan[k])}</p>`).join('')}${note?.trim()?`<p class="wpre">${esc(note)}</p>`:''}</details>`:''}`;
  };
  const modelHtml=t=>{
    const q=a.custom?null:Bank.getQuestion(t.id);
    const linking=`<h4>Linking expressions for ${tn(t.task)}</h4><dl class="wr-dev">${DEVICES[t.task].map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    if(!q)return `<p class="mute">No reference answer is available for this prompt. Assess your response with the checklists below.</p>${linking}`;
    return `<p><span class="wbadge">Target band ${q.modelAnswer.targetBand.toFixed(1)}</span> <span class="mute">${countWords(q.modelAnswer.text)} words. A Companion reference answer, not scored by an examiner.</span></p>
      <p class="wpre">${esc(q.modelAnswer.text)}</p>
      <h4>Key vocabulary</h4><ul>${q.keyVocab.map(v=>`<li><b>${esc(v.term)}</b>: ${esc(v.meaning)}</li>`).join('')}</ul>
      ${q.expressions?.length?`<h4>Useful expressions from this answer</h4><ul>${q.expressions.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}${linking}`;
  };
  const criterionHtml=(t,c,i)=>{
    const k=t.task,d=saved(k,c.key),name=`${k}-${c.key}`;
    return `<details class="wr-crit" data-crit="${c.key}"${i?'':' open'}><summary><span>${i+1}. ${c.name}</span><span class="wbadge" data-chip></span></summary>
      <p class="wr-about">${c.about}</p>
      <fieldset class="wr-checks"><legend>Self-assessment checklist</legend>${c.checks.map(([id,label])=>`<div class="wr-check" role="group" aria-label="${esc(label)}"><span>${label}</span><span class="wr-yn">${[['yes','Yes'],['no','Not yet']].map(([v,l])=>`<label><input type="radio" name="${name}-${id}" value="${v}" data-check="${id}"${d.checks?.[id]===v?' checked':''}> ${l}</label>`).join('')}</span></div>`).join('')}</fieldset>
      <label class="wr-band">Estimated band (optional)<select data-band><option value="">Not rated</option>${C.BAND_STEPS.map(v=>`<option value="${v}"${state.criteria[k]?.[c.key]===v?' selected':''}>${v.toFixed(1)}</option>`).join('')}</select></label>
      <label>Personal notes<textarea rows="3" data-text="notes" maxlength="${LIMITS.notes}">${esc(d.notes)}</textarea></label>
      <div class="wr-found" data-found></div>
      <label>Weaknesses I identified<textarea rows="2" data-text="weaknesses" maxlength="${LIMITS.notes}">${esc(d.weaknesses)}</textarea></label>
      <label>My revision actions<textarea rows="2" data-text="actions" maxlength="${LIMITS.notes}">${esc(d.actions)}</textarea></label></details>`;
  };
  const taskHtml=t=>`<section data-task-panel="${esc(t.id)}">${promptHtml(t)}
    <div class="wr-compare">
      <article class="wr-card"><div class="wr-h"><h2>Your response</h2><span class="wbadge">${a.wordCounts?.[t.id]??countWords(a.responses[t.id]?.text)} words · minimum ${t.minWords}</span></div>
        <p class="wpre wr-own" tabindex="0">${a.responses[t.id]?.text?.trim()?esc(a.responses[t.id].text):'<span class="mute">Nothing was written for this task.</span>'}</p></article>
      <article class="wr-card"><div class="wr-h"><h2>Reference answer</h2><button type="button" class="clr" data-act="reveal" aria-expanded="false">Reveal reference answer</button></div>
        <p class="mute" data-hint>Hidden so you can judge your own work first.</p><div class="wr-model" hidden></div></article></div>
    <section class="wr-eval" data-eval="${t.task}" aria-label="Self-evaluation for ${tn(t.task)}"><h2>Self-evaluation: ${tn(t.task)}</h2>
      ${C.criteriaFor(t.task).map((c,i)=>criterionHtml(t,c,i)).join('')}<p class="wr-score" data-score role="status"></p></section></section>`;

  el.innerHTML=`<div class="lib wst wr" style="--m:#4f46e5">
    <button type="button" class="clr" data-act="back">← Back to Writing Studio</button>
    <header class="wr-top"><h1>Review: ${esc(titleOf(a))}</h1>
      <p class="wr-meta"><span class="wbadge">${a.mode==='exam'?'Exam':'Practice'} Mode</span><span>${esc(day(a.submittedAt))}</span><span>Time used: ${duration(a.elapsedSeconds)}</span><span class="st" data-status></span></p>
      ${m.finishReason==='time-expired'?'<p class="wnote">Time ran out. Your answer was saved as it was.</p>':''}</header>
    ${tasks.length>1?`<div class="ltabs" role="group" aria-label="Task">${tasks.map(t=>`<button type="button" data-tab="${esc(t.id)}">${tn(t.task)}</button>`).join('')}</div>`:''}
    ${tasks.map(taskHtml).join('')}
    <section class="wr-card"><h2>Sentence revisions</h2><p class="mute">Improve individual sentences. Your submitted answer stays unchanged.</p>
      <ul class="wr-revs"></ul>
      <form class="wform wr-form" novalidate>
        <p><button type="button" class="clr" data-act="pick">Use the text I selected in my response</button></p>
        <label>Original sentence<textarea name="original" rows="2" maxlength="${NB.myMistake}"></textarea></label>
        <label>Improved sentence<textarea name="revised" rows="2" maxlength="${NB.correction}"></textarea></label>
        <label>Why it is better<textarea name="note" rows="2" maxlength="${NB.note}"></textarea></label>
        <label>Category<select name="category"><option value="">Choose a category</option>${C.CATEGORIES.map(([g,list])=>`<optgroup label="${g}">${list.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <p class="werr" role="alert"></p>
        <p class="wacts"><button type="submit" class="go">Save revision</button><button type="button" class="clr" data-act="cancel-edit" hidden>Cancel edit</button></p></form>
      <p><a class="wr-link" href="#notebook">Open the Error &amp; Revision Notebook</a></p></section>
    <section class="wr-card wform"><h2>Personal notes and review status</h2>
      <label>Notes on this attempt<textarea rows="4" data-comment maxlength="${LIMITS.notes}">${esc(state.comment)}</textarea></label>
      <p class="wr-score" data-combined role="status" hidden></p>
      <p class="mute">Self-assessed figures are your own estimates. They are not official IELTS scores.</p>
      <p class="wacts"><button type="button" class="go" data-act="done"></button><span data-save role="status"></span></p></section></div>`;
  const root=el.firstElementChild,$=q=>root.querySelector(q),$$=q=>[...root.querySelectorAll(q)];
  const ac=new AbortController(),on=(target,type,fn)=>target.addEventListener(type,fn,{signal:ac.signal});
  const destroy=()=>{flush();ac.abort();if(current?.destroy===destroy)current=null};
  current={destroy};

  /* ---------- saving (ordered, debounced; flushed on leave and on backgrounding) ---------- */
  let dirty=false,timer=0,chain=Promise.resolve(),failed=false;
  const say=(text,bad)=>{const x=$('[data-save]');x.textContent=text;x.classList.toggle('werr',!!bad)};
  function flush(){
    clearTimeout(timer);if(!dirty)return chain;dirty=false;
    const copy=structuredClone(state);
    return chain=chain.then(async()=>{
      try{
        const anything=copy.status==='reviewed'||copy.comment.trim()||Object.values(copy.criteria).some(c=>C.ratedCount(c))||Object.values(copy.detail).some(t=>Object.values(t).some(d=>Object.keys(d.checks||{}).length||`${d.notes}${d.weaknesses}${d.actions}`.trim()));
        ev=anything?await store.saveEvaluation({attemptId:a.attemptId,...copy}):(await store.clearEvaluation(a.attemptId),null);
        failed=false;say('Saved');paintStatus();
      }catch(e){failed=true;dirty=true;say(`Not saved: ${e.message}`,true)}
    });
  }
  const schedule=()=>{dirty=true;say('Saving…');clearTimeout(timer);timer=setTimeout(flush,500)};

  /* ---------- painting ---------- */
  const paintStatus=()=>{const s=$('[data-status]'),label=reviewStatus(ev);s.textContent=label;s.className='st'+(label==='Reviewed'?' ok':label==='Not reviewed'?'':' ip')};
  const paintScores=()=>{
    const by={};
    for(const t of tasks){
      const c=state.criteria[t.task],v=by[t.task]=C.indicative(c),box=$(`[data-eval="${t.task}"] [data-score]`);
      box.textContent=v===null?`Rate all four criteria to see an indicative estimate (${C.ratedCount(c)} of 4 rated).`:`Self-assessed indicative estimate for ${tn(t.task)}: Band ${v.toFixed(1)}. Not an official IELTS score.`;
      box.classList.toggle('on',v!==null);
      $$(`[data-eval="${t.task}"] [data-crit]`).forEach(d=>{
        const key=d.dataset.crit,checks=saved(t.task,key).checks||{},found=C.weaknessesOf(t.task,key,checks),total=d.querySelectorAll('.wr-check').length;
        d.querySelector('[data-chip]').textContent=`${Object.keys(checks).length}/${total} checked · ${band(c?.[key])}`;
        d.querySelector('[data-found]').innerHTML=found.length?`<h4>From your checklist</h4><ul>${found.map(f=>`<li><b>${f.weakness}</b><br>Try this: ${f.action}</li>`).join('')}</ul>`:'';
      });
    }
    if(tasks.length>1){
      const v=C.combined(by.task1??null,by.task2??null),box=$('[data-combined]');box.hidden=v===null;box.classList.add('on');
      if(v!==null)box.textContent=`Self-assessed indicative estimate for both tasks (Task 2 counts twice): Band ${v.toFixed(1)}. Not an official IELTS score.`;
    }
  };
  const paintLock=()=>{
    $$('.wr-eval :is(input,select),.wr-form :is(input,select,textarea,button)').forEach(x=>x.disabled=locked);
    $$('.wr-eval textarea,[data-comment]').forEach(x=>x.readOnly=locked);
    $('.wr-form').hidden=locked;
    $('[data-act=done]').textContent=locked?'Edit self-evaluation':ev&&ev.status!=='in-progress'?'Finish editing':'Mark as reviewed';
  };
  const paintRevisions=()=>{
    const task=tasks.find(t=>t.id===active),entries=notebook.list();
    const list=mine().filter(r=>!r.taskId||r.taskId===active);
    const times=cat=>all.filter(r=>r.category===cat).length;
    $('.wr-revs').innerHTML=list.map(r=>`<li data-rev="${esc(r.id)}"><p><span class="wbadge">${esc(C.categoryLabel(r.category))}</span> ${tasks.length>1?`<span class="wbadge">${tn(task.task)}</span>`:''} ${r.category&&times(r.category)>1?`<span class="st ip">Recurring: ${times(r.category)} revisions logged</span>`:''}</p>
      <p class="wr-old"><b>Original:</b> ${esc(r.original)}</p><p class="wr-new"><b>Improved:</b> ${esc(r.revised)}</p>${r.note?`<p class="wpre"><b>Why:</b> ${esc(r.note)}</p>`:''}
      <p class="wacts">${inNotebook(entries,r.original)?'<span class="st ok">In Error Notebook</span>':'<button type="button" class="clr" data-act="flag">Add to Error Notebook</button>'}${locked?'':'<button type="button" class="wlink" data-act="edit">Edit</button><button type="button" class="wlink" data-act="delete">Delete</button>'}</p><p class="werr" role="status"></p></li>`).join('')||'<li class="mute">No sentence revisions for this task yet.</li>';
  };
  const resetForm=()=>{editing=null;$('.wr-form').reset();$('.wr-form .werr').textContent='';$('[data-act=cancel-edit]').hidden=true};
  const show=id=>{
    active=id;
    $$('[data-task-panel]').forEach(p=>p.hidden=p.dataset.taskPanel!==id);
    $$('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===id));
    selection='';resetForm();paintRevisions();
  };

  /* ---------- events ---------- */
  const target=x=>{const task=x.closest('[data-eval]')?.dataset.eval,key=x.closest('[data-crit]')?.dataset.crit;return task&&key?{task,key}:null};
  on(root,'input',e=>{
    const x=e.target;if(locked)return;
    if(x.hasAttribute('data-comment')){state.comment=x.value;return schedule()}
    if(x.dataset.text){const t=target(x);cell(t.task,t.key)[x.dataset.text]=x.value;schedule()}
  });
  on(root,'change',e=>{
    const x=e.target,t=target(x);if(!t||locked)return;
    if(x.dataset.check)cell(t.task,t.key).checks[x.dataset.check]=x.value;
    else if(x.hasAttribute('data-band'))(state.criteria[t.task]??=Object.fromEntries(C.KEYS.map(k=>[k,null])))[t.key]=x.value===''?null:Number(x.value);
    else return;
    paintScores();schedule();
  });
  on(root,'click',async e=>{
    const tab=e.target.closest('[data-tab]');if(tab)return show(tab.dataset.tab);
    const b=e.target.closest('[data-act]');if(!b)return;
    const act=b.dataset.act,row=b.closest('[data-rev]'),rev=row&&all.find(r=>r.id===row.dataset.rev);
    if(act==='back'){await flush();if(failed&&!confirm('Your latest changes could not be saved. Leave anyway?'))return;history.back()}
    else if(act==='reveal'){
      const card=b.closest('article'),model=card.querySelector('.wr-model'),open=model.hidden;
      if(open&&!model.childElementCount)model.innerHTML=modelHtml(tasks.find(t=>t.id===active));
      model.hidden=!open;card.querySelector('[data-hint]').hidden=open;b.setAttribute('aria-expanded',open);b.textContent=open?'Hide reference answer':'Reveal reference answer';
    }
    else if(act==='done'){
      if(locked)locked=false;
      else{state.status='reviewed';dirty=true;await flush();if(failed){state.status=ev?.status||'in-progress';return}locked=true;resetForm()}
      paintLock();paintRevisions();
    }
    else if(act==='pick'){
      const err=$('.wr-form .werr');
      if(!selection){err.textContent='First highlight a sentence in "Your response", then press this button.';return}
      err.textContent=selection.length>NB.myMistake?`The selection was shortened to ${NB.myMistake} characters.`:'';
      $('[name=original]').value=selection.slice(0,NB.myMistake);$('[name=revised]').focus();
    }
    else if(act==='cancel-edit')resetForm();
    else if(act==='edit'&&rev){
      editing=rev.id;for(const n of ['original','revised','note','category'])$(`.wr-form [name=${n}]`).value=rev[n]||'';
      $('[data-act=cancel-edit]').hidden=false;$('[name=revised]').focus();
    }
    else if(act==='delete'&&rev){
      if(!confirm('Delete this sentence revision? Any Error Notebook entry made from it is kept.'))return;
      try{await store.deleteRevision(rev.id);all=all.filter(r=>r.id!==rev.id);if(editing===rev.id)resetForm();paintRevisions()}catch(err){row.querySelector('.werr').textContent=err.message}
    }
    else if(act==='flag'&&rev){
      // Writes through the notebook's own add(). No questionId is sent: with all of source, attempt and question present the notebook
      // would treat every sentence from one attempt as the same record.
      if(!inNotebook(notebook.list(),rev.original)){
        const r=notebook.add({skill:'writing',title:`Writing: ${C.categoryLabel(rev.category)}`,myMistake:rev.original,correction:rev.revised,note:rev.note,sourceModule:'writing',attemptId:a.attemptId});
        if(!r.ok){row.querySelector('.werr').textContent=r.message;return}
      }
      paintRevisions();
    }
  });
  on(root,'submit',async e=>{
    e.preventDefault();if(locked)return;
    const f=e.target,v=Object.fromEntries(['original','revised','note','category'].map(n=>[n,f.querySelector(`[name=${n}]`).value.trim()])),err=f.querySelector('.werr');
    if(!v.original||!v.revised)return void(err.textContent='Enter both the original and the improved sentence.');
    if(norm(v.original)===norm(v.revised)&&v.original===v.revised)return void(err.textContent='The improved sentence is the same as the original.');
    if(!v.category)return void(err.textContent='Choose a category.');
    const same=mine().find(r=>r.id!==editing&&r.original===v.original&&r.revised===v.revised);
    if(same)return void(err.textContent='This revision is already saved.');
    // frozen while saving, so that the reset below cannot wipe text typed in the meantime
    const fields=[...f.querySelectorAll('input,select,textarea,button')];fields.forEach(x=>x.disabled=true);
    try{
      const r=await store.saveRevision({id:editing||undefined,attemptId:a.attemptId,taskId:active,...v});
      all=[...all.filter(x=>x.id!==r.id),r];resetForm();paintRevisions();
    }catch(x){err.textContent=x.message}finally{fields.forEach(x=>x.disabled=locked)}
  });
  on(document,'selectionchange',()=>{
    const s=document.getSelection(),text=String(s||'').trim();
    if(text&&s.anchorNode?.parentElement?.closest('.wr-own')&&root.contains(s.anchorNode))selection=text;
  });
  on(document,'visibilitychange',()=>{if(document.hidden)flush()});
  on(window,'pagehide',()=>flush());
  on(window,'hashchange',destroy);
  // Device or browser Back. The check is deferred so that an in-app link to another section is not overwritten by the hub.
  enterSub();
  on(window,'popstate',async()=>{
    const leave=flush();destroy();await leave;
    setTimeout(()=>{if(root.isConnected&&location.hash===route)back?.()},0);
  });

  bindVisualFallback(root);paintStatus();paintScores();show(active);paintLock();
  scrollTo(0,0);
}
