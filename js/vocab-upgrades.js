// Vocabulary Bank > Band Upgrades tab (Step 3: overview, topic cards, search/filters, expandable browse list; Step 4A: 5-card active-recall session). Opened by vocab.js on demand.
// Final UI match: slim accelerator banner, icon topic tiles, one-row filter bar and a 2-column compact card grid with quick Review Later / I Got It buttons (store.rateQuick); the old Overview/5-Word Session/Drills mode bar is gone.
// Everything shown is derived from the 200-entry dataset + the saved progress in 'ielts_vocabulary_upgrades_v1' (via vocab-upgrades-store.js).
// Reading never writes. Writes: favourite star, the status buttons in an open drawer, the saved session (each reveal, typed answer, move and rating), and "Start fresh" on unreadable data.
// Opening a card never changes a word's status: only Review Later / I Got It do (store.rateCard).
// Step 5B: Add to My Words (Vocabulary Bank addWords, de-duplicating) and Log Pitfall to Notebook (via vocab-upgrades-bridge.js) on open rows and revealed cards; nothing else is written.
// Step 5A: spaced repetition (nextReviewAt, streak ladder), the Weak / Missed Queue filter and Practice Weak Items; ratings run vocab-upgrades-srs.js through store.rateCard.
// Step 4B: a Practice Drills pane (six lightweight drills built from the same dataset). Drill attempts are saved only in the `drills` field of the same key
// (store.recordDrill / resetDrill); they never change a word's status, favourite or studied-today record.
import {upgradesStore} from './vocab-upgrades-store.js';
import {canSpeak,speak} from './speech.js';
import {addToMyWords,logPitfall} from './vocab-upgrades-bridge.js';
import {DRILL_MODES,modeLabel,nextQuestion,poolFor,judge,accuracy,mostMissed} from './vocab-upgrades-drills-core.js';
import {overview,topicSummaries,defaultFilters,filtersActive,filterItems,gloss,masteryLabel,statusOf,topicLabel,pickSession,liveSession,MASTERY,statusAfterRating,highlightParts,sessionSummary,firstUnrated,pickWeak,dueLabel,isDue,isWeak} from './vocab-upgrades-core.js';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ICON={spk:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  star:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  chev:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'};
// Topic tiles: short label + icon per topic (stroke icons, 24x24). Colours come from CSS ([data-topic]).
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const TOPIC_UI={All:['All Upgrades',svg('<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>')],
  Education:['Education',svg('<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>')],
  Environment:['Environment',svg('<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c3-4 6-7 10-9"/>')],
  Technology:['Technology',svg('<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>')],
  Health:['Health',svg('<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.3 12 20 12 20z"/>')],
  Society:['Society',svg('<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.6.3 4.5 2.6 4.5 5.3"/>')],
  Economy:['Economy',svg('<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>')],
  Culture:['Culture',svg('<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 4 3 3-2 4 3"/>')],
  Government:['Government',svg('<path d="M3 9 12 4l9 5z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>')],
  Science:['Science',svg('<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>')],
  'Daily Life':['General Opinions',svg('<path d="M9 7H5v5h3c0 2-1 3-3 3.5M19 7h-4v5h3c0 2-1 3-3 3.5"/>')]};
const topicShort=t=>TOPIC_UI[t]?.[0]||topicLabel(t);
const topicIcon=t=>TOPIC_UI[t]?.[1]||TOPIC_UI.All[1];
// state = the object returned by store.read(); msg = optional {tone,text} from the last action.
export function notices(state,msg){
  const out=[];
  if(state?.unavailable)out.push('<p class="vbu-note warn" role="status">This browser is blocking storage, so Band Upgrades progress cannot be saved. Nothing else is affected.</p>');
  else if(state?.newer)out.push('<p class="vbu-note warn" role="status">Saved Band Upgrades data comes from a newer version of the app. It is shown as is and will not be changed.</p>');
  else if(state?.damaged)out.push('<div class="vbu-note warn" role="status"><p>The saved Band Upgrades data could not be read. Your words, phrases and other progress are not affected.</p><button type="button" class="vbtn sec" data-vbu="fresh">Start fresh</button></div>');
  if(msg?.text)out.push(`<p class="vbu-note ${msg.tone==='ok'?'ok':'warn'}" role="status">${esc(msg.text)}</p>`);
  return out.join('');
}
const opt=(v,l,cur)=>`<option value="${esc(v)}"${v===cur?' selected':''}>${esc(l)}</option>`;
const bar=(pct,label)=>`<div class="vbu-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(label)}"><i style="width:${pct}%"></i></div>`;
const tile=(k,v,sub,extra='')=>`<div class="vbu-tile${extra}"><span class="vbu-k">${esc(k)}</span><b class="vbu-v">${esc(v)}</b>${sub?`<small>${sub}</small>`:''}</div>`;
// ---- sorting ---------------------------------------------------------------------------------------------------------------------------
// Sort is a view setting only (in memory, never saved). Default 'random': one shuffled order per page visit, so cards do not jump when you star, expand or filter; the Shuffle button re-mixes.
// 'priority' = weak (Review Later / often missed) first, then due for review, then favourites, then New, Learning, Mastered; ties keep the dataset order.
export const SORTS=[['random','Sort: Random'],['az','Sort: A\u2013Z'],['za','Sort: Z\u2013A'],['order','Sort: In order'],['priority','Sort: Highly prioritised']];
export function shuffleIds(items,rng=Math.random){const a=items.map(u=>u.id);for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function sortItems(list,mode,o={}){
  const base=new Map((o.all||list).map((u,i)=>[u.id,i])),by=f=>[...list].sort((a,b)=>f(a,b)||base.get(a.id)-base.get(b.id));
  const cmp=(a,b)=>String(a.commonWord).localeCompare(String(b.commonWord),'en',{sensitivity:'base'})||String(a.upgradeWord).localeCompare(String(b.upgradeWord),'en',{sensitivity:'base'});
  if(mode==='az')return by(cmp);
  if(mode==='za')return by((a,b)=>cmp(b,a));
  if(mode==='priority'){
    const p=o.progress||{},errs=o.drills?.errors||{},now=o.now??Date.now();
    const rank=u=>{const r=p[u.id];if(isWeak(r,errs[u.id]))return 0;if(r&&isDue(r,now))return 1;if(r?.bookmarked)return 2;const st=statusOf(p,u.id);return st==='new'?3:st==='mastered'?5:4};
    const rk=new Map(list.map(u=>[u.id,rank(u)]));return by((a,b)=>rk.get(a.id)-rk.get(b.id));
  }
  if(mode==='random'&&o.order){const pos=new Map(o.order.map((id,i)=>[id,i]));return by((a,b)=>(pos.get(a.id)??1e9)-(pos.get(b.id)??1e9))}
  return [...list]; // 'order' = the dataset order
}
// ---- regions -------------------------------------------------------------------------------------------------------------------------
// Step 6 polish: one slim hero row = title, Start/Continue, Practice Drills, a Weak (N) pill (only when something is weak) and a compact mastery ring + summary.
export function dashHtml(ov,session){
  const total=ov.total||0,pct=total?Math.round(ov.learned/total*100):0,days=ov.streak||0;
  const ring=`<svg class="vbu-ring" viewBox="0 0 36 36" role="img" aria-label="${ov.learned} of ${total} learned"><circle class="rt" cx="18" cy="18" r="15.9"/><circle class="rv" cx="18" cy="18" r="15.9" pathLength="100" stroke-dasharray="${pct} 100"/><text x="18" y="21.4">${pct}%</text></svg>`;
  const main=session
    ?`<button type="button" class="vbu-hb pri" data-vbu="continue">Continue Session</button><span class="vbu-ctahint">${session.completedIds?.length||0}/${session.queueIds.length} rated${session.kind==='weak'?' \u00b7 weak':session.topic?` \u00b7 ${esc(topicLabel(session.topic))}`:''}</span>`
    :`<button type="button" class="vbu-hb pri" data-vbu="start">Start 5-Word Session</button>`;
  const weak=ov.weak?`<button type="button" class="vbu-hb weak" data-vbu="practice-weak" aria-label="Practice weak words (${ov.weak})" title="Review Later and often-missed words">Weak Words (${ov.weak})</button>`:'';
  return `<div class="vbu-hero"><div class="vbu-hl"><span class="vbu-hk">+ Band Upgrade Accelerator</span><h2 id="vbu-h">Upgrade Your Speaking &amp; Writing Band</h2><p class="vbu-hsub">Transform basic English phrasing into high-scoring IELTS lexical resources.</p><div class="vbu-cta">${main}<button type="button" class="vbu-hb" data-vbu="view" data-view="drills">Practice Drills</button>${weak}</div></div>
    <div class="vbu-hs">${ring}<p class="vbu-sum"><span><b>${ov.learned}</b> / ${total} learned</span><span><b>${ov.due}</b> due for review</span><span><b>${days}</b>-day streak</span><span>Target: Band 7.5+</span></p></div></div>`;
}
// ---- Step 4A: the learning card (front, reveal) and the completion summary ----------------------------------------------------------
const speakBtn=(t,label,on)=>on?`<button type="button" class="spk sm" data-vbu="say" data-t="${esc(t)}" aria-label="${esc(label)}" title="${esc(label)}">${ICON.spk}</button>`:'';
// fb = Map of 'mw:<id>' / 'nb:<id>' -> {ok,text}. Success disables the button (it reads \u201cAdded to My Words\u201d / \u201cLogged to Notebook\u201d); a failure keeps it enabled with a warning.
export function bridgeHtml(u,fb){
  const id=esc(u.id),mw=fb?.get('mw:'+u.id),nb=fb?.get('nb:'+u.id),done=x=>x?.ok;
  const btn=(a,label,doneLabel,x,cls)=>`<button type="button" class="vbtn ${cls} sm" data-vbu="${a}" data-id="${id}"${done(x)?' disabled':''}>${esc(done(x)?doneLabel:label)}</button>`;
  const msg=x=>x&&!(x.ok&&x.added!==false)?`<span class="vbu-bmsg${x.ok?'':' bad'}" role="status">${esc(x.text)}</span>`:'';
  return `<div class="vbu-bridge" role="group" aria-label="Save ${esc(u.upgradeWord)} to other modules">${btn('add-mywords','Add to My Words','Added to My Words',mw,'sec')}${msg(mw)}${btn('log-pitfall','Log Pitfall to Notebook','Logged to Notebook',nb,'ghost')}${msg(nb)}</div>`;
}
const markedHtml=(sentence,common)=>highlightParts(sentence,common).map(x=>x.hit?`<mark class="vbp-hl">${esc(x.t)}</mark>`:esc(x.t)).join('');
const RESULT_LABEL={got:'I Got It',review:'Review Later'};
export function cardHtml(sess,u,speakOn,fb){
  const n=sess.queueIds.length,i=sess.currentIndex,a=sess.answers[u.id]||{},shown=a.revealed===true,last=i===n-1;
  const head=`<div class="vbp-top"><button type="button" class="vbtn ghost sm" data-vbu="play-back">\u2190 Back to Browse</button><span class="vbp-count" aria-live="polite"><b>${i+1}</b> / ${n}</span></div>
    ${bar(Math.round((sess.completedIds.length/n)*100),`${sess.completedIds.length} of ${n} cards rated`)}
    <div class="vbp-tags"><span class="vbu-tb">${esc(topicLabel(u.topic))}</span><span class="vbu-sk">${esc(u.skills)}</span>${a.result?`<span class="vbu-pill ${a.result==='got'?'mastered':'review_later'}">${RESULT_LABEL[a.result]}</span>`:''}</div>`;
  const nav=`<div class="vbp-nav"><button type="button" class="vbtn ghost sm" data-vbu="play-prev"${i===0?' disabled':''}>\u2190 Previous</button><button type="button" class="vbtn ghost sm" data-vbu="${last?'play-finish':'play-next'}">${last?'Finish':'Next \u2192'}</button></div>`;
  if(!shown)return `<div class="vbu-card vbp" id="vbp-card" tabindex="-1" aria-label="Card ${i+1} of ${n}">${head}
    <div class="vbp-front"><p class="vbp-prompt">Say or type a stronger alternative for the highlighted word.</p><p class="vbp-sentence">${markedHtml(u.basicSentence,u.commonWord)}</p>
    <label class="vbp-in"><span>Your answer (optional)</span><input type="text" id="vbp-ans" data-vbu-ans="1" value="${esc(a.text||'')}" maxlength="500" placeholder="Type your stronger option" autocomplete="off" spellcheck="false"></label>
    <div class="vbp-go"><button type="button" class="vbtn pri" data-vbu="play-reveal">Show Upgrade</button><span class="vbu-ctahint">or press Space / Enter</span></div></div>${nav}</div>`;
  const alt=(u.alternatives||[]).length?`<p class="vbu-alt"><b>Also:</b> ${esc(u.alternatives.join(', '))}</p>`:'';
  return `<div class="vbu-card vbp" id="vbp-card" tabindex="-1" aria-label="Card ${i+1} of ${n}, upgrade shown">${head}
    <div class="vbp-ans"><p class="vbp-was">${esc(u.commonWord)} \u2192</p><h3 class="vbp-up">${esc(u.upgradeWord)} ${speakBtn(u.upgradeWord,`Hear ${u.upgradeWord}`,speakOn)}</h3>${alt}
    ${a.text?`<p class="vbp-yours"><b>Your answer:</b> ${esc(a.text)}</p>`:''}<p class="bn vbu-bnfull" lang="bn">${esc(u.bengali)}</p><p class="vbu-sub vbp-nu">${esc(u.nuance)}</p></div>
    <div class="vbu-cmp"><div class="vbu-use basic"><span class="vbu-lab">Basic usage</span><p>${esc(u.basicSentence)}</p></div><div class="vbu-use target"><span class="vbu-lab">Target band usage ${speakBtn(u.audioText,'Hear the target sentence',speakOn)}</span><p>${esc(u.targetBandSentence)}</p></div></div>
    <div class="vbu-why"><div><span class="vbu-lab">Why it works</span><p>${esc(u.whyItWorks)}</p></div><div><span class="vbu-lab">Register guidance</span><p>${esc(u.registerNote)}</p></div></div>
    <div><span class="vbu-lab">Natural collocations</span>${chips(u.collocations)}</div>
    <div class="vbu-pit" role="note"><b>Common pitfall</b><p>${esc(u.pitfall)}</p></div>
    ${(u.relatedExpressions||[]).length?`<div><span class="vbu-lab">Related expressions</span>${chips(u.relatedExpressions)}</div>`:''}
    ${bridgeHtml(u,fb)}
    <div class="vbp-rate" role="group" aria-label="How did you do?"><button type="button" class="vbtn sec" data-vbu="play-later" aria-pressed="${a.result==='review'}"${a.result?' disabled':''}>Review Later</button><button type="button" class="vbtn pri" data-vbu="play-got" aria-pressed="${a.result==='got'}"${a.result?' disabled':''}>I Got It</button></div>${a.result?'<p class="vbu-sub vbp-nu">Rated. Each card counts once per session, so your review schedule stays accurate.</p>':''}${nav}</div>`;
}
export function summaryHtml(sess,progress,now=Date.now()){
  const m=sessionSummary(sess);
  const rows=sess.items.map((u,i)=>{const r=sess.answers[u.id]?.result;return `<li class="vbu-sitem"><span class="vbu-sn">${i+1}</span><span class="vbu-pair"><span class="vbu-c">${esc(u.commonWord)}</span><span class="vbu-arrow" aria-hidden="true">\u2192</span><b class="vbu-u">${esc(u.upgradeWord)}</b></span><span class="vbu-pill ${r==='got'?'mastered':r==='review'?'review_later':'new'}">${r?RESULT_LABEL[r]:'Not rated'}</span>${r&&progress?.[u.id]?.nextReviewAt?`<small class="vbu-next">Next: ${esc(dueLabel(progress[u.id].nextReviewAt,now))}</small>`:''}</li>`}).join('');
  return `<div class="vbu-card vbp" id="vbp-card" tabindex="-1" aria-labelledby="vbp-sh"><div class="vbp-top"><button type="button" class="vbtn ghost sm" data-vbu="play-back">\u2190 Back to Browse</button></div>
    <p class="vbu-eyebrow">Session summary</p><h3 id="vbp-sh" class="vbp-sh">${m.skipped?'Session paused':'Session complete'}</h3>
    <div class="vbu-tiles">${tile('Items reviewed',`${m.reviewed} / ${m.total}`,'rated in this session')}${tile('I Got It',m.got,'')}${tile('Review Later',m.review,'')}${m.skipped?tile('Not rated',m.skipped,'cards left'):''}</div>
    <ol class="vbu-slist">${rows}</ol>
    <div class="vbp-rate">${m.skipped?'<button type="button" class="vbtn sec" data-vbu="play-unrated">Go to unrated cards</button>':'<button type="button" class="vbtn pri" data-vbu="play-again">Start Another 5-Word Session</button>'}</div></div>`;
}
// ---- Step 4B: view switcher and Practice Drills ---------------------------------------------------------------------------------------
const letter=i=>String.fromCharCode(65+i);
const gapHtml=t=>esc(t).replace('____','<span class="vbd-gap" aria-label="blank">____</span>');
function stemHtml(q){
  const st=q.stem||{};
  if(st.kind==='sentence')return `<p class="vbp-sentence">${markedHtml(st.sentence,st.common)}</p>`;
  if(st.kind==='cloze')return `<p class="vbd-cloze">${gapHtml(st.text)}</p>`;
  if(st.kind==='phrase')return `<p class="vbd-phrase">${esc(st.text)}</p>${st.hint?`<p class="bn vbd-hint" lang="bn">${esc(st.hint)}</p>`:''}`;
  return `<p class="vbd-phrase vbd-quiet">${esc(st.text||'')}</p>`;
}
function explainHtml(q,speakOn,full){
  const r=q.reveal,listen=(q.tts||[]).map(t=>speakBtn(t.text,t.label,speakOn)).join('');
  const target=`<div class="vbu-use target"><span class="vbu-lab">Target band usage ${speakBtn(r.audio,'Hear the target sentence',speakOn)}</span><p>${esc(r.target)}</p></div>`;
  const reg=`<div><span class="vbu-lab">Register guidance</span><p>${esc(r.register)}</p></div>`;
  const pit=`<div class="vbu-pit" role="note"><b>Common pitfall</b><p>${esc(r.pitfall)}</p></div>`;
  if(!full)return `<div class="vbd-ex">${listen?`<p class="vbd-listen"><span class="vbu-lab">Listen</span>${listen}</p>`:''}<p class="vbd-up">Upgrade: <b>${esc(r.upgrade)}</b></p>${target}${reg}${pit}</div>`;
  const alt=r.alternatives.length?`<p class="vbu-alt"><b>Also:</b> ${esc(r.alternatives.join(', '))}</p>`:'';
  return `<div class="vbd-ex"><div class="vbp-ans"><h3 class="vbp-up">${esc(r.upgrade)} ${speakBtn(r.upgrade,`Hear ${r.upgrade}`,speakOn)}</h3>${alt}<p class="bn vbu-bnfull" lang="bn">${esc(r.bengali)}</p><p class="vbu-sub vbp-nu">${esc(r.nuance)}</p></div>
    <div class="vbu-cmp"><div class="vbu-use basic"><span class="vbu-lab">Basic usage</span><p>${esc(r.basic)}</p></div>${target}</div>
    <div class="vbu-why"><div><span class="vbu-lab">Why it works</span><p>${esc(q.rightNote)}</p></div>${reg}</div>${r.collocations.length?`<div><span class="vbu-lab">Natural collocations</span>${chips(r.collocations)}</div>`:''}${pit}</div>`;
}
// m = {mode, topic, topics, q, res, picked, typed, run, pool, flag, msg, speakOn, lifetime, missed}
export function drillHtml(m){
  const mode=DRILL_MODES.find(x=>x.id===m.mode)||DRILL_MODES[0],run=m.run,acc=accuracy(run),answered=!!m.res;
  const topicSel=`<label class="vbu-f vbd-topic"><span>Topic</span><select id="vbd-topic" data-vbu-d="topic">${[['All','All topics'],...m.topics.map(t=>[t,topicLabel(t)])].map(([v,l])=>opt(v,l,m.topic)).join('')}</select></label>`;
  const modes=`<div class="vbd-modes" role="group" aria-label="Choose a drill">${DRILL_MODES.map(x=>`<button type="button" class="vbd-mode" data-vbu="drill-mode" data-mode="${x.id}" aria-pressed="${x.id===m.mode}">${esc(x.label)}</button>`).join('')}</div>`;
  const tiles=`<div class="vbu-tiles vbd-tiles">${tile('Answered',run.asked,m.pool?`of ${m.pool} in this drill`:'')}${tile('Correct',run.correct,run.wrong?`${run.wrong} missed`:'')}${tile('Accuracy',acc==null?'\u2013':`${acc}%`,run.revealed?`${run.revealed} answer${run.revealed===1?'':'s'} shown`:'')}</div>`;
  let body;
  if(m.flag==='empty')body='<div class="vbu-empty" role="note"><b>No questions for this drill here.</b> This topic has no entries that can support it. Choose All topics or another drill.</div>';
  else if(m.flag==='exhausted')body='<div class="vbu-empty" role="note"><b>You have answered every question in this drill.</b> Press <b>Reset Drill</b> to go through it again.</div>';
  else if(m.q){
    const q=m.q,right=q.correct;
    const opts=`<ol class="vbd-opts" role="group" aria-label="Answer options">${q.options.map((o,i)=>{
      const cls=!answered?'':i===right?' right':i===m.picked?' wrong':' dim';
      return `<li><button type="button" class="vbd-opt${cls}" data-vbu="drill-pick" data-i="${i}"${answered?' disabled':''} aria-label="Option ${letter(i)}: ${esc(o.text)}${answered?(i===right?' (best answer)':i===m.picked?' (your choice)':''):''}"><span class="vbd-k" aria-hidden="true">${letter(i)}</span><span class="vbd-t">${esc(o.text)}</span></button></li>`}).join('')}</ol>`;
    const typed=q.typed&&!answered?`<div class="vbd-typed"><label class="vbp-in"><span>Or type your own upgrade</span><input type="text" id="vbd-typed" data-vbu-d="typed" value="${esc(m.typed||'')}" maxlength="120" placeholder="Type your stronger option" autocomplete="off" spellcheck="false"></label><button type="button" class="vbtn sec sm" data-vbu="drill-check">Check</button></div>`:'';
    const act=!answered?`<div class="vbd-act"><button type="button" class="vbtn ghost sm" data-vbu="drill-show">Show answer</button><span class="vbu-ctahint">Press 1\u2013${q.options.length} to answer</span></div>`:'';
    const res=m.res,tone=res?(res.result==='correct'?'ok':res.result==='wrong'?'no':'info'):'';
    const fb=res?`<div class="vbd-fb ${tone}" id="vbd-fb" tabindex="-1" role="status"><b>${esc(res.headline)}</b>${res.lines.filter(Boolean).map(l=>`<p>${esc(l)}</p>`).join('')}</div>${explainHtml(q,m.speakOn,q.mode==='upgrade')}`:'';
    body=`<div class="vbd-q" id="vbd-card" tabindex="-1" aria-label="${esc(mode.label)} question"><div class="vbp-tags"><span class="vbu-tb">${esc(q.topicLabel)}</span><span class="vbu-sk">${esc(q.skills)}</span></div>
      <p class="vbp-prompt">${esc(q.prompt)}</p>${stemHtml(q)}${opts}${typed}${act}${fb}</div>`;
  }else body='';
  const foot=`<div class="vbd-foot"><button type="button" class="vbtn pri" data-vbu="drill-next"${answered?'':' disabled'}>Next Question</button><button type="button" class="vbtn ghost" data-vbu="drill-reset">Reset Drill</button></div>`;
  const life=m.lifetime.attempts?`<p class="vbu-sub vbd-life">All-time practice: ${m.lifetime.attempts} attempt${m.lifetime.attempts===1?'':'s'}${m.lifetime.acc==null?'':` \u00b7 ${m.lifetime.acc}% correct`}${m.missed.length?` \u00b7 Most missed: ${esc(m.missed.map(x=>`${x.upgradeWord} (${x.n})`).join(', '))}`:''}</p>`:'';
  return `<div class="vbu-card vbd"><div class="vbu-head"><div><button type="button" class="vbtn ghost sm vbd-back" data-vbu="view" data-view="browse">\u2190 Back to Browse</button><p class="vbu-eyebrow">Practice Drills</p><h2 id="vbd-h">${esc(mode.label)}</h2></div>${topicSel}</div>
    ${m.msg?`<p class="vbu-note ${m.msg.tone==='ok'?'ok':'warn'}" role="status">${esc(m.msg.text)}</p>`:''}${modes}<p class="vbu-sub vbd-blurb">${esc(mode.blurb)}</p>${tiles}${body}${foot}${life}</div>`;
}
// Final UI: one horizontal row of compact topic tiles (icon, short name, count). A tile filters the list; when a topic is chosen, Practice <topic> appears at the end of the row.
export function topicsHtml(sums,activeTopic){
  const total=sums.reduce((a,s)=>a+s.count,0),pill=(t,l,n,on,tip)=>`<button type="button" class="vbu-tp${on?' on':''}" data-vbu="topic-filter" data-topic="${esc(t)}" aria-pressed="${on}" aria-label="${esc(l)} (${n})" title="${esc(tip)}"><span class="vbu-ti">${topicIcon(t)}</span><span class="vbu-tl">${esc(l)}</span><small>(${n})</small></button>`;
  const act=sums.find(s=>s.topic===activeTopic);
  return `<div class="vbu-strip"><div class="vbu-tstrip" role="group" aria-label="Filter by topic">${pill('All','All Upgrades',total,!act,'Show every topic')}${sums.map(s=>pill(s.topic,topicShort(s.topic),s.count,act?.topic===s.topic,`${s.label}: ${s.learned} of ${s.count} learned`)).join('')}</div>${act?`<button type="button" class="vbtn ghost sm vbu-tpr" data-vbu="topic-practice" data-topic="${esc(act.topic)}">Practice ${esc(topicShort(act.topic))}</button>`:''}</div>`;
}
// Final UI: one toolbar row (search, Skill, Mastery, Difficulty, Favourites, Weak queue, Clear when active, count). Topic is chosen with the tiles above.
export function filtersHtml(f,topics,count,total,skills=['Speaking','Writing','Both'],sort='random'){
  const sel=(id,label,opts,cur)=>`<label class="vbu-f"><span class="vbu-sr">${label}</span><select id="${id}" data-vbu-f="${id.replace('vbu-f-','')}" aria-label="${label}">${opts.map(([v,l])=>opt(v,l,cur)).join('')}</select></label>`;
  return `<div class="vbu-sec"><div class="vbu-bar2"><label class="vbu-f vbu-q"><span class="vbu-sr">Search</span><input type="search" id="vbu-q" data-vbu-f="q" value="${esc(f.q)}" placeholder="Search ${total} phrases, upgrades or Bengali meanings..." autocomplete="off" spellcheck="false" aria-label="Search upgrades"></label>
    ${sel('vbu-f-skill','Skill',[['All','All Skills'],...skills.map(x=>[x,x])],f.skill)}${sel('vbu-f-mastery','Mastery',[['All','Mastery: All'],...MASTERY],f.mastery)}${sel('vbu-f-sort','Sort',SORTS,sort)}${sort==='random'?'<button type="button" class="vbtn ghost sm" data-vbu="shuffle" id="vbu-shuffle" title="Mix the cards again">Shuffle</button>':''}${sel('vbu-f-difficulty','Difficulty',[['All','Difficulty: All'],...['Core','Intermediate','Advanced'].map(x=>[x,x])],f.difficulty)}
    <label class="vbu-fav"><input type="checkbox" id="vbu-f-fav" data-vbu-f="fav"${f.fav?' checked':''}><span>Favourites</span></label><label class="vbu-fav"><input type="checkbox" id="vbu-f-weak" data-vbu-f="weak"${f.weak?' checked':''}><span>Weak queue</span></label><button type="button" class="vbtn ghost sm" data-vbu="clear" id="vbu-clear"${filtersActive(f)?'':' disabled'}>Clear</button>
    <span class="vbu-count" id="vbu-count" aria-live="polite">Showing ${count} of ${total} upgrades</span></div><div id="vbu-list"></div></div>`;
}
const chips=a=>(a||[]).length?`<ul class="vbu-chips">${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'';
// Final UI: a compact card. Top line = topic + skill badges, with chevron, star and speaker at the right; then common -> upgrade; then the Bengali gloss with the status pill (\u2022 New ...) at the right.
// The whole card body opens the drawer (CSS grid overlay). The drawer's SRS line holds quick Review Later / I Got It (store.rateQuick, same spaced-repetition rule as a session rating; one per word per day).
export function rowHtml(u,row,open,speakOn,now=Date.now(),fb){
  const st=statusOf({[u.id]:row},u.id),fav=!!row?.bookmarked,id=esc(u.id);
  const head=`<div class="vbu-row${open?' open':''}" data-id="${id}" data-topic="${esc(u.topic)}"><button type="button" class="vbu-rb" data-vbu="row" data-id="${id}" aria-expanded="${open}" aria-controls="vbu-d-${id}" title="${open?'Hide details':'Show details'}">
    <span class="vbu-main"><span class="vbu-badges"><span class="vbu-tb">${esc(topicShort(u.topic))}</span><span class="vbu-sk">${esc(u.skills)}</span></span>
    <span class="vbu-pair"><span class="vbu-c">${esc(u.commonWord)}</span><span class="vbu-arrow" aria-hidden="true">\u2192</span><b class="vbu-u">${esc(u.upgradeWord)}</b></span><span class="vbu-gl bn" lang="bn">${esc(gloss(u.bengali))}</span></span></button>
    <div class="vbu-racts"><button type="button" class="vbu-chev" data-vbu="row" data-id="${id}" aria-expanded="${open}" aria-controls="vbu-d-${id}" aria-label="${open?'Hide':'Show'} details: ${esc(u.upgradeWord)}">${ICON.chev}</button><button type="button" class="vbu-star${fav?' on':''}" data-vbu="fav" data-id="${id}" aria-pressed="${fav}" aria-label="${fav?'Remove from':'Add to'} favourites: ${esc(u.upgradeWord)}" title="${fav?'Remove from favourites':'Add to favourites'}">${ICON.star}</button>${speakOn?`<button type="button" class="spk sm" data-vbu="say" data-t="${esc(u.upgradeWord)}" aria-label="Hear ${esc(u.upgradeWord)}" title="Hear pronunciation">${ICON.spk}</button>`:''}</div>
    <div class="vbu-stat"><span class="vbu-pill ${st}">${esc(masteryLabel(st))}</span></div>`;
  if(!open)return head+'</div>';
  const ratedToday=!!row?.lastReviewedAt&&new Date(row.lastReviewedAt).toDateString()===new Date(now).toDateString(),usedLater=ratedToday&&st==='review_later';
  const qb=(a,label,on,cls)=>`<button type="button" class="vbu-qb${cls}" data-vbu="${a}" data-id="${id}" aria-pressed="${on}"${ratedToday?' disabled title="Already rated today"':''}>${label}</button>`;
  const quick=`<span class="vbu-quick" role="group" aria-label="Quick review: ${esc(u.upgradeWord)}">${qb('quick-later','Review Later',usedLater,'')}${qb('quick-got','I Got It',ratedToday&&!usedLater,' got')}</span>`;
  const alt=(u.alternatives||[]).length?`<p class="vbu-alt"><b>Alternatives:</b> ${esc(u.alternatives.join(', '))}</p>`:'';
  const status=`<div class="vbu-status" role="group" aria-label="Mastery for ${esc(u.upgradeWord)}"><span>Mark as</span>${MASTERY.map(([k,l])=>`<button type="button" class="vbu-seg${st===k?' on':''}" data-vbu="status" data-id="${id}" data-s="${k}" aria-pressed="${st===k}">${l}</button>`).join('')}</div>`;
  return head+`<div class="vbu-drawer" id="vbu-d-${id}"><p class="bn vbu-bnfull" lang="bn">${esc(u.bengali)}</p>${alt}
    <div class="vbu-cmp"><div class="vbu-use basic"><span class="vbu-lab">Basic usage</span><p>${esc(u.basicSentence)}</p></div><div class="vbu-use target"><span class="vbu-lab">Target band usage${speakOn?` <button type="button" class="spk sm" data-vbu="say" data-t="${esc(u.audioText)}" aria-label="Hear the target sentence" title="Hear the target sentence">${ICON.spk}</button>`:''}</span><p>${esc(u.targetBandSentence)}</p></div></div>
    <div class="vbu-why"><div><span class="vbu-lab">Why it works</span><p>${esc(u.whyItWorks)}</p></div><div><span class="vbu-lab">Register guidance</span><p>${esc(u.registerNote)}</p></div></div>
    <div><span class="vbu-lab">Natural collocations</span>${chips(u.collocations)}</div>
    <div class="vbu-pit" role="note"><b>Common pitfall</b><p>${esc(u.pitfall)}</p></div>
    ${(u.relatedExpressions||[]).length?`<div><span class="vbu-lab">Related expressions</span>${chips(u.relatedExpressions)}</div>`:''}
    ${bridgeHtml(u,fb)}
    <div class="vbu-srs" role="note"><span><b>Next review:</b> ${row?.nextReviewAt?esc(dueLabel(row.nextReviewAt,now)):'not scheduled'}</span><span><b>Recalled:</b> ${row?.successCount||0}</span><span><b>Missed:</b> ${row?.incorrectCount||0}</span><span><b>Attempts:</b> ${row?.totalAttempts||0}</span>${row?.lastReviewedAt?`<span><b>Last reviewed:</b> ${esc(String(row.lastReviewedAt).slice(0,10))}</span>`:''}${quick}<button type="button" class="vbtn sec sm" data-vbu="review-now" data-id="${id}">Review now</button></div>
    <div class="vbu-foot"><span class="vbu-diff">${esc(u.difficulty)}</span><button type="button" class="vbtn ghost sm vbu-minbtn" data-vbu="collapse" data-id="${id}" aria-label="Minimise ${esc(u.upgradeWord)}" title="Close this card and go back to it in the list"><span class="vbu-up" aria-hidden="true">${ICON.chev}</span>Minimise</button>${status}</div></div></div>`;
}
export const upgradesHtml=(state,msg)=>`<section class="vbu" aria-labelledby="vbu-h"><div id="vbu-notices">${notices(state,msg)}</div><div id="vbu-browse"><div id="vbu-dash"></div><div id="vbu-topics"></div><div id="vbu-filters"></div></div><div id="vbu-play" hidden></div><div id="vbu-drill" hidden></div></section>`;
// Refresh keeps your place: when vocab.js passes deps.keep, the browse view (sort, shuffled order, filters, open word, scroll) and the practice-drill question are
// handed back after a page refresh (deps.keep.take) and offered for saving when the page is left (deps.keep.live). All storage lives in vocab.js; nothing is saved here.
// ---- controller ----------------------------------------------------------------------------------------------------------------------
export async function upgrades(el,store=upgradesStore,deps={}){
  if(!el)return;
  let items,topics;
  try{const d=deps.data||await import('./vocab-upgrades-data.js');items=d.VOCABULARY_UPGRADES;topics=d.TOPICS}
  catch{el.innerHTML='<p class="vbu-note warn" role="status">The Band Upgrades set could not load. The other tabs are not affected.</p>';return}
  const speakOn=deps.canSpeak??canSpeak,say=deps.speak||speak,now=deps.now||(()=>Date.now()),doc=deps.doc||globalThis.document;
  let msg=null,filters=defaultFilters(),sortMode='random',openId=null,summary=false,state=store.read();
  // Step 4B: the drill view is in-memory only (view, current question, typed text). Only an answered question is saved (store.recordDrill).
  let view='browse';const rng=deps.rng||Math.random,savedRun=state.drills?.run;
  const drill={mode:savedRun?.mode||'upgrade',topic:savedRun?.topic||'All',q:null,res:null,picked:null,typed:'',flag:null,msg:null};
  let order=shuffleIds(items,deps.rng||Math.random);const bfb=new Map(),busy=new Set(); // Step 5B: per-word bridge feedback for this page visit (not saved)
  const $=s=>el.querySelector?.(s);
  const set=(sel,html)=>{const n=$(sel);if(n)n.innerHTML=html};
  const live=()=>liveSession(state.session,items);
  const active=()=>{const s=live();return s&&!s.finishedAt?s:null}; // an unfinished session (the dashboard offers Continue for it)
  const playing=()=>!!live()?.open&&view!=='drills';
  const paintNotices=()=>set('#vbu-notices',notices(state,msg));
  const runNow=()=>{const r=state.drills?.run;return r&&r.mode===drill.mode&&(r.topic||'All')===drill.topic?r:{asked:0,correct:0,wrong:0,revealed:0,seen:[]}};
  const lifetime=()=>{let a=0,c=0,w=0;for(const x of Object.values(state.drills?.stats||{})){a+=x.attempts;c+=x.correct;w+=x.wrong}return {attempts:a,acc:c+w?Math.round(c/(c+w)*100):null}};
  const paintDrill=focus=>{
    const host=$('#vbu-drill');if(!host)return;
    host.innerHTML=drillHtml({mode:drill.mode,topic:drill.topic,topics,q:drill.q,res:drill.res,picked:drill.picked,typed:drill.typed,run:runNow(),pool:poolFor(items,drill.mode,drill.topic).length,flag:drill.flag,msg:drill.msg,speakOn,lifetime:lifetime(),missed:mostMissed(state.drills,items,3)});
    if(focus)($('#vbd-fb')||$('#vbd-card')||$('#vbd-h'))?.focus?.();
  };
  // A fresh question from the current mode/topic, skipping entries already answered in this run and the one just shown.
  const newQuestion=avoid=>{
    const r=nextQuestion(items,drill.mode,{topic:drill.topic,seen:runNow().seen,avoid:avoid||null,rng});
    drill.res=null;drill.picked=null;drill.typed='';drill.msg=null;drill.q=r.question||null;drill.flag=r.question?null:r.empty?'empty':'exhausted';
  };
  const paintDash=()=>set('#vbu-dash',dashHtml(overview(items,state,now()),active()));
  const paintTopics=()=>set('#vbu-topics',topicsHtml(topicSummaries(items,state.progress,topics),filters.topic==='All'?null:filters.topic));
  const showClosed=id=>{
      const card=el.querySelector?.(`.vbu-row[data-id="${id}"]`);if(!card)return;
      const calm=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      card.scrollIntoView?.({block:'center',behavior:calm?'auto':'smooth'});
      card.classList?.add('vbu-flash');globalThis.setTimeout?.(()=>card.classList?.remove('vbu-flash'),2200);return;
  };
  // Same motion as Uncountable & Zero-Plural: only the cards that change are redrawn, sliding open or shut.
  const DUR=300,EASE='cubic-bezier(.22,.8,.24,1)';
  const rowOf=id=>el.querySelector?.(`.vbu-row[data-id="${id}"]`);
  const reduced=()=>!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const redraw=(card,id,open)=>{const had=card.contains(document.activeElement),u=items.find(x=>String(x.id)===String(id));
    card.outerHTML=rowHtml(u,state.progress[u.id],open,speakOn,now(),bfb);const next=rowOf(id);if(had)next.querySelector('.vbu-rb')?.focus({preventScroll:true});return next};
  const run=(card,from,to,open,done)=>{const o={duration:DUR,easing:EASE,fill:open?'none':'forwards'};card.style.overflow='hidden';card.style.alignSelf='start';
    card.querySelector('.vbu-chev')?.animate([{transform:`rotate(${open?0:180}deg)`},{transform:`rotate(${open?180:0}deg)`}],o);
    card.querySelector('.vbu-drawer')?.animate([{opacity:open?0:1},{opacity:open?1:0}],o);
    card.animate([{height:from+'px'},{height:to+'px'}],o).onfinish=()=>{card.style.overflow=card.style.alignSelf='';done?.()}};
  const slideRow=(id,open,done)=>{let card=rowOf(id);if(!card)return;card.getAnimations({subtree:true}).forEach(a=>a.cancel());
    if(open){const from=card.offsetHeight;card=redraw(card,id,true);return run(card,from,card.offsetHeight,true)}
    const drawer=card.querySelector('.vbu-drawer');if(!drawer)return;
    run(card,card.offsetHeight,card.offsetHeight-drawer.offsetHeight,false,()=>{if(card.isConnected&&openId!==id){redraw(card,id,false);done?.()}})};
  const toggleRow=(id,done)=>{const prev=openId;openId=prev===id?null:id;
    const card=rowOf(id);if(!card?.animate||reduced()){paintList();done?.();return}
    const from=card.getBoundingClientRect().top,to=openId===id?Math.min(from,96):from;
    if(prev&&prev!==id)slideRow(prev,false);
    slideRow(id,openId===id,done);
    if(done)return;
    const t0=performance.now(),hold=t=>{const k=Math.min(1,Math.max(0,(t-t0)/(DUR+40))),c=rowOf(id);if(!c)return;window.scrollBy({top:c.getBoundingClientRect().top-(from+(to-from)*(1-Math.pow(1-k,3))),behavior:'instant'});if(k<1)requestAnimationFrame(hold)};
    requestAnimationFrame(hold);
  };
  const paintList=()=>{
    const list=sortItems(filterItems(items,filters,state.progress,state.drills),sortMode,{all:items,order,progress:state.progress,drills:state.drills,now:now()});
    set('#vbu-count',`Showing ${list.length} of ${items.length} upgrades`);
    const clr=$('#vbu-clear');if(clr)clr.disabled=!filtersActive(filters);
    set('#vbu-list',list.length?`<div class="vbu-list">${list.map(u=>rowHtml(u,state.progress[u.id],u.id===openId,speakOn,now(),bfb)).join('')}</div>`
      :`<div class="vbu-empty" role="note"><b>No upgrades match.</b> Try a shorter search or clear the filters.${filtersActive(filters)?' <button type="button" class="vbtn sec sm" data-vbu="clear">Clear Filters</button>':''}</div>`);
  };
  // Browse and the focused card view share the tab; only one is visible. Browse keeps its filters and open drawer while a session runs.
  const paintPlay=focus=>{
    const s=live(),dr=view==='drills',on=!!s?.open&&!dr,b=$('#vbu-browse'),p=$('#vbu-play'),d=$('#vbu-drill');
    if(b)b.hidden=on||dr;if(p)p.hidden=!on;if(d)d.hidden=!dr;
    if(dr){if(!drill.q&&!drill.flag)newQuestion();paintDrill(focus)}else if(d)d.innerHTML='';
    if(!on){if(p)p.innerHTML='';return}
    const u=s.items[s.currentIndex],showSum=summary||!!s.finishedAt;
    if(p)p.innerHTML=showSum?summaryHtml(s,state.progress,now()):cardHtml(s,u,speakOn,bfb);
    if(focus)$('#vbp-card')?.focus?.();
  };
  const refresh=()=>{state=store.read();paintNotices();paintDash();paintTopics();paintList();paintPlay()};
  const note=(tone,text)=>{msg={tone,text};paintNotices()};
  const syncControls=()=>{
    for(const k of ['topic','skill','mastery','difficulty']){const s=$('#vbu-f-'+k);if(s)s.value=filters[k]}
    const q=$('#vbu-q');if(q)q.value=filters.q;const f=$('#vbu-f-fav');if(f)f.checked=filters.fav;const w=$('#vbu-f-weak');if(w)w.checked=filters.weak;
  };
  const snap=()=>({sort:sortMode,filters,order,openId,view,summary,y:Math.round(globalThis.scrollY||0),drill:{mode:drill.mode,topic:drill.topic,q:drill.q,res:drill.res,picked:drill.picked,typed:drill.typed,flag:drill.flag}});
  if(deps.keep)deps.keep.live={el,snap};
  let restoreY=null;
  {const v=deps.keep?.take?.()||null;if(v){try{
    if(SORTS.some(x=>x[0]===v.sort))sortMode=v.sort;
    if(v.filters&&typeof v.filters==='object')filters={...defaultFilters(),...v.filters};
    if(Array.isArray(v.order)){const known=new Set(items.map(u=>u.id)),keep=v.order.filter(id=>known.has(id)),seen=new Set(keep);order=[...keep,...items.map(u=>u.id).filter(id=>!seen.has(id))]}
    if(v.openId!=null&&items.some(u=>u.id===v.openId))openId=v.openId;
    if(v.view==='drills'){view='drills';const d=v.drill||{};
      if(DRILL_MODES.some(x=>x.id===d.mode))drill.mode=d.mode;
      if(typeof d.topic==='string')drill.topic=d.topic;
      const q=d.q;if(q&&Array.isArray(q.options)&&Number.isInteger(q.correct)&&q.options[q.correct]){drill.q=q;drill.res=d.res&&typeof d.res==='object'?d.res:null;drill.picked=Number.isInteger(d.picked)?d.picked:null;drill.typed=typeof d.typed==='string'?d.typed:''}
      else if(d.flag==='empty'||d.flag==='exhausted')drill.flag=d.flag}
    summary=!!v.summary;
    if(Number.isFinite(v.y))restoreY=v.y;
  }catch{}}}
  el.innerHTML=upgradesHtml(state,msg);
  set('#vbu-filters',filtersHtml(filters,topics,items.length,items.length,['Speaking','Writing','Both'].filter(k=>items.some(u=>u.skills===k)),sortMode)); // only skills the set really has (no empty option)
  refresh(); // an unfinished (or just-finished) session that was open when the tab was left resumes here
  if(restoreY!=null){syncControls();const y=restoreY;(globalThis.requestAnimationFrame||(f=>setTimeout(f,0)))(()=>globalThis.scrollTo?.(0,y))}
  const save=r=>{if(!r.ok){note('bad',r.message);return false}return true};
  const go=(patch,focus=true)=>{if(!save(store.updateSession(patch)))return;msg=null;summary=false;refresh();if(focus)$('#vbp-card')?.focus?.()};
  const launch=topic=>{
    if(active())return note('bad',topic&&topic!=='All'?'Finish or discard your current session before starting a topic session.':'You already have a saved session.');
    const ids=pickSession(items,state.progress,{topic,size:5,now:now()});
    if(!ids.length)return note('bad','There are no upgrades to practise yet.');
    if(!save(store.startSession(ids,topic==='All'?undefined:topic)))return;
    msg=null;summary=false;refresh();$('#vbp-card')?.focus?.();
  };
  const launchWeak=()=>{
    if(active())return note('bad','Finish or discard your current session before practising weak items.');
    const ids=pickWeak(items,state.progress,state.drills,{size:5,now:now()});
    if(!ids.length)return note('bad','No weak items right now. Review Later and often-missed words will appear here.');
    if(!save(store.startSession(ids,undefined,'weak')))return;
    view='browse';msg=null;summary=false;refresh();$('#vbp-card')?.focus?.();
  };
  // Manual review of any item, any time: a one-card active-recall session (due or not, any status).
  const reviewNow=id=>{
    if(active())return note('bad','Finish or discard your current session before reviewing a single word.');
    if(!save(store.startSession([id])))return;
    view='browse';msg=null;summary=false;refresh();$('#vbp-card')?.focus?.();
  };
  const bridge=async(kind,id)=>{
    const u=items.find(x=>x.id===id),k=kind+':'+id;if(!u||busy.has(k)||bfb.get(k)?.ok)return;
    busy.add(k);
    const r=kind==='mw'?await addToMyWords(u,deps.addWords):logPitfall(u,deps.notebook);
    busy.delete(k);bfb.set(k,r);if(el.isConnected===false)return;paintList();paintPlay();
  };
  const reveal=()=>{const s=live(),u=s?.items[s.currentIndex];if(!u||s.answers[u.id]?.revealed)return;go({answers:{[u.id]:{revealed:true}}})};
  const move=d=>{const s=live();if(!s)return;const i=s.currentIndex+d;if(i<0||i>=s.queueIds.length)return;go({currentIndex:i})};
  const rate=result=>{
    const s=live(),u=s?.items[s.currentIndex];if(!u)return;
    if(s.answers[u.id]?.result)return; // one attempt per card per session
    if(!save(store.rateCard(u.id,{result},undefined,new Date(now()))))return;
    msg=null;state=store.read();const n=live(),i=n.currentIndex;
    if(n.finishedAt){summary=true}
    else{const nx=n.queueIds.findIndex((id,k)=>k>i&&!n.answers[id]?.result);if(nx>=0)store.updateSession({currentIndex:nx});else summary=true}
    refresh();$('#vbp-card')?.focus?.();
  };
  // ---- Step 4B drill actions -------------------------------------------------------------------------------------------------------
  const answer=o=>{
    if(!drill.q||drill.res)return;
    const j=judge(drill.q,o);drill.res=j;drill.picked=o.pick??null;drill.msg=null;
    const r=store.recordDrill({mode:drill.mode,id:drill.q.id,result:j.result,topic:drill.topic});
    if(!r.ok)drill.msg={tone:'bad',text:r.message+' Your answer is shown but was not saved.'};
    state=store.read();paintDrill(true);
  };
  const check=()=>{const t=String($('#vbd-typed')?.value??drill.typed).trim();if(!t){$('#vbd-typed')?.focus?.();return}drill.typed=t;answer({typed:t})};
  const showView=v=>{
    if(v==='drills'){if(live()?.open)store.updateSession({open:false});view='drills';summary=false;return refresh()}
    view='browse';
    if(v==='session'){const s=active();if(!s)return launch('All');const i=firstUnrated(s);return go({open:true,...(s.answers[s.queueIds[s.currentIndex]]?.result&&i!=null?{currentIndex:i}:{})})}
    if(live()?.open)store.updateSession({open:false});summary=false;refresh();
  };
  const onClick=e=>{
    const b=e.target.closest?.('[data-vbu]');if(!b)return;
    const a=b.dataset?.vbu??b.getAttribute?.('data-vbu'),id=b.dataset?.id,topic=b.dataset?.topic;
    if(a==='fresh'){const r=store.recover();msg=r.ok?{tone:'ok',text:'Band Upgrades data was reset. Your words and other progress were not touched.'}:{tone:'bad',text:r.message};summary=false;return refresh()}
    if(a==='say')return say(b.dataset.t,b);
    if(a==='view')return showView(b.dataset.view);
    if(a==='drill-mode'){if(b.dataset.mode===drill.mode&&drill.q)return;drill.mode=b.dataset.mode;newQuestion();return paintDrill(true)}
    if(a==='drill-pick')return answer({pick:Number(b.dataset.i)});
    if(a==='drill-check')return check();
    if(a==='drill-show')return answer({pick:null});
    if(a==='drill-next'){if(!drill.res)return;newQuestion(drill.q?.id);return paintDrill(true)}
    if(a==='drill-reset'){const r=store.resetDrill();if(!r.ok){drill.msg={tone:'bad',text:r.message};return paintDrill()}state=store.read();newQuestion();drill.msg={tone:'ok',text:'Drill reset. Your all-time practice history is kept.'};return paintDrill(true)}
    if(a==='start')return launch('All');
    if(a==='continue'){const s=active();if(!s)return;const i=firstUnrated(s);return go({open:true,...(s.answers[s.queueIds[s.currentIndex]]?.result&&i!=null?{currentIndex:i}:{})})}
    if(a==='discard'){const r=store.clearSession();if(!r.ok)return note('bad',r.message);summary=false;msg=null;return refresh()}
    if(a==='topic-practice')return launch(topic);
    if(a==='practice-weak')return launchWeak();
    if(a==='add-mywords')return bridge('mw',id);
    if(a==='log-pitfall')return bridge('nb',id);
    if(a==='quick-later'||a==='quick-got'){
      const r=store.rateQuick(id,a==='quick-got'?'got':'review',undefined,new Date(now()));
      if(!r.ok)return note('bad',r.message);
      if(r.already)return note('ok','Already rated today. Use Review now in the card for another attempt.');
      msg=null;return refresh();
    }
    if(a==='review-now')return reviewNow(id);
    if(a==='topic-filter'){filters={...filters,topic:topic==='All'||filters.topic===topic?'All':topic};syncControls();paintTopics();paintList();return}
    if(a==='shuffle'){order=shuffleIds(items,rng);return paintList()}
    if(a==='clear'){filters=defaultFilters();syncControls();paintTopics();return paintList()}
    if(a==='row')return toggleRow(id);
    if(a==='collapse'){ // Minimise (end of an open card): close it, scroll back to its place in the list and give it a short glow so it is easy to find; the next word sits right below.
      if(openId===id)return toggleRow(id,()=>showClosed(id));
      return showClosed(id);
    }
    if(a==='fav'){const r=store.setProgress(id,{bookmarked:!state.progress[id]?.bookmarked});if(!r.ok)note('bad',r.message);else msg=null;return refresh()}
    if(a==='status'){
      const s=b.dataset.s,r=store.setProgress(id,{status:s});
      if(!r.ok)return note('bad',r.message);
      msg=null;return refresh();
    }
    if(a==='play-reveal')return reveal();
    if(a==='play-prev')return move(-1);
    if(a==='play-next')return move(1);
    if(a==='play-finish'){summary=true;return paintPlay(true)}
    if(a==='play-got')return rate('got');
    if(a==='play-later')return rate('review');
    if(a==='play-back'){summary=false;return go({open:false},false)}
    if(a==='play-unrated'){const s=live(),i=s?firstUnrated(s):null;return go(i==null?{open:true}:{currentIndex:i})}
    if(a==='play-again'){const t=live()?.topic||'All';return launch(t)} // a finished session is replaced by startSession; nothing is cleared first
  };
  const onField=e=>{
    const t=e.target;
    if(t?.dataset?.vbuD==='typed'){drill.typed=t.value;return}
    if(t?.dataset?.vbuD==='topic'){if(e.type!=='change'||t.value===drill.topic)return;drill.topic=t.value;newQuestion();return paintDrill(true)}
    if(t?.dataset?.vbuAns!==undefined){const s=live(),u=s?.items[s.currentIndex];if(u)save(store.updateSession({answers:{[u.id]:{text:t.value}}}));return} // typed practice is saved as you type; no repaint, so the cursor stays put
    const k=t?.dataset?.vbuF;if(!k)return;
    if(k==='sort'){sortMode=SORTS.some(x=>x[0]===t.value)?t.value:'random';set('#vbu-filters',filtersHtml(filters,topics,items.length,items.length,['Speaking','Writing','Both'].filter(x=>items.some(u=>u.skills===x)),sortMode));$('#vbu-f-sort')?.focus?.();return paintList()}
    filters={...filters,[k]:k==='fav'||k==='weak'?!!t.checked:t.value};
    if(k==='topic')paintTopics();
    paintList();
  };
  el.addEventListener('click',onClick);el.addEventListener('input',onField);el.addEventListener('change',onField);
  el.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target?.dataset?.vbuD==='typed'){e.preventDefault();check()}}); // Enter in the typed box = Check
  // Keyboard: Space/Enter shows the upgrade, Left/Right move between cards. Ignored while typing or on a focused control, and removed once the tab is left.
  if(doc?.addEventListener){
    const onKey=e=>{
      if(el.isConnected===false){doc.removeEventListener('keydown',onKey);return}
      if(view==='drills'){ // 1-4 answer, N / Right arrow = Next Question; ignored while typing in a field
        if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable]'))return;
        if(/^[1-4]$/.test(e.key)&&drill.q&&!drill.res&&Number(e.key)<=drill.q.options.length){e.preventDefault();answer({pick:Number(e.key)-1})}
        else if((e.key==='n'||e.key==='N'||e.key==='ArrowRight')&&drill.res&&!e.target?.closest?.('button,a')){e.preventDefault();newQuestion(drill.q?.id);paintDrill(true)}
        return;
      }
      if(!playing()||summary||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.target?.closest?.('input,textarea,select,button,a,[contenteditable]'))return;
      if(e.key===' '||e.key==='Enter'){e.preventDefault();reveal()}
      else if(e.key==='ArrowRight'){e.preventDefault();move(1)}
      else if(e.key==='ArrowLeft'){e.preventDefault();move(-1)}
    };
    doc.addEventListener('keydown',onKey);
  }
}
