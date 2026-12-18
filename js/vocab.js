import * as DB from './db.js';
import {canSpeak,speak,getAccent,setAccent} from './speech.js';
import SEED_ROWS from './vocab-data.js';
import {phrases} from './phrases.js';
import EXP_ROWS from './vocab-data-expanded.js';
export const FIELDS={word:'Word or phrase',ipa:'IPA',pos:'Part of speech',def:'English definition',bn:'Bengali meaning',ex:'Example sentence',exBn:'Bengali translation',syn:'Synonyms',ant:'Antonyms',coll:'Collocations (;)',family:'Word family (;)',note:'Usage notes',topic:'Topic',level:'Level (1–3)',context:'Meaning in context',band:'Band (7.0–9.0)'};
const TOPICS=['Education','Environment','Technology','Science','Health','Society','Culture','Economy','Business','Globalisation','Government','Crime','Media','Urbanisation','Psychology','Academic Writing','Speaking','Language & Thought'];
const DAYS=[0,1,3,7,14,30],DAY=864e5;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const key=w=>String(w||'').trim().toLowerCase().replace(/\s+/g,' ');
const first=s=>String(s||'').split(';')[0].trim();
// Synonyms/antonyms are stored as one "a; b; c" string. These helpers accept arrays or comma/semicolon text and return clean values.
export const toList=x=>(Array.isArray(x)?x:String(x??'').split(/[;,]/)).map(t=>String(t).trim()).filter(Boolean);
export const toStr=x=>toList(x).join('; ');
// Accepts both the app's own field names and the long names (bengali, partOfSpeech, example, synonyms, antonyms, band).
export function norm(e){const r={...e},al={bengali:'bn',partOfSpeech:'pos',example:'ex',synonyms:'syn',antonyms:'ant'};
  for(const[k,t]of Object.entries(al)){if(r[k]!=null&&(r[t]==null||r[t]===''))r[t]=r[k];delete r[k]}
  for(const k of['syn','ant']){if(r[k]==null)continue;const t=toStr(r[k]);if(t)r[k]=t;else delete r[k]}
  if(r.band!=null)r.band=String(r.band);return r}
// Starter pack: original words first, then the expanded Band 7.0–9.0 set. Duplicates (by lowercase word) are dropped.
const cols=['word','ipa','pos','def','bn','ex','exBn','syn','ant','coll','family','note','topic','level'];
const xcols=['word','ipa','pos','bn','ex','syn','ant','topic','band'];
export const STARTER=(()=>{const seen=new Set(),out=[];
  for(const r of SEED_ROWS)out.push(Object.fromEntries(cols.map((k,i)=>[k,r[i]])));
  for(const r of EXP_ROWS)out.push(Object.fromEntries(xcols.map((k,i)=>[k,r[i]])));
  return out.filter(e=>{const k=key(e.word);if(!k||seen.has(k))return false;seen.add(k);return true})})();
const SEED=STARTER;
export const isDue=(v,now=Date.now())=>!v.due||v.due<=now;
export function schedule(v,mark,now=Date.now()){
  const box=mark==='learned'?Math.min((v.box||0)+1,5):0;
  return {...v,status:mark,box,due:now+(mark==='learned'?DAYS[box]*DAY:mark==='difficult'?6e5:0),reviews:(v.reviews||0)+1,lastReview:now};
}
// Adds entries, skipping words already saved. Existing records are never overwritten.
export async function addWords(list){
  const have=new Set((await DB.all('vocab')).map(v=>key(v.word)));let n=0;
  for(const raw of list){const e=raw&&typeof raw==='object'?norm(raw):{};const k=key(e.word);if(!k||have.has(k))continue;const v={};for(const f of [...Object.keys(FIELDS),'status','box','due','reviews','bookmarked','createdAt','source'])if(e[f]!=null)v[f]=e[f];await DB.put('vocab',v);have.add(k);n++}
  return n;
}
const blank=v=>{const r=new RegExp('\\b'+key(v.word).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');return r.test(v.ex||'')?v.ex.replace(r,'_____'):''};
// [label, question, answer, typed?]
const QUIZ={enbn:['English → Bengali',v=>v.word,v=>v.bn],bnen:['Bengali → English',v=>v.bn,v=>v.word],def:['Definition',v=>v.word,v=>v.def],
  blank:['Fill in the blank',blank,v=>v.word,true],syn:['Synonyms',v=>v.syn&&`Synonym of “${v.word}”`,v=>first(v.syn)],context:['Word in context',blank,v=>v.word],
  spell:['Spelling',v=>v.def&&`${v.def} (${v.bn||''})`,v=>v.word,true],coll:['Collocations',v=>v.coll&&`A natural collocation with “${v.word}”`,v=>first(v.coll)],
  family:['Word family',v=>v.family&&`A word in the family of “${v.word}”`,v=>first(v.family)]};
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

// ---- presentation helpers (display only; nothing here touches storage) ----
const tcls=t=>t?'tp-'+String(t).toLowerCase().replace(/[^a-z]+/g,'-').replace(/^-|-$/g,''):'';
// stored status -> [label, colour class]. "unfamiliar" is shown as Learning; the stored values are unchanged.
const STATUS={new:['New','st-new'],unfamiliar:['Learning','st-unfamiliar'],difficult:['Difficult','st-difficult'],learned:['Mastered','st-learned']};
const stOf=v=>STATUS[v.status]?v.status:'new';
const NEXT={new:'unfamiliar',unfamiliar:'learned',difficult:'learned',learned:'new'};
// Manual status change from a card. Does not count as a review; a Mastered word is simply scheduled for its next check.
const setStatus=(v,st,now=Date.now())=>st==='learned'?{...v,status:st,box:Math.max(v.box||0,1),due:now+DAYS[Math.max(v.box||0,1)]*DAY}:{...v,status:st};
const SVG={chev:'<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  spk:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>',
  search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'};
const toast=(m,t='')=>{const h=document.querySelector('#toasts');if(!h)return;const e=document.createElement('div');e.className='toast '+t;e.textContent=m;h.append(e);setTimeout(()=>e.remove(),3800)};
const SUBTITLE='Build your bilingual IELTS vocabulary with English–Bengali meanings, flashcards, quizzes and progress tracking.';
const MAIN=[['word','English word'],['bn','Bengali meaning']],MORE=['ipa','pos','def','ex','exBn','context','syn','ant','coll','family','note','level','band'];

export async function vocab(el){
  const f={q:'',topic:'',set:'all'};let tab='words',bucket=null,shown=50,deck=null,at=0,flip=false,quiz=null,type='enbn',words=[],accent=getAccent();const open=new Set();
  const load=async()=>{words=await DB.all('vocab')};
  const pool=()=>words.filter(v=>(!f.topic||v.topic===f.topic)&&(f.set==='all'||(f.set==='bookmarked'?v.bookmarked:f.set==='due'?isDue(v):f.set==='new'?!v.status||v.status==='new':v.status===f.set))&&(!f.q||key([v.word,v.bn,v.def].join(' ')).includes(key(f.q))));
  const opts=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(l)}</option>`).join('');
  const update=async v=>{await DB.put('vocab',v);await load()};
  const spkBtn=(a)=>`<button class="spk" data-a="${a}" aria-label="Hear pronunciation (${accent==='en-GB'?'British':'American'})" title="${canSpeak?'Hear pronunciation':'Audio is not supported in this browser'}"${canSpeak?'':' disabled'}>${SVG.spk}</button>`;
  // Small speaker button that reads any text aloud (example sentences, synonym/antonym lists). Lists are joined with commas so the voice pauses between words.
  const say=(text,label)=>canSpeak&&text?`<button type="button" class="spk sm" data-a="say" data-t="${esc(text)}" aria-label="${esc(label)}" title="${esc(label)}">${SVG.spk}</button>`:'';
  const fx=(v,keys)=>keys.map(k=>v[k]?`<div class="fx"><b>${FIELDS[k].replace(' (;)','')}:</b> <span${k==='bn'||k==='exBn'?' class="bn"':''}>${esc(v[k])}</span>${k==='ex'?say(v.ex,'Hear the example sentence'):k==='syn'||k==='ant'?say(toList(v[k]).join(', '),'Hear all '+(k==='syn'?'synonyms':'antonyms')):''}</div>`:'').join('');
  const meta=v=>(v.ipa||v.pos||v.level||v.band)?`<div class="wc-meta">${v.ipa?`<span class="ipa">${esc(v.ipa)}</span>`:''}${v.pos?`<i>${esc(v.pos)}</i>`:''}${v.band?`<span class="badge band">Band ${esc(v.band)}</span>`:''}${v.level?`<span class="badge">Level ${esc(v.level)}</span>`:''}</div>`:'';
  const pillRow=(cls,label,x)=>{const l=toList(x);return l.length?`<div class="pills ${cls}"><small>${label}</small>${say(l.join(', '),'Hear all '+label.toLowerCase())}<ul>${l.map(t=>`<li>${canSpeak?`<button type="button" class="pt" data-a="say" data-t="${esc(t)}" title="Hear “${esc(t)}”">${esc(t)}</button>`:esc(t)}</li>`).join('')}</ul></div>`:''};
  const wordCard=v=>{const st=stOf(v),[sl,sc]=STATUS[st],o=open.has(v.id),next=STATUS[NEXT[st]][0];
    const facts=[['coll','Collocations'],['family','Word family'],['context','Meaning in context'],['note','Usage notes']].filter(([k])=>v[k]).map(([k,l])=>`<div><dt>${l}</dt><dd>${['coll','family'].includes(k)?String(v[k]).split(';').map(x=>esc(x.trim())).filter(Boolean).join(' · '):esc(v[k])}</dd></div>`).join('');
    return `<article class="wc${o?' open':''}" data-id="${v.id}"><div class="wc-row">
      <button class="wc-main" data-a="toggle" aria-expanded="${o}" aria-controls="wm${v.id}">${SVG.chev}<span class="hw">${esc(v.word)}</span>${v.bn?`<span class="bn">${esc(v.bn)}</span>`:''}${v.topic?`<span class="badge ${tcls(v.topic)}">${esc(v.topic)}</span>`:''}${v.bookmarked?'<span class="star" title="Bookmarked" aria-label="Bookmarked">★</span>':''}</button>
      <div class="wc-ctl"><span class="badge st ${sc}">${sl}</span>${spkBtn('speak')}</div></div>
      <div class="wc-more" id="wm${v.id}"${o?'':' inert'}><div><div class="wc-in">${meta(v)}${v.def?`<p class="wc-def">${esc(v.def)}</p>`:''}
        ${v.ex?`<blockquote class="wc-ex"><div class="wc-exh"><small>Example</small>${say(v.ex,'Hear the example sentence')}</div><p>${esc(v.ex)}</p>${v.exBn?`<p class="bn">${esc(v.exBn)}</p>`:''}</blockquote>`:''}${pillRow('syn','Synonyms',v.syn)}${pillRow('ant','Antonyms',v.ant)}${facts?`<dl class="wc-facts">${facts}</dl>`:''}
        ${v.source?`<p class="mute">From: ${esc(v.source.title)}, passage ${v.source.passage}: ${esc(v.source.sentence)}</p>`:''}
        <div class="wc-act"><button class="vbtn sm sec" data-a="cycle">Mark as ${next}</button><button class="vbtn sm ghost" data-a="star">${v.bookmarked?'Remove bookmark':'Bookmark'}</button><button class="vbtn sm ghost" data-a="edit">Edit</button><button class="vbtn sm ghost" data-a="del">Delete</button></div></div></div></div></article>`};
  const wordsBody=list=>{
    if(!words.length)return `<div class="vempty"><h2>Your word bank is empty</h2><p>Add your own words, or start with ${SEED.length} common IELTS words with Bengali meanings.</p><div class="vact"><button class="vbtn pri" data-a="add">+ Add word</button><button class="vbtn sec" data-a="seed">Add starter words (${SEED.length})</button></div></div>`;
    if(!list.length)return `<div class="vempty"><h2>No words match</h2><p>Try a different search or clear the filters.</p><div class="vact"><button class="vbtn sec" data-a="reset">Clear filters</button></div></div>`;
    return `<div class="vlist">${list.map(wordCard).join('')}</div>`};
  const card=()=>{const v=deck&&words.find(w=>w.id===deck[at]);
    if(!v)return `<div class="vpanel"><h2>${deck?(deck.length?'Deck finished':'No words to study'):'Flashcards'}</h2><p>${deck?(deck.length?'Nice work. Shuffle to go again.':'Change the filters or add words first.'):'Flashcards use the filters above. Due words come from “Due for review”.'}</p><button class="vbtn pri" data-a="deck">${deck?'Start again':'Start flashcards'}</button></div>`;
    return `<div class="vpanel"><p class="vstep">${at+1} / ${deck.length}</p><div class="vprog"><i style="width:${at/deck.length*100}%"></i></div><div class="fcard" data-id="${v.id}"><h2>${esc(v.word)}</h2>${canSpeak?`<div class="vrow">${spkBtn('speakcard')}</div>`:''}
      ${flip?`${meta(v)}${fx(v,['def','bn','context','ex','exBn','syn','ant','coll','note'])}`:`<p class="blank">${esc(blank(v))||'Recall the meaning, then reveal.'}</p>`}</div>
      <div class="vrow"><button class="vbtn ghost" data-a="flip">${flip?'Hide':'Reveal'}</button>${flip?'<button class="vbtn sec" data-m="learned">Known</button><button class="vbtn sec" data-m="difficult">Difficult</button><button class="vbtn sec" data-m="unfamiliar">Unfamiliar</button>':''}<button class="vbtn ghost" data-a="deck">Shuffle</button></div></div>`};
  const question=()=>{if(!quiz)return `<div class="vpanel"><h2>Quizzes</h2><p>Ten questions from the words in your current filter.</p><label>Quiz type <select id="qt">${opts(Object.entries(QUIZ).map(([k,q])=>[k,q[0]]),type)}</select></label><div><button class="vbtn pri" data-a="quiz">Start quiz</button></div></div>`;
    const q=quiz.list[quiz.i];if(!q)return `<div class="vpanel"><p class="vstep">Quiz complete</p><div class="vscore">${quiz.ok} / ${quiz.list.length}</div><p><b>Score: ${quiz.ok} / ${quiz.list.length}</b></p><button class="vbtn pri" data-a="end">New quiz</button></div>`;
    return `<div class="vpanel"><p class="vstep">${quiz.i+1} / ${quiz.list.length}</p><div class="vprog"><i style="width:${quiz.i/quiz.list.length*100}%"></i></div><p class="vqtext">${esc(q.text)}</p>${q.choices?q.choices.map((c,i)=>`<button class="vopt" data-c="${i}"${q.done?' disabled':''}>${esc(c)}</button>`).join(''):`<input id="ans" aria-label="Your answer" autocomplete="off" spellcheck="false"${q.done?' disabled':''}> <button class="vbtn pri" data-a="check"${q.done?' disabled':''}>Check</button>`}
      ${q.done?`<p class="vfb ${q.right?'ok':'no'}">${q.right?'Correct.':'Not quite. Answer: '+esc(q.ans)}</p><button class="vbtn pri" data-a="next">Next</button>`:''}</div>`};
  // Progress tab: the cards count and filter the words that match the search box and topic. The "word set" menu is not used here (the cards replace it).
  const base=()=>words.filter(v=>(!f.topic||v.topic===f.topic)&&(!f.q||key([v.word,v.bn,v.def].join(' ')).includes(key(f.q))));
  const BUCKETS={all:['Saved',()=>true,''],learned:['Known',v=>v.status==='learned','mastered'],difficult:['Difficult',v=>v.status==='difficult','diff'],unfamiliar:['Unfamiliar',v=>v.status==='unfamiliar','learn'],due:['Due now',v=>isDue(v),''],bookmarked:['Bookmarked',v=>!!v.bookmarked,'']};
  const pRow=v=>{const st=stOf(v),[sl,sc]=STATUS[st],r=v.reviews||0;
    return `<li class="pw" data-id="${v.id}"><div class="pw-main"><span class="hw">${esc(v.word)}</span>${v.bn?`<span class="bn">${esc(v.bn)}</span>`:''}</div>
      <div class="pw-meta"><span class="badge st ${sc}">${sl}</span><span class="pw-rev">${r} review${r===1?'':'s'}</span></div>
      <div class="pw-act">${spkBtn('speak')}<select data-a="pst" aria-label="Change status of ${esc(v.word)}">${opts(Object.entries(STATUS).map(([k,x])=>[k,x[0]]),st)}</select><button type="button" class="vbtn sm ghost" data-a="jump">Open in Words</button></div></li>`};
  const drill=bs=>{
    if(!bucket)return `<div class="vpanel vdrill" id="vdrill" tabindex="-1"><p class="mute">Select a card above to see its words here.</p></div>`;
    const [l,fn]=BUCKETS[bucket],all=bs.filter(fn).sort((a,b)=>String(a.word).localeCompare(String(b.word),'en',{sensitivity:'base'})),list=all.slice(0,shown);
    return `<div class="vpanel vdrill" id="vdrill" tabindex="-1"><h2 aria-live="polite">${l}: ${all.length} word${all.length===1?'':'s'}</h2>
      ${all.length?`<ul class="pwl">${list.map(pRow).join('')}</ul>${all.length>list.length?`<div class="vrow"><button type="button" class="vbtn sec" data-a="more">Show more (${all.length-list.length} left)</button></div>`:''}`:'<p class="mute">No words in this group for the current search and topic.</p>'}</div>`};
  const progress=()=>{const bs=base(),n=s=>bs.filter(s).length,t=bs.length||1,m=n(v=>v.status==='learned'),d=n(v=>v.status==='difficult'),u=n(v=>v.status==='unfamiliar'),nw=bs.length-m-d-u,pc=x=>(x/t*100).toFixed(1)+'%';
    const tile=([k,[l,fn,c]])=>{const on=bucket===k;return `<button type="button" class="vstat ${c}${on?' on':''}" data-b="${k}" aria-pressed="${on}" aria-controls="vdrill"><b>${n(fn)}</b><span>${l}</span></button>`};
    return `<div class="vstats">${Object.entries(BUCKETS).map(tile).join('')}<div class="vstat"><b>${bs.reduce((a,v)=>a+(v.reviews||0),0)}</b><span>Total reviews</span></div></div>
      <div class="vpanel vmastery"><div class="vm-top"><h2>Mastery</h2><button type="button" class="vbtn sm ghost danger" data-a="resetprog">Reset Progress</button></div><div class="bar" role="img" aria-label="${m} mastered, ${u+d} learning, ${nw} new"><i style="width:${pc(m)};background:#059669"></i><i style="width:${pc(u+d)};background:#D97706"></i></div><p><small>${m} mastered · ${u+d} learning · ${nw} new</small></p></div>
      ${drill(bs)}`};
  // Reset Progress: clears only these fields on each Vocabulary Bank word. Words and their text stay; nothing outside the 'vocab' store is touched.
  const RESET_FIELDS=['status','box','due','reviews','lastReview','bookmarked'];
  const resetStep=k=>{const hit=words.filter(v=>RESET_FIELDS.some(x=>v[x]!=null)),rev=words.reduce((a,v)=>a+(v.reviews||0),0),bm=words.filter(v=>v.bookmarked).length,st=words.filter(v=>v.status&&v.status!=='new').length;
    dlg.innerHTML=k===1?`<div class="vform"><div class="vm-h"><h2 id="vmt">Reset Vocabulary Bank progress?</h2><button type="button" class="vm-x" data-a="close" aria-label="Close">✕</button></div>
      <div class="vm-b"><p>This clears, for every word in the Vocabulary Bank:</p><ul class="vwarn"><li>review history (${rev} review${rev===1?'':'s'})</li><li>statuses (${st} word${st===1?'':'s'} marked Known, Learning or Difficult)</li><li>bookmarks (${bm})</li></ul><p class="mute">Your words, Bengali meanings, notes, the Error &amp; Revision Notebook, Study Planner, Pronunciation and backups are not touched.</p></div>
      <div class="vm-f"><button type="button" class="vbtn ghost" data-a="close" data-first>Cancel</button><button type="button" class="vbtn pri" data-a="reset2">Continue</button></div></div>`
    :`<div class="vform"><div class="vm-h"><h2 id="vmt">Are you sure?</h2><button type="button" class="vm-x" data-a="close" aria-label="Close">✕</button></div>
      <div class="vm-b"><p><b>This cannot be undone.</b> Progress on ${hit.length} word${hit.length===1?'':'s'} will be cleared and every word will be New again.</p><p class="mute">To keep a copy first, cancel and use Data → Export JSON on the Words tab.</p></div>
      <div class="vm-f"><button type="button" class="vbtn ghost" data-a="close" data-first>Cancel</button><button type="button" class="vbtn warn" data-a="resetdo">Yes, reset progress</button></div></div>`;
    if(!dlg.open)dlg.showModal();dlg.querySelector('[data-first]').focus()};
  const body=list=>tab==='cards'?card():tab==='quiz'?question():tab==='progress'?progress():wordsBody(list);
  el.innerHTML=`<div class="vocab"><div class="vhead"><div><h1>Vocabulary Bank</h1><p>${SUBTITLE}</p></div>
      <div class="vact" id="vact"><button class="vbtn pri" data-a="add">+ Add word</button><button class="vbtn sec" data-a="seed">Add starter words (${SEED.length})</button>
        <div class="vmenuwrap"><button class="vbtn ghost" data-a="menu" aria-haspopup="true" aria-expanded="false" aria-controls="vmenu">Data ▾</button><div class="vmenu" id="vmenu" hidden><button data-a="export">Export JSON</button><label class="vfile">Import JSON <input type="file" id="imp" accept=".json"></label></div></div></div></div>
    <div class="vtabs" role="group" aria-label="Vocabulary views">${[['words','Words'],['phrases','Phrases & Idioms'],['cards','Flashcards'],['quiz','Quizzes'],['progress','Progress']].map(([k,l])=>`<button data-tab="${k}" aria-pressed="${k===tab}">${l}</button>`).join('')}</div>
    <div class="vbar"><div class="vsearch">${SVG.search}<input id="vq" type="search" placeholder="Search words, meanings…" aria-label="Search words" autocomplete="off"><button class="vclear" data-a="clear" aria-label="Clear search" hidden>×</button></div>
      <select id="vtopic" aria-label="Topic">${opts([['','All topics'],...TOPICS.map(t=>[t,t])],'')}</select><select id="vset" aria-label="Word set">${opts([['all','All words'],['due','Due for review'],['new','New'],['bookmarked','Bookmarked'],['difficult','Difficult'],['unfamiliar','Unfamiliar'],['learned','Known']],'all')}</select>
      <span class="vcount" id="vcount" aria-live="polite"></span>${canSpeak?`<button class="vaccent" data-a="accent" title="Pronunciation accent" aria-label="Pronunciation accent"></button>`:''}</div>
    <div id="vbody"></div><dialog class="vmodal" id="vdlg" aria-labelledby="vmt"></dialog></div>`;
  const root=el.querySelector('.vocab'),$=x=>root.querySelector(x),dlg=$('#vdlg');
  const closeMenu=()=>{$('#vmenu').hidden=true;$('[data-a=menu]').setAttribute('aria-expanded','false')};
  const accentLabel=()=>{const b=$('[data-a=accent]');if(b)b.textContent=accent==='en-GB'?'🔊 UK':'🔊 US'};
  const draw=()=>{accent=getAccent();const ph=tab==='phrases';$('#vbody').previousElementSibling.hidden=ph;const list=tab==='progress'?base():pool();if(ph){$('#vbody').innerHTML='<div></div>';phrases($('#vbody').firstChild)}else $('#vbody').innerHTML=body(list);
    $('#vcount').innerHTML=tab==='words'?`<b>${list.length}</b> of ${words.length} words`:`<b>${list.length}</b> words in this set`;
    $('#vact').hidden=tab!=='words';{const vs=$('#vset');vs.disabled=tab==='progress';vs.title=tab==='progress'?'Use the cards below instead':''}$('.vclear').hidden=!f.q;accentLabel();
    root.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.tab===tab))};
  // Add / edit modal. Main fields first; the rest are in "More details". Saving is unchanged (same fields, same duplicate check).
  const form=v=>{const isNew=v.id==null,topics=[...new Set([...TOPICS,...(v.topic&&!TOPICS.includes(v.topic)?[v.topic]:[])])],more=MORE.some(k=>v[k]&&k!=='ex');
    const inp=(k,ph='')=>`<label>${FIELDS[k]}<input name="${k}" value="${esc(k==='syn'||k==='ant'?toList(v[k]).join(', '):v[k])}" autocomplete="off"${ph?` placeholder="${ph}"`:''}></label>`;
    dlg.innerHTML=`<form class="vform" data-vid="${v.id??''}" novalidate><div class="vm-h"><h2 id="vmt">${isNew?'Add word':'Edit word'}</h2><button type="button" class="vm-x" data-a="close" aria-label="Close">✕</button></div>
      <div class="vm-b"><label>English word<input name="word" value="${esc(v.word)}" autocomplete="off" spellcheck="false" required></label><label>Bengali meaning<input name="bn" value="${esc(v.bn)}" autocomplete="off" lang="bn"></label>
        <label>Topic<select name="topic"><option value="">No topic</option>${topics.map(t=>`<option${t===v.topic?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
        <label>Example sentence <small>(optional)</small><textarea name="ex">${esc(v.ex)}</textarea></label>
        <details${more?' open':''}><summary>More details</summary><div class="two">${inp('ipa')}${inp('pos')}</div>${inp('def')}${inp('exBn')}${inp('context')}<div class="two">${inp('syn','comma-separated, optional')}${inp('ant','comma-separated, optional')}</div><div class="two">${inp('coll')}${inp('family')}</div>${inp('note')}<div class="two">${inp('level')}${inp('band')}</div></details></div>
      <div class="vm-f"><p role="alert"></p><button type="button" class="vbtn ghost" data-a="close">Cancel</button><button type="submit" class="vbtn pri" data-a="save">Save</button></div></form>`;
    dlg.showModal();dlg.querySelector('[name=word]').focus()};
  await load();draw();accentLabel();
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
  root.onsubmit=async e=>{e.preventDefault();const fm=e.target.closest('.vform');if(!fm)return;
    const old=words.find(w=>w.id===+fm.dataset.vid),n={...(old||{createdAt:Date.now()})};fm.querySelectorAll('[name]').forEach(i=>n[i.name]=i.value.trim());for(const k of['syn','ant'])n[k]=toStr(n[k]);
    if(!n.word||words.some(w=>w.id!==n.id&&key(w.word)===key(n.word)))return fm.querySelector('[role=alert]').textContent=n.word?'That word is already saved.':'Enter a word.';
    await update(n);dlg.close();draw()};
  root.oninput=e=>{const k={vq:'q',vtopic:'topic',vset:'set'}[e.target.id];if(k){f[k]=e.target.value;deck=quiz=null;shown=50;draw()}if(e.target.id==='qt')type=e.target.value};
  root.onchange=async e=>{if(e.target.dataset.a==='pst'){const id=+e.target.closest('[data-id]').dataset.id,v=words.find(w=>w.id===id);if(!v||!STATUS[e.target.value])return;await update(setStatus(v,e.target.value));draw();toast('“'+v.word+'” marked '+STATUS[e.target.value][0]+'.');(root.querySelector('.pw[data-id="'+id+'"] select')||$('#vdrill'))?.focus();return}
    if(e.target.id!=='imp')return;closeMenu();try{const d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d))throw 0;const n=await addWords(d);await load();draw();toast(n+' new word(s) imported.')}catch{toast('That file is not a vocabulary JSON list.','err')}e.target.value=''};
  const check=given=>{const q=quiz.list[quiz.i];q.done=true;q.right=key(given)===key(q.ans);if(q.right)quiz.ok++;const v=words.find(w=>w.id===q.id);if(v&&!q.right)update(schedule(v,'difficult'));draw()};
  root.onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='ans')check(e.target.value);if(e.key==='Escape'&&!$('#vmenu').hidden)closeMenu()};
  const away=e=>{if(!el.isConnected)return document.removeEventListener('click',away);if(!e.target.closest('.vmenuwrap'))closeMenu()};document.addEventListener('click',away);
  root.onclick=async e=>{const b=e.target.closest('button');if(!b||b.closest('.phr'))return;const d=b.dataset,v=words.find(w=>w.id===+(b.closest('[data-id]')?.dataset.id||0));
    if(d.tab){tab=d.tab;return draw()}
    if(d.b){bucket=bucket===d.b?null:d.b;shown=50;draw();root.querySelector('[data-b="'+d.b+'"]')?.focus();return}
    if(d.c!=null)return check(quiz.list[quiz.i].choices[d.c]);
    if(d.m){await update(schedule(words.find(w=>w.id===deck[at]),d.m));at++;flip=false;return draw()}
    const a=d.a;
    if(a==='close')return dlg.close();
    if(a==='resetprog')return resetStep(1);
    if(a==='reset2')return resetStep(2);
    if(a==='resetdo'){b.disabled=true;try{for(const w of words){if(!RESET_FIELDS.some(k=>w[k]!=null))continue;const n={...w};RESET_FIELDS.forEach(k=>delete n[k]);await DB.put('vocab',n)}dlg.close();toast('Vocabulary Bank progress was reset.')}catch{b.disabled=false;toast('Could not finish the reset. Please try again.','err')}
      await load();bucket=null;shown=50;deck=quiz=null;draw();$('[data-a=resetprog]')?.focus();return}
    if(a==='more'){const had=root.querySelectorAll('.pw').length;shown+=50;draw();root.querySelectorAll('.pw')[had]?.querySelector('select')?.focus();return}
    if(a==='jump'){f.q=v.word;f.topic='';f.set='all';$('#vq').value=v.word;$('#vtopic').value='';$('#vset').value='all';tab='words';deck=quiz=null;open.add(v.id);draw();const c=root.querySelector('.wc[data-id="'+v.id+'"]');if(c){c.scrollIntoView({block:'center'});c.querySelector('.wc-main')?.focus()}return}
    if(a==='menu'){const m=$('#vmenu');m.hidden=!m.hidden;b.setAttribute('aria-expanded',!m.hidden);return}
    if(a==='toggle'){const c=b.closest('.wc'),o=!c.classList.contains('open');c.classList.toggle('open',o);b.setAttribute('aria-expanded',o);c.querySelector('.wc-more').toggleAttribute('inert',!o);o?open.add(v.id):open.delete(v.id);return}
    if(a==='say')return speak(d.t,b);
    if(a==='speak')return speak(v?.word,b);
    if(a==='speakcard')return speak(words.find(w=>w.id===deck?.[at])?.word,b);
    if(a==='accent'){accent=accent==='en-GB'?'en-US':'en-GB';setAccent(accent);draw();return}
    if(a==='clear'){f.q='';$('#vq').value='';deck=quiz=null;$('#vq').focus();return draw()}
    if(a==='reset'){Object.assign(f,{q:'',topic:'',set:'all'});$('#vq').value='';$('#vtopic').value='';$('#vset').value='all';deck=quiz=null;return draw()}
    if(a==='seed'){const n=await addWords(STARTER);await load();toast(n?n+' starter word(s) added.':'All starter words are already saved.')}
    if(a==='add')return form({topic:f.topic});
    if(a==='edit')return form(v);
    if(a==='cycle')await update(setStatus(v,NEXT[stOf(v)]));
    if(a==='star')await update({...v,bookmarked:!v.bookmarked});
    if(a==='del'){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Confirm delete';b.classList.add('warn');return}await DB.del('vocab',v.id);await load()}
    if(a==='export'){closeMenu();const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(words.map(({id,...w})=>({...w,synonyms:toList(w.syn),antonyms:toList(w.ant)})),null,1)],{type:'application/json'}));l.download='vocabulary.json';l.click();return}
    if(a==='deck'){deck=mix(pool()).map(w=>w.id);at=0;flip=false}
    if(a==='flip')flip=!flip;
    if(a==='quiz'){const [,ask,ans,typed]=QUIZ[type],all=[...new Set(words.map(ans).filter(Boolean))];
      const list=mix(pool()).filter(w=>ask(w)&&ans(w)).map(w=>({id:w.id,text:ask(w),ans:ans(w),choices:typed?null:mix([ans(w),...mix(all.filter(x=>key(x)!==key(ans(w)))).slice(0,3)])})).filter(q=>!q.choices||q.choices.length>1).slice(0,10);
      if(!list.length){b.textContent='Not enough matching words. Change filters or add words.';return}quiz={list,i:0,ok:0}}
    if(a==='check')return check(root.querySelector('#ans').value);
    if(a==='next')quiz.i++;
    if(a==='end')quiz=null;
    draw()};
}
