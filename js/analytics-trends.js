// Progress & Analytics, Step 1B: band history, accuracy breakdown, notebook breakdown and previous-period comparison. Pure and read-only:
// it receives the raw saved records (same input object as buildAnalytics) and returns plain data. It never writes and never modifies its input.
//
// Three kinds of result are kept apart and never combined:
//   official scores        - the app has no place to save them yet: reported as "not tracked" (null), never 0
//   full mock bands        - attempts rows with a valid `band`, module 'overall' (what the Dashboard calls the overall result)
//   single-skill practice  - attempts with score/total (Reading today, shown as accuracy %, never converted to a band) and skill-module band rows
// Band Score Engine estimates (kv bands.saved) are the learner's own estimates and are a fourth, clearly labelled series.
// An overall band is never derived from one skill, and a raw score is never turned into a band here.
import {MODULES} from './analytics-core.js';
import {windowFor,inWin,inPrev,parseStamp,dayOf,dayKey} from './analytics-range.js';
import {resolveTarget} from './planner/summary.js';

export const MIN_TYPE_SAMPLE=5;      // questions a skill/question type needs before it can be called strongest or weakest
export const MIN_ACC_ATTEMPTS=2;     // scored attempts needed in BOTH periods before accuracy is compared
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=n=>typeof n==='number'&&Number.isFinite(n);
const arr=x=>Array.isArray(x)?x:[];
const bandOk=n=>num(n)&&n>=0&&n<=9&&Number.isInteger(n*2);
const pct=(a,b)=>Math.round(a/b*1000)/10;
const answered=v=>Array.isArray(v)?v.length>0:typeof v==='string'?v.trim()!=='':num(v);

// One cleaned attempt (null if it has neither a valid score nor a valid dated band).
function clean(a){
  if(!isObj(a))return null;const t=parseStamp(a.date);
  const hasScore=num(a.score)&&num(a.total)&&a.total>0&&a.score>=0&&a.score<=a.total,hasBand=bandOk(a.band)&&t!==null;
  if(!hasScore&&!hasBand)return null;
  const mod=typeof a.module==='string'?a.module:'',row={t,day:t===null?null:dayKey(t),module:mod,full:a.full===true,hasScore,band:hasBand?a.band:null};
  if(hasScore){row.score=a.score;row.total=a.total}
  // Question-level detail (Reading saves byType = {label:[correct,total]} and answers = {questionIndex: response}).
  if(hasScore&&isObj(a.byType)){
    const types=[];for(const [k,v] of Object.entries(a.byType))if(Array.isArray(v)&&num(v[0])&&num(v[1])&&v[1]>0&&v[0]>=0&&v[0]<=v[1])types.push([k,v[0],v[1]]);
    if(types.length){row.types=types;row.q=types.reduce((n,x)=>n+x[2],0);row.qc=types.reduce((n,x)=>n+x[1],0);
      if(isObj(a.answers)){const n=Object.values(a.answers).filter(answered).length;row.un=Math.max(0,Math.min(row.q-row.qc,row.q-Math.min(n,row.q)))}}
  }
  return row;
}

// Band Score Engine saved estimates: [{date:'19 Dec 2026, 10:30', overall, ...}]. Undated ones cannot be placed in time (All Time only, not charted).
function engineRows(rec,failed){
  if(failed)return null;const out=[];let undated=0;
  for(const r of isObj(rec)?arr(rec.saved):[]){
    if(!isObj(r)||!bandOk(r.overall))continue;const t=parseStamp(r.date);
    if(t===null){undated++;continue}out.push({t,day:dayKey(t),band:r.overall});
  }
  return {rows:out.sort((a,b)=>a.t-b.t),undated};
}
const latest=a=>a.length?a.reduce((m,x)=>x.t>=m.t?x:m):null;
const delta=(cur,prev)=>Math.round((cur-prev)*10)/10;

// Strongest / weakest: only areas with enough questions, and only when at least two qualify and they are not all equal. Ties list every tied area.
function extremes(rows){
  const ok=rows.filter(r=>r.total>=MIN_TYPE_SAMPLE);if(ok.length<2)return {strongest:null,weakest:null,qualified:ok.length};
  const hi=Math.max(...ok.map(r=>r.accuracy)),lo=Math.min(...ok.map(r=>r.accuracy));if(hi===lo)return {strongest:null,weakest:null,qualified:ok.length,allEqual:true};
  const pick=v=>({accuracy:v,areas:ok.filter(r=>r.accuracy===v).map(r=>r.name)});
  return {strongest:pick(hi),weakest:pick(lo),qualified:ok.length};
}

function breakdown(rows){
  const skills=MODULES.map(m=>({skill:m,attempts:0,questions:0,correct:0,incorrect:0,unanswered:0,unansEntries:0,detail:0,unitsMarks:0}));
  const types=new Map();
  for(const r of rows){
    if(!r.hasScore)continue;const s=skills.find(x=>x.skill===r.module);if(!s)continue;
    s.attempts++;
    if(r.types){
      s.detail++;s.questions+=r.q;s.correct+=r.qc;
      if(r.un!==undefined){s.unanswered+=r.un;s.unansEntries++}
      for(const [k,c,n] of r.types){const t=types.get(k)||{name:k,correct:0,total:0};t.correct+=c;t.total+=n;types.set(k,t)}
    }else{s.questions+=r.total;s.correct+=r.score;s.unitsMarks++} // no question detail saved: marks stand in for questions
  }
  const outSkills=skills.map(s=>{
    if(!s.attempts)return {skill:s.skill,attempts:0,hasData:false};
    const known=s.unansEntries===s.detail&&s.unitsMarks===0,un=known?s.unanswered:null;
    return {skill:s.skill,attempts:s.attempts,hasData:true,questions:s.questions,correct:s.correct,unanswered:un,incorrect:un===null?null:s.questions-s.correct-un,
      accuracy:pct(s.correct,s.questions),markBased:s.unitsMarks>0,name:s.skill,total:s.questions};
  });
  const outTypes=[...types.values()].map(t=>({...t,notCorrect:t.total-t.correct,accuracy:pct(t.correct,t.total)})).sort((a,b)=>a.accuracy-b.accuracy||b.total-a.total||a.name.localeCompare(b.name));
  return {skills:outSkills,types:outTypes,skillExtremes:extremes(outSkills.filter(s=>s.hasData)),typeExtremes:extremes(outTypes)};
}

function notebook(rec,failed,win){
  if(failed||(isObj(rec)&&num(rec.v)&&rec.v>1))return {available:false};
  const E=isObj(rec)?arr(rec.entries).filter(isObj):[];let added=0,needs=0,mastered=0,reviewed=0,undated=0;const by={};
  for(const e of E){
    const day=dayOf(e.createdAt);if(day===null)undated++;
    if(inWin(day,win)){added++;e.status==='mastered'?mastered++:needs++;const sk=typeof e.skill==='string'&&e.skill?e.skill:'general';by[sk]=(by[sk]||0)+1}
    if(win.start===null?(typeof e.lastReviewedAt==='string'&&e.lastReviewedAt!==''):inWin(dayOf(e.lastReviewedAt),win))reviewed++;
  }
  return {available:true,added,needsReview:needs,mastered,reviewed,undated,masteredPct:added?pct(mastered,added):null,
    bySkill:Object.entries(by).map(([skill,count])=>({skill,count})).sort((a,b)=>b.count-a.count||a.skill.localeCompare(b.skill))};
}

export function buildTrends(input={},now=Date.now(),range='all'){
  const t=Number.isFinite(now)?now:Date.now(),inp=isObj(input)?input:{},bad=new Set(arr(inp.errors).filter(isObj).map(e=>String(e.source))),win=windowFor(range,t);
  const attemptsFailed=bad.has('attempts');
  const all=attemptsFailed?[]:arr(inp.attempts).map(clean).filter(Boolean);
  const cur=all.filter(r=>inWin(r.day,win)),prev=all.filter(r=>inPrev(r.day,win));
  const eng=engineRows(inp.bands,bad.has('bands'));
  const target=bad.has('profile')?{value:null,source:null}:resolveTarget(inp.profile);

  const mockAll=all.filter(r=>r.band!==null&&r.module==='overall'),mock=mockAll.filter(r=>inWin(r.day,win)).map(r=>({t:r.t,day:r.day,band:r.band})).sort((a,b)=>a.t-b.t);
  const skillBands=cur.filter(r=>r.band!==null&&MODULES.includes(r.module)).map(r=>({t:r.t,day:r.day,module:r.module,band:r.band})).sort((a,b)=>a.t-b.t);
  const practice=cur.filter(r=>r.hasScore).map(r=>({t:r.t,day:r.day,module:r.module,full:r.full,score:r.score,total:r.total,pct:pct(r.score,r.total)})).sort((a,b)=>(a.t??0)-(b.t??0));
  const engCur=eng?eng.rows.filter(r=>inWin(r.day,win)):null;
  const gap=v=>target.value!==null?Math.max(0,delta(target.value,v)):null;
  const progress=(pts)=>{const l=latest(pts);return l?{band:l.band,day:l.day,gap:gap(l.band),meetsTarget:target.value!==null?l.band>=target.value:null}:null};
  const change=(curPts,prevPts)=>{const a=latest(curPts),b=latest(prevPts);return win.prev&&a&&b?{delta:delta(a.band,b.band),from:b.band,to:a.band}:null};
  const mockPrev=mockAll.filter(r=>inPrev(r.day,win)),engPrev=eng?eng.rows.filter(r=>inPrev(r.day,win)):[];

  // Previous-period comparison, only where BOTH periods hold enough data (never a comparison against an empty or one-off period).
  const sc=a=>a.filter(r=>r.hasScore),acc=a=>{const s=sc(a),n=s.reduce((x,r)=>x+r.total,0);return {attempts:s.length,value:n?pct(s.reduce((x,r)=>x+r.score,0),n):null}};
  const aC=acc(cur),aP=acc(prev);
  const sess=arr(inp.sessions).filter(r=>isObj(r)&&num(r.minutes)&&r.minutes>0&&r.minutes<=1440&&typeof r.day==='string');
  const mins=f=>{const s=sess.filter(r=>f(r.day));return {n:s.length,min:s.reduce((x,r)=>x+r.minutes,0)}};
  const hC=mins(d=>inWin(d,win)),hP=mins(d=>inPrev(d,win));
  const compare=win.prev&&!attemptsFailed?{label:'previous '+win.days+' days',
    tests:cur.length>=1&&prev.length>=1?{cur:cur.length,prev:prev.length,delta:cur.length-prev.length}:null,
    accuracy:aC.attempts>=MIN_ACC_ATTEMPTS&&aP.attempts>=MIN_ACC_ATTEMPTS?{cur:aC.value,prev:aP.value,delta:delta(aC.value,aP.value)}:null,
    hours:!bad.has('sessions')&&hC.n>=1&&hP.n>=1?{cur:Math.round(hC.min/6)/10,prev:Math.round(hP.min/6)/10,delta:Math.round((hC.min-hP.min)/6)/10}:null}:null;

  return {version:1,period:{key:win.key,label:win.label,days:win.days,start:win.start,end:win.end},
    history:{available:!attemptsFailed,target,official:{tracked:false,count:null},
      mocks:{points:mock,count:mock.length,latest:progress(mock),change:change(mock,mockPrev)},
      engine:{available:eng!==null,points:engCur||[],count:engCur?engCur.length:null,undated:eng?eng.undated:null,latest:engCur?progress(engCur):null,change:eng?change(engCur,engPrev):null},
      skillBands:{points:skillBands,count:skillBands.length},practice:{points:practice,count:practice.length}},
    breakdown:{available:!attemptsFailed,...breakdown(cur)},
    notebook:notebook(inp.notebook,bad.has('notebook'),win),
    compare,compareAvailable:!!(compare&&(compare.tests||compare.accuracy||compare.hours||mockPrev.length&&mock.length||engPrev.length&&engCur?.length))};
}
