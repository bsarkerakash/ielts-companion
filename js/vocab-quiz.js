// Vocabulary Bank > Quizzes: question engine and views for the three sources. Reads data only; vocab.js owns the one write (a missed Word).
import {stats,readHistory,readSpelling} from './vocab-quiz-store.js';
export const SOURCES={words:'Words',upgrades:'Band Upgrades',phrases:'Phrases & Idioms'};
export const COUNTS=[5,10,15,20];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const key=s=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ');
const first=s=>String(s||'').split(';')[0].trim();
const blank=(text,term)=>{if(!text||!term)return '';const r=new RegExp('\\b'+String(term).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','gi');const out=text.replace(r,'_____');return out===text?'':out};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
// [label, question, answer, typed?]
export const FORMATS={
  words:{enbn:['English → Bengali',v=>v.word,v=>v.bn],bnen:['Bengali → English',v=>v.bn,v=>v.word],def:['Definition',v=>v.word,v=>v.def],blank:['Fill in the blank',v=>blank(v.ex,v.word),v=>v.word,true]},
  upgrades:{up:['Choose the upgrade',u=>u.commonWord&&`A more precise choice for “${u.commonWord}”`,u=>u.upgradeWord],bn:['Upgrade → Bengali',u=>u.upgradeWord,u=>u.bengali],
    blank:['Fill in the blank',u=>blank(u.targetBandSentence,u.upgradeWord),u=>u.upgradeWord],coll:['Collocations',u=>u.upgradeWord&&`A natural collocation for “${u.upgradeWord}”`,u=>u.collocations?.[0]]},
  phrases:{mean:['Phrase → meaning',p=>p.phrase,p=>p.meaning],phr:['Meaning → phrase',p=>p.meaning,p=>p.phrase],bn:['Bengali → phrase',p=>p.bengali,p=>p.phrase],blank:['Fill in the blank',p=>blank(p.example,p.phrase),p=>p.phrase]}
};
export const itemId=(src,x)=>src==='phrases'?x.phrase:x.id;
export const topicOf=(src,x)=>src==='phrases'?x.category:x.topic;
// Loaded on demand so a data problem in one source cannot break the other tabs.
export async function loadSource(src,DB){
  if(src==='phrases'){const m=await import('./phrases-data.js'),saved=(await DB.get('kv','phrases'))?.items||{};
    const st=p=>saved[p.phrase]?.status||'new';
    return {items:m.default,topics:m.CATEGORIES,weak:p=>st(p)==='unfamiliar',inSet:(p,set)=>set==='bookmarked'?!!saved[p.phrase]?.bookmarked:st(p)===set}}
  const [d,s,r]=await Promise.all([import('./vocab-upgrades-data.js'),import('./vocab-upgrades-store.js'),import('./vocab-upgrades-srs.js')]);
  const st=s.upgradesStore.read();
  const row=u=>st.progress?.[u.id],weak=u=>r.isWeak(row(u),st.drills?.errors?.[u.id]);
  const inSet=(u,set)=>{const s=r.normStatus(row(u)?.status);return set==='bookmarked'?!!row(u)?.bookmarked:set==='due'?r.isDue(row(u)):set==='difficult'?weak(u):set==='unfamiliar'?s==='learning'||s==='review_later':set==='learned'?s==='mastered':s===set};
  return {items:d.VOCABULARY_UPGRADES,topics:d.TOPICS,weak,inSet}
}
export const usable=(src,fmt,items)=>{const[,ask,ans]=FORMATS[src][fmt]||Object.values(FORMATS[src])[0];return items.filter(x=>ask(x)&&ans(x))};
function explain(src,x){
  if(src==='words')return {why:[x.def,x.bn].filter(Boolean).join(' · '),ex:x.ex,note:x.note};
  if(src==='upgrades')return {why:x.nuance,ex:x.targetBandSentence,note:[x.registerNote,x.pitfall&&'Pitfall: '+x.pitfall].filter(Boolean).join(' ')};
  const use=x.register==='Academic Writing'?'Suits Academic Writing.':x.register==='Speaking'?`${x.kind==='idiom'?'Idiom':'Phrase'} for Speaking. Avoid it in Academic Writing.`:'Neutral: fine in Speaking and Writing.';
  return {why:x.meaning?`${x.phrase}: ${x.meaning}${x.bengali?` (${x.bengali})`:''}`:x.bengali,ex:x.example,note:use+(x.usage&&!/^avoid in essays\.?$/i.test(x.usage)?' '+x.usage:'')}
}
function make(src,fmt,x,every){
  const [,ask,ans,typed]=FORMATS[src][fmt],a=ans(x),text=ask(x);let choices=null;
    if(!typed){
      // Never offer another answer that would also be correct.
      const bad=new Set([a,...every.filter(y=>ask(y)===text).map(ans),...(src==='upgrades'?[...(x.alternatives||[]),...(fmt==='coll'?x.collocations:[])]:[])].map(key));
      const near=src==='phrases'?y=>y.kind===x.kind:y=>topicOf(src,y)===topicOf(src,x);
      const others=[...shuffle(every.filter(near)),...shuffle(every)].map(ans).filter(c=>!bad.has(key(c)));
      choices=shuffle([a,...[...new Set(others)].slice(0,3)])}
    return {id:itemId(src,x),text,ans:a,choices,topic:topicOf(src,x),...explain(src,x)}
}
// Every item appears once before any repeats; repeats happen only when the pool is smaller than the requested count.
export function build(src,fmt,pool,all,count){
  const [label,ask,ans,typed]=FORMATS[src][fmt],ok=usable(src,fmt,pool);if(!ok.length)return null;
  let picks=[];while(picks.length<count){const r=shuffle(ok);if(r.length>1&&r[0]===picks.at(-1))r.push(r.shift());picks.push(...r)}
  const every=usable(src,fmt,all);
  const list=picks.slice(0,count).map(x=>make(src,fmt,x,every)).filter(q=>!q.choices||q.choices.length>1);
  return list.length?{sid:Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:new Date().toISOString(),fmt,src,label,list,i:0,ok:0,repeats:ok.length<count}:null
}
const opts=(list,sel)=>list.map(([v,l])=>`<option value="${v}"${String(v)===String(sel)?' selected':''}>${l}</option>`).join('');
export const retryRound=z=>({...z,sid:z.sid+'r'+Date.now().toString(36),at:new Date().toISOString(),retry:true,ended:false,leaving:false,review:false,i:0,ok:0,
  list:shuffle(z.list.filter(q=>q.done&&!q.right)).map(({done,right,given,mastered,logged,...q})=>({...q,choices:q.choices&&shuffle(q.choices)}))});
const spellRow=h=>`<li><b>Spelling Bee</b> · ${esc(h.pool)} · ${esc(h.difficulty)}<br><small>${esc(new Date(h.at).toLocaleString())} · ${Math.floor(h.seconds/60)}m ${h.seconds%60}s<br>${+h.attempted} attempted · ${+h.exact} exact · ${+h.variants} UK/US or variant · ${+h.incorrect} incorrect · ${+h.accuracy}% accuracy · ${+h.hints} hints · longest streak ${+h.longest}</small></li>`;
export function historyView(){
  const {list,problem}=readHistory(),bee=readSpelling();
  return `<details class="vq-hist"><summary>Quiz history (${list.length+bee.length})</summary>${bee.length?`<ul>${bee.map(spellRow).join('')}</ul>`:''}${problem?'<p role="status">Some saved history could not be read. Your words and progress are not affected.</p>':''}${list.length?`<ul>${list.map(h=>{const w=Array.isArray(h.wrong)?h.wrong.filter(Boolean):[];
    return `<li><b>${esc(SOURCES[h.src]||(h.src==='unc'?'Uncountable & Zero-Plural':'Quiz'))}</b> · ${esc(h.label)}${h.retry?' (retry)':''}<br><small>${esc(new Date(h.at).toLocaleString())} · ${h.correct}/${h.answered} correct · ${h.answered}/${h.total} answered</small>${w.length?`<details><summary>${w.length} incorrect</summary>${w.map(x=>`<p>${esc(x.text)}<br><small>You: ${esc(x.given)} · Answer: ${esc(x.ans)}</small></p>`).join('')}</details>`:''}</li>`}).join('')}</ul>`:bee.length?'':'<p>No quizzes saved yet.</p>'}</details>`
}
function summaryView(z){
  const s=stats(z),wrong=z.list.map((q,i)=>[q,i]).filter(([q])=>q.done&&!q.right);
  return `<div class="vpanel"><p class="vstep">${z.ended?'Quiz ended early':z.retry?'Retry complete':'Quiz complete'}</p><div class="vscore">${s.correct} / ${s.answered}</div>
    <div class="vq-stats"><p><b>${s.completion}%</b> completion</p><p><b>${s.answered?s.accuracy+'%':'–'}</b> accuracy</p><p><b>${s.mastered} of ${s.items}</b> mastered</p></div>
    ${z.unsaved?'<p role="alert">Some results could not be saved in this browser.</p>':''}
    <div class="vq-acts">${wrong.length?`<button class="vbtn sec" data-a="review" aria-expanded="${!!z.review}">Review incorrect answers (${wrong.length})</button><button class="vbtn sec" data-a="retry">Retry incorrect questions</button>`:''}<button class="vbtn pri" data-a="end">New quiz</button></div>
    ${z.review?`<div class="vq-why">${wrong.map(([q,i])=>`<div class="vq-miss"><p><b>${esc(q.text)}</b></p><p>You: ${esc(q.given)}<br>Answer: ${esc(q.ans)}</p>${q.why?`<p>${esc(q.why)}</p>`:''}${q.ex?`<p><b>Example:</b> ${esc(q.ex)}</p>`:''}<button class="vbtn sm ghost" data-a="log" data-n="${i}"${q.logged?' disabled':''}>${q.logged||'Log to Notebook'}</button></div>`).join('')}</div>`:''}</div>`
}
// One tab row for every quiz screen, so no option can go missing on one of them.
const ICONS={words:'<path d="M5 19.5V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-1.5 2 2 0 0 1 2-2h12M9 8h6"/>',
  upgrades:'<path d="m3 20 6-6 4 3 8-8M16 9h5v5M7 2l1.3 2.7L11 5l-2 2 .5 3L7 8.6 4.5 10 5 7 3 5l2.7-.3z"/>',
  phrases:'<path d="M3 4h12v9H8l-4 3v-3H3zM18 9h3v8h-1v3l-4-3h-5v-1"/><path d="M7 8h.01M11 8h.01"/>',
  unc:'<circle cx="12" cy="12" r="7"/><path d="M5 19 19 5"/>',
  bee:'<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>'};
export const sourceTabs=on=>`<div class="vq-seg" role="group" aria-label="Quiz source">${[...Object.entries(SOURCES).map(([k,l])=>['data-src="'+k+'"',l,k]),['data-a="unq"','Uncountable & Zero-Plural','unc'],['data-a="bee"','Spelling Bee','bee']].map(([at,l,k])=>`<button type="button" ${at} aria-pressed="${k===on}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${esc(l)}</span></button>`).join('')}</div>`;
export function setupView(s,pool){
  const types=Object.entries(FORMATS[s.src]).map(([k,f])=>[k,f[0],usable(s.src,k,pool).length]);
  if(!types.find(t=>t[0]===s.fmt&&t[2]))s.fmt=(types.find(t=>t[2])||types[0])[0];
  const n=types.find(t=>t[0]===s.fmt)[2];
  return `<div class="vpanel vq-setup"><h2>Quizzes</h2><p>Questions come from your current search and filters.</p>
    ${sourceTabs(s.src)}
    <div class="vq-row"><label>Quiz type <select id="qt">${types.map(([k,l,c])=>`<option value="${k}"${k===s.fmt?' selected':''}${c?'':' disabled'}>${l}${c?'':' (no data)'}</option>`).join('')}</select></label>
    <label>Questions <select id="qn">${opts(COUNTS.map(c=>[c,c]),s.count)}</select></label></div>
    <label class="vq-weak"><input type="checkbox" id="qw"${s.weak?' checked':''}> Weak items only</label>
    <p><small>${n?`${n} item${n===1?'':'s'} can be asked in this format.${n<s.count?' Some will repeat.':''}`:'No items fit. Change the filters, the type or the weak-items option.'}</small></p>
    <button class="vbtn pri" data-a="quiz"${n?'':' disabled'}>Start quiz</button>${historyView()}</div>`
}
export function playView(z){
  const n=z.list.length,q=z.ended?null:z.list[z.i];
  if(!q)return summaryView(z);
  const done=z.i+(q.done?1:0);
  return `<div class="vpanel vq-play"><div class="vq-top"><span class="vstep">Question ${z.i+1} of ${n}</span><span class="vstep">Accuracy ${done?Math.round(z.ok/done*100)+'%':'–'}</span></div>
    <div class="vprog" role="progressbar" aria-label="Completion" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${done}"><i style="width:${done/n*100}%"></i></div>
    <span class="badge">${esc(SOURCES[z.src])}${q.topic?' · '+esc(q.topic):''}</span><p class="vqtext">${esc(q.text)}</p>
    ${q.choices?q.choices.map((c,i)=>`<button class="vopt${q.done&&c===q.ans?' right':q.done&&c===q.given?' wrong':''}" data-c="${i}"${q.done?' disabled':''}>${esc(c)}</button>`).join(''):`<input id="ans" aria-label="Your answer" autocomplete="off" spellcheck="false" value="${esc(q.given)}"${q.done?' disabled':''}> <button class="vbtn pri" data-a="check"${q.done?' disabled':''}>Check</button>`}
    ${q.done?`<div class="vfb ${q.right?'ok':'no'}" role="status">${q.right?'Correct.':'Not quite. Answer: '+esc(q.ans)}</div><div class="vq-why">${q.why?`<p>${esc(q.why)}</p>`:''}${q.ex?`<p><b>Example:</b> ${esc(q.ex)}</p>`:''}${q.note?`<p><b>Note:</b> ${esc(q.note)}</p>`:''}</div><button class="vbtn pri" data-a="next">${z.i+1<n?'Next':'See result'}</button>`:''}
    <div class="vq-exit">${z.leaving?'<span>End this quiz now? Answered questions are saved.</span> <button class="vbtn sm warn" data-a="finish">End quiz</button> <button class="vbtn sm ghost" data-a="stay">Keep going</button>':'<button class="vbtn sm ghost" data-a="leave">Exit quiz</button>'}</div></div>`
}

// Retry a past session: each stored miss must still match an item and a format exactly, otherwise it is skipped.
export function retryPast(h,all){
  const list=[],seen=new Set();let fmt;
  for(const w of h.wrong){
    const x=all.find(i=>String(itemId(h.src,i))===String(w.id));if(!x||seen.has(String(w.id)))continue;
    const f=Object.keys(FORMATS[h.src]).find(k=>FORMATS[h.src][k][1](x)===w.text&&FORMATS[h.src][k][2](x)===w.ans);if(!f)continue;
    const q=make(h.src,f,x,usable(h.src,f,all));if(q.choices&&q.choices.length<2)continue;
    seen.add(String(w.id));fmt=f;list.push(q);
  }
  return list.length?{sid:Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:new Date().toISOString(),fmt,src:h.src,label:h.label,retry:true,list:shuffle(list),i:0,ok:0}:null
}
export const FILTERS={all:'All',...SOURCES};
// Per-item rows for Band Upgrades and Phrases, from saved records only. null = that source is not readable. Words are read live by vocab.js.
export async function progressData(DB){
  const out={upgrades:null,phrases:null};
  try{const [d,s,r]=await Promise.all([import('./vocab-upgrades-data.js'),import('./vocab-upgrades-store.js'),import('./vocab-upgrades-srs.js')]),st=s.upgradesStore.read();
    if(!st.damaged&&!st.newer&&!st.unavailable)out.upgrades={partial:st.dropped>0,topics:d.TOPICS,items:d.VOCABULARY_UPGRADES.map(u=>{const p=st.progress[u.id],known=p?.status==='mastered',difficult=r.isWeak(p,st.drills?.errors?.[u.id]);
      return {src:'upgrades',name:u.upgradeWord,bn:String(u.bengali||'').split('।')[0],topic:u.topic,hay:[u.commonWord,u.upgradeWord,u.bengali],jump:u.upgradeWord,saved:true,bookmarked:!!p?.bookmarked,unfamiliar:!known&&!difficult&&!!p?.status&&p.status!=='new',known,difficult,due:r.isDue(p),reviews:p?.totalAttempts||0,
        badge:difficult?['Difficult','st-difficult']:known?['Known','st-learned']:p?.status&&p.status!=='new'?['Learning','st-unfamiliar']:['New','st-new']}})}}catch{}
  try{const m=await import('./phrases-data.js'),saved=(await DB.get('kv','phrases'))?.items||{};
    out.phrases={topics:m.CATEGORIES,items:m.default.map(x=>{const p=saved[x.phrase],known=p?.status==='learned',difficult=p?.status==='unfamiliar';
      return {src:'phrases',name:x.phrase,bn:x.bengali,topic:x.category,hay:[x.phrase,x.meaning,x.bengali],jump:x.phrase,saved:true,bookmarked:!!p?.bookmarked,unfamiliar:difficult,known,difficult,due:null,reviews:null,
        badge:known?['Mastered','mastered']:difficult?['Learning','st-unfamiliar']:['New','st-new']}})}}catch{}
  return out;
}
const tally=l=>{const s=l.filter(h=>h.answered>0),n=s.reduce((a,h)=>a+h.answered,0),ok=s.reduce((a,h)=>a+h.correct,0);return {sessions:s.length,n,ok,acc:n?Math.round(ok/n*100):null}};
export const filterView=sel=>`<div class="vq-seg vq-srcrow" role="group" aria-label="Progress source">${Object.entries(FILTERS).map(([k,l])=>`<button type="button" data-ps="${k}" aria-pressed="${k===sel}">${esc(l)}</button>`).join('')}</div>`;
export function countsNote(sel,data){
  const keys=sel==='all'?Object.keys(SOURCES):[sel],missing=keys.filter(k=>k!=='words'&&!data?.[k]);
  const notes=['Saved means every item in the set. Bookmarked counts the items you starred.'];
  if(keys.includes('phrases'))notes.push('Phrases store no review dates or review counts'+(sel==='all'?', so those two totals leave them out':'')+'. Difficult and Unfamiliar both count phrases marked Learning.');
  if(missing.length)notes.push(`Could not read saved data for ${missing.map(k=>SOURCES[k]).join(', ')}, so it is not counted.`);
  if(keys.includes('upgrades')&&data?.upgrades?.partial)notes.push('Some damaged Band Upgrades rows were skipped.');
  return `<p class="mute"><small>${esc(notes.join(' '))}</small></p>`
}
export function quizProgressView(sel,all){
  const {list,skipped,partial,problem}=readHistory(),mine=list.filter(h=>sel==='all'||h.src===sel),t=tally(mine),recent=all?mine:mine.slice(0,8);
  const pct=x=>x.acc==null?'–':x.acc+'%';
  const rows=Object.entries(SOURCES).map(([k,l])=>{const x=tally(list.filter(h=>h.src===k));
    return `<tr${k===sel?' class="on"':''}><th scope="row">${esc(l)}</th><td>${x.sessions}</td><td>${x.ok} / ${x.n}</td><td>${pct(x)}<span class="vq-bar" aria-hidden="true"><i style="width:${x.acc||0}%"></i></span></td></tr>`}).join('');
  const note=problem?`<p role="status">Some saved history could not be read${skipped?` (${skipped} session${skipped===1?'':'s'} skipped)`:''}${partial?` (${partial} with incomplete answer details)`:''}. Your words and progress are not affected.</p>`:'';
  return `<div class="vpanel vq-perf"><h2>Quiz performance</h2><p><b>${t.sessions}</b> session${t.sessions===1?'':'s'}, <b>${pct(t)}</b> accuracy</p>
    <div class="vq-scroll"><table><thead><tr><th scope="col">Category</th><th scope="col">Sessions</th><th scope="col">Correct</th><th scope="col">Accuracy</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="mute"><small>Accuracy covers answered quiz questions, including retries, and is separate from mastery. Only the newest 50 sessions are kept.</small></p>${note}</div>
    <div class="vpanel vq-hist"><h2>Recent quizzes</h2>${recent.length?`<ul>${recent.map(h=>`<li><b>${esc(SOURCES[h.src])}</b>, ${esc(h.label||'Quiz')}${h.retry?' (retry)':''}<br><small>${esc(new Date(h.at).toLocaleString())}. ${h.correct}/${h.answered} correct, ${h.answered}/${h.total} answered.</small>
      ${h.wrong.length?`<details><summary>Review incorrect answers (${h.wrong.length})</summary>${h.wrong.map(w=>`<p>${esc(w.text)}<br><small>You: ${esc(w.given)}<br>Answer: ${esc(w.ans)}</small></p>`).join('')}</details><button type="button" class="vbtn sm sec" data-hr="${esc(h.sid)}">Retry incorrect questions</button>`:''}</li>`).join('')}</ul>${mine.length>recent.length?`<button type="button" class="vbtn sm ghost" data-hall>Show all ${mine.length}</button>`:''}`:'<p>No quizzes saved for this filter yet. Finish one in the Quizzes tab and it appears here.</p>'}</div>`
}
