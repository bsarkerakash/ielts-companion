// Spelling Bee UI. Writes only localStorage 'ielts_spelling_bee_v1'; vocabulary stores are read only.
import * as S from './speech.js';
import * as C from './spelling-bee-core.js?v=262';
import {COMPOUNDS} from './compounds-core.js';
import {saveSpelling} from './vocab-quiz-store.js';
import {historyView} from './vocab-quiz.js';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const set={pool:'all',diff:'',order:'random',count:10,open:false,style:'type'};
let session=null,store,blocked=false;
function load(){blocked=false;let raw=null;try{raw=localStorage.getItem(C.KEY);const d=JSON.parse(raw)||{};store={version:1,items:d.items||{},prefs:d.prefs||{}}}catch{store={version:1,items:{},prefs:{}};blocked=!!raw}}
const save=()=>{if(blocked)return false;try{localStorage.setItem(C.KEY,JSON.stringify(store));return true}catch{return false}};
const voiceOk=lang=>{if(!S.canSpeak)return false;if(S.nativeHas?.(lang)===false)return false;if(globalThis.Capacitor?.isNativePlatform?.())return true;const v=speechSynthesis.getVoices();return !v.length||v.some(x=>x.lang.replace('_','-')===lang)};
const sel=(k,label,list)=>`<label>${label} <select data-k="${k}">${list.map(([v,l])=>`<option value="${v}"${String(set[k])===String(v)?' selected':''}>${l}</option>`).join('')}</select></label>`;

export async function spellingBee(host,words,{q:find='',topic='',onState}={}){
  load();
  const [u,p]=await Promise.all(['./vocab-upgrades-data.js','./phrases-data.js'].map(f=>import(f).catch(()=>null)));
  if(!host.isConnected)return;
  const src={words,upgrades:u?.VOCABULARY_UPGRADES||[],phrases:p?.default||[],compounds:COMPOUNDS};
  const every=()=>C.adapt(src,{open:set.open,audio:S.canSpeak});
  const has=s=>s.toLowerCase().includes(find.trim().toLowerCase());
  // Real words seen anywhere in the app's own data, so a choice is never another valid word.
  const known=new Set(JSON.stringify(src).toLowerCase().match(/[a-z'’-]+/g)||[]);
  const all=()=>every().filter(q=>(!topic||q.topic===topic)&&(has(q.term)||has(q.bn))&&(set.style!=='mcq'||misspell(q).length===3&&misspell(q,known).length===3));
  const misspell=(q,k)=>C.misspell(q,k);
  const report=()=>onState?.({n:all().length,topics:[...new Set(every().map(q=>q.topic).filter(Boolean))].sort(),busy:!!session});
  const play=(lang,btn)=>S.speak(session.list[session.i].term,btn,lang);
  function setup(){
    report();
    const items=all(),n=k=>items.filter(q=>C.inPool(q,k,store.items)).length;
    const ready=items.filter(q=>C.inPool(q,set.pool,store.items)&&(!set.diff||q.level===set.diff)).length;
    host.innerHTML=`<div class="vpanel">${blocked?'<p role="status">Saved spelling progress could not be read, so this session will not be saved.</p>':''}
    <div class="sb-style" role="group" aria-label="Answer style">${[['type','Type the spelling'],['mcq','Multiple choice (1 of 4)']].map(([k,l])=>`<button type="button" class="vbtn ${set.style===k?'pri':'ghost'}" data-style="${k}" aria-pressed="${set.style===k}">${l}</button>`).join('')}</div><div class="sb-grid">${sel('pool','Pool / source',C.POOLS.map(([k,l])=>[k,`${l} (${n(k)})`]))}${sel('diff','Difficulty',[['','Any'],['easy','Easy'],['medium','Medium'],['hard','Hard']])}${sel('order','Order',[['random','Random'],['seq','Sequential'],['weak','Weakest First']])}${sel('count','Questions',[5,10,20,50].map(x=>[x,x]))}</div>
    <label class="vq-weak"><input type="checkbox" data-k="open"${set.open?' checked':''}> Include two-word open compounds</label>
    <p class="sb-ready" role="status">${ready} item${ready===1?'':'s'} ready for spelling practice</p><button type="button" class="vbtn pri" data-b="start"${ready?'':' disabled'}>Start spelling</button>${historyView()}</div>`;
  }
  function start(){
    let l=all().filter(q=>C.inPool(q,set.pool,store.items)&&(!set.diff||q.level===set.diff));
    if(set.order==='random')for(let i=l.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[l[i],l[j]]=[l[j],l[i]]}
    if(set.order==='weak'){const s=q=>store.items[q.id]?.priority??4.5;l.sort((a,b)=>s(b)-s(a))}
    if(!l.length)return;
    const list=structuredClone(l.slice(0,+set.count));
    if(set.style==='mcq')for(const q of list){const c=[q.term,...misspell(q,known)];for(let i=c.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[c[i],c[j]]=[c[j],c[i]]}q.choices=c}
    session={list,i:0,streak:0,ok:0,hints:0,done:null,typed:'',
      sid:'sb'+Date.now().toString(36),start:Date.now(),end:0,exact:0,variants:0,used:0,longest:0,
      pool:(set.style==='mcq'?'Multiple choice · ':'')+C.POOLS.find(p=>p[0]===set.pool)[1]+(set.open?' (incl. open compounds)':''),difficulty:{'':'Any difficulty',easy:'Easy',medium:'Medium',hard:'Hard'}[set.diff]};view(true);
  }
  const marks=a=>a.map(([c,bad])=>{const s=c===' '?'␣':esc(c);return bad?`<mark>${s}</mark>`:s}).join('');
  function view(fresh){
    report();
    const z=session,q=z.list[z.i];
    if(!q){
      if(z.saved===undefined){const n=z.list.length;z.saved=saveSpelling({sid:z.sid,at:new Date(z.start).toISOString(),seconds:Math.max(0,Math.round((z.end-z.start)/1000)),pool:z.pool,difficulty:z.difficulty,attempted:n,exact:z.exact,variants:z.variants,incorrect:n-z.ok,accuracy:Math.round(z.ok/n*100),hints:z.used,longest:z.longest})}
      host.innerHTML=`<div class="vpanel"><h2>Session complete</h2>${z.saved?'':'<p role="alert">This session could not be saved to Quiz History.</p>'}<p>${z.ok} of ${z.list.length} spelled correctly.</p><button type="button" class="vbtn pri" data-b="quit">Back to Spelling Bee</button></div>`;return}
    const d=z.done,f=d&&d.result==='incorrect'&&C.diff(C.clean(z.typed),C.clean(q.term)),show=s=>esc(d?s:C.mask(s,q));
    host.innerHTML=`<div class="vpanel"><div class="vq-top"><span class="vstep">Question ${z.i+1} of ${z.list.length}</span><span class="badge">Streak ${z.streak}</span></div>
    ${q.bn?`<p class="vqtext" lang="bn">${show(q.bn)}</p>`:''}${q.def?`<p>${show(q.def)}</p>`:''}${q.ex?`<p><i>${show(q.ex)}</i></p>`:''}
    <div class="sb-row">${[['en-US','US'],['en-GB','UK']].map(([v,l])=>`<button type="button" class="vbtn sm ghost" data-say="${v}" aria-label="Play ${l} pronunciation"${voiceOk(v)?'':' disabled'}>🔊 ${l}</button>`).join('')}<label><input type="checkbox" data-k="auto"${store.prefs.autoplay?' checked':''}> Autoplay</label></div>
    ${q.choices?q.choices.map((x,i)=>`<button type="button" class="vopt${d&&x===q.term?' right':d&&x===z.typed?' wrong':''}" data-c="${i}"${d?' disabled':''}>${esc(x)}</button>`).join(''):`<input class="sb-in" aria-label="Type the spelling" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" value="${esc(z.typed)}"${d?' readonly':''}>
    <p class="sb-hint" role="status">${esc(C.hint(q.term,z.hints))}</p>`}
    ${d?`<div class="vfb ${d.result==='incorrect'?'no':'ok'}" role="status">${{correct:'Correct.',variant:'Accepted variant.',incorrect:'Not quite.'}[d.result]} ${esc(d.why||'')}</div>
    ${f?`<p class="sb-diff">${q.choices?'You chose':'You typed'}: ${marks(f.typed)}<br>Correct: <b>${marks(f.target)}</b></p>`:''}${q.trap?`<p><b>Note:</b> ${esc(q.trap)}</p>`:''}${d.note?`<p><small>${d.note}</small></p>`:''}${d.unsaved?'<p>This result could not be saved.</p>':''}
    <button type="button" class="vbtn pri" data-b="next">${z.i+1<z.list.length?'Next':'See result'}</button>`:q.choices?'':`<button type="button" class="vbtn pri" data-b="check">Check</button> <button type="button" class="vbtn ghost" data-b="hint">Hint</button>`}
    <p><button type="button" class="vbtn sm ghost" data-b="quit">Exit</button></p></div>`;
    host.querySelector('.sb-in,.vopt:not([disabled]),[data-b="next"]')?.focus();
    if(fresh&&store.prefs.autoplay){const lang=S.getAccent();if(voiceOk(lang))play(lang,host.querySelector(`[data-say="${lang}"]`))}
  }
  function check(){
    const z=session,q=z?.list[z.i];if(!q||z.done||!C.clean(z.typed))return;
    z.done=C.grade(z.typed,q);const ok=z.done.result!=='incorrect';z.streak=ok?z.streak+1:0;if(ok)z.ok++;
    if(z.done.result==='correct')z.exact++;if(z.done.result==='variant')z.variants++;
    z.used+=z.hints;z.longest=Math.max(z.longest,z.streak);z.end=Date.now();
    if(!ok){let r;try{r=window.IELTSNotebook?.addError({skill:'vocabulary',title:'Spelling: '+q.term,myMistake:'I typed: '+z.typed.trim(),correction:q.term,note:[q.bn,q.trap].filter(Boolean).join(' · '),sourceModule:'spelling-bee',attemptId:'spelling-bee',questionId:q.id.slice(0,80)})}catch{}
      z.done.note=!r?.ok?'Could not add this to the Error Notebook.':r.added?'Added to the Error Notebook.':'Already in the Error Notebook.'}
    if(!q.choices||!ok){load();store.items[q.id]=C.record(store.items[q.id],z.done.result,z.hints);z.done.unsaved=!save()}view();
  }
  const next=()=>{const z=session;if(!z?.done)return;S.stop();z.i++;z.hints=0;z.done=null;z.typed='';view(true)};
  host.onclick=e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.b;
    if(b.dataset.say)return play(b.dataset.say,b);
    if(b.dataset.c!=null&&session){const q=session.list[session.i];if(!session.done){session.typed=q.choices[+b.dataset.c];check()}return}
    if(b.dataset.style){set.style=b.dataset.style;setup();host.querySelector(`[data-style="${set.style}"]`)?.focus();return}
    if(a==='start')start();if(a==='check')check();if(a==='next')next();if(a==='hint'){session.hints++;view()}if(a==='quit'){S.stop();session=null;setup()}};
  host.oninput=e=>{if(e.target.matches('.sb-in'))session.typed=e.target.value};
  host.onchange=e=>{const k=e.target.dataset.k;if(!k)return;if(k==='auto'){store.prefs.autoplay=e.target.checked;save();return}set[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;setup();host.querySelector(`[data-k="${k}"]`)?.focus()};
  host.onkeydown=e=>{if(e.key!=='Enter'||!e.target.matches('.sb-in'))return;e.preventDefault();if(e.repeat||e.isComposing)return;session.done?next():check()};
  session?view():setup();
}
