// Progress & Analytics page (#analytics), Step 1A. READ-ONLY: it reads saved data and draws it; it never writes to IndexedDB or localStorage.
// Reads: IndexedDB profile, attempts, sessions, vocab, kv (bands, grammar:progress, tips:progress, planner:tasks) and localStorage
// ielts_error_notebook_v1, ielts_personal_library_v1, pron:practiced. All figures come from js/analytics-core.js.
import * as DB from './db.js';
import {buildAnalytics} from './analytics-core.js';
import {buildTrends} from './analytics-trends.js';
import {bandChart,practiceChart,bar,shortDay} from './analytics-charts.js';
import {RANGES,rangeKey} from './analytics-range.js';
import {buildModules,STATUS_LABEL} from './analytics-modules.js';
import {buildFocus,summaryText} from './analytics-focus.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls=k=>{const s=localStorage.getItem(k);return s==null||s===''?undefined:JSON.parse(s)}; // a damaged value throws: reported as unavailable, never as 0
const JOBS=[['profile',()=>DB.get('profile','me')],['bands',()=>DB.get('kv','bands')],['attempts',()=>DB.all('attempts')],['sessions',()=>DB.all('sessions')],['vocab',()=>DB.all('vocab')],
  ['grammar',()=>DB.get('kv','grammar:progress')],['tips',()=>DB.get('kv','tips:progress')],['tasks',()=>DB.get('kv','planner:tasks')],
  ['settings',()=>DB.get('kv','planner:settings')],['weekly',()=>DB.get('kv','planner:weekly')],['hist',()=>DB.get('kv','planner:history')],
  ['notebook',()=>ls('ielts_error_notebook_v1')],['library',()=>ls('ielts_personal_library_v1')],['pron',()=>ls('pron:practiced')]];

// One unreadable source never stops the others.
export async function readRaw(){
  const res=await Promise.allSettled(JOBS.map(async([,f])=>f())),input={errors:[]};
  res.forEach((r,i)=>{const k=JOBS[i][0];if(r.status==='fulfilled')input[k]=r.value;else input.errors.push({source:k,message:String(r.reason?.message||r.reason)})});
  return input;
}
export const compute=(raw,now,range,sections=null)=>{const A=buildAnalytics(raw,now,{range});return {A,T:buildTrends(raw,now,range),M:buildModules(raw,now,range,A,sections)}};
export async function loadAnalytics(now=Date.now(),range='all'){return compute(await readRaw(),now,range).A}
let RANGE='all'; // the chosen period lives in memory only; nothing is saved

const when=iso=>new Date(iso).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
const dayLabel=k=>new Date(k+'T00:00:00').toLocaleDateString('en-GB',{dateStyle:'medium'});
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const SKILL={listening:'Listening',reading:'Reading',writing:'Writing',speaking:'Speaking'};

const cap=x=>String(x||'').charAt(0).toUpperCase()+String(x||'').slice(1);
const sign=n=>n>0?'+':n<0?'−':'';
const cmpLine=(c,unit,label)=>c?`<p class="an-cmp">${c.delta===0?'No change':c.delta>0?'Up '+Math.abs(c.delta)+unit:'Down '+Math.abs(c.delta)+unit} vs ${esc(label)}</p>`:'';

function kpis(A,T){
  const K=A.kpis,UN='Could not be read. Your saved data is not affected.',P=A.period,cm=T.compare;
  const tag=t=>`<span class="an-tag">${t}</span>`;
  const card=(label,bn,v,sub,state,t,extra='')=>`<article class="an-k${state==='unavailable'?' un':state==='empty'?' em':''}"><h2>${label} ${tag(t)}</h2><p class="an-bn" lang="bn">${bn}</p><p class="an-v">${v}</p><p class="an-s">${sub}</p>${extra}</article>`;
  const b=K.band,t=K.target,c=K.completed,a=K.accuracy,h=K.hours,s=K.streak,per=P.label,none='None in this period.';
  return [
    card('Estimated Overall Band','আনুমানিক ওভারঅল ব্যান্ড',b.status==='ok'?b.value.toFixed(1):b.status==='unavailable'?'Unavailable':'—',
      b.status==='ok'?(b.source==='tests'?'Average of your latest test band in each skill':'From your Band Score Engine estimates (all four skills)')
      :b.status==='unavailable'?UN:'Needs a band for all four skills'+(b.missing.length?': '+b.missing.map(m=>cap(m)).join(', ')+' missing':'')+'.',b.status,'Current'),
    card('Target Band','লক্ষ্য ব্যান্ড',t.status==='ok'?t.value.toFixed(1):t.status==='unavailable'?'Unavailable':'Not set',
      t.status==='ok'?(t.source==='app-default'?'App default, not chosen by you. <a href="#profile">Set yours</a>':'From your profile'):t.status==='unavailable'?UN:'<a href="#profile">Set a target in My Profile</a>',t.status,'Current'),
    card('Completed Tests','সম্পন্ন টেস্ট',c.status==='unavailable'?'Unavailable':String(c.value),
      c.status==='ok'?`${c.full} full · ${c.practice} practice`:c.status==='unavailable'?UN:c.outside?none:'No scored tests recorded yet. <a href="#reading">Start Reading practice</a>',c.status,per,cmpLine(cm?.tests,'',cm?.label)),
    card('Overall Accuracy','সামগ্রিক নির্ভুলতা',a.status==='ok'?a.value+'%':a.status==='unavailable'?'Unavailable':'—',
      a.status==='ok'?`${a.correct} of ${a.total} marks over ${plural(a.attempts,'scored attempt')}`:a.status==='unavailable'?UN:a.outside?none:'Appears after your first scored attempt.',a.status,per,cmpLine(cm?.accuracy,' pts',cm?.label)),
    card('Recorded Study Hours','নথিভুক্ত পড়ার সময়',h.status==='unavailable'?'Unavailable':h.value+' h',
      h.status==='ok'?`${plural(h.sessions,'session')} on ${plural(h.days,'day')}`:h.status==='unavailable'?UN:h.outside?none:'No study sessions logged yet. Log one on the <a href="#dashboard">Dashboard</a>.',h.status,per,cmpLine(cm?.hours,' h',cm?.label)),
    card('Study Streak','টানা অধ্যয়নের দিন',s.status==='unavailable'?'Unavailable':plural(s.value,'day'),
      s.status==='ok'?`Longest ${plural(s.longest,'day')} · last studied ${esc(dayLabel(s.lastDay))}`:s.status==='unavailable'?UN:'Starts with your first logged session.',s.status,'Current')
  ].join('');
}

const fmtDay=d=>d?esc(dayLabel(d)):'Unknown date';
const table=(head,rows,note)=>rows.length?`<div class="an-scroll"><table class="an-tbl"><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>${note||''}`:'';
const latestRows=(pts,n=8)=>[...pts].sort((a,b)=>(b.t??0)-(a.t??0)).slice(0,n);
const more=(n,k=8)=>n>k?`<p class="mute an-fn">Showing the latest ${k} of ${n}. The chart shows all of them.</p>`:'';

function progressLine(label,p,ch,target){
  if(!p)return '';
  const st=target.value===null?'no target set':p.meetsTarget?'meets your target':`${p.gap.toFixed(1)} below your target of ${target.value.toFixed(1)}`;
  const c=ch?` · ${ch.delta===0?'unchanged':(ch.delta>0?'up ':'down ')+Math.abs(ch.delta).toFixed(1)} vs previous period (${ch.from.toFixed(1)} → ${ch.to.toFixed(1)})`:'';
  return `<li><strong>${label}:</strong> ${p.band.toFixed(1)} on ${fmtDay(p.day)}, ${st}${c}</li>`;
}

function historyPanel(A,T){
  const H=T.history,win=T.period,hasAny=A.sources.attempts.tests>0||A.sources.bands.savedEstimates>0;
  const win2=win.start?{start:win.start,end:win.end}:null;
  const head=`<h2 id="an-h-band">Band History &amp; Target Progress</h2><p class="an-bn" lang="bn">ব্যান্ড ইতিহাস ও লক্ষ্যের অগ্রগতি</p>`;
  if(!H.available)return `<section class="card an-panel" aria-labelledby="an-h-band">${head}<p class="an-off">Unavailable: test history could not be read. Your saved data is not affected.</p></section>`;
  const tgt=H.target.value===null?'No target set':`Target ${H.target.value.toFixed(1)}${H.target.source==='app-default'?' (app default, not chosen by you)':''}`;
  const kinds=`<ul class="an-kinds">
    <li><strong>Official scores</strong><span>Not tracked yet: the app has nowhere to save official results.</span></li>
    <li><strong>Full mock bands</strong><span>${H.mocks.count?plural(H.mocks.count,'band'):'None yet'}</span></li>
    <li><strong>Single-skill practice</strong><span>${H.practice.count?plural(H.practice.count,'scored attempt'):'None yet'}${H.skillBands.count?` · ${plural(H.skillBands.count,'skill band')}`:''}</span></li>
    <li><strong>Band Score Engine estimates</strong><span>${H.engine.available?(H.engine.count?plural(H.engine.count,'estimate')+' (your own, not test results)':'None yet'):'Unavailable'}</span></li></ul>
    <p class="an-s">${esc(tgt)}. A single skill never produces an overall band, and a raw score is never converted into a band here.</p>`;
  const bandPts=[...H.mocks.points,...H.engine.points];
  const none=!bandPts.length&&!H.practice.count&&!H.skillBands.count;
  if(none)return `<section class="card an-panel" aria-labelledby="an-h-band">${head}${kinds}<div class="an-emptybox"><p><strong>${hasAny?'No scored tests in this period.':'No scored tests yet.'}</strong>${hasAny?' Choose All Time to see earlier results.':' Your history appears here after your first scored attempt.'}</p><p><a href="#reading">Reading Practice</a> · <a href="#mocks">Mock Examinations</a></p></div></section>`;
  const t=H.target.value;
  const chart=bandPts.length?`<h3>Overall band over time</h3><p class="an-key"><span class="k1"></span>Full mock band <span class="k2"></span>Band Score Engine estimate <span class="k3"></span>Target</p>${bandChart({mock:H.mocks.points,engine:H.engine.points,target:t,win:win2})}`
    :`<p class="an-s">No overall band in this period: a full mock band or four-skill Band Score Engine estimate is needed. Single-skill results are shown separately below.</p>`;
  const prog=[progressLine('Latest full mock band',H.mocks.latest,H.mocks.change,H.target),progressLine('Latest Band Score Engine estimate',H.engine.latest,H.engine.change,H.target)].filter(Boolean);
  const tabs=[
    table(['Date','Full mock band'],latestRows(H.mocks.points).map(p=>`<tr><td>${fmtDay(p.day)}</td><td>${p.band.toFixed(1)}</td></tr>`),more(H.mocks.count)),
    table(['Date','Engine estimate'],latestRows(H.engine.points).map(p=>`<tr><td>${fmtDay(p.day)}</td><td>${p.band.toFixed(1)}</td></tr>`),more(H.engine.count||0)+(H.engine.undated?`<p class="mute an-fn">${plural(H.engine.undated,'older estimate')} without a readable date ${H.engine.undated===1?'is':'are'} not charted.</p>`:''))
  ].join('');
  const sk=H.skillBands.count?`<h3>Single-skill bands</h3>${table(['Date','Skill','Band'],latestRows(H.skillBands.points).map(p=>`<tr><td>${fmtDay(p.day)}</td><td>${cap(p.module)}</td><td>${p.band.toFixed(1)}</td></tr>`),more(H.skillBands.count))}`:'';
  const pr=H.practice.count?`<h3>Single-skill practice accuracy</h3><p class="an-key"><span class="k1"></span>Practice attempt <span class="k4"></span>Full test</p>${practiceChart({points:H.practice.points,win:win2})}
    ${table(['Date','Skill','Type','Score','Accuracy'],latestRows(H.practice.points).map(p=>`<tr><td>${fmtDay(p.day)}</td><td>${cap(p.module)||'—'}</td><td>${p.full?'Full test':'Practice'}</td><td>${p.score}/${p.total}</td><td>${p.pct}%</td></tr>`),more(H.practice.count))}`:'';
  return `<section class="card an-panel" aria-labelledby="an-h-band">${head}${kinds}${chart}${prog.length?`<ul class="an-prog">${prog.join('')}</ul>`:''}${tabs}${sk}${pr}</section>`;
}

const accCell=r=>r.accuracy===null||r.accuracy===undefined?'—':`${bar(r.accuracy)} ${r.accuracy}%`;
function extremeNote(x,what){
  if(x.strongest)return `<p class="an-ex"><strong>Strongest ${what}:</strong> ${esc(x.strongest.areas.map(cap).join(', '))} (${x.strongest.accuracy}%) · <strong>Weakest:</strong> ${esc(x.weakest.areas.map(cap).join(', '))} (${x.weakest.accuracy}%)</p>`;
  return `<p class="an-s">${x.allEqual?'All qualifying areas have the same accuracy, so there is no strongest or weakest yet.':`Strongest and weakest need at least ${T_MIN} questions in two or more ${what}s.`}</p>`;
}
const T_MIN=5;
function breakdownPanel(A,T){
  const B=T.breakdown,N=T.notebook,head=`<h2 id="an-h-acc">Accuracy &amp; Mistake Breakdown</h2><p class="an-bn" lang="bn">নির্ভুলতা ও ভুলের বিশ্লেষণ</p>`;
  let main;
  if(!B.available)main=`<p class="an-off">Unavailable: test results could not be read. Your saved data is not affected.</p>`;
  else if(!B.skills.some(s=>s.hasData))main=`<div class="an-emptybox"><p><strong>${A.sources.attempts.scored>0?'No scored tests in this period.':'No scored tests yet.'}</strong>${A.sources.attempts.scored>0?' Choose All Time to see earlier results.':' Accuracy by skill and question type appears after your first scored attempt.'}</p><p><a href="#reading">Reading Practice</a> · <a href="#mocks">Mock Examinations</a></p></div>`;
  else{
    const n=v=>v===null?'—':v;
    const skRows=B.skills.map(s=>s.hasData?`<tr><th scope="row">${cap(s.skill)}</th><td>${s.correct}</td><td>${n(s.incorrect)}</td><td>${n(s.unanswered)}</td><td>${s.questions}</td><td class="an-acc">${accCell(s)}</td></tr>`
      :`<tr class="an-nodata"><th scope="row">${cap(s.skill)}</th><td colspan="5">No scored tests yet</td></tr>`);
    const ty=B.types.length?`<h3>By question type</h3>${table(['Question type','Correct','Not correct','Total','Accuracy'],B.types.map(t=>`<tr><th scope="row">${esc(t.name)}</th><td>${t.correct}</td><td>${t.notCorrect}</td><td>${t.total}</td><td class="an-acc">${accCell(t)}</td></tr>`),
      '<p class="mute an-fn">“Not correct” includes unanswered questions: the per-type split is not saved.</p>')+extremeNote(B.typeExtremes,'question type')}`:'';
    const marks=B.skills.some(s=>s.markBased)?'<p class="mute an-fn">Where question detail was not saved, marks are counted instead of questions.</p>':'';
    main=`<h3>By skill</h3><div class="an-scroll"><table class="an-tbl"><thead><tr><th scope="col">Skill</th><th scope="col">Correct</th><th scope="col">Incorrect</th><th scope="col">Unanswered</th><th scope="col">Total</th><th scope="col">Accuracy</th></tr></thead><tbody>${skRows.join('')}</tbody></table></div>
      <p class="mute an-fn">Counted per question, so a question worth several marks can make this differ slightly from the Overall Accuracy card. “—” means it was not saved.</p>${marks}${extremeNote(B.skillExtremes,'skill')}${ty}`;
  }
  let nb;
  if(!N.available)nb=`<h3>Error &amp; Revision Notebook</h3><p class="an-off">Unavailable: the notebook could not be read. Your saved data is not affected.</p>`;
  else nb=`<h3>Error &amp; Revision Notebook</h3>${N.added||N.reviewed?`<ul class="an-kinds"><li><strong>Mistakes added</strong><span>${N.added}</span></li><li><strong>Needs review</strong><span>${N.needsReview}</span></li><li><strong>Mastered</strong><span>${N.mastered}${N.masteredPct!==null?` (${N.masteredPct}%)`:''}</span></li><li><strong>Reviewed in this period</strong><span>${N.reviewed}</span></li></ul>
    ${N.bySkill.length?`<p class="an-s">By skill: ${N.bySkill.map(x=>`${esc(cap(x.skill))} ${x.count}`).join(' · ')}</p>`:''}${N.undated?`<p class="mute an-fn">${plural(N.undated,'entry').replace('entrys','entries')} without a readable date ${N.undated===1?'counts':'count'} in All Time only.</p>`:''}`
    :`<p class="an-s">${A.sources.notebook.total?'No notebook activity in this period.':'No notebook entries yet.'} <a href="#notebook">Open the notebook</a></p>`}`;
  return `<section class="card an-panel" aria-labelledby="an-h-acc">${head}${main}${nb}</section>`;
}

/* ---------- Step 2A: study time, module snapshots, data transparency ---------- */
const mins=n=>n>=60?`${Math.round(n/6)/10} h`:`${n} min`;
function studyPanel(S){
  const head=`<h2 id="an-h-study">Study Time &amp; Planner Consistency</h2><p class="an-bn" lang="bn">অধ্যয়নের সময় ও পরিকল্পনার ধারাবাহিকতা</p>
    <p class="mute an-fn">Only time you logged counts: Study Planner Focus Timer runs that finished and sessions you logged on the <a href="#dashboard">Dashboard</a>. Page visits, running timers and checked tasks add nothing.</p>`;
  const T=S.totals;
  if(T.status==='unavailable')return `<section class="card an-panel" aria-labelledby="an-h-study">${head}<p class="an-off">Unavailable: logged study sessions could not be read. Your saved data is not affected.</p></section>`;
  const tag=`<span class="an-tag">${esc(S.period.label)}</span>`;
  const tot=T.status==='ok'?`<ul class="an-kinds"><li><strong>Logged time ${tag}</strong><span>${mins(T.minutes)}</span></li><li><strong>Sessions ${tag}</strong><span>${plural(T.sessions,'session')} on ${plural(T.studyDays,'day')}</span></li>
      <li><strong>Average per study day</strong><span>${T.avgPerStudyDay} min</span></li><li><strong>Focus Timer</strong><span>${plural(T.timerRuns,'run')}, ${mins(T.timerMinutes)}</span></li><li><strong>Logged by hand</strong><span>${plural(T.manualSessions,'session')}, ${mins(T.manualMinutes)}</span></li></ul>
      ${table(['Focus area','Time','Sessions'],T.byFocus.map(f=>`<tr><th scope="row">${esc(f.label)}</th><td>${bar(Math.round(f.minutes/T.minutes*100))} ${mins(f.minutes)}</td><td>${f.sessions}</td></tr>`))}`
    :`<div class="an-emptybox"><p><strong>${T.outside?'No study time logged in this period.':'No study time logged yet.'}</strong>${T.outside?' Choose All Time to see earlier sessions.':' Start a Focus Timer in the <a href="#planner">Study Planner</a> or log a session on the <a href="#dashboard">Dashboard</a>.'}</p></div>`;
  const g=S.goal,st=S.strip;
  const goalLine=g.value?`Daily goal <strong>${g.value} min</strong> (${g.source==='planner'?'set in the Study Planner':'from your profile'})${st.goalDays?` · reached on <strong>${st.goalDays.reached} of ${st.goalDays.of}</strong> active days in the last 7`:''}.`
    :`No daily goal set. <a href="#planner">Set one in the Study Planner</a> to see goal indicators.`;
  const cols=st.days.map(d=>{
    const h=st.scale>0?Math.round(d.minutes/st.scale*100):0;
    const ind=!d.active?'Rest day':g.value?(d.goalReached?'Goal met':'Below goal'):'No goal';
    return `<li class="an-day${d.isToday?' today':''}${d.goalReached?' met':''}${!d.active?' rest':''}"><span class="an-dv">${d.minutes?mins(d.minutes):'0'}</span>
      <span class="an-dbar" aria-hidden="true"${g.value&&st.scale>0?` style="--g:${Math.round(g.value/st.scale*100)}%"`:''}><i style="height:${h}%"></i></span>
      <span class="an-dl">${esc(d.label)}${d.isToday?' (today)':''}</span><span class="an-di">${ind}</span><span class="an-dt">${d.tasks&&d.tasks.total?`Tasks ${d.tasks.done}/${d.tasks.total}`:'Tasks not tracked'}</span></li>`}).join('');
  const strip=`<h3>Last 7 days ${'<span class="an-tag">fixed window</span>'}</h3>${st.available?`<ol class="an-strip" aria-label="Minutes logged per day">${cols}</ol><p class="an-s">${goalLine} Studied on <strong>${st.studyDays} of 7</strong> days.</p>`:'<p class="an-off">Unavailable.</p>'}`;
  const TD=S.tasksToday,tk=!TD.available?'<p class="an-off">Unavailable: planner tasks could not be read.</p>'
    :`<p class="an-s">${TD.total?`Today's plan: <strong>${TD.completed} completed</strong>, <strong>${TD.pending} pending</strong> of ${TD.total}. The checklist starts unchecked each day.`:'No tasks planned for today. <a href="#planner">Open the Study Planner</a>'}</p>
      <p class="an-s">${st.tasks?`Saved plans in the last 7 days: <strong>${st.tasks.done} of ${st.tasks.total}</strong> tasks done across ${plural(st.tasks.days,'day')}.`:'Earlier task completion: Not tracked (no saved daily plans in the last 7 days).'}</p>`;
  const W=S.weekly,wk=!W.available?'<p class="an-off">Unavailable.</p>':W.hasTargets
    ?table(['Weekly target','Progress','Done'],W.items.map(i=>`<tr><th scope="row">${esc(i.label)}</th><td>${bar(i.pct)} ${i.pct}%</td><td>${i.done} of ${i.target} ${i.unit}${i.reached?' · target reached':''}</td></tr>`),'<p class="mute an-fn">The current week, Monday to Sunday.</p>')
    :'<p class="an-s">No weekly targets set. <a href="#planner">Set them in the Study Planner</a>.</p>';
  return `<section class="card an-panel" aria-labelledby="an-h-study">${head}${tot}${strip}<h3>Planner tasks</h3>${tk}<h3>Weekly targets <span class="an-tag">this week</span></h3>${wk}</section>`;
}

function snapshotGrid(cards){
  const val=f=>f.state==='unavailable'?'<span class="an-off">Unavailable</span>':f.state==='untracked'?'<span class="an-off">Not tracked</span>':`${f.value}${f.of!==undefined?` <small>of ${f.of}</small>`:''}`;
  return `<section aria-labelledby="an-h-mod" class="an-panel"><h2 id="an-h-mod">Module Progress Snapshot</h2><p class="an-bn" lang="bn">মডিউল অগ্রগতির সারসংক্ষেপ</p>
    <p class="mute an-fn">All time, from what each module has saved. “Not tracked” means the module does not record it.</p>
    <div class="an-mgrid">${cards.map(c=>`<article class="an-mc"><h3><a href="${c.route}">${esc(c.label)}</a></h3><p class="an-bn" lang="bn">${c.bn}</p>
      <dl>${c.fields.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${val(f)}</dd></div>`).join('')}</dl>${c.foot?`<p class="an-fn mute">${esc(c.foot)}</p>`:''}<a class="an-go" href="${c.route}">Open ${esc(c.label)}</a></article>`).join('')}</div></section>`;
}

function transparency(X){
  const order=['connected','awaiting','soon','unrecognised'],C=X.counts;
  const seg=order.filter(k=>C[k]).map(k=>`<i class="tp-${k}" style="flex:${C[k]}"></i>`).join('');
  const sum=order.map(k=>`${C[k]} ${STATUS_LABEL[k].toLowerCase()}`).join(', ');
  return `<section class="card an-panel" aria-labelledby="an-h-tr"><h2 id="an-h-tr">Data Transparency</h2><p class="an-bn" lang="bn">ডেটার স্বচ্ছতা</p>
    <p class="mute an-fn">Which modules feed these analytics. “Unrecognised” data is left untouched and never counted.</p>
    <div class="an-tbar" role="img" aria-label="${esc(X.total+' modules: '+sum)}">${seg}</div>
    <ul class="an-legend">${order.map(k=>`<li><i class="tp-${k}"></i>${STATUS_LABEL[k]} <strong>${C[k]}</strong></li>`).join('')}</ul>
    <ul class="an-mods">${X.modules.map(m=>`<li><a href="${m.route}">${esc(m.label)}</a><span class="st-${m.status}">${STATUS_LABEL[m.status]}</span>${m.detail?`<em>${esc(m.detail)}</em>`:''}</li>`).join('')}</ul></section>`;
}

/* ---------- Step 2B: Focus Next, Copy Summary, Print ---------- */
function focusCard(F){
  const head=`<h2 id="an-h-focus">Focus Next</h2><p class="an-bn" lang="bn">পরবর্তী ফোকাস</p>`;
  const note=`<p class="mute an-fn">Picked by fixed rules from your saved data, in this order: overdue vocabulary reviews, today's unfinished planner tasks, notebook mistakes needing review, then your weakest recorded question type or skill. No AI, no network.</p>`;
  if(F.status==='unavailable')return `<section class="card an-panel an-focus" aria-labelledby="an-h-focus">${head}<p class="an-off">Unavailable: the saved data behind these priorities could not be read. Your saved data is not affected.</p></section>`;
  if(F.status==='empty')return `<section class="card an-panel an-focus" aria-labelledby="an-h-focus">${head}<div class="an-emptybox"><p><strong>Nothing urgent right now.</strong> No overdue vocabulary reviews, unfinished tasks for today, notebook mistakes to revise or weak areas recorded yet.</p><p class="an-s">Keep logging study and practice and priorities will appear here. <a href="#reading">Reading Practice</a> · <a href="#vocabulary">Vocabulary Bank</a></p></div>${note}</section>`;
  return `<section class="card an-panel an-focus" aria-labelledby="an-h-focus">${head}<ol class="an-fl">${F.items.map(i=>`<li><span class="an-rk" aria-hidden="true">${i.rank}</span><div class="an-ft"><strong>${esc(i.title)}</strong><span>${esc(i.detail)}</span></div><a class="an-btn" href="${i.route}">${esc(i.cta)}</a></li>`).join('')}</ol>${note}</section>`;
}
// Copy to the clipboard (or select-and-copy fallback). Never touches storage.
async function copyText(text){
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);return true}}catch{}
  try{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0';document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();return !!ok}catch{return false}
}

function sources(A){
  const S=A.sources,none='None yet',off='Unavailable';
  const row=(label,route,ok,text)=>`<tr><th scope="row"><a href="${route}">${label}</a></th><td class="${ok?'':'an-off'}">${ok?esc(text):off}</td></tr>`;
  return [
    row('Tests & attempts','#history',S.attempts.available,S.attempts.scored?plural(S.attempts.scored,'scored attempt'):none),
    row('Study sessions','#planner',S.sessions.available,S.sessions.count?`${plural(S.sessions.count,'session')}, ${Math.round(S.sessions.minutes/6)/10} h`:none),
    row('Band Score Engine','#bands',S.bands.available,S.bands.savedEstimates?plural(S.bands.savedEstimates,'saved estimate'):none),
    row('Vocabulary Bank','#vocabulary',S.vocab.available,S.vocab.total?`${plural(S.vocab.total,'word')}, ${S.vocab.mastered} mastered`:none),
    row('Error & Revision Notebook','#notebook',S.notebook.available,S.notebook.total?`${plural(S.notebook.total,'entry').replace('entrys','entries')}, ${S.notebook.mastered} mastered`:none),
    row('Personal Library','#library',S.library.available,S.library.materials||S.library.packages?`${plural(S.library.materials,'material')}, ${plural(S.library.packages,'package')}`:none),
    row('Grammar Academy','#grammar',S.grammar.available,S.grammar.done?plural(S.grammar.done,'lesson')+' completed':none),
    row('Pronunciation Academy','#pronunciation',S.pron.available,S.pron.practiced?plural(S.pron.practiced,'sound')+' practised':none),
    row('Tips & Tricks','#tips',S.tips.available,S.tips.tried?plural(S.tips.tried,'tip')+' tried':none),
    row('Study Planner','#planner',S.tasks.available,S.tasks.total?plural(S.tasks.total,'task')+' saved':none)
  ].join('');
}

function body(A,T,M,F){
  const empty=A.hasData?'':`<div class="card an-empty"><h2>No progress recorded yet</h2><p>Your figures appear here as you study. Nothing is estimated in advance.</p><p><a href="#reading">Reading practice</a> · <a href="#bands">Band Score Engine</a> · <a href="#dashboard">Log a study session</a></p></div>`;
  const warn=A.errors.length?`<div class="notice" role="status"><strong>Some data could not be read:</strong> ${esc([...new Set(A.errors.map(e=>e.source))].join(', '))}. Those figures show “Unavailable”, not zero. Your saved data is not changed.</div>`:'';
  const hint=A.period.days&&!T.compareAvailable?`<p class="mute an-fn">Comparisons with the previous ${A.period.days} days appear once both periods have enough data.</p>`:'';
  return `${warn}${empty}<div class="an-kpis">${kpis(A,T)}</div>${hint}${focusCard(F)}${studyPanel(M.study)}${historyPanel(A,T)}${breakdownPanel(A,T)}${snapshotGrid(M.snapshots)}${transparency(M.transparency)}<div class="card an-src"><h2>Data sources</h2><p class="mute">What each module has saved, all time. “None yet” means the module was read and is empty.</p><table><tbody>${sources(A)}</tbody></table></div>`;
}
const periodText=P=>P.start?`${P.label}: ${dayLabel(P.start)} to ${dayLabel(P.end)}`:'All Time: every saved result';

export async function analyticsPage(el,sections=null){
  let raw=null,seq=0,last=null;RANGE=rangeKey(RANGE);
  el.innerHTML=`<section class="an"><div class="an-head"><div><h1>Progress &amp; Analytics</h1><p class="an-bn" lang="bn">অগ্রগতি ও বিশ্লেষণ</p></div>
    <div class="an-meta"><span id="an-upd" role="status" aria-live="polite"></span><button type="button" id="an-ref" class="an-btn">Refresh</button><button type="button" id="an-copy" class="an-btn">Copy summary</button><button type="button" id="an-print" class="an-btn">Print / Save report</button><span id="an-cp" class="an-s" role="status" aria-live="polite"></span></div></div><div id="an-copybox"></div>
    <p class="an-printonly" id="an-pr"></p><p class="mute an-note">A read-only summary of what you have saved in the other modules. Nothing here is edited, estimated or filled in for you.</p>
    <div class="an-filter"><div class="an-seg" role="group" aria-label="Time period">${RANGES.map(r=>`<button type="button" data-r="${r.key}" aria-pressed="${r.key===RANGE}">${r.label}</button>`).join('')}</div><span id="an-per" class="an-s" aria-live="polite"></span></div>
    <div id="an-body" aria-busy="true"></div></section>`;
  // Recalculates from the records already read (no storage access, nothing written).
  const paint=()=>{
    if(!raw||!el.isConnected)return;
    const {A,T,M}=compute(raw,Date.now(),RANGE,sections),F=buildFocus(A,T,M),b=el.querySelector('#an-body');
    last={A,T,M,F};b.innerHTML=body(A,T,M,F);b.removeAttribute('aria-busy');
    el.querySelectorAll('.an-seg button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.r===RANGE)));
    el.querySelector('#an-per').textContent='Showing '+periodText(A.period);
    el.querySelector('#an-pr').textContent='IELTS Companion · Progress & Analytics report · '+periodText(A.period)+' · generated '+when(A.generatedAt);
    el.querySelector('#an-upd').textContent='Last updated '+when(A.generatedAt)+(A.latestActivity?' · latest activity '+when(A.latestActivity).split(',')[0]:'');
  };
  const run=async()=>{
    const my=++seq;let r;
    try{r=await readRaw()}catch(e){if(my===seq&&el.isConnected)el.querySelector('#an-body').innerHTML=`<div class="notice"><strong>Analytics could not be loaded.</strong> ${esc(e.message)} Your saved data is not affected.</div>`;return}
    if(my!==seq||!el.isConnected)return; // a newer refresh or another page took over
    raw=r;
    try{paint()}catch(e){el.querySelector('#an-body').innerHTML=`<div class="notice"><strong>Analytics could not be drawn.</strong> ${esc(e.message)} Your saved data is not affected.</div>`}
  };
  const live=()=>{if(!el.isConnected){for(const [t,f] of L)(t==='visibilitychange'?document:window).removeEventListener(t,f);return}if(document.visibilityState!=='hidden')run()};
  const L=[['focus',live],['visibilitychange',live],['storage',live],['ielts:library-change',live]];
  for(const [t,f] of L)(t==='visibilitychange'?document:window).addEventListener(t,f);
  el.querySelector('#an-ref').onclick=run;
  const say=t=>{const n=el.querySelector('#an-cp');if(n)n.textContent=t};
  el.querySelector('#an-copy').onclick=async()=>{
    const box=el.querySelector('#an-copybox');box.innerHTML='';if(!last)return say('Nothing to copy yet.');
    const text=summaryText(last.A,last.T,last.M,last.F);
    if(await copyText(text))say('Summary copied.');
    else{say('Could not copy automatically. Select the text below and copy it.');box.innerHTML=`<textarea class="an-copybox" readonly rows="12" aria-label="Summary text">${esc(text)}</textarea>`;box.querySelector('textarea').select()}
  };
  el.querySelector('#an-print').onclick=()=>{try{if(typeof window.print!=='function')throw 0;say('');window.print()}catch{say('Printing is not available here. Use Copy summary instead.')}};
  el.querySelector('.an-seg').onclick=e=>{const b=e.target.closest('button[data-r]');if(!b)return;RANGE=rangeKey(b.dataset.r);paint()};
  await run();
}
