import {locators} from './vocab-locators.js';
import * as DB from './db.js';
import {canSpeak,speak,getAccent,setAccent} from './speech.js';
import SEED_ROWS from './vocab-data.js';
import {phrases} from './phrases.js';
import {compounds} from './compounds.js';
import {takeIntent} from './widgets/intent.js';
import * as Q from './vocab-quiz.js';
import * as G from './vocab-quiz-store.js';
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
// Vocabulary view tiles: [key, short label, full name if shortened, icon paths]. Two rows of four on phones.
const TABS=[
  ['words','Words','','<path d="M5 19.5V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-1.5 2 2 0 0 1 2-2h12M9 8h6"/>'],
  ['phrases','Phrases & Idioms','','<path d="M3 4h12v9H8l-4 3v-3H3zM18 9h3v8h-1v3l-4-3h-5v-1"/><path d="M7 8h.01M11 8h.01"/>'],
  ['compounds','Compound Words','','<path d="M4 8h5a2.5 2.5 0 1 1 5 0h4v4a2.5 2.5 0 1 1 0 5v4H4v-5a2.5 2.5 0 1 0 0-4z"/>'],
  ['uncountable','Uncountable','Uncountable & Zero-Plural','<circle cx="12" cy="12" r="7"/><path d="M5 19 19 5"/>'],
  ['upgrades','Band Upgrades','','<path d="m3 20 6-6 4 3 8-8M16 9h5v5M7 2l1.3 2.7L11 5l-2 2 .5 3L7 8.6 4.5 10 5 7 3 5l2.7-.3z"/>'],
  ['cards','Flashcards','','<rect x="9" y="5" width="11" height="15" rx="2" transform="rotate(8 14.5 12.5)"/><path d="M8 4 5 4.6a2 2 0 0 0-1.5 2.3L5.5 17"/>'],
  ['quiz','Quizzes','','<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="m8 12 3 3 5-6"/>'],
  ['progress','Progress','','<circle cx="12" cy="12" r="9" opacity=".25"/><path d="M12 3a9 9 0 1 1-8 13"/>']
];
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
// Loads the starter words once, on first opening. The flag lives in kv, so deleted words stay deleted
// and "Erase data" brings the defaults back. One shared promise prevents a double load.
let seeding=null;
const seedOnce=()=>seeding??=(async()=>{if(await DB.get('kv','vocabSeeded'))return;await addWords(STARTER);await DB.put('kv',{id:'vocabSeeded',at:new Date().toISOString()})})().finally(()=>{seeding=null});
export async function addWords(list){
  const have=new Set((await DB.all('vocab')).map(v=>key(v.word)));let n=0;
  for(const raw of list){const e=raw&&typeof raw==='object'?norm(raw):{};const k=key(e.word);if(!k||have.has(k))continue;const v={};for(const f of [...Object.keys(FIELDS),'status','box','due','reviews','bookmarked','createdAt','source'])if(e[f]!=null)v[f]=e[f];await DB.put('vocab',v);have.add(k);n++}
  return n;
}
const blank=v=>{const r=new RegExp('\\b'+key(v.word).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');return r.test(v.ex||'')?v.ex.replace(r,'_____'):''};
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
// Step 4A: Save to Library. Reads the word, never changes it; the library de-duplicates by source id. Feedback is kept per word while the page is open.
const libFb=new Map(),LIB_MSG={saved:'Saved',exists:'Already in Library',error:'Could not save',off:'Library unavailable'};
const libItem=v=>{const L=[];if(v.pos)L.push('('+v.pos+')');if(v.def)L.push(v.def);if(v.bn)L.push('Meaning: '+v.bn);if(v.ex)L.push('\nExample: '+v.ex);if(v.exBn)L.push(v.exBn);
  for(const [k,l] of [['syn','Synonyms'],['ant','Antonyms'],['coll','Collocations'],['family','Word family'],['context','In context'],['note','Notes']])if(v[k])L.push(l+': '+v[k]);
  return {kind:'cue_card',skill:'Vocabulary',title:v.word,content:L.join('\n')||v.word,bengaliNote:[v.bn,v.exBn].filter(Boolean).join('\n'),tags:v.topic?[v.topic]:[],sourceModule:'vocabulary',sourceId:String(v.id)}};
const libSave=v=>{let r;try{r=window.IELTSLibrary?window.IELTSLibrary.saveMaterial(libItem(v)):{status:'off'}}catch{r={status:'error'}}const s=LIB_MSG[r.status]?r.status:'error';libFb.set(v.id,s);return s};
const MAIN=[['word','English word'],['bn','Bengali meaning']],MORE=['ipa','pos','def','ex','exBn','context','syn','ant','coll','family','note','level','band'];

// Refresh keeps the section: the open tab is saved in sessionStorage and restored only after a page reload (not on a normal visit).
const VIEWKEY='vocab:view',VIEWTABS=['words','upgrades','phrases','compounds','uncountable','cards','quiz','progress'],VIEWSETS=['all','words','upgrades','phrases'];
let bootView=true; // only the first Vocabulary Bank render after a page load can be a refresh
const wasReload=()=>{try{return performance.getEntriesByType('navigation')[0]?.type==='reload'}catch{return false}};
const savedView=()=>{try{const d=JSON.parse(sessionStorage.getItem(VIEWKEY));return d&&VIEWTABS.includes(d.tab)?d:null}catch{return null}};
const saveView=v=>{try{sessionStorage.setItem(VIEWKEY,JSON.stringify(v))}catch{}};
let liveView=null; // the latest drawn Vocabulary Bank; written to sessionStorage only when the page is being left (refresh), and only if it is still on screen
// Band Upgrades keeps its own view the same way; vocab-upgrades.js never touches storage, it only uses this object (deps.keep).
const BUKEY='vocab:upgrades-view';let bootBU=true;
const BUKEEP={live:null,take(){const first=bootBU;bootBU=false;if(!first||!wasReload())return null;try{const d=JSON.parse(sessionStorage.getItem(BUKEY));return d&&typeof d==='object'?d:null}catch{return null}}};
try{addEventListener('pagehide',()=>{const v=liveView,u=BUKEEP.live,here=location.hash==='#vocabulary';
  if(v&&v.root.isConnected&&here)saveView({tab:v.tab,ps:v.ps,src:v.src});else try{sessionStorage.removeItem(VIEWKEY)}catch{}
  try{if(u&&u.el.isConnected&&here)sessionStorage.setItem(BUKEY,JSON.stringify(u.snap()));else sessionStorage.removeItem(BUKEY)}catch{}})}catch{}

// "Last word" button: the last word touched in the Words list is remembered on this device, so it survives closing the app.
const LASTKEY='vocab:last-word';
const readLast=()=>{try{return JSON.parse(localStorage.getItem(LASTKEY))}catch{return null}};
const writeLast=v=>{try{localStorage.setItem(LASTKEY,JSON.stringify({id:v.id,word:v.word}))}catch{}};

export async function vocab(el,start){
  const f={q:'',topic:'',set:'all'};let ps='all',pdata=null,hall=false,tab='words',bucket=null,shown=50,deck=null,at=0,flip=false,quiz=null,bee=false,words=[],accent=getAccent();const open=new Set();
  const qs={src:'words',fmt:'enbn',count:10,weak:false},xf={upgrades:{q:'',topic:'',set:'all'},phrases:{q:'',topic:'',set:'all'}},bank={};
  const pf={all:{q:'',topic:'',set:'all'},upgrades:{q:'',topic:'',set:'all'},phrases:{q:'',topic:'',set:'all'}},mixed=()=>tab==='progress'&&ps!=='words';
  const alt=()=>tab==='quiz'&&qs.src!=='words',cur=()=>tab==='quiz'&&bee?sf[bee==='unc'?'unc':'bee']:mixed()?pf[ps]:alt()?xf[qs.src]:f;
  // Uncountable and Spelling Bee keep their own search and topic; they report the count, topics and whether a session is running.
  const sf={unc:{q:'',topic:'',set:'all'},bee:{q:'',topic:'',set:'all'}};
  const barState=(host,unc)=>({n,topics,busy})=>{if(!host.isConnected)return;const g=cur();
    $('#vtopic').innerHTML=opts([['','All topics'],...topics.map(t=>[t,t])],g.topic);$('#vset').innerHTML=opts([['all',unc?'All nouns':'All words']],'all');
    $('#vcount').innerHTML=`<b>${n}</b> ${unc?'noun':'word'}${n===1?'':'s'} in this set`;
    $('#vset').disabled=true;$('#vset').title=unc?'':'Use Pool / source below';$('#vq').disabled=$('#vtopic').disabled=busy;$('.vclear').hidden=!g.q||busy};
  const qPool=()=>{if(!alt())return pool().filter(v=>!qs.weak||v.status==='difficult'||v.status==='unfamiliar');const b=bank[qs.src],g=cur();return b?b.items.filter(x=>(!g.topic||Q.topicOf(qs.src,x)===g.topic)&&(!qs.weak||b.weak(x))&&(g.set==='all'||b.inSet(x,g.set))&&(!g.q||key([x.phrase,x.meaning,x.commonWord,x.upgradeWord,x.bengali].join(' ')).includes(key(g.q)))):[]};
  // Options of the word-set menu for each source. Phrases store no review dates, so they have no "Due for review".
  const SETS={words:[['all','All words'],['due','Due for review'],['new','New'],['bookmarked','Bookmarked'],['difficult','Difficult'],['unfamiliar','Unfamiliar'],['learned','Known']],
    upgrades:[['all','All upgrades'],['due','Due for review'],['new','New'],['bookmarked','Bookmarked'],['difficult','Difficult'],['unfamiliar','Learning'],['learned','Mastered']],
    phrases:[['all','All phrases'],['new','New'],['bookmarked','Bookmarked'],['unfamiliar','Learning'],['learned','Mastered']]};
  const load=async()=>{words=await DB.all('vocab')};
  const wordTopics=()=>[...new Set([...TOPICS,...words.map(v=>v.topic).filter(Boolean)])];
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
    return `<article class="wc wd${o?' open':''}" data-id="${v.id}"><div class="wc-row">
      <button class="wc-main" data-a="toggle" aria-expanded="${o}" aria-controls="wm${v.id}">${SVG.chev}<span class="hw">${esc(v.word)}</span>${v.bn?`<span class="bn">${esc(v.bn)}</span>`:''}${v.topic?`<span class="badge ${tcls(v.topic)}">${esc(v.topic)}</span>`:''}${v.bookmarked?'<span class="star" title="Bookmarked" aria-label="Bookmarked">★</span>':''}<span class="badge st ${sc}">${sl}</span></button>
      <div class="wc-ctl">${spkBtn('speak')}</div></div>
      <div class="wc-more" id="wm${v.id}"${o?'':' inert'}><div><div class="wc-in">${meta(v)}${v.def?`<p class="wc-def">${esc(v.def)}</p>`:''}
        ${v.ex?`<blockquote class="wc-ex"><div class="wc-exh"><small>Example</small>${say(v.ex,'Hear the example sentence')}</div><p>${esc(v.ex)}</p>${v.exBn?`<p class="bn">${esc(v.exBn)}</p>`:''}</blockquote>`:''}${pillRow('syn','Synonyms',v.syn)}${pillRow('ant','Antonyms',v.ant)}${facts?`<dl class="wc-facts">${facts}</dl>`:''}
        ${v.source?`<p class="mute">From: ${esc(v.source.title)}, passage ${v.source.passage}: ${esc(v.source.sentence)}</p>`:''}
        <div class="wc-act"><button class="vbtn sm sec" data-a="cycle">Mark as ${next}</button><button class="vbtn sm ghost" data-a="star">${v.bookmarked?'Remove bookmark':'Bookmark'}</button><button class="vbtn sm ghost" data-a="edit">Edit</button><button class="vbtn sm ghost" data-a="del">Delete</button><button class="vbtn sm ghost" data-a="tolib">Save to Library</button><span class="lib-fb ${libFb.get(v.id)||''}" role="status">${libFb.has(v.id)?LIB_MSG[libFb.get(v.id)]:''}</span></div></div></div></div></article>`};
  const wordsBody=list=>{
    if(!words.length)return `<div class="vempty"><h2>Your word bank is empty</h2><p>Add your own words, or start with ${SEED.length} common IELTS words with Bengali meanings.</p><div class="vact"><button class="vbtn pri" data-a="add">+ Add word</button><button class="vbtn sec" data-a="seed">Add starter words (${SEED.length})</button></div></div>`;
    if(!list.length)return `<div class="vempty"><h2>No words match</h2><p>Try a different search or clear the filters.</p><div class="vact"><button class="vbtn sec" data-a="reset">Clear filters</button></div></div>`;
    return `<div class="vlist">${list.map(wordCard).join('')}</div>`};
  const card=()=>{const v=deck&&words.find(w=>w.id===deck[at]);
    if(!v)return `<div class="vpanel"><h2>${deck?(deck.length?'Deck finished':'No words to study'):'Flashcards'}</h2><p>${deck?(deck.length?'Nice work. Shuffle to go again.':'Change the filters or add words first.'):'Flashcards use the filters above. Due words come from “Due for review”.'}</p><button class="vbtn pri" data-a="deck">${deck?'Start again':'Start flashcards'}</button></div>`;
    return `<div class="vpanel"><p class="vstep">${at+1} / ${deck.length}</p><div class="vprog"><i style="width:${at/deck.length*100}%"></i></div><div class="fcard" data-id="${v.id}"><h2>${esc(v.word)}</h2>${canSpeak?`<div class="vrow">${spkBtn('speakcard')}</div>`:''}
      ${flip?`${meta(v)}${fx(v,['def','bn','context','ex','exBn','syn','ant','coll','note'])}`:`<p class="blank">${esc(blank(v))||'Recall the meaning, then reveal.'}</p>`}</div>
      <div class="vrow"><button class="vbtn ghost" data-a="flip">${flip?'Hide':'Reveal'}</button>${flip?'<button class="vbtn sec" data-m="learned">Known</button><button class="vbtn sec" data-m="difficult">Difficult</button><button class="vbtn sec" data-m="unfamiliar">Unfamiliar</button>':''}<button class="vbtn ghost" data-a="deck">Shuffle</button></div></div>`};
  const question=()=>quiz?Q.playView(quiz):alt()&&!bank[qs.src]?'<div class="vpanel"><p role="status">Loading…</p></div>':Q.setupView(qs,qPool());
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
  const progress=()=>Q.filterView(ps)+(ps==='words'?wordProgress():mixedProgress())+Q.quizProgressView(ps,hall);
  // All, Band Upgrades and Phrases: the same clickable cards and list as Words, filtered by the search box and topic.
  const METRICS={saved:['Saved',''],known:['Known','mastered'],difficult:['Difficult','diff'],unfamiliar:['Unfamiliar','learn'],due:['Due now',''],bookmarked:['Bookmarked',''],reviews:['Total reviews','']};
  const mixedRows=()=>{const g=pf[ps],has=t=>!g.q||key(t.join(' ')).includes(key(g.q));
    const own=ps==='all'?words.map(v=>({src:'words',word:v,name:v.word,topic:v.topic,hay:[v.word,v.bn,v.def],saved:true,known:v.status==='learned',difficult:v.status==='difficult',unfamiliar:v.status==='unfamiliar',bookmarked:!!v.bookmarked,due:isDue(v),reviews:v.reviews||0})):[];
    return own.concat(...(ps==='all'?['upgrades','phrases']:[ps]).map(k=>pdata?.[k]?.items||[])).filter(x=>(!g.topic||x.topic===g.topic)&&has(x.hay))};
  const mixedTopics=()=>[...new Set([...(ps==='all'?wordTopics():[]),...(ps==='all'?['upgrades','phrases']:[ps]).flatMap(k=>pdata?.[k]?.topics||[])])];
  const itemRow=x=>{if(x.word)return pRow(x.word);const [sl,sc]=x.badge,r=x.reviews;
    return `<li class="pw"><div class="pw-main"><span class="hw">${esc(x.name)}</span>${x.bn?`<span class="bn">${esc(x.bn)}</span>`:''}</div>
      <div class="pw-meta"><span class="badge st ${sc}">${sl}</span>${r==null?'':`<span class="pw-rev">${r} review${r===1?'':'s'}</span>`}</div>
      <div class="pw-act">${canSpeak?`<button type="button" class="spk" data-a="say" data-t="${esc(x.name)}" aria-label="Hear pronunciation">${SVG.spk}</button>`:''}<button type="button" class="vbtn sm ghost" data-a="open" data-to="${x.src}" data-q="${esc(x.jump)}">Open in ${x.src==='upgrades'?'Band Upgrades':'Phrases'}</button></div></li>`};
  const mixedProgress=()=>{const rows=mixedRows();
    const tiles=Object.entries(METRICS).map(([m,[l,c]])=>{const known=rows.filter(x=>x[m]!=null),n=!known.length&&(m==='due'||m==='reviews')&&ps==='phrases'?'–':m==='reviews'?known.reduce((a,x)=>a+x.reviews,0):rows.filter(x=>x[m]).length;
      if(m==='reviews'||n==='–')return `<div class="vstat"><b>${n}</b><span>${l}</span></div>`;const on=bucket===m;
      return `<button type="button" class="vstat ${c}${on?' on':''}" data-b="${m}" aria-pressed="${on}" aria-controls="vdrill"><b>${n}</b><span>${l}</span></button>`}).join('');
    let list;if(!bucket)list=`<p class="mute">Select a card above to see its items here.</p>`;else{const all=rows.filter(x=>x[bucket]).sort((a,b)=>String(a.name).localeCompare(String(b.name),'en',{sensitivity:'base'})),part=all.slice(0,shown);
      list=`<h2 aria-live="polite">${METRICS[bucket][0]}: ${all.length} item${all.length===1?'':'s'}</h2>${all.length?`<ul class="pwl">${part.map(itemRow).join('')}</ul>${all.length>part.length?`<div class="vrow"><button type="button" class="vbtn sec" data-a="more">Show more (${all.length-part.length} left)</button></div>`:''}`:'<p class="mute">No items in this group for the current search and topic.</p>'}`}
    // Same Mastery bar and Reset Progress button as Words.
    const t=rows.length||1,m=rows.filter(x=>x.known).length,l=rows.filter(x=>!x.known&&(x.difficult||x.unfamiliar)).length,nw=rows.length-m-l,pc=x=>(x/t*100).toFixed(1)+'%';
    const mastery=`<div class="vpanel vmastery"><div class="vm-top"><h2>Mastery</h2><button type="button" class="vbtn sm ghost danger" data-a="resetprog">Reset Progress</button></div><div class="bar" role="img" aria-label="${m} mastered, ${l} learning, ${nw} new"><i style="width:${pc(m)};background:#059669"></i><i style="width:${pc(l)};background:#D97706"></i></div><p><small>${m} mastered · ${l} learning · ${nw} new</small></p></div>`;
    return `<div class="vstats">${tiles}</div>${mastery}${Q.countsNote(ps,pdata)}<div class="vpanel vdrill" id="vdrill" tabindex="-1">${list}</div>`};
  const wordProgress=()=>{const bs=base(),n=s=>bs.filter(s).length,t=bs.length||1,m=n(v=>v.status==='learned'),d=n(v=>v.status==='difficult'),u=n(v=>v.status==='unfamiliar'),nw=bs.length-m-d-u,pc=x=>(x/t*100).toFixed(1)+'%';
    const tile=([k,[l,fn,c]])=>{const on=bucket===k;return `<button type="button" class="vstat ${c}${on?' on':''}" data-b="${k}" aria-pressed="${on}" aria-controls="vdrill"><b>${n(fn)}</b><span>${l}</span></button>`};
    return `<div class="vstats">${Object.entries(BUCKETS).map(tile).join('')}<div class="vstat"><b>${bs.reduce((a,v)=>a+(v.reviews||0),0)}</b><span>Total reviews</span></div></div>
      <div class="vpanel vmastery"><div class="vm-top"><h2>Mastery</h2><button type="button" class="vbtn sm ghost danger" data-a="resetprog">Reset Progress</button></div><div class="bar" role="img" aria-label="${m} mastered, ${u+d} learning, ${nw} new"><i style="width:${pc(m)};background:#059669"></i><i style="width:${pc(u+d)};background:#D97706"></i></div><p><small>${m} mastered · ${u+d} learning · ${nw} new</small></p></div>
      ${drill(bs)}`};
  // Reset Progress: clears only these fields on each Vocabulary Bank word. Words and their text stay; nothing outside the 'vocab' store is touched.
  const RESET_FIELDS=['status','box','due','reviews','lastReview','bookmarked'];
  const RSCOPE={words:['words'],all:['words','upgrades','phrases'],upgrades:['upgrades'],phrases:['phrases']},RNAME={words:'Vocabulary Bank',upgrades:'Band Upgrades',phrases:'Phrases & Idioms'};
  // What a reset would clear in the current Progress section (Words, All, Band Upgrades or Phrases & Idioms).
  const resetInfo=src=>{if(src==='words')return {src,hit:words.filter(v=>RESET_FIELDS.some(x=>v[x]!=null)).length,rev:words.reduce((a,v)=>a+(v.reviews||0),0),bm:words.filter(v=>v.bookmarked).length,st:words.filter(v=>v.status&&v.status!=='new').length};
    const r=pdata?.[src]?.items||[];return {src,hit:r.filter(x=>x.bookmarked||x.known||x.difficult||x.unfamiliar||x.reviews>0).length,rev:src==='phrases'?null:r.reduce((a,x)=>a+(x.reviews||0),0),bm:r.filter(x=>x.bookmarked).length,st:r.filter(x=>x.known||x.difficult||x.unfamiliar).length}};
  const resetStep=k=>{const infos=RSCOPE[ps].map(resetInfo),one=infos.length===1,hit=infos.reduce((a,x)=>a+x.hit,0),noun=ps==='words'?'word':'item',title=ps==='all'?'all Vocabulary progress':RNAME[ps]+' progress',
      lists=infos.map(x=>`${one?'':`<p><b>${RNAME[x.src]}</b></p>`}<ul class="vwarn">${x.rev==null?'':`<li>review history (${x.rev} review${x.rev===1?'':'s'})</li>`}<li>statuses (${x.st} ${x.src==='words'?'word':'item'}${x.st===1?'':'s'} marked Known, Learning or Difficult)</li><li>bookmarks (${x.bm})</li></ul>`).join('');
    dlg.innerHTML=k===1?`<div class="vform"><div class="vm-h"><h2 id="vmt">Reset ${esc(title)}?</h2><button type="button" class="vm-x" data-a="close" aria-label="Close">✕</button></div>
      <div class="vm-b"><p>This clears, for every ${one?(ps==='words'?'word in the Vocabulary Bank':'item in '+RNAME[ps]):'item in the Vocabulary Bank, Band Upgrades and Phrases &amp; Idioms'}:</p>${lists}<p class="mute">Your words, Bengali meanings, notes, the Error &amp; Revision Notebook, Study Planner, Pronunciation and backups are not touched.${ps==='all'||ps==='words'?'':' Progress in the other Vocabulary sections is not touched either.'}</p></div>
      <div class="vm-f"><button type="button" class="vbtn ghost" data-a="close" data-first>Cancel</button><button type="button" class="vbtn pri" data-a="reset2">Continue</button></div></div>`
    :`<div class="vform"><div class="vm-h"><h2 id="vmt">Are you sure?</h2><button type="button" class="vm-x" data-a="close" aria-label="Close">✕</button></div>
      <div class="vm-b"><p><b>This cannot be undone.</b> Progress on ${hit} ${noun}${hit===1?'':'s'} will be cleared and every ${noun} will be New again.</p>${ps==='all'||ps==='words'?'<p class="mute">To keep a copy first, cancel and use Data → Export JSON on the Words tab.</p>':''}</div>
      <div class="vm-f"><button type="button" class="vbtn ghost" data-a="close" data-first>Cancel</button><button type="button" class="vbtn warn" data-a="resetdo">Yes, reset progress</button></div></div>`;
    if(!dlg.open)dlg.showModal();dlg.querySelector('[data-first]').focus()};
  const body=list=>tab==='cards'?card():tab==='quiz'?question():tab==='progress'?progress():wordsBody(list);
  el.innerHTML=`<div class="vocab"><div class="vhead"><div><h1>Vocabulary Bank</h1><p>${SUBTITLE}</p></div></div>
    <div class="vtabs" role="group" aria-label="Vocabulary views">${TABS.map(([k,l,full,icon])=>`<button type="button" data-tab="${k}" aria-pressed="${k===tab}"${full?` aria-label="${full}" title="${full}"`:''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${l}</span></button>`).join('')}</div>
    <div class="vbar"><div class="vsearch">${SVG.search}<input id="vq" type="search" placeholder="Search" aria-label="Search words" autocomplete="off"><button class="vclear" data-a="clear" aria-label="Clear search" hidden>×</button><span class="vcount" id="vcount" aria-live="polite"></span></div>
      <select id="vtopic" aria-label="Topic">${opts([['','All topics'],...TOPICS.map(t=>[t,t])],'')}</select><select id="vset" aria-label="Word set">${opts([['all','All words'],['due','Due for review'],['new','New'],['bookmarked','Bookmarked'],['difficult','Difficult'],['unfamiliar','Unfamiliar'],['learned','Known']],'all')}</select>
      ${canSpeak?`<button class="vaccent" data-a="accent" title="Pronunciation accent" aria-label="Pronunciation accent"></button>`:''}</div>
    <div class="vact" id="vact"><button class="vbtn pri" data-a="add">+ Add word</button><button class="vbtn sec" data-a="seed">Starter words (${SEED.length})</button>
        <button type="button" class="vlast" data-a="last" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg><span></span></button>
        <div class="vmenuwrap"><button class="vbtn ghost" data-a="menu" aria-haspopup="true" aria-expanded="false" aria-controls="vmenu">Data ▾</button><div class="vmenu" id="vmenu" hidden><button data-a="export">Export JSON</button><label class="vfile">Import JSON <input type="file" id="imp" accept=".json"></label></div></div></div>
    <div id="vbody"></div><dialog class="vmodal" id="vdlg" aria-labelledby="vmt"></dialog></div>`;
  const root=el.querySelector('.vocab'),$=x=>root.querySelector(x),dlg=$('#vdlg');
  locators(root);
  const closeMenu=()=>{$('#vmenu').hidden=true;$('[data-a=menu]').setAttribute('aria-expanded','false')};
  const accentLabel=()=>{const b=$('[data-a=accent]');if(b)b.textContent=accent==='en-GB'?'🔊 UK':'🔊 US'};
  // The saved id must still hold the same word (ids can change after erase or restore); otherwise look the word up by name.
  const lastWord=()=>{const l=readLast();return l?words.find(w=>w.id===l.id&&key(w.word)===key(l.word))||words.find(w=>key(w.word)===key(l.word)):null};
  const lastBtn=()=>{const b=$('.vlast'),w=tab==='words'&&lastWord();b.hidden=!w;if(w){b.querySelector('span').textContent='Last word: '+w.word;b.setAttribute('aria-label','Go to the last word, '+w.word);b.title='Last word: '+w.word}};
  // Slide to the card, then glow once the page has stopped moving, so the glow is not used up during the slide.
  const goLast=()=>{const w=lastWord();if(!w)return lastBtn();
    if(!pool().some(x=>x.id===w.id)){Object.assign(f,{q:'',topic:'',set:'all'});draw()} // hidden by search or filters: clear them
    const c=root.querySelector('.wc[data-id="'+w.id+'"]');if(!c)return;
    c.classList.remove('wc-flash');c.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    let y=null,still=0,n=0;const wait=()=>{if(!c.isConnected)return;const t=Math.round(c.getBoundingClientRect().top);still=t===y?still+1:0;y=t;
      if(still<8&&++n<240)return requestAnimationFrame(wait);
      c.classList.add('wc-flash');clearTimeout(c.flashT);c.flashT=setTimeout(()=>c.classList.remove('wc-flash'),2200)};requestAnimationFrame(wait)};
  const draw=()=>{liveView={root,tab,ps,src:qs.src};accent=getAccent();const ph=tab==='phrases',up=tab==='upgrades',cw=tab==='compounds';const sb=tab==='quiz'&&bee;$('.vbar').hidden=ph||up||cw||tab==='uncountable';$('.vbar').classList.toggle('v1row',['cards','quiz','progress'].includes(tab));const g=cur(),list=mixed()?mixedRows():tab==='progress'?base():tab==='quiz'?qPool():pool();
    $('#vq').value=g.q;$('#vtopic').innerHTML=opts([['','All topics'],...(mixed()?mixedTopics():alt()?bank[qs.src]?.topics||[]:wordTopics()).map(t=>[t,t])],g.topic);$('#vset').innerHTML=opts(mixed()?[['all',ps==='all'?'All items':SETS[ps][0][1]]]:SETS[alt()?qs.src:'words'],g.set);if(sb){const unc=bee==='unc';$('#vbody').innerHTML=`<div class="vpanel vq-setup"><h2>Quizzes</h2><p>${unc?'Questions come from your current search and filters.':'Hear a word and spell it, or pick the correct spelling.'}</p>${Q.sourceTabs(unc?'unc':'bee')}<div class="sbee"></div></div>`;const host=$('#vbody .sbee'),opt={q:g.q,topic:g.topic,onState:barState(host,unc)};(unc?import('./vocab/uncountable-quiz.js').then(m=>{if(host.isConnected)m.uncountableQuiz(host,opt)}):import('./spelling-bee.js?v=262').then(m=>m.spellingBee(host,words,opt))).catch(()=>{if(host.isConnected)host.textContent=unc?'This quiz could not load.':'Spelling Bee could not load. The other quizzes are not affected.'})}else if(tab==='uncountable'){$('#vbody').innerHTML='<div></div>';const host=$('#vbody').firstChild;import('./vocab/uncountable-ui.js').then(m=>{if(host.isConnected)m.uncountable(host)}).catch(()=>{host.textContent='This tab could not load.'})}else if(cw){$('#vbody').innerHTML='<div></div>';compounds($('#vbody').firstChild)}else if(ph){$('#vbody').innerHTML='<div></div>';phrases($('#vbody').firstChild)}else if(up){$('#vbody').innerHTML='<div></div>';const host=$('#vbody').firstChild;import('./vocab-upgrades.js?v=264').then(m=>{if(tab==='upgrades'&&host.isConnected)m.upgrades(host,undefined,{keep:BUKEEP})}).catch(()=>{if(host.isConnected)host.innerHTML='<p class="vbu-note warn" role="status">Band Upgrades could not load. The other tabs are not affected.</p>'})}else $('#vbody').innerHTML=body(list);
    $('#vcount').innerHTML=tab==='words'?`<b>${list.length}</b> of ${words.length} words`:`<b>${list.length}</b> ${mixed()?{all:'items',upgrades:'upgrades',phrases:'phrases'}[ps]:alt()?(qs.src==='phrases'?'phrases':'upgrades'):'words'} in this set`;
    $('#vact').hidden=tab!=='words';{const vs=$('#vset');vs.disabled=tab==='progress'||!!(quiz&&tab==='quiz');vs.title=tab==='progress'&&!sb?'Use the cards below instead':''}$('#vq').disabled=$('#vtopic').disabled=!!(quiz&&tab==='quiz');$('.vclear').hidden=!g.q||!!(quiz&&tab==='quiz');accentLabel();
    root.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.tab===tab));lastBtn()};
  // Add / edit modal. Main fields first; the rest are in "More details". Saving is unchanged (same fields, same duplicate check).
  const form=v=>{const isNew=v.id==null,topics=wordTopics(),more=MORE.some(k=>v[k]&&k!=='ex');
    const inp=(k,ph='')=>`<label>${FIELDS[k]}<input name="${k}" value="${esc(k==='syn'||k==='ant'?toList(v[k]).join(', '):v[k])}" autocomplete="off"${ph?` placeholder="${ph}"`:''}></label>`;
    dlg.innerHTML=`<form class="vform" data-vid="${v.id??''}" novalidate><div class="vm-h"><h2 id="vmt">${isNew?'Add word':'Edit word'}</h2><button type="button" class="vm-x" data-a="close" aria-label="Close">✕</button></div>
      <div class="vm-b"><label>English word<input name="word" value="${esc(v.word)}" autocomplete="off" spellcheck="false" required></label><label>Bengali meaning<input name="bn" value="${esc(v.bn)}" autocomplete="off" lang="bn"></label>
        <label>Topic<select name="topic"><option value="">No topic</option>${topics.map(t=>`<option${t===v.topic?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
        <label>Example sentence <small>(optional)</small><textarea name="ex">${esc(v.ex)}</textarea></label>
        <details${more?' open':''}><summary>More details</summary><div class="two">${inp('ipa')}${inp('pos')}</div>${inp('def')}${inp('exBn')}${inp('context')}<div class="two">${inp('syn','comma-separated, optional')}${inp('ant','comma-separated, optional')}</div><div class="two">${inp('coll')}${inp('family')}</div>${inp('note')}<div class="two">${inp('level')}${inp('band')}</div></details></div>
      <div class="vm-f"><p role="alert"></p><button type="button" class="vbtn ghost" data-a="close">Cancel</button><button type="submit" class="vbtn pri" data-a="save">Save</button></div></form>`;
    dlg.showModal();dlg.querySelector('[name=word]').focus()};
  if(bootView){bootView=false;if(wasReload()){const v=savedView();if(v){tab=v.tab;if(VIEWSETS.includes(v.ps))ps=v.ps;if(VIEWSETS.includes(v.src))qs.src=v.src}}}
  await seedOnce().catch(e=>console.warn('Starter words not loaded',e));
  await load();
  if(tab==='progress')pdata=await Q.progressData(DB);
  if(alt())try{bank[qs.src]=await Q.loadSource(qs.src,DB)}catch{qs.src='words'}
  if(VIEWTABS.includes(start))tab=start;
  const want=takeIntent(); // a dashboard widget asked for a particular view
  if(want&&VIEWTABS.includes(want.tab)){tab=want.tab;if(want.bee){tab='quiz';bee=true}if(typeof want.q==='string')f.q=want.q;
    if(tab==='progress')pdata=await Q.progressData(DB)}
  draw();accentLabel();
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
  root.onsubmit=async e=>{e.preventDefault();const fm=e.target.closest('.vform');if(!fm)return;
    const old=words.find(w=>w.id===+fm.dataset.vid),n={...(old||{createdAt:Date.now()})};fm.querySelectorAll('[name]').forEach(i=>n[i.name]=i.value.trim());for(const k of['syn','ant'])n[k]=toStr(n[k]);
    if(!n.word||words.some(w=>w.id!==n.id&&key(w.word)===key(n.word)))return fm.querySelector('[role=alert]').textContent=n.word?'That word is already saved.':'Enter a word.';
    await update(n);if(old&&readLast()?.id===old.id)writeLast(words.find(w=>w.id===old.id)||old);dlg.close();draw()};
  root.oninput=e=>{const k={vq:'q',vtopic:'topic',vset:'set'}[e.target.id];if(k){cur()[k]=e.target.value;deck=quiz=null;shown=50;draw()}const t=e.target;if(['qt','qn','qw'].includes(t.id)){if(t.id==='qt')qs.fmt=t.value;else if(t.id==='qn')qs.count=+t.value;else qs.weak=t.checked;draw();$('#'+t.id)?.focus()}};
  root.onchange=async e=>{if(e.target.dataset.a==='pst'){const id=+e.target.closest('[data-id]').dataset.id,v=words.find(w=>w.id===id);if(!v||!STATUS[e.target.value])return;await update(setStatus(v,e.target.value));draw();toast('“'+v.word+'” marked '+STATUS[e.target.value][0]+'.');(root.querySelector('.pw[data-id="'+id+'"] select')||$('#vdrill'))?.focus();return}
    if(e.target.id!=='imp')return;closeMenu();try{const d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d))throw 0;const n=await addWords(d);await load();draw();toast(n+' new word(s) imported.')}catch{toast('That file is not a vocabulary JSON list.','err')}e.target.value=''};
  // Grades once, then saves. Writes are queued so quick answers cannot overwrite each other.
  let saving=Promise.resolve();
  const check=given=>{const z=quiz,q=z.list[z.i];if(!q||q.done||z.ended||(!q.choices&&!G.normText(given)))return;q.done=true;q.given=given;q.right=G.isCorrect(q,given);if(q.right)z.ok++;draw();
    saving=saving.then(async()=>{try{const r=await G.record(z.src,q.id,q.right,z.retry,schedule);q.mastered=r.mastered;if(!r.saved)z.unsaved=true;if(z.src==='words')await load();else bank[z.src]=await Q.loadSource(z.src,DB)}catch{z.unsaved=true}
      if(!G.saveHistory(z))z.unsaved=true;if(quiz===z&&tab==='quiz'&&(z.ended||!z.list[z.i]))draw()})};
  root.onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='ans')check(e.target.value);if(e.key==='Escape'&&!$('#vmenu').hidden)closeMenu()};
  const away=e=>{if(!el.isConnected)return document.removeEventListener('click',away);if(!e.target.closest('.vmenuwrap'))closeMenu()};document.addEventListener('click',away);
  root.onclick=async e=>{const b=e.target.closest('button');if(!b||!b.isConnected||b.closest('.phr,.cmpd,.sbee,.unc')||(tab==='upgrades'&&!b.closest('.vtabs,.vhead,.vbar')))return;const d=b.dataset,v=words.find(w=>w.id===+(b.closest('[data-id]')?.dataset.id||0));
    if(d.ps){ps=d.ps;hall=false;bucket=null;await load();pdata=await Q.progressData(DB);draw();root.querySelector('[data-ps="'+ps+'"]')?.focus();return}
    if(b.hasAttribute('data-hall')){hall=true;return draw()}
    if(d.hr){await saving;const h=G.readHistory().list.find(x=>x.sid===d.hr);if(!h)return;
      try{if(h.src!=='words')bank[h.src]=await Q.loadSource(h.src,DB);await load()}catch{return toast('That quiz source could not load.','err')}
      const z=Q.retryPast(h,h.src==='words'?words:bank[h.src].items);if(!z)return toast('Those questions no longer match your saved items, so they cannot be retried.','err');
      qs.src=h.src;quiz=z;tab='quiz';return draw()}
    if(d.tab){tab=d.tab;await load();if(tab==='progress')pdata=await Q.progressData(DB);if(alt())try{bank[qs.src]=await Q.loadSource(qs.src,DB)}catch{qs.src='words'}return draw()}
    if(d.b){bucket=bucket===d.b?null:d.b;shown=50;draw();root.querySelector('[data-b="'+d.b+'"]')?.focus();return}
    if(d.a==='unq'){bee='unc';quiz=null;return draw()}
    if(d.a==='bee'){bee=true;quiz=null;return draw()}
    if(d.src){bee=false;qs.src=d.src;quiz=null;draw();if(d.src!=='words'){try{bank[d.src]=await Q.loadSource(d.src,DB)}catch{toast('That quiz source could not load.','err');qs.src='words'}draw()}root.querySelector('[data-src="'+qs.src+'"]')?.focus();return}
    if(d.c!=null)return check(quiz.list[quiz.i].choices[d.c]);
    if(d.m){await update(schedule(words.find(w=>w.id===deck[at]),d.m));at++;flip=false;return draw()}
    const a=d.a;
    if(a==='last')return goLast();
    if(v&&(tab==='words'&&a!=='del'||a==='jump')){writeLast(v);lastBtn()}
    if(a==='close')return dlg.close();
    if(a==='resetprog')return resetStep(1);
    if(a==='reset2')return resetStep(2);
    if(a==='resetdo'){b.disabled=true;try{const sc=RSCOPE[ps];
        if(sc.includes('words')){for(const w of words){if(!RESET_FIELDS.some(k=>w[k]!=null))continue;const n={...w};RESET_FIELDS.forEach(k=>delete n[k]);await DB.put('vocab',n)}G.clearWordStreaks()}
        if(sc.includes('phrases'))await DB.put('kv',{id:'phrases',items:{}});
        if(sc.includes('upgrades')){const r=(await import('./vocab-upgrades-store.js')).upgradesStore.resetProgress();if(!r.ok)throw new Error(r.message||'upgrades')}
        dlg.close();toast((ps==='words'?'Vocabulary Bank':ps==='all'?'Vocabulary':RNAME[ps])+' progress was reset.')}catch{b.disabled=false;toast('Could not finish the reset. Please try again.','err')}
      await load();pdata=await Q.progressData(DB);bucket=null;shown=50;deck=quiz=null;draw();$('[data-a=resetprog]')?.focus();return}
    if(a==='more'){const had=root.querySelectorAll('.pw').length;shown+=50;draw();root.querySelectorAll('.pw')[had]?.querySelector('select,button')?.focus();return}
    if(a==='jump'){f.q=v.word;f.topic='';f.set='all';$('#vq').value=v.word;$('#vtopic').value='';$('#vset').value='all';tab='words';deck=quiz=null;open.clear();open.add(v.id);draw();const c=root.querySelector('.wc[data-id="'+v.id+'"]');if(c){c.scrollIntoView({block:'center'});c.querySelector('.wc-main')?.focus()}return}
    if(a==='open'){tab=d.to;deck=quiz=null;draw();const sel=tab==='upgrades'?'#vbu-q':'.phr [data-f=q]';let n=0;
      const fill=()=>{if(tab!==d.to)return;const i=root.querySelector('#vbody '+sel);if(!i){if(++n<100)setTimeout(fill,30);return}i.value=d.q;i.dispatchEvent(new Event('input',{bubbles:true}));i.focus()};return fill()}
    if(a==='menu'){const m=$('#vmenu');m.hidden=!m.hidden;b.setAttribute('aria-expanded',!m.hidden);return}
    if(a==='toggle'){const c=b.closest('.wc'),o=!c.classList.contains('open');c.classList.toggle('open',o);b.setAttribute('aria-expanded',o);c.querySelector('.wc-more').toggleAttribute('inert',!o);if(o){root.querySelectorAll('.wc.open').forEach(x=>{if(x!==c){x.classList.remove('open');x.querySelector('[aria-expanded]').setAttribute('aria-expanded',false);x.querySelector('.wc-more').setAttribute('inert','')}});open.clear();open.add(v.id);setTimeout(()=>{if(c.isConnected&&c.getBoundingClientRect().top<0)c.scrollIntoView({block:'center'})},300)}else open.delete(v.id);return}
    if(a==='say')return speak(d.t,b);
    if(a==='speak')return speak(v?.word,b);
    if(a==='speakcard')return speak(words.find(w=>w.id===deck?.[at])?.word,b);
    if(a==='accent'){accent=accent==='en-GB'?'en-US':'en-GB';setAccent(accent);draw();return}
    if(a==='clear'){cur().q='';$('#vq').value='';deck=quiz=null;$('#vq').focus();return draw()}
    if(a==='reset'){Object.assign(f,{q:'',topic:'',set:'all'});$('#vq').value='';$('#vtopic').value='';$('#vset').value='all';deck=quiz=null;return draw()}
    if(a==='tolib'){const s=libSave(v),fb=b.parentElement.querySelector('.lib-fb');fb.className='lib-fb '+s;fb.textContent=LIB_MSG[s];return}
    if(a==='seed'){const n=await addWords(STARTER);await load();toast(n?n+' starter word(s) added.':'All starter words are already saved.')}
    if(a==='add')return form({topic:f.topic});
    if(a==='edit')return form(v);
    if(a==='cycle')await update(setStatus(v,NEXT[stOf(v)]));
    if(a==='star')await update({...v,bookmarked:!v.bookmarked});
    if(a==='del'){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Confirm delete';b.classList.add('warn');return}await DB.del('vocab',v.id);await load()}
    if(a==='export'){closeMenu();const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(words.map(({id,...w})=>({...w,synonyms:toList(w.syn),antonyms:toList(w.ant)})),null,1)],{type:'application/json'}));l.download='vocabulary.json';l.click();return}
    if(a==='deck'){deck=mix(pool()).map(w=>w.id);at=0;flip=false}
    if(a==='flip')flip=!flip;
    if(a==='quiz'){const src=qs.src;quiz=Q.build(src,qs.fmt,qPool(),src==='words'?words:bank[src].items,qs.count)}
    if(a==='leave')quiz.leaving=true;
    if(a==='stay')quiz.leaving=false;
    if(a==='finish'){if(quiz.list.some(q=>q.done)){quiz.ended=true;await saving}else quiz=null}
    if(a==='review')quiz.review=!quiz.review;
    if(a==='retry'){await saving;quiz=Q.retryRound(quiz)}
    if(a==='log'){const q=quiz.list[+d.n];q.logged=G.logMistake(quiz,q)}
    if(a==='check')return check(root.querySelector('#ans').value);
    if(a==='next')quiz.i++;
    if(a==='end')quiz=null;
    draw()};
}
