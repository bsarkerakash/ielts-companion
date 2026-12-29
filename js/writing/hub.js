// Writing Studio hub (#writing), loaded on demand by library.js. Reuses the shared library chrome (.lib, .tc, .seg ...).
import {FILTER_BTN} from '../filter-sheet.js';
import * as Bank from '../qbank/writing/index.js';
import {writingStore as store} from './db-store.js';
import {statusOf,recoverJournal,newId,countWords} from './store.js';
import {openWritingStudio} from './studio.js';
import {visualHtml,bindVisualFallback,esc} from './visual.js';
import {mountLearn} from './learn.js';
import {mountLibrary} from './reflib.js';
import {mountNotebook} from './wnotebook.js';
import {openWritingReview} from './review.js';
import {historyOf,TYPE_LABEL,duration,day} from './history.js';

const ICON={tests:'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',learn:'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5',evaluation:'M4 6h16M4 12h10M4 18h7M15 17l2 2 4-5',notebook:'M6 3h13v18H6zM10 8h5M10 12h5M3 7h3M3 17h3',library:'M5 4v16M10 4v16M14 5l5 15',search:'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
const NAV=[['tests','Writing Tests','Full 60-minute writing tests.','#4f46e5'],['learn','Learn to Write','Lessons, techniques and exercises.','#059669'],['evaluation','Writing Evaluation','The four criteria and self-evaluation.','#d97706'],['notebook','Writing Notebook','Essays, corrections and revision notes.','#db2777'],['library','Band 9 Writing Library','Model essays, vocabulary and structures.','#7c3aed']];
const QUICK=[['all','All'],['task1','Task 1 (Visuals)'],['task2','Task 2 (Essays)'],['full','Full Test (60m)']];
const CLS={'Not started':'av','Draft saved':'ip','In progress':'ip',Submitted:'ip',Reviewed:'ok'};
const CRITERIA=[['Task Achievement / Task Response','Task 1: report the key features with an overview. Task 2: answer every part and keep a clear position.'],['Coherence and Cohesion','Organise ideas logically, paragraph clearly and link sentences without overusing connectors.'],['Lexical Resource','Use a range of precise words and natural collocations, spelled correctly.'],['Grammatical Range and Accuracy','Mix sentence structures and keep errors and punctuation slips rare.']];
const opt=(v,l,sel)=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(l)}</option>`;

const bankCards=()=>[
  ...Bank.listFullTests().map(f=>({id:f.id,type:'full',title:f.title,badge:'Full Test · 60 min',sub:'Task 1 + Task 2',origin:'Companion original',topics:[f.category,...[f.task1Id,f.task2Id].map(i=>Bank.getQuestion(i).category)],text:[f.task1Id,f.task2Id].map(i=>Bank.getQuestion(i).promptText).join(' ')})),
  ...Bank.listQuestions().map(q=>({id:q.id,type:q.task,title:q.title,badge:`${Bank.TASKS[q.task].label} · ${q.minWords} words`,sub:Bank.subTypeLabel(q.task,q.subType),origin:'Companion original',topics:[q.category],text:`${q.promptText} ${q.tags.join(' ')}`}))];
const customCard=p=>({id:p.questionId,type:p.task,title:p.title,badge:`${Bank.TASKS[p.task].label} · ${Bank.TASKS[p.task].minWords} words`,sub:Bank.subTypeLabel(p.task,p.subType)||'Custom',origin:'Your prompt',topics:['Your prompts'],text:p.promptText,custom:p});

// Downscale an attached picture so drafts and backups stay small. Transparency is flattened onto white.
async function readImage(file){
  if(!file.type.startsWith('image/'))throw new Error('Choose an image file (PNG, JPEG, WebP or SVG).');
  if(file.size>10e6)throw new Error('That image is larger than 10 MB. Choose a smaller one.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode().catch(()=>{throw new Error('That image could not be opened.')});
    const w=img.naturalWidth||800,h=img.naturalHeight||600,k=Math.min(1,1400/Math.max(w,h)),c=document.createElement('canvas');
    c.width=Math.round(w*k);c.height=Math.round(h*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',.86);
  }finally{URL.revokeObjectURL(url)}
}

let kept=null; // hub choices, restored when returning from the editor or review
export async function writingHub(el,keep=false){
  const ui=keep&&kept?kept:{view:history.state?.tab||'tests',lesson:history.state?.lesson,mode:'exam',cat:'all',quick:'all',status:'all',src:'all',q:''};
  kept=ui;
  let snap={drafts:[],attempts:[],revisions:[],prompts:[],evaluations:[],notes:[]},failed='';
  const load=async()=>{try{await recoverJournal(store);snap=await store.snapshot();failed=''}catch(e){failed=e.message}};
  await load();

  el.innerHTML=`<div class="lib wst" style="--m:#c2410c">
   <header class="lhead"><span class="lic">${svg('tests')}</span><div><small>IELTS Academic · Writing</small><h1>Writing Tests</h1><p>Task 1 + 2 · 60 min</p></div><a class="btn sec tipsbtn" href="#tips-writing"><span class="f">Tips &amp; Tricks</span><span class="s">Tips</span></a><button type="button" class="btn sec tipsbtn pronbtn" data-custom><span class="f">Add your own prompt</span><span class="s">+ Prompt</span></button></header>
   <div class="seg" role="group" aria-label="Mode"><button type="button" data-mode="exam">Exam Mode</button><button type="button" data-mode="practice">Practice Mode</button></div>
   <nav class="wsec" aria-label="Writing sections">${NAV.map(([k,t])=>`<button type="button" class="btn sec" data-view="${k}">${svg(k)}<span class="f">${t.replace('Band 9 Writing ','Band 9 ').replace('Writing ','')}</span><span class="s">${{tests:'Tests',learn:'Learn',evaluation:'Evaluate',notebook:'Notebook',library:'Band 9'}[k]}</span></button>`).join('')}</nav>
   ${failed?`<p class="wnote" role="alert">Saved writing could not be read (${esc(failed)}). You can still browse the questions.</p>`:''}
   <div id="wpanel"></div><dialog class="wd" aria-labelledby="wdt"></dialog></div>`;
  const root=el.querySelector('.wst'),panel=root.querySelector('#wpanel'),dlg=root.querySelector('dialog');
  const cards=()=>[...bankCards(),...snap.prompts.map(customCard)];
  const info=c=>statusOf(snap,c.id,ui.mode);
  const lastDone=id=>historyOf(snap).find(r=>r.questionId===id&&r.mode===ui.mode);
  const historyList=(rows,empty)=>rows.length?`<ul class="wr-hist">${rows.map(r=>`<li><div><h3>${esc(r.title)}</h3>
      <p class="wr-meta"><span class="wbadge">${TYPE_LABEL[r.taskType]}</span><span>${r.mode==='exam'?'Exam':'Practice'} Mode</span><span>${esc(day(r.date))}</span><span>${duration(r.duration)}</span><span>${r.words} words</span>${r.estimate===null?'':`<span>Self-estimate ${r.estimate.toFixed(1)}</span>`}</p></div>
      <span class="st ${r.status==='Reviewed'?'ok':r.status==='Not reviewed'?'':'ip'}">${r.status}</span>
      <button type="button" class="clr" data-review="${esc(r.attemptId)}">Review<span class="wx-sr"> ${esc(r.title)}, ${esc(day(r.date))}</span></button></li>`).join('')}</ul>`:`<p class="mute">${empty}</p>`;

  const pressed=()=>root.querySelectorAll('[data-mode],[data-view],[data-cat],[data-quick]').forEach(b=>b.setAttribute('aria-pressed',Object.entries(b.dataset).some(([k,v])=>ui[k]===v)));

  const parts=id=>{const f=Bank.listFullTests().find(x=>x.id===id);return `<ul class="pl">${[f.task1Id,f.task2Id].map((q,i)=>`<li>Task ${i+1}: ${esc(Bank.getQuestion(q).title)}</li>`).join('')}</ul>`};
  function grid(){
    const c=panel.querySelector('.lbar [data-clear]');if(c)c.disabled=!(ui.q||ui.src!=='all'||ui.status!=='all');
    // Full tests only; other cards appear only for your own prompts or work you already saved.
    let list=cards().map(c=>({...c,...info(c)})).filter(c=>(c.type==='full'||c.custom||c.draft||c.last)&&(ui.quick==='all'||c.type===ui.quick)&&(ui.status==='all'||c.status===ui.status)&&(ui.src==='all'||c.origin===ui.src||c.topics.includes(ui.src))&&(ui.cat==='all'||c.draft)&&`${c.title} ${c.sub} ${c.text}`.toLowerCase().includes(ui.q));
    if(ui.cat==='recent')list.sort((a,b)=>b.last.localeCompare(a.last));
    const past=panel.querySelector('.wr-past');
    if(ui.cat==='recent'){
      const byId=Object.fromEntries(cards().map(c=>[c.id,c]));
      const rows=historyOf(snap).filter(r=>{const c=byId[r.questionId],status=r.status==='Reviewed'?'Reviewed':'Submitted';
        return (ui.quick==='all'||r.taskType===ui.quick)&&(ui.status==='all'||status===ui.status)&&(ui.src==='all'||(c&&(c.origin===ui.src||c.topics.includes(ui.src))))&&`${r.title} ${c?.text||''}`.toLowerCase().includes(ui.q)});
      past.innerHTML=`<h2>Completed attempts</h2>${historyList(rows,snap.attempts.length?'No completed attempts match these filters.':'Essays you submit appear here.')}`;
    }else past.innerHTML='';
    panel.querySelector('.cards').innerHTML=list.map(c=>{const full=c.type==='full',mode=ui.mode==='exam'?'Exam':'Practice',done=lastDone(c.id);return `<article class="tc" data-id="${esc(c.id)}"><div class="tt"><span class="lic">${svg('tests')}</span><span class="st ${CLS[c.status]}">${c.status==='Not started'?'Available':c.status}</span></div>
      <h2>${esc(c.title)}</h2><p class="meta"><span>${mode} · Writing</span><span>${full?'2 tasks · 400+ words · 60 min':`${esc(c.badge)} · ${esc(c.sub)} · ${c.origin}`}</span></p>${full?parts(c.id):''}
      <p class="att">${c.draft?`${Object.values(c.draft.responses).reduce((n,r)=>n+countWords(r.text),0)} words saved`:c.last?`Last submitted ${esc(c.last.slice(0,10))}`:'No completed attempts'}</p>
      <button type="button" class="cta pri" data-open>${c.draft?'Resume':'Start'} ${mode}</button>${done?`<button type="button" class="wlink" data-review="${esc(done.attemptId)}">Review last attempt</button>`:''}${c.custom?'<button type="button" class="wlink" data-remove>Remove prompt</button>':''}</article>`}).join('')
      ||(ui.cat==='recent'?'':'<div class="lempty"><p>No tests match these filters.</p><button type="button" class="clr" data-clear>Show all tests</button></div>');
  }
  function tests(){
    const topics=[...new Set(cards().flatMap(c=>[c.origin,...c.topics]))];
    panel.innerHTML=`<div class="ltabs" role="group" aria-label="Show"><button type="button" data-cat="all">All Tests</button><button type="button" data-cat="recent">Recent</button></div>
     <div class="lbar"><label class="sb">${svg('search')}<input type="search" placeholder="Search writing tests..." aria-label="Search writing tests" value="${esc(ui.q)}"></label>${FILTER_BTN}
      <select data-f="src" aria-label="Topic or book">${opt('all','All topics',ui.src)}${topics.map(t=>opt(t,t,ui.src)).join('')}</select>
      <select data-f="status" aria-label="Status">${opt('all','All statuses',ui.status)}${Object.keys(CLS).map(s=>opt(s,s,ui.status)).join('')}</select>
      <button type="button" class="clr" data-clear>Clear</button></div>
     <div class="cards"></div><div class="wr-past"></div>`;
    grid();
  }

  const soon=t=>`<p class="mute">${t}</p>`;
  const VIEWS={
    tests,
    learn(){mountLearn(panel,ui)},
    evaluation(){panel.innerHTML=`<section class="wbox"><h2>Writing Evaluation</h2><p>Open a submitted essay to compare it with a reference answer and assess it against the four criteria.</p>
      <details><summary>The four criteria</summary><dl class="wcrit">${CRITERIA.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></details>
      <h3>Your attempts</h3>${historyList(historyOf(snap),'No submitted essays yet. Finish a test, then review it here.')}<p class="mute">Self-ratings are your own estimates, not official IELTS scores.</p></section>`},
    notebook(){mountNotebook(panel,ui,store,snap,async()=>{await load();return snap})},
    library(){mountLibrary(panel,ui,store,snap.notes)}
  };
  const draw=()=>{VIEWS[ui.view]();pressed()};
  const refresh=()=>{ui.view==='tests'?grid():draw();pressed()};

  const launch=async cfg=>{try{await openWritingStudio({...cfg,el,back:()=>writingHub(el,true)})}catch(e){alert(e.message)}};
  const open=id=>{const c=cards().find(x=>x.id===id);if(!c)return;const {draft}=info(c);
    launch({mode:ui.mode,questionId:id,source:c.custom?'custom':'bank',custom:c.custom,attemptId:draft?.attemptId,draft})};

  function customDialog(){
    dlg.innerHTML=`<div class="dh"><div><h2 id="wdt">Add your own prompt</h2><small>${ui.mode==='exam'?'Exam Mode':'Practice Mode'}. Saved on this device and included in backups.</small></div><button type="button" data-x aria-label="Close">✕</button></div>
     <div class="db wform"><label>Task<select name="task">${opt('task1','Task 1 (report)')}${opt('task2','Task 2 (essay)')}</select></label><label>Question type<select name="subType"></select></label>
     <label>Title (optional)<input name="title" maxlength="160"></label><label>Question text<textarea name="promptText" rows="5" maxlength="3000"></textarea></label>
     <label data-img>Chart or diagram (optional)<input type="file" name="image" accept="image/*"></label><p class="werr" role="alert"></p></div>
     <div class="df"><button type="button" class="clr" data-x>Cancel</button><button type="button" class="go" data-launch>Open Studio</button></div>`;
    const f=n=>dlg.querySelector(`[name=${n}]`);
    const sync=()=>{const t=f('task').value;f('subType').innerHTML=Object.entries(Bank.SUBTYPES[t]).map(([v,l])=>opt(v,l)).join('');dlg.querySelector('[data-img]').hidden=t!=='task1'};
    f('task').onchange=sync;sync();dlg.showModal();
  }
  async function submitCustom(btn){
    const f=n=>dlg.querySelector(`[name=${n}]`),err=dlg.querySelector('.werr');err.textContent='';btn.disabled=true;
    try{
      const task=f('task').value,file=task==='task1'?f('image').files[0]:null;
      if(!f('promptText').value.trim())throw new Error('Paste or type the question text.');
      const custom=await store.savePrompt({questionId:newId('custom'),task,subType:f('subType').value,title:f('title').value,promptText:f('promptText').value,
        visualAsset:file?{dataUrl:await readImage(file),alt:`Attached visual: ${file.name}`}:null});
      dlg.close();await load();draw();await launch({mode:ui.mode,questionId:custom.questionId,source:'custom',custom});
    }catch(e){err.textContent=e.name==='QuotaExceededError'?'This device is out of storage space. Remove some data and try again.':e.message;btn.disabled=false}
  }

  root.addEventListener('click',async e=>{
    const t=e.target;
    if(dlg.contains(t)){if(t===dlg||t.closest('[data-x]'))dlg.close();else if(t.closest('[data-launch]'))await submitCustom(t.closest('[data-launch]'));return}
    const b=t.closest('[data-mode],[data-view],[data-cat],[data-quick]');
    if(b){const d=b.dataset;if(d.view){ui.view=d.view;history.replaceState({...history.state,tab:d.view},'');draw()}else{Object.assign(ui,d.mode?{mode:d.mode}:d.cat?{cat:d.cat}:{quick:d.quick});refresh()}return}
    if(t.closest('[data-clear]')){Object.assign(ui,{cat:'all',quick:'all',status:'all',src:'all',q:''});draw();return}
    if(t.closest('[data-custom]'))return customDialog();
    const review=t.closest('[data-review]');
    if(review){try{await openWritingReview(review.dataset.review,{el,back:()=>writingHub(el,true)})}catch(err){alert(err.message)}return}
    const card=t.closest('.tc'),remove=t.closest('[data-remove]');
    if(remove){if(confirm('Remove this prompt and any unfinished draft for it? Submitted essays are kept.')){try{await store.removePrompt(card.dataset.id);await load();draw()}catch(err){alert(err.message)}}return}
    if(card)open(card.dataset.id);
  });
  root.addEventListener('input',e=>{if(e.target.type==='search'){ui.q=e.target.value.trim().toLowerCase();grid()}});
  root.addEventListener('change',e=>{const k=e.target.dataset.f;if(k){ui[k]=e.target.value;grid()}});
  draw();
}
