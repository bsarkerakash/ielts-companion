// One module hub (header, mode switch, tabs, filter toolbar, card grid, selection dialog) shared by Listening, Reading, Writing and Speaking.
// Add content/engine per module in CFG. A module with no tests (no `live` content) shows one empty-state card instead of a grid.
import {FILTER_BTN} from './filter-sheet.js';
import * as DB from './db.js';
import {sectionTabs} from './section-tabs.js';
import * as Bank from './qbank/index.js';
import {launch,slot,LEGACY_UNIT} from './reading.js';
const esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const IC={listening:'M4 15v-3a8 8 0 0116 0v3M4 14h3v6H4zM17 14h3v6h-3z',reading:'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zv14',writing:'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',speaking:'M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3',search:'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const CFG={
 listening:{name:'Listening',key:'listening',color:'#0f766e',unit:'Section',n:4,time:'About 30 min + transfer',stats:'4 sections · 40 questions · 30 min',sub:'Improve your listening skills through realistic IELTS practice and examinations.'},
 reading:{name:'Reading',key:'reading',color:'#1d4ed8',unit:'Passage',n:3,time:'60 min',stats:'3 passages · 40 questions · 60 min',sub:'Improve your reading skills through passages, question types, and realistic examinations.'},
 writing:{name:'Writing',key:'writing',color:'#c2410c',unit:'Task',n:2,time:'60 min',stats:'Task 1 + Task 2 · 60 min',sub:'Develop your academic writing skills through structured practice and timed examinations.'},
 speaking:{name:'Speaking',key:'speaking',color:'#6d28d9',unit:'Part',n:3,time:'11–14 min',stats:'Parts 1–3 · 11–14 min',sub:'Build confidence and fluency through IELTS speaking practice and realistic speaking examinations.'}};
// Standard Academic Reading raw-score table. Applied only to a finished 40-question test, never to a single passage.
const BANDS=[[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4]];
const bandOf=(score,total)=>total===40?(BANDS.find(([n])=>score>=n)?.[1]??null):null;
const bandTxt=b=>b%1?b:b.toFixed(1);
const sourceOf=t=>/^(.+?)\s·\s/.exec(t.title)?.[1]||'Original practice';
const ui={mode:'exam',cat:'all',status:'all',src:'all',q:''};
// Called by the router on each visit so Reading Practice opens with default mode and filters (returning from a test keeps them: it calls library() directly).
export const resetLibraryUi=()=>Object.assign(ui,{mode:'exam',cat:'all',status:'all',src:'all',q:''});

export async function library(el,m){
  if(m==='speaking')return (await import('./speaking.js')).speakingHub(el); // Speaking has its own shell + storage (js/speaking.js); same hub markup and classes
  if(m==='writing')return (await import('./writing/hub.js')).writingHub(el); // Writing Studio (js/writing/)
  if(m==='listening')return (await import('./listening/hub.js')).listeningHub(el); // js/listening/
  const c=CFG[m],live=m==='reading';
  if(live)await Bank.load('reading'); // content comes from the question bank, not from this file
  // One card per Reading TEST (not per passage). A test with several passages is one 60-minute exam; Practice Mode lets you pick a passage inside it.
  const tests=live?Bank.listTests({module:'reading'}).map(t=>{const units=Bank.listUnits({module:'reading',testId:t.id}),marks=Bank.query({testId:t.id}).reduce((n,q)=>n+(q.marks||1),0);
      return {id:t.id,testId:t.id,title:t.title,src:sourceOf(t),units,marks,full:units.length>1&&marks===40,fullId:t.id+':full'}}).sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true})):[];
  const cards=tests,sources=[...new Set(tests.map(t=>t.src))];
  const saves={},unitIds=live?tests.flatMap(t=>t.units.map(u=>u.id).concat(t.full?[t.fullId]:[])):[];
  await Promise.all(unitIds.flatMap(id=>['exam','practice'].map(async md=>{saves[md+'|'+id]=await DB.get('kv',slot(md,id))})));
  const all=await DB.all('attempts'),testOf=a=>a.testId||Bank.getUnit(a.unitId||LEGACY_UNIT)?.testId;
  // the saved-attempt key(s) that belong to a card in the current mode
  const keysOf=t=>t.full&&ui.mode==='exam'?[t.fullId]:t.units.map(u=>u.id);
  Object.assign(ui,{cat:'all',status:'all',src:'all',q:''});
  const view=u=>{
    // attempts saved before the question bank existed have no unitId/testId: they belong to the original passage
    const saved=keysOf(u).map(k=>saves[ui.mode+'|'+k]).find(x=>x&&!x.done)||saves[ui.mode+'|'+keysOf(u)[0]];
    const tries=all.filter(a=>a.module===m&&a.mode===ui.mode&&a.total&&testOf(a)===u.testId&&(!(u.full&&ui.mode==='exam')||a.full)),last=tries.at(-1);
    const status=saved&&!saved.done?'In progress':last?'Completed':'Available';
    return {saved,last,status,band:last&&last.full?bandOf(last.score,last.total):null};
  };
  const opts=(arr,all0)=>[[all0[0],all0[1]],...arr.map(x=>[x,x])].map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');
  el.innerHTML=`<div class="lib" style="--m:${c.color}">
   <header class="lhead"><span class="lic">${svg(c.key)}</span><div><small>IELTS Academic · ${c.name}</small><h1>${c.name} Tests</h1><p>${m==='reading'?'40 questions · 60 min':c.stats}</p></div><a class="btn sec tipsbtn" href="#tips-${m}"><span class="f">Tips &amp; Tricks</span><span class="s">Tips</span></a>${m==='speaking'?'<a class="btn sec tipsbtn pronbtn" href="#pronunciation">Pronunciation Academy</a>':''}</header>
   <div class="seg" role="group" aria-label="Mode"><button data-mode="exam">Exam Mode</button><button data-mode="practice">Practice Mode</button></div>
   <div class="ltabs" role="group" aria-label="Show"><button data-cat="all">All Tests</button><button data-cat="recent">Recent</button></div>
   <div class="lbar"><label class="sb">${svg('search')}<input type="search" placeholder="Search tests..." aria-label="Search tests"></label>${FILTER_BTN}
    <select id="lsrc" aria-label="Topic or book">${opts(sources,['all','All topics'])}</select>
    <select id="lst" aria-label="Status">${['All','Available','In progress','Completed'].map(s=>`<option value="${s==='All'?'all':s}">${s==='All'?'All statuses':s}</option>`).join('')}</select>
    <button type="button" class="clr" data-clear>Clear</button></div>
   <div class="cards"></div><dialog aria-labelledby="dt"></dialog></div>`;
  const root=el.querySelector('.lib'),dlg=root.querySelector('dialog'),$=s=>root.querySelector(s);
  if(m==='reading'||m==='listening'){const done=all.map(a=>({...a,title:tests.find(t=>t.id===testOf(a)||t.fullId===testOf(a)||t.units?.some(u=>u.testId===testOf(a)))?.title||'Reading attempt'})).filter(a=>a.total).sort((x,y)=>String(y.date).localeCompare(String(x.date))).map(a=>({title:a.title,date:a.date,score:`${a.score}/${a.total} correct`}));sectionTabs(root,m,()=>m==='reading'?done:[])}
  const filtersOn=()=>ui.q||ui.src!=='all'||ui.status!=='all';
  const draw=()=>{
    root.querySelectorAll('[data-mode],[data-cat]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===ui.mode||b.dataset.cat===ui.cat));
    root.querySelectorAll('.lbar input,.lbar select').forEach(x=>x.disabled=!cards.length);
    $('[data-clear]').disabled=!filtersOn();
    if(!cards.length){ // nothing built yet for this module
      $('.cards').innerHTML=`<article class="tc tc-empty"><div class="tt"><span class="lic">${svg(c.key)}</span><span class="st soon">Coming soon</span></div><h2>No ${c.name} tests yet</h2>
       <p class="meta"><span>${ui.mode==='exam'?'Exam':'Practice'} · ${c.name}</span><span class="n">${c.stats}</span></p>
       <p class="att">Tests will appear here as soon as this module has content. Nothing here is saved or scored yet.</p><button class="cta out" data-open>View options</button></article>`;
      return;
    }
    const html=cards.map(u=>{
      const {last,status,band}=view(u),title=u.title;
      const hay=[title,...u.units.map(p=>p.title)].join(' ').toLowerCase();
      const show=hay.includes(ui.q)&&(ui.src==='all'||ui.src===u.src)&&(ui.status==='all'||ui.status===status)&&(ui.cat==='all'||!!last||status==='In progress');
      const cls={'In progress':'ip','Available':'av','Completed':'ok'}[status];
      const pill=status==='Completed'?`Completed · ${band!=null?'Band '+bandTxt(band):`${last.score}/${last.total}`}`:status;
      return show?`<article class="tc" data-unit="${u.id}"><div class="tt"><span class="lic">${svg(c.key)}</span><span class="st ${cls}"${band!=null?' title="Estimated from the standard Academic Reading raw-score table"':''}>${pill}</span></div>
      <h2>${esc(title)}</h2>
      <p class="meta"><span>${ui.mode==='exam'?'Exam':'Practice'} · ${c.name}</span><span class="n">${u.units.length} passage${u.units.length>1?'s':''} · ${u.marks} questions · ${u.full?60:u.units.reduce((n,x)=>n+(x.timeLimitMinutes||20),0)} min</span></p>
      <ul class="pl">${u.units.map((p,i)=>`<li>Passage ${i+1}: ${esc(p.title)}</li>`).join('')}</ul>
      <p class="att">${last?(band!=null?`Latest: Band ${bandTxt(band)} · ${last.score}/${last.total} correct`:`Latest: ${last.score}/${last.total} correct · ${esc(last.date.slice(0,10))}`):'No completed attempts'}</p>
      <button class="cta ${status==='In progress'?'pri':'out'}" data-open>${status==='In progress'?'Resume or choose':'Choose test'}</button></article>`:'';
    }).join('');
    $('.cards').innerHTML=html||'<div class="lempty"><p>No tests match these filters.</p><button type="button" class="clr" data-clear>Clear filters</button></div>';
  };
  const open=(T,pick)=>{
    if(T?.full&&ui.mode==='exam'){const saved=saves['exam|'+T.fullId],res=!!saved&&!saved.done,go=ch=>{dlg.close();launch(el,'exam',{choice:ch,unitId:T.fullId,saved:ch?null:saved,back:()=>library(el,m)})};
      dlg.innerHTML=`<div class="dh"><span class="lic">${svg(c.key)}</span><div><h2 id="dt">${esc(T.title)}</h2><small>Exam Mode: ${T.units.length} passages · ${T.marks} questions · one 60-minute timer, which keeps running if you leave</small></div><button data-x aria-label="Close">✕</button></div><div class="df">${res?'<button class="go" data-resume>Resume saved attempt</button>':''}<button class="go" data-start>${res?'Start new (replaces saved)':'Start Test'}</button></div>`;if(!dlg.open)dlg.showModal();dlg.onchange=null;
      dlg.onclick=e=>{if(e.target===dlg||e.target.closest('[data-x]'))dlg.close();else if(e.target.closest('[data-resume]'))go(null);else if(e.target.closest('[data-start]'))go('full')};return}
    // From here on RU is one passage: the test's only passage, or the one chosen in the passage picker (Practice Mode, and single-passage tests).
    const RU=T?(pick?T.units.find(x=>x.id===pick):T.units[0]):null;
    const picker=T&&T.units.length>1?`<label class="opt"><span><b>Passage</b></span><select id="ps">${T.units.map(x=>`<option value="${x.id}"${x.id===RU.id?' selected':''}>Passage ${x.number}: ${esc(x.title)}</option>`).join('')}</select></label>`:'';
    const {saved,status}=RU?(()=>{const sv=saves[ui.mode+'|'+RU.id];return {saved:sv,status:sv&&!sv.done?'In progress':''}})():{saved:null,status:''},exam=ui.mode==='exam',title=T?T.title:`${c.name} tests`,RQ=RU?Bank.query({unitId:RU.id}):[],lim=RU?.timeLimitMinutes||20;
    const opt=(v,label,note,on)=>`<label class="opt"><input type="radio" name="o" value="${v}" ${on?'':'disabled'}><span><b>${label}</b><small>${note}</small></span></label>`;
    let h=live?picker+`<h3>${c.unit} ${RU.number}: ${esc(RU.title)}</h3>`+opt('part',`Whole ${c.unit.toLowerCase()}`,`${RQ.length} questions${exam?` · ${lim} min`:''}`,true)
      :opt('full',`Full ${c.name} ${exam?'Test':'Practice'}`,`All ${c.n} ${c.unit.toLowerCase()}s · ${c.time} · not available yet`,false)+`<h3>Or focus on one ${c.unit.toLowerCase()}</h3>`;
    if(!live)for(let i=1;i<=c.n;i++)h+=opt('part',`${c.unit} ${i}`,'No content yet',false)
    if(live&&!exam){h+=`<h3>Question types (Passage ${RU.number})</h3>`+Bank.typesIn({unitId:RU.id}).map(t=>opt('type:'+t.id,t.label,`${t.count} questions`,true)).join('');
      const pr=saves['practice|'+RU.id];if(pr?.done&&pr.wrong.length)h+=opt('retry','Retry incorrect',`${pr.wrong.length} questions`,true);
      h+=`<label><input type="checkbox" id="tm"> Timed (${lim} min)</label>`}
    const resume=status==='In progress';
    dlg.innerHTML=`<div class="dh"><span class="lic">${svg(c.key)}</span><div><h2 id="dt">${esc(title)}</h2><small>${exam?'Exam Mode: no hints until you submit':'Practice Mode: hints and answer checking'}</small></div><button data-x aria-label="Close">✕</button></div>
      <div class="db">${h}</div><div class="df">${resume?'<button class="go" data-resume>Resume saved attempt</button>':''}<button class="go" data-start disabled>${resume?'Start new (replaces saved)':'Start Test'}</button></div>`;
    if(!dlg.open)dlg.showModal();
    dlg.querySelector('#ps')?.addEventListener('change',e=>open(T,e.target.value));
    const start=choice=>{const timed=!!dlg.querySelector('#tm')?.checked;dlg.close();launch(el,ui.mode,{choice,timed,unitId:RU?.id,saved:choice?null:saved,back:()=>library(el,m)})};
    dlg.onchange=()=>{dlg.querySelector('[data-start]').disabled=!dlg.querySelector('[name=o]:checked')};
    dlg.onclick=e=>{if(e.target===dlg||e.target.closest('[data-x]'))dlg.close();
      else if(e.target.closest('[data-resume]'))start(null);
      else if(e.target.closest('[data-start]'))start(dlg.querySelector('[name=o]:checked').value)};
  };
  const clear=()=>{Object.assign(ui,{status:'all',src:'all',q:''});$('[type=search]').value='';$('#lsrc').value='all';$('#lst').value='all';draw()};
  root.onclick=e=>{if(dlg.contains(e.target))return;
    if(e.target.closest('[data-clear]'))return clear();
    const b=e.target.closest('[data-mode],[data-cat]');
    if(b){Object.assign(ui,b.dataset.mode?{mode:b.dataset.mode}:{cat:b.dataset.cat});draw()}else{const tc=e.target.closest('.tc');if(tc)open(cards.find(u=>u?.id===tc.dataset.unit)||null)}};
  $('#lst').onchange=e=>{ui.status=e.target.value;draw()};
  $('#lsrc').onchange=e=>{ui.src=e.target.value;draw()};
  $('[type=search]').oninput=e=>{ui.q=e.target.value.trim().toLowerCase();draw()};
  draw();
}
