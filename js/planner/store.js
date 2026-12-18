// Study Planner: saved settings and pure helpers (no DOM, so Node tests can import it).
// Planner settings live in the kv record "planner:settings", so backup, restore and erase include them.
// Target band and exam date are NOT stored here: they belong to profile/me and are shared with the Dashboard and Profile.
import * as DB from '../db.js';

export const KEY='planner:settings';
// ISO weekday numbers: Monday 1 ... Sunday 7.
export const DAYS=[[1,'Mon','Monday'],[2,'Tue','Tuesday'],[3,'Wed','Wednesday'],[4,'Thu','Thursday'],[5,'Fri','Friday'],[6,'Sat','Saturday'],[7,'Sun','Sunday']];
export const GOAL_MIN=5, GOAL_MAX=720; // same range as the Profile "Daily study minutes" field

export const dayKey=d=>new Date(d).toLocaleDateString('en-CA'); // same local-date key the Dashboard uses for sessions.day
export const isoDay=d=>{const g=new Date(d).getDay();return g===0?7:g};

const goalOf=n=>{const v=Math.round(+n);return Number.isFinite(v)&&v>=GOAL_MIN&&v<=GOAL_MAX?v:null};
export const validDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const x=new Date(s+'T00:00');return !isNaN(x)&&dayKey(x)===s};

// Settings shape: {id, dailyMinutes: number|null (null = not chosen yet, fall back to the profile value), activeDays: [1..7]}.
// Every day is active until the learner turns one off.
export function normSettings(raw){
  const days=[...new Set((Array.isArray(raw?.activeDays)?raw.activeDays:[]).map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=7))].sort((a,b)=>a-b);
  return {id:KEY,dailyMinutes:goalOf(raw?.dailyMinutes),activeDays:days.length?days:[1,2,3,4,5,6,7]};
}
export const loadSettings=async()=>normSettings(await DB.get('kv',KEY));
export const saveSettings=s=>DB.put('kv',normSettings(s));

// The goal in force: the planner's own value, else the one in the profile, else none (the UI then asks for one).
export const effectiveGoal=(settings,profile)=>settings.dailyMinutes??goalOf(profile?.dailyMinutes);

// Whole days from today to the exam date (negative once passed); null when no valid date is saved.
export function daysUntil(examDate,now=Date.now()){
  if(!validDate(String(examDate||'')))return null;
  return Math.round((new Date(examDate+'T00:00')-new Date(dayKey(now)+'T00:00'))/864e5);
}
export const minutesOn=(sessions,key)=>(sessions||[]).reduce((t,s)=>t+(s&&s.day===key&&Number.isFinite(+s.minutes)?+s.minutes:0),0);
export const isActiveDay=(settings,d=Date.now())=>settings.activeDays.includes(isoDay(d));
export const greeting=(hour)=>hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';
export const longDate=s=>new Date(s+'T00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});

// Checks the three quick controls. Target and exam date may be left empty (= not set); the goal may not.
export function validate({target,examDate,goal}){
  const errors={},values={};
  const t=String(target??'').trim();
  if(t==='')values.target='';
  else{const n=+t;if(n>=4&&n<=9&&Number.isInteger(n*2))values.target=n;else errors.target='Enter a band from 4 to 9 in steps of 0.5, or leave it empty.'}
  const d=String(examDate??'').trim();
  if(d===''||validDate(d))values.examDate=d;else errors.examDate='Enter a valid date.';
  const g=String(goal??'').trim(),gn=+g;
  if(g!==''&&Number.isInteger(gn)&&gn>=GOAL_MIN&&gn<=GOAL_MAX)values.goal=gn;else errors.goal=`Enter whole minutes from ${GOAL_MIN} to ${GOAL_MAX}.`;
  return {ok:!Object.keys(errors).length,errors,values};
}

// ---------------------------------------------------------------------------------------------------------------------
// Today's Study Plan (part 2A): manual tasks. Pure helpers, no DOM.
// Stored in ONE kv record "planner:tasks" = {id, day, tasks:[task]}, so backup, restore and erase include it like the settings.
// `day` is the local date key the tasks were last used on. When it is not today, the checklist starts unchecked again
// (see rollover). Tasks are never deleted by the date change.
// Task: {id, title, module, description, durationMin, completed, isCustom, route, createdAt}
//   module: listening | reading | writing | speaking     route: the app page to open (hash), e.g. "#reading"
//   isCustom: true for tasks the learner typed in; later parts will add generated tasks with isCustom:false.
// ---------------------------------------------------------------------------------------------------------------------
export const TASKS_KEY='planner:tasks';
export const TASK_MODULES=[['listening','Listening'],['reading','Reading'],['writing','Writing'],['speaking','Speaking']];
export const MODULE_LABEL=Object.fromEntries(TASK_MODULES);
export const TITLE_MAX=80, DESC_MAX=200, DUR_MIN=5, DUR_MAX=240;

export const routeFor=m=>MODULE_LABEL[m]?'#'+m:'#planner';
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const dur=n=>{const v=+n;return Number.isInteger(v)&&v>=DUR_MIN&&v<=DUR_MAX?v:null};

// Checks the add form ({title, module, durationMin, description}) or, with {edit:true}, only the editable fields (title, durationMin).
export function validateTask(raw,{edit=false}={}){
  const errors={},values={};
  const t=clean(raw?.title);
  if(!t)errors.title='Enter a task title.';else if(t.length>TITLE_MAX)errors.title=`Keep the title to ${TITLE_MAX} characters or fewer.`;else values.title=t;
  const ds=String(raw?.durationMin??'').trim(),d=dur(ds);
  if(ds!==''&&d!==null)values.durationMin=d;else errors.durationMin=`Enter whole minutes from ${DUR_MIN} to ${DUR_MAX}.`;
  if(!edit){
    const m=String(raw?.module??'').trim();
    if(MODULE_LABEL[m])values.module=m;else errors.module='Choose a module.';
    const de=clean(raw?.description);
    if(de.length>DESC_MAX)errors.description=`Keep the note to ${DESC_MAX} characters or fewer.`;else values.description=de;
  }
  return {ok:!Object.keys(errors).length,errors,values};
}

const newId=()=>'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
// Builds a custom task from VALID values (see validateTask).
export const makeTask=(v,now=Date.now())=>({id:newId(),title:v.title,module:v.module,description:v.description||'',durationMin:v.durationMin,completed:false,isCustom:true,route:routeFor(v.module),createdAt:now});

// Cleans one stored task; null when it cannot be repaired (so one bad row never breaks the list).
export function normTask(raw){
  if(!raw||typeof raw!=='object')return null;
  const title=clean(raw.title).slice(0,TITLE_MAX),module=String(raw.module??''),d=dur(raw.durationMin);
  if(!title||!MODULE_LABEL[module]||d===null||!raw.id)return null;
  return {id:String(raw.id),title,module,description:clean(raw.description).slice(0,DESC_MAX),durationMin:d,completed:raw.completed===true,isCustom:raw.isCustom!==false,
    route:typeof raw.route==='string'&&raw.route.startsWith('#')?raw.route:routeFor(module),createdAt:Number.isFinite(+raw.createdAt)?+raw.createdAt:0,...(raw.edited===true&&raw.isCustom===false?{edited:true}:{})};
}
export function normTasks(raw){
  const seen=new Set(),tasks=[];
  for(const r of Array.isArray(raw?.tasks)?raw.tasks:[]){const t=normTask(r);if(t&&!seen.has(t.id)){seen.add(t.id);tasks.push(t)}}
  return {id:TASKS_KEY,day:validDate(String(raw?.day||''))?raw.day:'',tasks};
}
// A new day starts the checklist unchecked; the tasks themselves stay.
export const rollover=(rec,today=dayKey(Date.now()))=>rec.day===today?rec:{id:TASKS_KEY,day:today,tasks:rec.tasks.map(t=>t.completed?{...t,completed:false}:t)};
export const loadTasks=async(today=dayKey(Date.now()))=>rollover(normTasks(await DB.get('kv',TASKS_KEY)),today);
export const saveTasks=rec=>DB.put('kv',normTasks(rec));

// Each returns a NEW task list (the input is never changed).
export const toggleTask=(ts,id)=>ts.map(t=>t.id===id?{...t,completed:!t.completed}:t);
// Editing a generated (recommended) task marks it edited:true, so Regenerate never overwrites or removes the learner's change (part 2C-2).
export const editTask=(ts,id,{title,durationMin})=>ts.map(t=>t.id===id?{...t,title,durationMin,...(t.isCustom===false?{edited:true}:{})}:t);
export const removeTask=(ts,id)=>ts.filter(t=>t.id!==id);
export const resetChecklist=ts=>ts.map(t=>t.completed?{...t,completed:false}:t);
export function taskStats(ts){
  const done=ts.filter(t=>t.completed);
  return {total:ts.length,done:done.length,plannedMin:ts.reduce((s,t)=>s+t.durationMin,0),doneMin:done.reduce((s,t)=>s+t.durationMin,0)};
}
