// Progress & Analytics, Step 1A: read-only aggregator. Pure logic: no DOM, no storage access, no writes (analytics.js reads and passes the raw records in).
//
//   buildAnalytics({profile, bands, attempts, sessions, vocab, notebook, library, grammar, pron, tips, tasks, errors}, now)
//
// Every input is the saved record exactly as stored (undefined = nothing saved yet). `errors` = [{source, message}] lists records that could not be
// read or parsed; a source listed there is reported as "unavailable" (value null), never as 0. A source that was read and is empty is a genuine 0.
// Rules (shared with js/planner/summary.js, whose band and target logic is reused, not copied):
//   - Nothing is invented: no seed numbers, no default scores, no guessed bands. A figure appears only when saved data supports it.
//   - Input records are never modified. Malformed rows are skipped and counted in `ignored`; they never stop the other rows.
//   - Each KPI has status 'ok' (a real figure), 'empty' (read fine, nothing recorded yet) or 'unavailable' (could not be read).
import {bandRound,mean} from './bands-core.js';
import {buildSummary} from './planner/summary.js';
import {windowFor,inWin,dayOf,dayKey as dk} from './analytics-range.js';

export const ANALYTICS_VERSION=1;
export const MODULES=['listening','reading','writing','speaking'];
export const SOURCES=['profile','bands','attempts','sessions','vocab','notebook','library','grammar','pron','tips','tasks'];
const MAX_SESSION_MIN=1440; // a single logged session longer than a day is treated as damaged

const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=n=>typeof n==='number'&&Number.isFinite(n);
const bandOk=n=>num(n)&&n>=0&&n<=9&&Number.isInteger(n*2);
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00'));
const ts=s=>{const t=typeof s==='string'?Date.parse(s):NaN;return Number.isNaN(t)?null:t};
export const dayKey=dk; // local date key, identical to the Dashboard and Study Planner
const shift=(key,n)=>{const [y,m,d]=key.split('-').map(Number);return dayKey(new Date(y,m-1,d+n))};
const arr=x=>Array.isArray(x)?x:[];
const pct=(a,b)=>Math.round(a/b*1000)/10;

/* ---------- tests (IndexedDB "attempts") ---------- */
// An attempt counts once if it has a valid score (0 <= score <= total, total > 0) or a valid band with a date.
// Only Reading writes attempts today (score/total, no band); `band` rows are read too so older or future data is honoured.
function testsBlock(rows,failed){
  if(failed)return {available:false,tests:null,full:null,practice:null,scored:null,correct:null,total:null,ignored:null,latestBands:{},latestAt:null};
  let tests=0,full=0,practice=0,scored=0,correct=0,total=0,ignored=0,latestAt=null;const banded=[];
  for(const a of arr(rows)){
    if(!isObj(a)){ignored++;continue}
    const hasScore=num(a.score)&&num(a.total)&&a.total>0&&a.score>=0&&a.score<=a.total,t=ts(a.date),hasBand=bandOk(a.band)&&t!==null;
    if(!hasScore&&!hasBand){ignored++;continue}
    tests++;a.full===true?full++:practice++;
    if(hasScore){scored++;correct+=a.score;total+=a.total}
    if(t!==null&&(latestAt===null||t>latestAt))latestAt=t;
    if(hasBand&&MODULES.includes(a.module))banded.push({module:a.module,band:a.band,t});
  }
  const latestBands={};for(const b of banded.sort((x,y)=>x.t-y.t))latestBands[b.module]=b.band;
  return {available:true,tests,full,practice,scored,correct,total,ignored,latestBands,latestAt};
}

/* ---------- study time and streak (IndexedDB "sessions") ---------- */
function sessionsBlock(rows,failed,now){
  if(failed)return {available:false,count:null,minutes:null,days:null,current:null,longest:null,lastDay:null,ignored:null};
  let count=0,minutes=0,ignored=0;const days=new Set();
  for(const r of arr(rows)){
    if(!isObj(r)||!num(r.minutes)||r.minutes<=0||r.minutes>MAX_SESSION_MIN||!validDay(r.day)){ignored++;continue}
    count++;minutes+=r.minutes;days.add(r.day);
  }
  const today=dayKey(now);let current=0,start=days.has(today)?today:days.has(shift(today,-1))?shift(today,-1):null;
  for(let d=start;d&&days.has(d);d=shift(d,-1))current++;
  let longest=0,run=0,prev=null;
  for(const d of [...days].sort()){run=prev&&shift(prev,1)===d?run+1:1;if(run>longest)longest=run;prev=d}
  const lastDay=days.size?[...days].sort().at(-1):null;
  return {available:true,count,minutes,days:days.size,current,longest,lastDay,ignored};
}

/* ---------- other modules: small, honest counts ---------- */
const unavailable=(extra={})=>({available:false,...extra});
function vocabBlock(rows,failed){
  if(failed)return unavailable({total:null,mastered:null});
  const v=arr(rows).filter(isObj);return {available:true,total:v.length,mastered:v.filter(x=>x.status==='learned').length};
}
// Data written by a newer schema is reported unavailable (it is never interpreted or rewritten by an older build).
function notebookBlock(rec,failed){
  if(failed||(isObj(rec)&&num(rec.v)&&rec.v>1))return unavailable({total:null,mastered:null});
  const e=isObj(rec)?arr(rec.entries).filter(isObj):[];return {available:true,total:e.length,mastered:e.filter(x=>x.status==='mastered').length};
}
function libraryBlock(rec,failed){
  if(failed||(isObj(rec)&&num(rec.version)&&rec.version>1))return unavailable({materials:null,packages:null});
  const r=isObj(rec)?rec:{};return {available:true,materials:arr(r.materials).filter(isObj).length,packages:arr(r.packages).filter(isObj).length};
}
function grammarBlock(rec,failed){
  if(failed)return unavailable({done:null,tries:null,right:null});
  const L=isObj(rec)&&isObj(rec.lessons)?Object.values(rec.lessons).filter(isObj):[];
  return {available:true,done:L.filter(x=>x.done===true).length,tries:L.reduce((n,x)=>n+(num(x.tries)&&x.tries>0?x.tries:0),0),right:L.reduce((n,x)=>n+(num(x.right)&&x.right>0?x.right:0),0)};
}
function pronBlock(rec,failed){
  if(failed)return unavailable({practiced:null});
  return {available:true,practiced:isObj(rec)&&isObj(rec.items)?Object.keys(rec.items).length:0};
}
function tipsBlock(rec,failed){
  if(failed)return unavailable({tried:null});
  return {available:true,tried:isObj(rec)&&isObj(rec.done)?Object.values(rec.done).filter(Boolean).length:0};
}
function tasksBlock(rec,failed){
  if(failed)return unavailable({total:null,completed:null});
  const t=isObj(rec)?arr(rec.tasks).filter(isObj):[];return {available:true,total:t.length,completed:t.filter(x=>x.completed===true).length};
}

/* ---------- public API ---------- */
// opts.range = '7' | '30' | 'all' (Step 1B). Completed Tests, Overall Accuracy and Recorded Study Hours follow the period; Estimated Band, Target Band and
// Study Streak describe where you stand NOW and are never filtered; the Data sources counts are always all-time.
export function buildAnalytics(input={},now=Date.now(),opts={}){
  const t=Number.isFinite(now)?now:Date.now(),inp=isObj(input)?input:{},errors=arr(inp.errors).filter(isObj).map(e=>({source:String(e.source??''),message:String(e.message??'')}));
  const bad=new Set(errors.map(e=>e.source));
  const S=buildSummary({profile:inp.profile,bands:inp.bands,errors:errors.filter(e=>e.source==='profile'||e.source==='bands')},t).bands;
  const win=windowFor(opts?.range,t),failA=bad.has('attempts'),failS=bad.has('sessions');
  const testsAll=testsBlock(inp.attempts,failA),timeAll=sessionsBlock(inp.sessions,failS,t);
  const tests=win.start===null?testsAll:testsBlock(arr(inp.attempts).filter(a=>inWin(isObj(a)?dayOf(a.date):null,win)),failA);
  const time=win.start===null?timeAll:sessionsBlock(arr(inp.sessions).filter(r=>inWin(isObj(r)&&validDay(r.day)?r.day:null,win)),failS,t);

  // Estimated Overall Band: the Dashboard rule first (latest test band in all four skills), else the Band Score Engine's own overall (all four skills
  // assessed by the learner). Never mixed, never averaged over a missing skill.
  let band;const have=MODULES.filter(m=>testsAll.latestBands[m]!==undefined);
  if(have.length===4)band={status:'ok',value:bandRound(mean(MODULES.map(m=>testsAll.latestBands[m]))),source:'tests',missing:[]};
  else if(S.overall)band={status:'ok',value:S.overall.band,source:'engine',missing:[]};
  else{
    band={status:bad.has('attempts')&&bad.has('bands')?'unavailable':'empty',value:null,source:null,missing:MODULES.filter(m=>testsAll.latestBands[m]===undefined&&!(S.modules?.[m]?.assessed))};
  }
  const target=S.target.value!==null?{status:'ok',value:S.target.value,source:S.target.source}
    :{status:bad.has('profile')?'unavailable':'empty',value:null,source:null};
  const completed=tests.available?{status:tests.tests>0?'ok':'empty',value:tests.tests,full:tests.full,practice:tests.practice,outside:tests.tests===0&&testsAll.tests>0}:{status:'unavailable',value:null,full:null,practice:null};
  const accuracy=!tests.available?{status:'unavailable',value:null,correct:null,total:null,attempts:null}
    :tests.scored>0?{status:'ok',value:pct(tests.correct,tests.total),correct:tests.correct,total:tests.total,attempts:tests.scored}
    :{status:'empty',value:null,correct:0,total:0,attempts:0,outside:testsAll.scored>0};
  const hours=!time.available?{status:'unavailable',value:null,minutes:null,sessions:null,days:null}
    :{status:time.count>0?'ok':'empty',value:Math.round(time.minutes/6)/10,minutes:time.minutes,sessions:time.count,days:time.days,outside:time.count===0&&timeAll.count>0};
  const streak=!timeAll.available?{status:'unavailable',value:null,longest:null,lastDay:null}
    :{status:timeAll.count>0?'ok':'empty',value:timeAll.current,longest:timeAll.longest,lastDay:timeAll.lastDay};

  const vocab=vocabBlock(inp.vocab,bad.has('vocab')),notebook=notebookBlock(inp.notebook,bad.has('notebook')),library=libraryBlock(inp.library,bad.has('library'));
  const grammar=grammarBlock(inp.grammar,bad.has('grammar')),pron=pronBlock(inp.pron,bad.has('pron')),tips=tipsBlock(inp.tips,bad.has('tips')),tasks=tasksBlock(inp.tasks,bad.has('tasks'));
  const stamps=[testsAll.latestAt,timeAll.lastDay?Date.parse(timeAll.lastDay+'T00:00:00'):null].filter(x=>x!==null&&!Number.isNaN(x));
  const kpis={band,target,completed,accuracy,hours,streak};
  const hasData=band.status==='ok'||testsAll.tests>0||timeAll.count>0||[vocab.total,notebook.total,library.materials,grammar.done,pron.practiced,tips.tried,tasks.total].some(n=>n>0)||S.savedEstimates>0;
  return {version:ANALYTICS_VERSION,generatedAt:new Date(t).toISOString(),kpis,hasData,
    latestActivity:stamps.length?new Date(Math.max(...stamps)).toISOString():null,
    period:{key:win.key,label:win.label,days:win.days,start:win.start,end:win.end},
    sources:{attempts:testsAll,sessions:timeAll,bands:{available:!bad.has('bands'),savedEstimates:bad.has('bands')?null:S.savedEstimates},vocab,notebook,library,grammar,pron,tips,tasks},
    errors};
}
