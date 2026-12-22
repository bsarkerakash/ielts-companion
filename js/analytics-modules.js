// Progress & Analytics, Step 2A: study time & planner consistency, module snapshots and data transparency. Pure and read-only:
// it receives the raw saved records (the same input object as buildAnalytics) and returns plain data. It never writes and never modifies its input.
// Study time is ONLY what the learner logged: Dashboard "Log a study session" rows and completed Focus Timer runs (store "sessions"). Page visits, an open
// or unfinished timer and checked tasks add nothing. Figures reuse the Study Planner's own helpers (js/planner/*) so both pages always agree.
import {dayKey,shift,windowFor,inWin} from './analytics-range.js';
import {normSettings,effectiveGoal,normTasks,rollover} from './planner/store.js';
import {normHist,dayModel,weekStart,weeklyProgress,FOCUS_LABEL,rowFocus} from './planner/week-core.js';
import {buildSummary} from './planner/summary.js';
import {normStatus} from './notebook-core.js';
import {LESSONS} from './grammar-data.js';
import {PHONEMES} from './pron-data.js';

const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=n=>typeof n==='number'&&Number.isFinite(n);
const arr=x=>Array.isArray(x)?x:[];
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00'));
const round1=n=>Math.round(n*10)/10;
const errSet=inp=>new Set(arr(inp?.errors).filter(isObj).map(e=>String(e.source)));
const validRow=r=>isObj(r)&&num(r.minutes)&&r.minutes>0&&r.minutes<=1440&&validDay(r.day); // same rule as analytics-core

/* ---------- Study Time & Planner Consistency ---------- */
export function buildStudy(input={},now=Date.now(),range='all'){
  const t=Number.isFinite(now)?now:Date.now(),inp=isObj(input)?input:{},bad=errSet(inp),win=windowFor(range,t),today=dayKey(t);
  const sessOk=!bad.has('sessions'),taskOk=!bad.has('tasks');
  const all=sessOk?arr(inp.sessions).filter(validRow):[];
  const rows=win.start===null?all:all.filter(r=>inWin(r.day,win));

  // totals for the selected period (timer rows are told apart by src:'timer'; everything else was logged by hand on the Dashboard)
  let totals;
  if(!sessOk)totals={status:'unavailable'};
  else{
    const days=new Set(rows.map(r=>r.day)),min=rows.reduce((n,r)=>n+r.minutes,0),timer=rows.filter(r=>r.src==='timer'),manual=rows.filter(r=>r.src!=='timer'),by=new Map();
    for(const r of rows){const k=rowFocus(r)||'other',e=by.get(k)||{key:k,label:FOCUS_LABEL[k]||'Other',minutes:0,sessions:0};e.minutes+=r.minutes;e.sessions++;by.set(k,e)}
    totals={status:rows.length?'ok':'empty',outside:!rows.length&&all.length>0,minutes:min,hours:round1(min/60),sessions:rows.length,studyDays:days.size,avgPerStudyDay:days.size?Math.round(min/days.size):null,
      timerMinutes:timer.reduce((n,r)=>n+r.minutes,0),timerRuns:timer.length,manualMinutes:manual.reduce((n,r)=>n+r.minutes,0),manualSessions:manual.length,
      byFocus:[...by.values()].sort((a,b)=>b.minutes-a.minutes||a.label.localeCompare(b.label))};
  }

  // goals: the planner's own daily goal, else the saved profile one. No default is invented (the app's built-in 60 is not a goal the learner chose).
  const settings=normSettings(inp.settings),goal=effectiveGoal(settings,isObj(inp.profile)?inp.profile:null);
  const goalSource=goal===null?null:settings.dailyMinutes!==null?'planner':'profile';

  // 7-day strip: always the 7 local days ending today, whatever period is selected.
  const tasksRec=taskOk?rollover(normTasks(inp.tasks),today):null,hist=normHist(inp.hist);
  const ctx={today,settings,goal,rows:all,liveTasks:tasksRec?tasksRec.tasks:[],hist};
  const days=Array.from({length:7},(_,i)=>shift(today,i-6)).map(k=>{
    const m=dayModel(k,ctx);
    return {key:k,label:new Date(k+'T00:00:00').toLocaleDateString('en-GB',{weekday:'short'}),isToday:m.isToday,minutes:m.studiedMin,sessions:m.sessionCount,active:m.active,
      goalReached:goal&&m.active?m.studiedMin>=goal:null,tasks:m.taskSource?{total:m.total,done:m.done,source:m.taskSource}:null,planDone:m.taskSource&&m.total>0?m.done===m.total:null};
  });
  const max=Math.max(goal||0,...days.map(d=>d.minutes));
  const activeDays=days.filter(d=>d.active),savedTaskDays=days.filter(d=>d.tasks&&d.tasks.total>0);
  const strip={available:sessOk,days,scale:max,studyDays:days.filter(d=>d.minutes>0).length,totalMinutes:days.reduce((n,d)=>n+d.minutes,0),
    goalDays:goal?{reached:activeDays.filter(d=>d.goalReached).length,of:activeDays.length}:null,
    tasks:taskOk&&savedTaskDays.length?{done:savedTaskDays.reduce((n,d)=>n+d.tasks.done,0),total:savedTaskDays.reduce((n,d)=>n+d.tasks.total,0),days:savedTaskDays.length}:null};

  // today's checklist (it starts unchecked each new day, so this is today's plan only: nothing is known about earlier days except what was saved to history)
  const tasksToday=!taskOk?{available:false}:{available:true,total:tasksRec.tasks.length,completed:tasksRec.tasks.filter(x=>x.completed).length,pending:tasksRec.tasks.filter(x=>!x.completed).length};

  // weekly targets for the current Monday-to-Sunday week; only targets the learner set are shown
  const ws=weekStart(today),wk=sessOk?weeklyProgress(ws,all,arr(inp.vocab).filter(isObj),inp.weekly):[];
  const weekly={available:sessOk,start:ws,items:wk.filter(i=>i.target),hasTargets:wk.some(i=>i.target),
    vocabNote:bad.has('vocab')?'Vocabulary revisions could not be read.':null};
  return {period:{key:win.key,label:win.label,start:win.start,end:win.end},totals,goal:{value:goal,source:goalSource},strip,tasksToday,weekly};
}

/* ---------- Module Progress Snapshot ---------- */
const F=(label,value,extra={})=>({label,value,state:value===null?'untracked':'ok',...extra});
const UN=label=>({label,value:null,state:'unavailable'});
export function buildSnapshots(input={},now=Date.now()){
  const t=Number.isFinite(now)?now:Date.now(),inp=isObj(input)?input:{},bad=errSet(inp);
  const S=buildSummary({vocab:inp.vocab,tipsProgress:inp.tips,errors:arr(inp.errors).filter(e=>isObj(e)&&(e.source==='vocab'||e.source==='tips'))},t);
  const cards=[];

  const V=S.vocab;
  cards.push({id:'vocabulary',label:'Vocabulary Bank',bn:'শব্দভান্ডার',route:'#vocabulary',status:V.available?'ok':'unavailable',
    fields:V.available?[F('Known',V.mastered),F('Learning',V.learning),F('Due reviews',V.reviewReady)]:[UN('Known'),UN('Learning'),UN('Due reviews')],
    foot:V.available?`${V.total} word${V.total===1?'':'s'} saved. Due reviews counts studied words whose saved review date has arrived; the Vocabulary page's “Due now” tile also counts words never reviewed.`:'Could not be read.'});

  const nbRec=inp.notebook,nbBad=bad.has('notebook')||(isObj(nbRec)&&num(nbRec.v)&&nbRec.v>1);
  const E=isObj(nbRec)?arr(nbRec.entries).filter(isObj):[],mastered=E.filter(e=>normStatus(e.status)==='mastered').length;
  cards.push({id:'notebook',label:'Error & Revision Notebook',bn:'ভুলের খাতা',route:'#notebook',status:nbBad?'unavailable':'ok',
    fields:nbBad?[UN('Needs review'),UN('Mastered')]:[F('Needs review',E.length-mastered),F('Mastered',mastered)],foot:nbBad?'Could not be read.':`${E.length} entr${E.length===1?'y':'ies'} saved.`});

  const T=S.tips;
  cards.push({id:'tips',label:'Tips & Tricks',bn:'টিপস ও কৌশল',route:'#tips',status:T.progressAvailable?'ok':'unavailable',
    fields:T.progressAvailable?[F('Tried',T.totalTried,{of:T.totalTips}),F('Completed',null)]:[UN('Tried'),UN('Completed')],
    foot:T.progressAvailable?'Tips has one “tried” tick per tip; a separate “completed” status is not recorded.':'Could not be read.'});

  const gRec=inp.grammar,ids=new Set(LESSONS.map(l=>l.id)),gDone=isObj(gRec)&&isObj(gRec.lessons)?Object.entries(gRec.lessons).filter(([id,v])=>ids.has(id)&&isObj(v)&&v.done===true).length:0;
  cards.push({id:'grammar',label:'Grammar Academy',bn:'ব্যাকরণ',route:'#grammar',status:bad.has('grammar')?'unavailable':'ok',
    fields:bad.has('grammar')?[UN('Completed lessons')]:[F('Completed lessons',gDone,{of:LESSONS.length})],foot:bad.has('grammar')?'Could not be read.':''});

  const pRec=inp.pron,pIds=new Set(PHONEMES.map(p=>p.id)),pDone=isObj(pRec)&&isObj(pRec.items)?Object.entries(pRec.items).filter(([id,v])=>pIds.has(id)&&isObj(v)&&num(v.n)&&v.n>0).length:0;
  cards.push({id:'pronunciation',label:'Pronunciation Academy',bn:'উচ্চারণ',route:'#pronunciation',status:bad.has('pron')?'unavailable':'ok',
    fields:bad.has('pron')?[UN('Completed lessons'),UN('Sounds practised')]:[F('Completed lessons',null),F('Sounds practised',pDone,{of:PHONEMES.length})],
    foot:bad.has('pron')?'Could not be read.':'Pronunciation Academy records the sounds you mark as practised, not completed lessons.'});

  const lRec=inp.library,lBad=bad.has('library')||(isObj(lRec)&&num(lRec.version)&&lRec.version>1);
  cards.push({id:'library',label:'Personal Library',bn:'ব্যক্তিগত লাইব্রেরি',route:'#library',status:lBad?'unavailable':'ok',
    fields:lBad?[UN('Saved materials'),UN('Packages')]:[F('Saved materials',isObj(lRec)?arr(lRec.materials).filter(isObj).length:0),F('Packages',isObj(lRec)?arr(lRec.packages).filter(isObj).length:0)],foot:lBad?'Could not be read.':''});
  return cards;
}

/* ---------- Data Transparency ---------- */
// connected = the module has saved data we can read; awaiting = it is built and readable but nothing is saved yet; soon = not built yet;
// unrecognised = something is saved but it could not be read or does not match the expected shape (never interpreted, never changed).
export const STATUS_LABEL={connected:'Connected',awaiting:'Awaiting activity',soon:'Soon',unrecognised:'Unrecognised'};
export function buildTransparency(input={},A=null,sections=null){
  const inp=isObj(input)?input:{},bad=errSet(inp);
  // probe -> 'bad' | 'ok' | 'absent'
  const probe=(key,v,shape,count)=>bad.has(key)?'bad':v===undefined||v===null?'absent':!shape(v)?'bad':count(v)>0?'ok':'absent';
  const P={
    vocab:probe('vocab',inp.vocab,v=>Array.isArray(v)&&(!v.length||v.some(isObj)),v=>v.filter(isObj).length),
    notebook:probe('notebook',inp.notebook,v=>isObj(v)&&Array.isArray(v.entries)&&!(num(v.v)&&v.v>1),v=>v.entries.length),
    library:probe('library',inp.library,v=>isObj(v)&&Array.isArray(v.materials)&&!(num(v.version)&&v.version>1),v=>v.materials.length+arr(v.packages).length),
    tips:probe('tips',inp.tips,v=>isObj(v)&&isObj(v.done),v=>Object.values(v.done).filter(Boolean).length),
    grammar:probe('grammar',inp.grammar,v=>isObj(v)&&isObj(v.lessons),v=>Object.keys(v.lessons).length),
    pron:probe('pron',inp.pron,v=>isObj(v)&&isObj(v.items),v=>Object.keys(v.items).length),
    bands:probe('bands',inp.bands,isObj,v=>arr(v.saved).length+(isObj(v.scores)?Object.keys(v.scores).length:0)),
    tasks:probe('tasks',inp.tasks,v=>isObj(v)&&Array.isArray(v.tasks),v=>v.tasks.length),
    settings:probe('settings',inp.settings,isObj,v=>Object.keys(v).filter(k=>k!=='id').length),
    weekly:probe('weekly',inp.weekly,isObj,v=>Object.keys(v).filter(k=>k!=='id').length),
    hist:probe('hist',inp.hist,v=>isObj(v)&&(v.days===undefined||isObj(v.days)),v=>isObj(v.days)?Object.keys(v.days).length:0)
  };
  // rows stores: counted by the aggregator (valid rows); rows present but none valid = unrecognised
  const rowsState=(key,block,raw)=>bad.has(key)||(A&&A.sources[key]&&A.sources[key].available===false)?'bad':!Array.isArray(raw)||!raw.length?'absent':block>0?'ok':'bad';
  const att=A?A.sources.attempts:null,ses=A?A.sources.sessions:null;
  P.attempts=rowsState('attempts',att?att.tests:0,inp.attempts);P.sessions=rowsState('sessions',ses?ses.count:0,inp.sessions);
  const mockRows=Array.isArray(inp.attempts)?inp.attempts.filter(a=>isObj(a)&&a.module==='overall'&&num(a.band)).length:0;
  const readingRows=Array.isArray(inp.attempts)?inp.attempts.filter(a=>isObj(a)&&a.module==='reading'&&num(a.score)&&num(a.total)&&a.total>0).length:0;
  const combine=(keys,why)=>{const s=keys.map(k=>P[k]);return s.includes('bad')?{status:'unrecognised',detail:why}:s.includes('ok')?{status:'connected'}:{status:'awaiting'}};
  const DATA={
    reading:P.attempts==='bad'?{status:'unrecognised',detail:'Saved test results could not be read.'}:readingRows>0?{status:'connected'}:{status:'awaiting'},
    mocks:P.attempts==='bad'?{status:'unrecognised',detail:'Saved test results could not be read.'}:mockRows>0?{status:'connected'}:{status:'awaiting'},
    bands:combine(['bands'],'Saved band estimates could not be read.'),
    vocabulary:combine(['vocab'],'Saved words could not be read.'),
    notebook:combine(['notebook'],'Saved notebook entries could not be read or come from a newer version.'),
    tips:combine(['tips'],'Saved tips progress could not be read.'),
    grammar:combine(['grammar'],'Saved grammar progress could not be read.'),
    pronunciation:combine(['pron'],'Saved pronunciation practice could not be read.'),
    library:combine(['library'],'The saved library could not be read or comes from a newer version.'),
    planner:combine(['sessions','tasks','settings','weekly','hist'],'Some saved planner data could not be read.')
  };
  const stage=new Map(arr(sections).filter(Array.isArray).map(s=>[s[0],s[2]])),name=new Map(arr(sections).filter(Array.isArray).map(s=>[s[0],s[1]]));
  const ORDER=[['reading','Reading Practice'],['listening','Listening Practice'],['writing','Writing Practice'],['speaking','Speaking Practice'],['mocks','Mock Examinations'],['bands','Band Score Engine'],
    ['vocabulary','Vocabulary Bank'],['grammar','Grammar Academy'],['pronunciation','Pronunciation Academy'],['tips','Tips & Tricks'],['notebook','Error & Revision Notebook'],
    ['planner','Study Planner'],['library','Personal Library'],['masterclass','IELTS Masterclass'],['tutor','Personal AI Tutor']];
  const modules=ORDER.map(([id,fallback])=>{
    const built=stage.has(id)?stage.get(id)===1:id in DATA;   // stage comes from the app's own section list; without it only modules with a data source count as built
    const r=!built?{status:'soon'}:DATA[id]||{status:'awaiting'};
    return {id,label:name.get(id)||fallback,route:'#'+id,status:r.status,detail:r.detail||null};
  });
  const counts={connected:0,awaiting:0,soon:0,unrecognised:0};for(const m of modules)counts[m.status]++;
  return {modules,counts,total:modules.length};
}

export function buildModules(input,now,range,A,sections){
  return {study:buildStudy(input,now,range),snapshots:buildSnapshots(input,now),transparency:buildTransparency(input,A,sections)};
}
