// Study Planner part 4: Weekly Overview, weekly targets and quick navigation. Pure logic (no DOM; Node tests import it).
// Reads only REAL saved data: the "sessions" store (Dashboard entries and timer runs), the live task list ("planner:tasks"),
// the saved per-day task record ("planner:history", written by week.js) and the vocab store. Nothing is invented: a day with no
// saved record shows "no plan saved", never a made-up number.
//
// Storage (both are kv records, so backup / restore / erase include them; no database change):
//   planner:weekly  = {id, minutes:int|null, sessions:{listening,reading,writing,speaking:int|null}, vocab:int|null}  (null = no target)
//   planner:history = {id, days:{ 'YYYY-MM-DD': [ {id,title,module,durationMin,completed} ] }}   (the task list as it stood on that day)
import {dayKey,isoDay,validDate,taskStats,MODULE_LABEL,TITLE_MAX} from './store.js';

export const WEEKLY_KEY='planner:weekly', HIST_KEY='planner:history';
export const MODULES=['listening','reading','writing','speaking'];
export const MAX_OFFSET=104;                 // browse up to two years either way
export const HIST_KEEP=400;                  // most recent days kept in the history record

/* ---------- dates (all local; keys are the same 'YYYY-MM-DD' the Dashboard and header use) ---------- */
const parts=k=>k.split('-').map(Number);
export const parseKey=k=>{const [y,m,d]=parts(k);return new Date(y,m-1,d)};
export const addDays=(k,n)=>{const [y,m,d]=parts(k);return dayKey(new Date(y,m-1,d+n))};
const utc=k=>{const [y,m,d]=parts(k);return Date.UTC(y,m-1,d)};
export const weekStart=k=>addDays(k,1-isoDay(parseKey(k)));            // Monday of the week that contains k
export const weekDays=start=>Array.from({length:7},(_,i)=>addDays(start,i));
export const shiftWeek=(start,n)=>addDays(start,7*n);
export const weekOffset=(start,todayKey)=>Math.round((utc(start)-utc(weekStart(todayKey)))/864e5/7);
export const offsetLabel=o=>o===0?'Current week':o===-1?'Last week':o===1?'Next week':o<0?`${-o} weeks ago`:`In ${o} weeks`;
export function rangeLabel(start){
  const a=parseKey(start),b=parseKey(addDays(start,6)),f=(d,y)=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',...(y?{year:'numeric'}:{})});
  return `${f(a,a.getFullYear()!==b.getFullYear())} – ${f(b,true)}`;
}

/* ---------- focus (module / area of a study row) ---------- */
export const FOCUS_LABEL={listening:'Listening',reading:'Reading',writing:'Writing',speaking:'Speaking',vocabulary:'Vocabulary',grammar:'Grammar',pronunciation:'Pronunciation',general:'General Study'};
const ORDER=Object.keys(FOCUS_LABEL);
// The Dashboard saves General Study as area "other"; timer rows also keep the real module.
export const rowFocus=r=>{if(!r)return null;for(const v of [r.module,r.area]){const k=String(v??'').toLowerCase(),n=k==='other'?'general':k;if(FOCUS_LABEL[n])return n}return null};
export const focusClass=k=>MODULES.includes(k)?k:k==='general'?'tm-general':'tm-accent';     // module colours; Vocabulary/Grammar/Pronunciation = accent
const mins=r=>r&&Number.isFinite(+r.minutes)&&+r.minutes>0?+r.minutes:0;
const top=by=>{let best=null;for(const k of ORDER)if(by[k]>0&&(best===null||by[k]>by[best]))best=k;return best};

// Primary focus of one day: the area with most studied minutes; with no study, the module with most planned task minutes; else null.
export function primaryFocus(rows,tasks){
  const s={};for(const r of rows||[]){const k=rowFocus(r);if(k)s[k]=(s[k]||0)+mins(r)}
  const a=top(s);if(a)return {key:a,label:FOCUS_LABEL[a],source:'studied'};
  const p={};for(const t of tasks||[])if(MODULE_LABEL[t.module])p[t.module]=(p[t.module]||0)+t.durationMin;
  const b=top(p);return b?{key:b,label:FOCUS_LABEL[b],source:'planned'}:null;
}

/* ---------- saved task history ---------- */
const cleanTitle=s=>String(s??'').replace(/\s+/g,' ').trim().slice(0,TITLE_MAX);
const histTask=t=>{
  if(!t||typeof t!=='object')return null;
  const title=cleanTitle(t.title),d=+t.durationMin;
  if(!title||!MODULE_LABEL[t.module]||!Number.isInteger(d)||d<1||!t.id)return null;
  return {id:String(t.id),title,module:t.module,durationMin:d,completed:t.completed===true};
};
export function normHist(raw){
  const days={};
  for(const [k,v] of Object.entries(raw&&typeof raw.days==='object'&&raw.days?raw.days:{})){
    if(!validDate(k)||!Array.isArray(v))continue;
    const seen=new Set(),list=[];for(const t of v){const n=histTask(t);if(n&&!seen.has(n.id)){seen.add(n.id);list.push(n)}}
    if(list.length)days[k]=list;
  }
  return {id:HIST_KEY,days};
}
// New history with `key` set to the given task list (an empty list removes the day). Keeps the newest HIST_KEEP days.
export function setDay(hist,key,tasks){
  const days={...hist.days},list=(tasks||[]).map(histTask).filter(Boolean);
  if(list.length)days[key]=list;else delete days[key];
  const keys=Object.keys(days).sort();
  for(const k of keys.slice(0,Math.max(0,keys.length-HIST_KEEP)))delete days[k];
  return {id:HIST_KEY,days};
}
export const sameDay=(a,b)=>JSON.stringify(a||[])===JSON.stringify(b||[]);

/* ---------- day + week model ---------- */
// Status rule (one place):
//   rest day  = a day the learner turned off in Active study days;
//   completed = the day has tasks and all are done, or it has no tasks and the daily goal (if set) is reached by saved study minutes;
//   partial   = some study minutes or at least one task done, but not completed;   not started = neither.
export function dayStatus({active,studiedMin,total,done,goal}){
  if(!active)return 'rest';
  if(total>0&&done===total)return 'completed';
  if(total===0&&goal&&studiedMin>=goal)return 'completed';
  if(studiedMin>0||done>0)return 'partial';
  return 'none';
}
export const STATUS_LABEL={completed:'Completed',partial:'Partially completed',none:'Not started',rest:'Rest day'};

// ctx = {today, settings, goal, rows (sessions), liveTasks (today's task list), hist}
export function dayModel(key,ctx){
  const {today,settings,goal,hist}=ctx,rows=(ctx.rows||[]).filter(r=>r&&r.day===key);
  const isToday=key===today,isFuture=key>today,isPast=key<today;
  let tasks=[],source=null;
  if(isToday){tasks=ctx.liveTasks||[];source='live'}
  else if(isPast&&hist.days[key]){tasks=hist.days[key];source='saved'}
  const ts=taskStats(tasks),studiedMin=rows.reduce((n,r)=>n+mins(r),0),active=settings.activeDays.includes(isoDay(parseKey(key)));
  return {key,isToday,isFuture,isPast,active,rows,studiedMin,sessionCount:rows.length,tasks,taskSource:source,
    total:ts.total,done:ts.done,plannedMin:source&&ts.total?ts.plannedMin:null,taskDoneMin:ts.doneMin,
    focus:primaryFocus(rows,tasks),goal:goal||null,status:dayStatus({active,studiedMin,total:ts.total,done:ts.done,goal})};
}
export function weekModel(start,ctx){
  const days=weekDays(start).map(k=>dayModel(k,ctx));
  return {start,days,studiedMin:days.reduce((n,d)=>n+d.studiedMin,0),plannedMin:days.reduce((n,d)=>n+(d.plannedMin||0),0),
    tasksTotal:days.reduce((n,d)=>n+d.total,0),tasksDone:days.reduce((n,d)=>n+d.done,0),
    activeDays:days.filter(d=>d.active).length,completedDays:days.filter(d=>d.status==='completed').length};
}

/* ---------- weekly targets ---------- */
export const GOAL_FIELDS=[ // [key, label, min, max, unit]
  ['minutes','Total study minutes',10,5040,'min'],['listening','Listening sessions',1,50,'sessions'],['reading','Reading sessions',1,50,'sessions'],
  ['writing','Writing sessions',1,50,'sessions'],['speaking','Speaking sessions',1,50,'sessions'],['vocab','Vocabulary words revised',1,1000,'words']];
const wholeIn=(v,lo,hi)=>{const n=+v;return Number.isInteger(n)&&n>=lo&&n<=hi?n:null};
export function normGoals(raw){
  const g=GOAL_FIELDS.reduce((o,[k,,lo,hi])=>({...o,[k]:wholeIn(MODULES.includes(k)?raw?.sessions?.[k]:raw?.[k],lo,hi)}),{});
  return {id:WEEKLY_KEY,minutes:g.minutes,sessions:Object.fromEntries(MODULES.map(m=>[m,g[m]])),vocab:g.vocab};
}
// Empty = no target. Anything else must be a whole number in range; nothing is saved while a field is invalid.
export function validateGoals(raw){
  const errors={},v={};
  for(const [k,label,lo,hi] of GOAL_FIELDS){
    const s=String(raw?.[k]??'').trim();
    if(s==='')v[k]=null;
    else{const n=wholeIn(s,lo,hi);if(n===null)errors[k]=`Enter a whole number from ${lo} to ${hi}, or leave it empty.`;else v[k]=n}
  }
  return {ok:!Object.keys(errors).length,errors,goals:normGoals({minutes:v.minutes,sessions:Object.fromEntries(MODULES.map(m=>[m,v[m]])),vocab:v.vocab})};
}

// Progress for the week starting `start`, from saved activity only. No double counting:
//  - minutes: every saved session row once (rows are unique by id; a checked task logs no minutes, so tasks are never added on top);
//  - module sessions: one per saved session row of that module (Dashboard entry or completed focus run);
//  - vocabulary: each word once, if its latest review (`lastReview`) falls in the week. A word reviewed several times counts once.
export function weeklyProgress(start,rows,vocab,goals){
  const keys=new Set(weekDays(start)),t0=parseKey(start).getTime(),t1=parseKey(addDays(start,7)).getTime(),seen=new Set(),by={};let total=0;
  for(const r of Array.isArray(rows)?rows:[]){
    if(!r||!keys.has(r.day)||(r.id!=null&&seen.has(r.id)))continue;
    if(r.id!=null)seen.add(r.id);total+=mins(r);
    const f=rowFocus(r);if(MODULES.includes(f)&&mins(r)>0)by[f]=(by[f]||0)+1;
  }
  const words=(Array.isArray(vocab)?vocab:[]).filter(v=>v&&Number.isFinite(+v.lastReview)&&+v.lastReview>=t0&&+v.lastReview<t1).length;
  const g=normGoals(goals);
  const item=(id,label,unit,done,target)=>({id,label,unit,done,target,pct:target?Math.min(100,Math.round(done/target*100)):null,reached:!!target&&done>=target});
  return [item('minutes','Total study minutes','min',total,g.minutes),
    ...MODULES.map(m=>item(m,FOCUS_LABEL[m]+' sessions','sessions',by[m]||0,g.sessions[m])),
    item('vocab','Vocabulary words revised','words',words,g.vocab)];
}

/* ---------- quick navigation (existing routes only; a test checks each against SECTIONS in app.js) ---------- */
export const QUICK=[['#vocabulary','Vocabulary Bank','Words, flashcards and phrases',''],['#tips','Tips & Tricks','Strategies for every module',''],
  ['#bands','Band Score Engine','Estimate your bands',''],['#history','Test History','Your saved attempts',''],
  ['#listening','Listening','Practice hub','listening'],['#reading','Reading','Practice hub','reading'],
  ['#writing','Writing','Practice hub','writing'],['#speaking','Speaking','Practice hub','speaking'],['#pronunciation','Pronunciation','Sounds and shadowing','speaking']];
