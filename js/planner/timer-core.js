// Study Planner part 3A: Focus Timer engine. Pure logic: no DOM, no clock of its own (every function takes `now`), storage is injectable.
// The countdown is never counted by ticks. It is derived from timestamps, so it stays right across route changes, background tabs and refreshes:
//   elapsed = (running ? now : pausedAt) - startTimestamp - accumulatedPausedMs        remaining = durationMin*60000 - elapsed
// Persisted in localStorage key "planner:timer" (not IndexedDB, so no database change; like the app's theme/filters, it is not part of backup/restore).
// States: idle (nothing running; module and length chosen) | running | paused | done (time ran out; stays until Reset so part 3B can log it).
// Part 3B adds two fields: `sid` (unique id of one run, made at Start) and `logged` (true once the finished run is saved to the study log), so a run can never be logged twice.
// Logging itself lives in sessions-core.js / timer.js; this file stays free of any database.
export const KEY='planner:timer';
export const MODULES=[['listening','Listening'],['reading','Reading'],['writing','Writing'],['speaking','Speaking'],['vocabulary','Vocabulary'],['grammar','Grammar'],['general','General Study']];
export const MODULE_LABEL=Object.fromEntries(MODULES);
export const PRESETS=[25,40,60];
export const DUR_MIN=1, DUR_MAX=240, DEFAULT_MIN=25, DEFAULT_MODULE='general';

const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=(x,min=-Infinity)=>typeof x==='number'&&Number.isFinite(x)&&x>=min;

export const idle=(over={})=>({v:1,status:'idle',module:DEFAULT_MODULE,durationMin:DEFAULT_MIN,custom:false,...over,startTimestamp:null,pausedAt:null,accumulatedPausedMs:0,completedAt:null,sid:null,logged:false});

// Whole minutes DUR_MIN..DUR_MAX. Accepts a number or a numeric string; "25.5", "", "abc", 0 and 241 are rejected.
export function validMinutes(v){
  const s=typeof v==='string'?v.trim():v;
  if(s===''||s===null||s===undefined||typeof s==='boolean')return null;
  const n=Number(s);return Number.isInteger(n)&&n>=DUR_MIN&&n<=DUR_MAX?n:null;
}

// Clean a stored record. Anything damaged or inconsistent falls back to a fresh idle timer; it never throws.
export function normTimer(raw){
  if(!isObj(raw))return idle();
  const module=MODULE_LABEL[raw.module]?raw.module:DEFAULT_MODULE,m=validMinutes(raw.durationMin);
  const base={module,durationMin:m??DEFAULT_MIN,custom:raw.custom===true&&m!==null&&!PRESETS.includes(m)};
  const st=raw.status;
  if(st==='running'||st==='paused'||st==='done'){
    if(m===null||!num(raw.startTimestamp,0)||!num(raw.accumulatedPausedMs,0))return idle(base);
    const sid=typeof raw.sid==='string'&&raw.sid.trim()?raw.sid.trim().slice(0,64):'s'+raw.startTimestamp.toString(36);   // a 3A record without sid gets a stable one
    const o={...idle(base),status:st,startTimestamp:raw.startTimestamp,accumulatedPausedMs:raw.accumulatedPausedMs,sid,logged:st==='done'&&raw.logged===true};
    if(st==='paused'){if(!num(raw.pausedAt,raw.startTimestamp))return idle(base);o.pausedAt=raw.pausedAt}
    if(st==='done'){o.completedAt=num(raw.completedAt,raw.startTimestamp)?raw.completedAt:raw.startTimestamp+raw.accumulatedPausedMs+m*60000}
    return o;
  }
  return idle(base);
}

// What to show right now. A running timer whose time is up reports status 'done' (call finish() to store that).
export function view(s,now){
  const total=s.durationMin*60000;
  if(s.status==='idle')return {status:'idle',totalMs:total,elapsedMs:0,remainingMs:total,pct:0};
  const ref=s.status==='running'?now:s.status==='paused'?s.pausedAt:s.completedAt;
  const elapsed=Math.min(total,Math.max(0,ref-s.startTimestamp-s.accumulatedPausedMs));   // a clock set backwards never gives negative time
  const remaining=total-elapsed,status=s.status==='running'&&remaining<=0?'done':s.status;
  return {status,totalMs:total,elapsedMs:elapsed,remainingMs:remaining,pct:Math.round(elapsed/total*100)};
}

// Transitions. Each returns a new state (or the same one when the action does not apply, e.g. Pause on an idle timer).
export const newSid=now=>'s'+now.toString(36)+Math.random().toString(36).slice(2,8);
export const start=(s,now,sid=newSid(now))=>s.status==='idle'||s.status==='done'?{...s,status:'running',startTimestamp:now,pausedAt:null,accumulatedPausedMs:0,completedAt:null,sid,logged:false}:s;
export const pause=(s,now)=>s.status==='running'&&view(s,now).status==='running'?{...s,status:'paused',pausedAt:Math.max(now,s.startTimestamp)}:s;
export const resume=(s,now)=>s.status==='paused'?{...s,status:'running',accumulatedPausedMs:s.accumulatedPausedMs+Math.max(0,now-s.pausedAt),pausedAt:null}:s;
export const reset=s=>idle({module:s.module,durationMin:s.durationMin,custom:s.custom});
// Store a finished run: completedAt is when the time really ran out, even if the page was closed at that moment.
export const finish=s=>s.status==='running'?{...s,status:'done',completedAt:s.startTimestamp+s.accumulatedPausedMs+s.durationMin*60000}:s;
// A finished run must be saved to the study log before the timer is started again or reset (so no completed session is ever dropped).
export const markLogged=s=>s.status==='done'?{...s,logged:true}:s;
export const canLeave=s=>s.status!=='done'||s.logged===true;
// Choose module / length. Only while idle (or done, which starts a new choice from idle).
export function configure(s,{module,durationMin,custom}={}){
  if(s.status==='running'||s.status==='paused')return s;
  const m=durationMin===undefined?s.durationMin:validMinutes(durationMin);
  if(m===null)return s;
  const mod=module===undefined?s.module:MODULE_LABEL[module]?module:s.module;
  return idle({module:mod,durationMin:m,custom:custom===undefined?s.custom:custom===true&&!PRESETS.includes(m)});
}

// "MM:SS" (minutes keep counting past 59: 60:00, 120:00). Rounds UP so 0:00 only shows when really finished.
export function fmt(ms){const t=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(t/60),r=t%60;return String(m).padStart(2,'0')+':'+String(r).padStart(2,'0')}

// Storage (injectable for tests). Failures never throw: an unavailable or full localStorage just means the timer is not remembered.
const ls=()=>{try{return globalThis.localStorage}catch{return null}};
export function loadTimer(store=ls()){try{const t=store&&store.getItem(KEY);return normTimer(t?JSON.parse(t):null)}catch{return idle()}}
export function saveTimer(s,store=ls()){try{store.setItem(KEY,JSON.stringify(s));return true}catch{return false}}
