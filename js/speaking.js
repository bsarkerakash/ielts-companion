import {FILTER_BTN} from './filter-sheet.js';
import {sectionTabs} from './section-tabs.js';
// Speaking Tests page (#speaking), Step 1A: active shell + storage. Loaded on demand by library.js (which owns the shared Reading/Listening/Writing hub).
// Same hub chrome as the other modules (Exam/Practice, All Tests/Recent, search, Topic/Book and Status filters, Clear, Tips & Tricks and Pronunciation Academy links).
// Step 1B-1: the offline question bank (js/qbank/data/speaking-*.js, original practice sets) feeds the cards, search, filters and the study view in the details dialog.
// Step 1B-2: Start / Resume buttons open the Exam and Practice runners (js/speaking-run.js, loaded on demand). This page itself still only reads: every write to
// 'ielts_speaking_v1' happens inside the runner through speaking-core.js, so none of the store's write methods is called in this file.
// Step 2A-2: cross-module bridges (js/speaking-bridge.js). Study view: Save cue card / outline to Library and Add words to Vocabulary Bank; Review Attempt: send a mistake to the Notebook. They call the public APIs of those modules; this file still writes nothing to any store.
// Step 2A-1b-ii: above the attempts list a read-only overview strip (`Att.speakingStats`, computed from the saved sessions on every paint, never stored).
// Step 2A-1b-i: the Recent tab lists saved attempts (js/speaking-attempts.js) with a Review Attempt dialog and a confirmed Delete Attempt; the delete itself is `Att.deleteAttempt`, so this file still calls no store write method.
import * as Bank from './qbank/index.js';
import {speakingStore,EVENT,CRITERIA,CRITERIA_LABEL,buildCatalog,filterCatalog,facetGroups,overview,sourceOf} from './speaking-core.js';
import {SCOPES,scopeLabel} from './speaking-run-core.js';
import * as Att from './speaking-attempts.js';
import * as Bridge from './speaking-bridge.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IC={speaking:'M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3',search:'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const COLOR='#6d28d9';
const SUB='Build confidence and fluency through IELTS speaking practice and realistic speaking examinations.';
// The official test format. Static facts, not user data.
const FORMAT=[['Part 1','Introduction and interview','4\u20135 min'],['Part 2','Individual long turn','3\u20134 min \u00B7 1 min to prepare'],['Part 3','Two-way discussion','4\u20135 min']];
const CLS={'In progress':'ip','Available':'av','Completed':'ok'};
const dateOf=iso=>{const d=new Date(iso);return Number.isNaN(d.getTime())?'':d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})};
const partsTxt=p=>p.length===3?'Parts 1\u20133':p.length===1?'Part '+p[0]:'Parts '+p.join(', ');

// Pure builders (no DOM access) so they can be tested in Node.
export const cardHtml=(row,mode)=>{
  const {test:t,status,sessions}=row,open=sessions.find(s=>s.status==='in-progress'),done=sessions.filter(s=>s.status==='completed').sort((a,b)=>b.completedAt.localeCompare(a.completedAt))[0];
  const att=open?`In progress${open.part?` \u00B7 Part ${open.part}, question ${open.itemIndex+1}`:''}`:done?`Completed ${esc(dateOf(done.completedAt))}${done.selfAssessment?' \u00B7 self-assessment saved':''}`:'No saved sessions';
  const line=[t.source,t.topic].filter(Boolean).join(' \u00B7 ');
  const c=t.counts||{},chips=[c[1]?`Part 1 \u00B7 ${c[1]} questions`:'',c[2]?'Part 2 \u00B7 cue card':'',c[3]?`Part 3 \u00B7 ${c[3]} questions`:''].filter(Boolean);
  const more=(t.topics||[]).filter(x=>x!==t.topic);
  return `<article class="tc" data-id="${esc(t.id)}"><div class="tt"><span class="lic">${svg('speaking')}</span><span class="st ${CLS[status]}">${status}</span></div>
   <h2>${esc(t.title)}</h2><p class="meta"><span>${mode==='exam'?'Exam':'Practice'} \u00B7 Speaking</span><span class="n">${partsTxt(t.parts)}${line?' \u00B7 '+esc(line):''}</span></p>
   ${chips.length?`<ul class="sp-chips" aria-label="Contents">${chips.map(x=>`<li>${x}</li>`).join('')}<li class="sp-chip-bn">Bengali support</li></ul>`:''}
   ${more.length?`<p class="sp-topics">Also covers: ${more.map(esc).join(' \u00B7 ')}</p>`:''}
   <p class="att">${att}</p><div class="sp-cta"><button type="button" class="cta pri" data-start>${open?'Resume':'Start'} ${mode==='exam'?'Exam':'Practice'}</button><button type="button" class="cta out" data-open>View details</button></div></article>`;
};
export const emptyHtml=(mode,failed=false)=>`<article class="tc tc-empty"><div class="tt"><span class="lic">${svg('speaking')}</span><span class="st av">No tests yet</span></div><h2>No Speaking tests yet</h2>
   <p class="meta"><span>${mode==='exam'?'Exam':'Practice'} \u00B7 Speaking</span><span class="n">Parts 1\u20133 \u00B7 11\u201314 min</span></p>
   <ol class="sp-fmt">${FORMAT.map(([a,b,c])=>`<li><b>${a}</b><span>${b}</span><small>${c}</small></li>`).join('')}</ol>
   <p class="att">${failed?'The offline question bank could not be loaded, so no sets can be shown. Reload the page; your saved Speaking data is not affected.':'Speaking tests will appear here once they are added. Your notes, self-assessments and session progress will be saved on this device only; recordings are never stored in this list.'}</p></article>`;
// Study view of one bank set (pure; content comes from bankContent). Every value is escaped; Bengali text carries .bn (Hind Siliguri).
const BN=t=>`<span class="bn">${t}</span>`;
const secH=(en,bn)=>`<h5>${en}${bn?` ${BN('\u00B7 '+bn)}`:''}</h5>`;
const wordsHtml=(en,bn,a)=>a&&a.length?`${secH(en,bn)}<ul class="sp-words">${a.map(x=>`<li><b>${esc(x.w)}</b>${BN(esc(x.bn))}</li>`).join('')}</ul>`:'';
const minutes=sec=>{const m=Math.round((Number(sec)||0)/60);return m===1?'1 minute':`${m} minutes`};
export const supportHtml=(sp,id)=>{
  if(!sp)return '';
  return `${sp.hint?`${secH('Prompt hint','ইঙ্গিত')}<p>${esc(sp.hint.en)}</p><p class="bn">${esc(sp.hint.bn)}</p>`:''}
   ${wordsHtml('Difficult words','কঠিন শব্দ',sp.hard)}${wordsHtml('Useful vocabulary','কাজের শব্দ ও বাক্যাংশ',sp.vocab)}
   ${sp.coll&&sp.coll.length?`${secH('Collocations')}<ul class="sp-coll">${sp.coll.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
   ${sp.ideas&&sp.ideas.length?`${secH('Idea prompts','ভাবনার সূত্র')}<ul class="sp-ideas">${sp.ideas.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
   ${sp.outline&&sp.outline.length?`${secH('Band 7\u20138+ outline')}<ol class="sp-outline">${sp.outline.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="mute">These are steps for developing an answer in your own words, not a script to memorise.</p>`:''}
   ${id&&((sp.hard&&sp.hard.length)||(sp.vocab&&sp.vocab.length))?`<p class="spr-brgrow">${Bridge.vocabButton(id)}</p>`:''}`;
};
const itemHtml=(it,n)=>`<details class="sp-q" data-item="${esc(it.id)}"><summary><span class="sp-n">${n}</span><span>${esc(it.cueCard?it.cueCard.topic:it.prompt)}</span></summary><div class="sp-sup">
   ${it.cueCard?`<div class="sp-cue"><p><b>You should say:</b></p><ul>${it.cueCard.points.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><small>${minutes(it.prepSeconds)} to prepare \u00B7 speak for up to ${minutes(it.speakSeconds)}</small></div><p class="spr-brgrow">${Bridge.libButton('cue',it.id)}${it.meta&&it.meta.support&&it.meta.support.outline&&it.meta.support.outline.length?Bridge.libButton('outline',it.id):''}</p>`:''}${supportHtml(it.meta&&it.meta.support,it.id)}</div></details>`;
export const bankHtml=content=>{
  if(!content||!Array.isArray(content.units)||!content.units.length)return '';
  return `<h3>Question bank</h3>${content.attribution?`<p class="sp-attr">${esc(content.attribution)}</p>`:''}
   ${content.units.map(u=>`<section class="sp-part"><h4>Part ${u.number} \u00B7 ${esc(u.title.replace(/^Part \d:\s*/,''))}${u.topic?` <small>${esc(u.topic)}</small>`:''}</h4>${(u.items||[]).map((it,i)=>itemHtml(it,i+1)).join('')}</section>`).join('')}`;
};
// Start panel (pure). Exam: choose the scope; Practice: Parts 1-3 are independent inside one session. An unfinished session is resumed, or discarded on purpose.
export const startHtml=(row,mode)=>{
  const open=row.sessions.find(s=>s.status==='in-progress'),runScope=open&&open.run?open.run.scope:'',parts=row.test.parts||[1,2,3],exam=mode==='exam';
  const scopes=SCOPES.filter(([k])=>k==='full'?parts.length===3:parts.includes(Number(k)));
  const pos=open?(open.part?`Part ${open.part}, question ${open.itemIndex+1}`:'not started'):'';
  return `<section class="sp-start" aria-label="Start">
   ${exam?`<fieldset><legend>${open?'Scope if you start over (Resume keeps the saved scope)':'What would you like to take?'}</legend>${scopes.map(([k,l],i)=>`<label class="sp-scope"><input type="radio" name="scope" value="${k}"${(open?(runScope||'full')===k:i===0)?' checked':''}> <span>${esc(l)}</span></label>`).join('')}</fieldset>
   <p class="mute">${open?`Saved exam: ${esc(scopeLabel(runScope||'full'))}, ${pos}. Part 2 timers keep to their clock, so a Part 2 timer that ran out while you were away restarts from preparation.`:'Exam Mode follows the real test: the examiner\u2019s words, a 1-minute preparation timer and up to 2 minutes of speaking in Part 2. Nothing is recorded.'}</p>`
   :`<p class="mute">${open?`Saved practice: ${pos}. Your timer is paused and your scratchpad is restored.`:'Practice Mode lets you work on Parts 1, 2 and 3 independently, with a pausable timer, a scratchpad, retries and answer comparison. The Band 8+ outline unlocks after each attempt. Nothing is recorded.'}</p>`}
   <div class="sp-startbtns"><button type="button" class="go" data-begin>${open?'Resume':'Start'} ${exam?'Exam':'Practice'}</button>${open?`<button type="button" class="clr" data-restart>Discard and start over</button>`:''}</div>
   <p class="sp-startmsg" role="status" hidden></p></section>`;
};
export const detailHtml=(row,mode,content)=>{
  const {test:t,status,sessions}=row,open=sessions.find(s=>s.status==='in-progress'),done=sessions.filter(s=>s.status==='completed').sort((a,b)=>b.completedAt.localeCompare(a.completedAt)),last=[open,...done].filter(Boolean).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];
  const sa=[...done,open].filter(Boolean).find(s=>s.selfAssessment)?.selfAssessment;
  const dl=(k,v)=>`<dt>${k}</dt><dd>${v}</dd>`;
  const bank=bankHtml(content);
  return `<div class="dh"><span class="lic">${svg('speaking')}</span><div><h2 id="dt">${esc(t.title)}</h2><small>${mode==='exam'?'Exam Mode':'Practice Mode'} \u00B7 ${status}</small></div><button type="button" data-x aria-label="Close">\u2715</button></div>
   <div class="db">${startHtml(row,mode)}<dl class="sp-dl">${dl('Parts',partsTxt(t.parts))}${t.source?dl('Source',esc(t.source)):''}${t.testNo?dl('Set',String(t.testNo)):''}${t.book?dl('Origin','Original practice by IELTS Companion (not official IELTS material)'):''}${(t.topics&&t.topics.length?t.topics:[t.topic]).filter(Boolean).length?dl('Topics',(t.topics&&t.topics.length?t.topics:[t.topic]).filter(Boolean).map(esc).join(', ')):''}
    ${dl('Saved sessions',`${sessions.length} in this mode`)}${open?dl('Progress',open.part?`Part ${open.part}, question ${open.itemIndex+1}`:'Not started'):''}${last?dl('Last saved',esc(dateOf(last.updatedAt))):''}
    ${last?dl('Answers and notes',`${last.answers.length} saved`):''}</dl>
    ${sa?`<h3>Self-assessment</h3><dl class="sp-dl">${CRITERIA.map(k=>dl(CRITERIA_LABEL[k],sa[k]===null?'\u2014':sa[k].toFixed(1))).join('')}${sa.comment?dl('Comment',esc(sa.comment)):''}</dl>`:''}
    ${bank}
    <p class="mute">${bank?'You can study every question here; nothing you open is saved until you start a session. Anything saved for this test stays on this device.':'Anything saved for this test stays on this device.'}</p></div>
   <div class="df"><button type="button" class="go" data-x>Close</button></div>`;
};

const ui={mode:'exam',cat:'all',status:'all',src:'all',q:'',shown:Att.PAGE};

// Pure: reads the loaded bank only (so Node tests can pass a fake). One row per set; nothing is stored.
export function catalogFromBank(B){
  const lines=q=>[q.prompt,...(q.cueCard?[q.cueCard.topic,...q.cueCard.points]:[]),...['hard','vocab'].flatMap(k=>((q.meta&&q.meta.support&&q.meta.support[k])||[]).flatMap(x=>[x.w,x.bn])),...((q.meta&&q.meta.support&&q.meta.support.coll)||[])];
  return B.listTests({module:'speaking'}).map(t=>{
    const us=B.listUnits({module:'speaking',testId:t.id}),m=t.meta||{},qs=B.query({module:'speaking',testId:t.id}),counts={};
    for(const u of us)counts[u.number]=qs.filter(q=>q.unitId===u.id).length;
    return {id:t.id,title:t.title,source:m.book||sourceOf(t.title),topic:(us.find(u=>u.number===2)||us.find(u=>u.topic)||{}).topic||'',topics:[...new Set(us.map(u=>u.topic).filter(Boolean))],
      book:m.book||'',testNo:m.testNo,official:m.official===true,parts:us.map(u=>u.number),counts,search:qs.flatMap(lines).filter(Boolean).join(' ')};
  });
}
// The study content of one set: its parts in order with resolved items (prompt, cue card, support).
export function bankContent(B,testId){
  const t=B.getTest(testId);if(!t)return null;
  return {attribution:(t.meta&&t.meta.attribution)||'',units:B.listUnits({module:'speaking',testId}).map(u=>({number:u.number,title:u.title,topic:u.topic||'',items:B.query({module:'speaking',unitId:u.id})}))};
}
async function bankCatalog(){
  let failed=false;
  try{await Bank.load('speaking')}catch{failed=true} // sets that did register before the failure are still listed
  try{return {rows:catalogFromBank(Bank),failed}}catch{return {rows:[],failed:true}}
}

export async function speakingHub(el,{store=speakingStore}={}){
  Object.assign(ui,{mode:'exam',cat:'all',status:'all',src:'all',q:'',shown:Att.PAGE}); // every visit starts with the defaults
  const {rows:bank,failed}=await bankCatalog();
  let catalog=[],state=store.read();
  const refresh=()=>{state=store.read();catalog=buildCatalog(bank,state.tests)};refresh();
  el.innerHTML=`<div class="lib sp" style="--m:${COLOR}">
   <header class="lhead"><span class="lic">${svg('speaking')}</span><div><small>IELTS Academic \u00B7 Speaking</small><h1>Speaking Tests</h1><p>3 parts · 11–14 min</p></div><a class="btn sec tipsbtn" href="#tips-speaking"><span class="f">Tips &amp; Tricks</span><span class="s">Tips</span></a><a class="btn sec tipsbtn pronbtn" href="#pronunciation"><span class="f">Pronunciation Academy</span><span class="s">Sounds</span></a></header>
   <div class="seg" role="group" aria-label="Mode"><button type="button" data-mode="exam">Exam Mode</button><button type="button" data-mode="practice">Practice Mode</button></div>
   <div class="ltabs" role="group" aria-label="Show"><button type="button" data-cat="all">All Tests</button><button type="button" data-cat="recent">Recent</button></div>
   <div class="lbar"><label class="sb">${svg('search')}<input type="search" placeholder="Search tests..." aria-label="Search tests" autocomplete="off"></label>${FILTER_BTN}
    <select id="lsrc" aria-label="Topic or book"></select>
    <select id="lst" aria-label="Status">${['All','Available','In progress','Completed'].map(s=>`<option value="${s==='All'?'all':s}">${s==='All'?'All statuses':s}</option>`).join('')}</select>
    <button type="button" class="clr" data-clear>Clear</button></div>
   <div class="sp-note" role="status" hidden></div><p class="sp-flash" role="status" tabindex="-1" hidden></p>
   <div class="sp-ovwrap" hidden></div>
   <div class="sp-stats" aria-label="Speaking overview"></div>
   <div class="cards"></div><dialog aria-labelledby="dt"></dialog></div>`;
  const root=el.querySelector('.lib'),dlg=root.querySelector('dialog'),$=s=>root.querySelector(s),search=$('[type=search]'),srcSel=$('#lsrc'),stSel=$('#lst');
  sectionTabs(root,'speaking',()=>Att.attemptRows(state.sessions,catalog,{}).filter(r=>r.ses.status==='completed').map(r=>{const v=Att.attemptView(r.ses,null).ratings;return {title:r.title,date:r.ses.completedAt,score:v.avg!==null?`Self-rated average ${v.avg.toFixed(1)}`:'Not fully self-rated'}}));
  const filtersOn=()=>!!ui.q||ui.src!=='all'||ui.status!=='all';
  const fillSources=()=>{const g=facetGroups(catalog);if(ui.src!=='all'&&![...g.books,...g.topics].includes(ui.src))ui.src='all';
    const grp=(l,a)=>a.length?`<optgroup label="${l}">${a.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('')}</optgroup>`:'';
    srcSel.innerHTML=`<option value="all">All topics</option>`+grp('Books and sources',g.books)+grp('Topics',g.topics);srcSel.value=ui.src};
  const note=()=>{const n=$('.sp-note');let h='';
    if(state.unavailable)h='<strong>Storage is unavailable.</strong> This browser is blocking storage, so Speaking notes and progress cannot be saved here.';
    else if(state.damaged)h='<strong>Saved Speaking data could not be read.</strong> A copy is kept and the list below starts empty. <button type="button" class="clr" data-recover>Start fresh</button>';
    else if(state.newer)h='<strong>Saved Speaking data is from a newer version of the app.</strong> It is shown as is and will not be changed.';
    if(failed)h+=`${h?'<br>':''}<strong>The offline Speaking question bank could not be fully loaded.</strong> Reload the page. Your saved Speaking data is not affected.`;
    n.hidden=!h;n.innerHTML=h};
  const stats=()=>{const o=overview(catalog,state.sessions);
    $('.sp-stats').innerHTML=[['Tests',o.tests],['In progress',o.inProgress],['Completed',o.completed],['Self-assessed',o.selfAssessed]].map(([k,v])=>`<div class="sp-stat"><b>${v}</b><span>${k}</span></div>`).join('')};
  const draw=()=>{
    root.querySelectorAll('[data-mode],[data-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===ui.mode||b.dataset.cat===ui.cat)));
    const recent=ui.cat==='recent';
    root.querySelectorAll('.lbar input,.lbar select').forEach(x=>x.disabled=!(catalog.length||(recent&&state.sessions.length)));
    const av=stSel.querySelector('[value=Available]');if(av)av.disabled=recent;
    $('.lbar [data-clear]').disabled=!filtersOn();
    note();stats();
    const ov=$('.sp-ovwrap');ov.hidden=!recent;ov.innerHTML=recent?Att.statsHtml(Att.speakingStats(state.sessions)):'';
    if(recent)return drawRecent();
    if(!catalog.length){$('.cards').innerHTML=emptyHtml(ui.mode,failed);return}
    const rows=filterCatalog(catalog,state.sessions,ui);
    $('.cards').innerHTML=rows.length?rows.map(r=>cardHtml(r,ui.mode)).join(''):
      ui.cat==='recent'&&!filtersOn()?`<div class="lempty"><p>No recent Speaking activity in ${ui.mode==='exam'?'Exam':'Practice'} Mode yet.</p><button type="button" class="clr" data-all>Show all tests</button></div>`
      :`<div class="lempty"><p>No tests match these filters.</p><p><small>Try a topic such as Travel or Food, or a word from a question.</small></p><button type="button" class="clr" data-clear>Clear filters</button></div>`;
  };
  // Recent tab: saved attempts (every mode), newest first. Bank content is only read to count completed parts.
  const viewOf=r=>Att.attemptView(r.ses,Bank.getTest(r.ses.testId)?Att.contentOf(Bank,r.ses.testId):null);
  const drawRecent=()=>{
    const rows=Att.attemptRows(state.sessions,catalog,ui);
    $('.cards').innerHTML=rows.length?Att.attemptsListHtml(rows,viewOf,ui.shown):Att.emptyAttemptsHtml(state.sessions.length>0);
  };
  // Step 2A-2: context for the bridge buttons and the Notebook form of whichever dialog is open.
  const flat=c=>c?c.units.flatMap(u=>u.items.map(it=>({...it,part:u.number,topic:u.topic||''}))):[];
  let bctx={items:[],title:'',rows:()=>[],answers:()=>[],sessionId:()=>'',draft:Bridge.emptyDraft()};
  const flash=(t,focus)=>{const f=$('.sp-flash');f.hidden=!t;f.textContent=t||'';if(t&&focus)f.focus({preventScroll:false})};
  const attRow=id=>Att.attemptRows(state.sessions,catalog,{}).find(r=>r.ses.id===id);
  const showReview=id=>{const row=attRow(id);if(!row)return;dlg.dataset.sid=id;dlg.dataset.id='';const v=viewOf(row),rows=()=>v.model?v.model.rows:[];
    bctx={items:[],title:row.title,rows,answers:()=>row.ses.answers||[],sessionId:()=>row.ses.id,draft:Bridge.emptyDraft()};
    dlg.innerHTML=Att.attemptReviewHtml(row,v,Bridge.bridgeHtml({rows:rows(),answers:row.ses.answers||[],draft:bctx.draft,sa:row.ses.selfAssessment}));if(!dlg.open&&dlg.showModal)dlg.showModal();else dlg.setAttribute('open','')};
  const del=id=>{
    const row=attRow(id);if(!row)return;
    if(!confirm(Att.confirmText(row)))return;
    const r=Att.deleteAttempt(store,id),m=dlg.open?dlg.querySelector('.sp-att-msg'):null;
    if(r.ok||/already deleted/.test(r.message||'')){dlg.close?.();refresh();fillSources();draw();flash(r.ok?'Attempt deleted.':r.message,true)}
    else if(m){m.hidden=false;m.textContent=r.message}else flash(r.message,true);
  };
  const clear=()=>{ui.shown=Att.PAGE;Object.assign(ui,{status:'all',src:'all',q:''});search.value='';srcSel.value='all';stSel.value='all';draw()};
  const launch=async(id,restart)=>{
    const row=filterCatalog(catalog,state.sessions,{mode:ui.mode}).find(r=>r.test.id===id);if(!row)return;
    const sc=dlg.querySelector('[name=scope]:checked'),m=dlg.querySelector('.sp-startmsg');
    try{const Run=await import('./speaking-run.js');dlg.close?.();await Run.begin(el,{testId:id,mode:ui.mode,scope:sc?sc.value:'full',restart,onExit:()=>speakingHub(el,{store})});}
    catch{if(m){m.hidden=false;m.textContent='The session could not be opened. Reload the page and try again; your saved data is not affected.'}}
  };
  const showDetails=id=>{
    const row=filterCatalog(catalog,state.sessions,{mode:ui.mode}).find(r=>r.test.id===id);if(!row)return;
    dlg.dataset.id=id;const content=Bank.getTest(id)?bankContent(Bank,id):null;
    bctx={items:flat(content),title:row.test.title,rows:()=>[],answers:()=>[],sessionId:()=>'',draft:Bridge.emptyDraft()};
    dlg.innerHTML=detailHtml(row,ui.mode,content);if(!dlg.open&&dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
  };
  root.onclick=e=>{
    if(dlg.contains(e.target)){if(Bridge.onClick(e,bctx,dlg))return;
      if(e.target.closest('[data-x]'))dlg.close?.();
      else if(e.target.closest('[data-begin]'))launch(dlg.dataset.id,false);
      else if(e.target.closest('[data-del]'))del(e.target.closest('[data-del]').dataset.del);
      else if(e.target.closest('[data-restart]')){if(confirm('Discard the saved session for this test and start again? Your saved notes and answers for it will be deleted.'))launch(dlg.dataset.id,true)}
      return}
    if(e.target.closest('[data-recover]')){const r=store.recover();if(r.ok){refresh();fillSources();draw()}return}
    if(e.target.closest('[data-clear]'))return clear();
    if(e.target.closest('[data-all]')){ui.cat='all';return draw()}
    if(e.target.closest('[data-more]')){ui.shown+=Att.PAGE;return draw()}
    const rv=e.target.closest('[data-review]');if(rv)return showReview(rv.dataset.review);
    const dd=e.target.closest('.sp-att [data-del]');if(dd)return del(dd.dataset.del);
    const b=e.target.closest('[data-mode],[data-cat]');
    if(b){flash('');ui.shown=Att.PAGE;if(b.dataset.cat==='recent'&&ui.status==='Available'){ui.status='all';stSel.value='all'}Object.assign(ui,b.dataset.mode?{mode:b.dataset.mode}:{cat:b.dataset.cat});return draw()}
    const tc=e.target.closest('.tc[data-id]');if(tc&&!e.target.closest('.sp-att'))showDetails(tc.dataset.id);
  };
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close?.()}); // click on the backdrop
  dlg.addEventListener('input',e=>{Bridge.onInput(e,bctx)});dlg.addEventListener('change',e=>{Bridge.onChange(e,bctx)});dlg.addEventListener('submit',e=>{Bridge.onSubmit(e,bctx)});
  stSel.onchange=e=>{ui.status=e.target.value;ui.shown=Att.PAGE;draw()};
  srcSel.onchange=e=>{ui.src=e.target.value;ui.shown=Att.PAGE;draw()};
  search.oninput=e=>{ui.q=e.target.value.trim().toLowerCase();ui.shown=Att.PAGE;draw()};
  // Repaint from storage when it changes here or in another tab. The listeners remove themselves once this page has been replaced.
  const sync=()=>{if(!root.isConnected){removeEventListener(EVENT,sync);removeEventListener('storage',onStorage);return}refresh();fillSources();draw()};
  const onStorage=e=>{if(e.key===null||e.key==='ielts_speaking_v1')sync()};
  addEventListener(EVENT,sync);addEventListener('storage',onStorage);
  fillSources();draw();
}
