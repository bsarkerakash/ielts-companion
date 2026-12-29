// Pronunciation Academy (#pronunciation). Loaded on demand by the router in app.js, like grammar.js and planner.js.
// Part 1A: page shell (header, zero-data overview, three tabs). Part 1B: Accent Preference toggle + audio helper (js/pron-audio.js).
// The accent is the shared localStorage setting "vocabAccent" (same as Vocabulary and Grammar); no IndexedDB access here.
// Part 2A-1a-ii: IPA Sound Board shows the 12 British vowel cards; Part 2A-1b adds the 8 diphthong cards; Part 2A-2a and 2A-2b add all 24 consonant cards (plosives, fricatives, affricates, nasals, liquids and glides), same card layout (data: pron-data.js; Practiced/Difficult: pron-state.js, localStorage).
// Part 2A-3: filter pills (All, Vowels, Diphthongs, Consonants, Practiced, Difficult), quick search, empty state, and an overview with real saved counts (no new storage).
// Part 3A: Pronunciation Practice tab = Minimal Pairs drills (js/pron-pairs.js). Part 3B adds Word Stress and Sentence Stress & Intonation below it (js/pron-stress.js, listen-only, nothing saved). Part 4A-1: Shadowing Studio = IELTS Speaking-style prompts with Play Model, 0.75x/1x speed and stress cues (js/pron-shadow.js, listen-only, nothing saved). Part 4A-2: local-only Voice Recorder beside each model (js/pron-recorder.js; memory only, never uploaded or saved, cleaned up on stop, re-record, tab and route exit).
// Part 4B: the compact overview above the tabs shows four real saved numbers (Sounds practiced, Marked difficult, Minimal-pair answers, Pair accuracy) and repaints after every saved change on the board or in the Minimal Pairs drill.
// Part 2B-1: collapsible Articulation Guide (text only; js/pron-guide.js). Not built yet: guide diagrams and contrasts (2B-2), practice and shadowing tools.
import {audio,ACCENTS,BUNDLED,bundledPath,getAccent,setAccent,loadNativeVoices} from './pron-audio.js';
import {listPhonemes,PHONEMES} from './pron-data.js';
import {pronState} from './pron-state.js';
import {guideHtml} from './pron-guide.js';
import {practiceHtml,bindPairs,pairState} from './pron-pairs.js';
import {stressHtml,bindStress} from './pron-stress.js';
import {shadowHtml,bindShadow} from './pron-shadow.js';
import {twistersHtml,bindTwisters} from './pronunciation/twister-views.js';
import {soundEntry,saveButton,saveEntry,setNote} from './pron-notebook.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const WAVE='M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4';

// [id, label, heading, what it will do, Bengali line, icon path]
export const TABS=[
  ['ipa','IPA Sound Board','Every English sound in one place','Look up a sound by its symbol, see example words and compare sounds that are easy to confuse.','প্রতিটি ইংরেজি ধ্বনি এক জায়গায়: প্রতীক, উদাহরণ শব্দ ও পার্থক্য।','M4 6h16M12 6v13M8 19h8'],
  ['practice','Pronunciation Practice','Practise one sound or word at a time','Listen, say it aloud and check yourself against a model, starting with the sounds you find hardest.','একটি ধ্বনি বা শব্দ শুনুন, জোরে বলুন এবং নিজের উচ্চারণ মিলিয়ে দেখুন।','M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3'],
  ['shadow','Shadowing Studio','Speak along with a model, phrase by phrase','Repeat short IELTS Speaking answers right after the model to train rhythm, stress and intonation.','মডেলের ঠিক পরে একই বাক্য বলুন, ছন্দ, স্ট্রেস ও সুর রপ্ত করতে।','M4 8h10M4 16h16M16 5l4 3-4 3'],
  ['twisters','Tongue Twisters','Timed clarity challenges','Say a tongue twister against the clock and count your clean repetitions.','ঘড়ি ধরে টাং টুইস্টার বলুন এবং পরিষ্কারভাবে বলা প্রতিটি বার গুনুন।','M4 12h3l3-7 4 14 3-7h3']];

// Overview (part 4B): only real saved data. Sounds Practiced / Difficult (bookmarked) come from pronState ('pron:practiced', 'pron:difficult'; only ids that exist in pron-data.js, each once);
// Minimal Pairs attempts and accuracy come from pairState ('pron:pairs'; only answers actually given). Stress, intonation, Shadowing and the recorder save nothing, so they add no number.
export function overviewCounts(st=pronState,ps=pairState){const t=ps.total();return {practiced:st.practicedCount(),difficult:st.difficultCount(),total:PHONEMES.length,pairAttempts:t.n,pairCorrect:t.c,pairPct:t.pct}}
export function overviewHtml(st=pronState,ps=pairState){
  const c=overviewCounts(st,ps),any=c.practiced||c.difficult||c.pairAttempts;
  return `<ul><li><strong data-ov="practiced">${c.practiced}</strong><span>Sounds practiced (of ${c.total})</span></li><li><strong data-ov="difficult">${c.difficult}</strong><span>Marked difficult</span></li><li><strong data-ov="pairs">${c.pairAttempts}</strong><span>Minimal-pair answers</span></li><li><strong data-ov="accuracy">${c.pairPct===null?'—':c.pairPct+'%'}</strong><span>Pair accuracy</span></li></ul>
    <p data-ov-note>${any?'Saved on this device only. Numbers update as you mark sounds and answer Listen &amp; Identify questions.':'Nothing recorded yet. Mark a sound or answer a quiz to start.'}</p>`;
}

// ---- Filters and search (part 2A-3) ----
export const FILTERS=[['all','All'],['vowel','Vowels'],['diphthong','Diphthongs'],['consonant','Consonants'],['practiced','Practiced'],['difficult','Difficult']];
const norm=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[\/\[\]]/g,'').trim();
// Pure: ids of the sounds that pass the category/status pill and the search text (IPA symbol, example word or label).
export function filterSounds({cat='all',q=''}={},st=pronState,list=PHONEMES){
  const pr=st.getPracticed(),df=new Set(st.listDifficult()),n=norm(q);
  return list.filter(p=>{
    if(cat==='vowel'&&p.group!=='monophthong')return false;
    if(cat==='diphthong'&&p.group!=='diphthong')return false;
    if(cat==='consonant'&&p.type!=='consonant')return false;
    if(cat==='practiced'&&!pr[p.id])return false;
    if(cat==='difficult'&&!df.has(p.id))return false;
    return !n||[p.ipa,p.label,...p.words].some(x=>norm(x).includes(n));
  }).map(p=>p.id);
}
export function emptyMessage({cat,q}){
  if(String(q||'').trim())return 'No sounds match your search'+(cat&&cat!=='all'?' in this filter':'')+'. Check the spelling or try a symbol such as θ or a word such as ship.';
  return cat==='practiced'?'No sounds marked Practiced yet. Tap Practiced on a card to see it here.':cat==='difficult'?'No sounds marked Difficult yet. Tap Difficult on a card to see it here.':'No sounds to show.';
}
export function filterBar(){
  return `<div class="pn-fb"><div class="pn-fp" role="group" aria-label="Show sounds">${FILTERS.map(([k,l])=>`<button type="button" data-f="${k}" aria-pressed="${k==='all'}">${l}</button>`).join('')}</div>
    <div class="pn-fs"><label class="sr" for="pn-q">Search sounds by symbol, example word or label</label><input id="pn-q" type="search" data-q placeholder="Search: θ, ship, long ee…" autocomplete="off" spellcheck="false" maxlength="40"><button type="button" class="btn sec" data-reset hidden>Reset</button></div>
    <p class="pn-fc" data-fc role="status" aria-live="polite"></p></div>
    <div class="pn-em" data-empty hidden><p data-em></p><button type="button" class="btn sec" data-reset>Show all sounds</button></div>`;
}
// Hides/shows existing cards (no re-render, so audio and focus are not disturbed). Sections with no visible card are hidden.
export function bindFilters(root,{st=pronState}={}){
  const f={cat:'all',q:''},pills=[...root.querySelectorAll('[data-f]')],q=root.querySelector('[data-q]'),fc=root.querySelector('[data-fc]'),em=root.querySelector('[data-empty]'),rs=[...root.querySelectorAll('[data-reset]')].filter(b=>!em.contains(b))[0];
  const cards=[...root.querySelectorAll('.pn-vc')],secs=[...root.querySelectorAll('[data-sec]')];
  const apply=()=>{
    const ok=new Set(filterSounds(f,st));
    cards.forEach(c=>{c.hidden=!ok.has(c.dataset.id)});
    secs.forEach(s=>{s.hidden=!s.querySelector('.pn-vc:not([hidden])')});
    pills.forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===f.cat));
    const active=f.cat!=='all'||!!f.q.trim();
    if(rs)rs.hidden=!active;
    em.hidden=ok.size>0;if(!ok.size)em.querySelector('[data-em]').textContent=emptyMessage(f);
    fc.textContent=active?`Showing ${ok.size} of ${cards.length} sounds.`:'';
  };
  pills.forEach(b=>b.addEventListener('click',()=>{f.cat=b.dataset.f;apply()}));
  q.addEventListener('input',()=>{f.q=q.value;apply()});
  root.querySelectorAll('[data-reset]').forEach(b=>b.addEventListener('click',()=>{f.cat='all';f.q='';q.value='';apply();q.focus()}));
  return {apply,state:f};
}

// ---- IPA Sound Board: vowel cards (part 2A-1a-ii) ----
const BM=`M7 4h10a1 1 0 011 1v15l-6-4-6 4V5a1 1 0 011-1z`,CK='M5 12.5l4.5 4.5L19 7.5';
export const sndLabel=(id,accent,table=BUNDLED)=>bundledPath(id,accent,table)?'Play sound':'Sound: no recording yet';
// One card as an HTML string (pure; the state is passed in so Node tests need no DOM or storage).
export function vowelCard(p,i,{practiced=false,difficult=false,accent='en-US',table=BUNDLED}={}){
  return `<article class="card pn-vc" data-id="${esc(p.id)}" aria-labelledby="pn-vn-${i}">
    <button type="button" class="pn-x" data-x aria-expanded="false" aria-label="Details for ${esc(p.ipa)} ${esc(p.label)}">${svg('M7 10l5 5 5-5')}</button>
    <div class="pn-vt"><button type="button" class="pn-ipa pn-ipab" data-snd aria-label="Hear the sound ${esc(p.ipa)}" title="Hear this sound">/${esc(p.ipa)}/<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg></button><div><h3 id="pn-vn-${i}"><span class="sr">IPA </span>${esc(p.ipa)} <span class="pn-vl">${esc(p.label)}</span></h3><span class="tag">${p.type==='consonant'?`Consonant · ${esc(p.group)}`:`British · ${p.group==='diphthong'?'diphthong':'vowel'}`}</span></div></div>
    <p class="pn-peek" aria-hidden="true">${p.words.slice(0,2).map(esc).join(', ')}</p>
    <p class="pn-vw" role="group" aria-label="Example words for ${esc(p.ipa)}">${p.words.map(w=>`<button type="button" class="pn-w" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</p>
    <p class="pn-va"><button type="button" class="btn sec pn-snd" data-snd data-snd-label>${esc(sndLabel(p.id,accent,table))}</button></p>
    <dl class="pn-vd"><dt>Articulation</dt><dd>${esc(p.artic)}</dd><dt>Voicing</dt><dd>${esc(p.voicing)}</dd><dt>Airflow</dt><dd>${esc(p.air)}</dd><dt>American English</dt><dd>${esc(p.ame)}</dd></dl>
    <p class="bn" lang="bn">${esc(p.bn)}</p>
    <p class="pn-cs" role="status"></p>
    <div class="pn-vf"><button type="button" class="pn-tg" data-practiced aria-pressed="${practiced}">${svg(CK)}Practiced</button><button type="button" class="pn-tg" data-difficult aria-pressed="${difficult}">${svg(BM)}Difficult</button>${saveButton(difficult?'':'hidden')}</div>
  </article>`;
}
const SECTIONS=[['Vowels',{type:'vowel',group:'monophthong'}],['Diphthongs',{type:'vowel',group:'diphthong'}],['Plosives',{type:'consonant',group:'plosive'}],['Fricatives',{type:'consonant',group:'fricative'}],['Affricates',{type:'consonant',group:'affricate'}],['Nasals',{type:'consonant',group:'nasal'}],['Liquids &amp; Glides',{type:'consonant',group:'approximant'}]];
export function vowelBoard(st=pronState,accent=getAccent()){
  const L=SECTIONS.map(([,q])=>listPhonemes(q)),v=L[0],d=L[1],nc=L.slice(2).reduce((n,l)=>n+l.length,0);
  let off=0;
  const secs=SECTIONS.map(([h],i)=>{const l=L[i],o=off;off+=l.length;return `<div class="pn-sec" data-sec><h3 class="pn-sh">${h} <span class="tag">${l.length}</span></h3>
    <div class="pn-vg">${l.map((p,j)=>vowelCard(p,o+j,{practiced:st.isPracticed(p.id),difficult:st.isDifficult(p.id),accent})).join('')}</div></div>`}).join('');
  return `<div class="pn-bd"><h2>IPA Sound Board</h2><p>All ${nc} consonants, ${v.length} British (RP) vowels and ${d.length} diphthongs.</p>
    <details class="pn-how"><summary>How the sound board works</summary><p class="pn-nt">Tap any sound (the big symbol on a card, a symbol in the guide below, or “Play sound”) to hear it. Example words use your device’s computer voice. The single-sound clips are computer-made guides, so they are not a native speaker’s recording; plosives such as /p/ and /t/ carry a tiny extra vowel, because they cannot be said completely alone. “Practiced” and “Difficult” are saved on this device only.</p>
    <p class="bn" lang="bn">স্বরধ্বনি: ${v.length}টি ব্রিটিশ একক স্বর ও ${d.length}টি যৌগিক স্বর (এক স্বর থেকে আরেক স্বরে গড়ানো); ব্যঞ্জন: ${nc}টি। যেকোনো ধ্বনির চিহ্নে ট্যাপ করলে ধ্বনিটি শোনা যায়। এগুলো কম্পিউটারে তৈরি নির্দেশিকা, মূল বক্তার রেকর্ড নয়; p, t-র মতো ধ্বনির শেষে সামান্য স্বর যোগ হয়, কারণ এগুলো একা উচ্চারণ করা যায় না।</p></details>
    ${guideHtml()}<p class="pn-cs pn-gcs" role="status"></p>${filterBar()}${secs}</div>`;
}
// Click wiring for the board (event delegation on the board root). deps are injectable.
export function bindBoard(root,{st=pronState,au=audio,onChange}={}){
  const say=(card,msg)=>{const s=card.querySelector('.pn-cs');if(s)s.textContent=msg||''};
  // Plays one isolated sound. Tapping the sound that is playing stops it; tapping another one switches to it.
  const hear=async(b,id,out)=>{
    const was=b.classList?.contains('playing');
    au.stop?.();root.querySelectorAll?.('.playing').forEach(x=>x.classList.remove('playing'));
    if(out)out.textContent='';
    if(was)return;
    b.classList?.add('playing');
    const r=await au.play({id,kind:'phoneme'});
    b.classList?.remove('playing');
    if(out)out.textContent=r.notice||'';
  };
  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');
    if(b&&b.matches('[data-ipa]')&&root.contains(b)){const p=PHONEMES.find(x=>x.ipa===b.dataset.ipa);if(p)await hear(b,p.id,root.querySelector?.('.pn-gcs'));return}
    const card=b&&b.closest('.pn-vc');if(!card||!root.contains(card))return;
    const id=card.dataset.id;
    if(b.matches('[data-x]')){
      const open=!card.classList.contains('open');
      root.querySelectorAll('.pn-vc.open').forEach(c=>{c.classList.remove('open');c.querySelector('[data-x]').setAttribute('aria-expanded','false')});
      card.classList.toggle('open',open);b.setAttribute('aria-expanded',String(open));
      card.scrollIntoView?.({block:'nearest'});
      return;
    }
    if(b.matches('[data-nb-save]')){setNote(b,saveEntry(soundEntry(id)));return}
    if(b.matches('[data-practiced],[data-difficult]')){
      const prac=b.matches('[data-practiced]'),on=b.getAttribute('aria-pressed')!=='true';
      const r=prac?(on?st.markPracticed(id):st.clearPracticed(id)):st.setDifficult(id,on);
      if(r.ok){b.setAttribute('aria-pressed',on);say(card,'');if(!prac){const nb=card.querySelector('[data-nb-save]');if(nb){nb.hidden=!on;const m=card.querySelector('[data-nb-msg]');if(m&&!on)m.textContent=''}}if(onChange)onChange()}else say(card,'Could not save on this device (storage unavailable). Your choice was not kept.');
      return;
    }
    const word=b.matches('[data-w]'),snd=b.matches('[data-snd]');
    if(!word&&!snd)return;
    say(card,'');
    if(snd){await hear(b,id,card.querySelector('.pn-cs'));return}
    const r=await au.play({id:'w-'+b.dataset.w,kind:'word',text:b.dataset.w,btn:b});
    say(card,r.notice||'');
  });
}

export async function pronunciation(el){
  el.innerHTML=`<div class="pn speaking">
  <header class="pn-h"><span class="ib" aria-hidden="true">${svg(WAVE)}</span>
    <div class="pn-t"><h1>Pronunciation Academy</h1><p>Train the sounds, stress and rhythm that the IELTS Speaking examiner hears.</p></div>
    <nav class="pn-links" aria-label="Related pages"><a class="btn sec" href="#speaking">Speaking Practice</a><a class="btn sec" href="#planner">Study Planner</a></nav>
    <div class="pn-acc"><div class="pn-ag" role="group" aria-label="Accent preference"><span class="pn-al" id="pn-al">Accent</span>${Object.entries(ACCENTS).map(([k,n])=>`<button type="button" data-acc="${k}" aria-pressed="false">${n} <small>${k}</small></button>`).join('')}</div><p class="pn-vs" id="pn-vs" role="status"></p></div></header>
  <section class="card pn-ov" aria-label="Overview">${overviewHtml()}</section>
  <section class="card pn-tabs"><div class="pn-tl" role="tablist" aria-label="Pronunciation tools">${TABS.map(([id,l,,,,ic],i)=>`<button type="button" role="tab" id="pn-tab-${id}" aria-controls="pn-p-${id}" aria-selected="${i===0}" tabindex="${i===0?0:-1}">${svg(ic)}<span>${esc(l)}</span></button>`).join('')}</div>
  ${TABS.map(([id,l,h,d,bn,ic],i)=>id==='ipa'?`<div class="pn-p pn-board" role="tabpanel" id="pn-p-ipa" aria-labelledby="pn-tab-ipa" tabindex="0">${vowelBoard()}</div>`:id==='practice'?`<div class="pn-p pn-board pn-prac" role="tabpanel" id="pn-p-practice" aria-labelledby="pn-tab-practice" tabindex="0" hidden>${practiceHtml()}${stressHtml()}</div>`:id==='shadow'?`<div class="pn-p pn-sh" role="tabpanel" id="pn-p-shadow" aria-labelledby="pn-tab-shadow" tabindex="0" hidden>${shadowHtml()}</div>`:id==='twisters'?`<div class="pn-p pn-board pn-tt" role="tabpanel" id="pn-p-twisters" aria-labelledby="pn-tab-twisters" tabindex="0" hidden>${twistersHtml()}</div>`:`<div class="pn-p" role="tabpanel" id="pn-p-${id}" aria-labelledby="pn-tab-${id}" tabindex="0"${i?' hidden':''}>
    <span class="ib pn-ic" aria-hidden="true">${svg(ic)}</span>
    <div><h2>${esc(h)}</h2><p>${esc(d)}</p><p class="bn" lang="bn">${esc(bn)}</p><p class="pn-st"><span class="tag">Not available yet</span> This tool is being built. Nothing here is saved or scored.</p></div></div>`).join('')}</section></div>`;

  const btns=[...el.querySelectorAll('[data-acc]')],vs=el.querySelector('#pn-vs');
  const paint=()=>{const a=getAccent();btns.forEach(b=>b.setAttribute('aria-pressed',b.dataset.acc===a));const st=audio.status(a);vs.className='pn-vs '+st.level;vs.textContent=st.message;el.querySelectorAll('.pn-vc').forEach(c=>{c.querySelector('[data-snd-label]').textContent=sndLabel(c.dataset.id,a)})};
  btns.forEach(b=>b.onclick=()=>{audio.stop();setAccent(b.dataset.acc);paint()});
  const board=el.querySelector('.pn-board'),ov=el.querySelector('.pn-ov');
  bindBoard(board,{onChange:()=>{ov.innerHTML=overviewHtml()}});
  bindFilters(board);
  bindPairs(el.querySelector('.pn-prac'),{au:audio,onChange:()=>{ov.innerHTML=overviewHtml()}});
  bindStress(el.querySelector('.pn-prac .ps'),{au:audio});
  const shadow=bindShadow(el.querySelector('.pn-sh .sh'),{au:audio});
  const arena=bindTwisters(el.querySelector('.pn-tt .ttm'),{au:audio});
  arena.hide();
  paint();
  loadNativeVoices().then(()=>{if(el.isConnected)paint()});
  if(typeof speechSynthesis!=='undefined'&&speechSynthesis.addEventListener){const h=()=>{if(el.isConnected)paint();else speechSynthesis.removeEventListener('voiceschanged',h)};speechSynthesis.addEventListener('voiceschanged',h)}
  const tabs=[...el.querySelectorAll('[role=tab]')],panels=[...el.querySelectorAll('[role=tabpanel]')];
  const pick=(i,focus)=>{try{globalThis.history?.replaceState({...globalThis.history.state,pnTab:tabs[i].id},'')}catch{}audio.stop();if(shadow)shadow.rec.dispose();tabs.forEach((t,j)=>{const on=i===j;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;panels[j].hidden=!on});if(tabs[i].id==='pn-tab-twisters')arena.show();else arena.hide();if(focus)tabs[i].focus()};
  tabs.forEach((t,i)=>{
    t.onclick=()=>pick(i);
    t.onkeydown=e=>{const k={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];if(k!==undefined){e.preventDefault();pick(k,true)}};
  });
  // Come back to the same tab after a reload.
  try{const i=tabs.findIndex(t=>t.id===globalThis.history?.state?.pnTab);if(i>0)pick(i)}catch{}
}
