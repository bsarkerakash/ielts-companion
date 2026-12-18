// Study Planner part 3B: completed focus sessions and study-minute totals. Pure logic (the database is passed in, so Node tests use a fake).
// Storage: the EXISTING IndexedDB store "sessions" (database still v1, no new store), the same one the Dashboard "Log a study session" form writes and the
// planner header reads for "Studied today". A timer row keeps the Dashboard shape {day, area, minutes, note} and adds
// {id:'timer:<sid>', src:'timer', sid, module, durationMin, completedAt (ISO), dateKey}. Because the id is built from the run's `sid`, saving the same run again
// (refresh, second tab, double completion) overwrites the same row: it can never be counted twice. Rows are in backup/restore like all sessions.
// Only a run that ran its full time is ever logged; paused, reset or abandoned time is never written.
import {dayKey} from './store.js';
import {MODULE_LABEL,validMinutes} from './timer-core.js';

export const SRC='timer';
// Dashboard "area" values: its list has no "general", so General Study is saved there as "other" (the planner still shows General Study from `module`).
const AREA={general:'other'};
export const rowId=sid=>'timer:'+sid;
export const modClass=m=>['listening','reading','writing','speaking'].includes(m)?m:m==='general'?'tm-general':'tm-accent';

// Study-log row for a finished timer state, or null when the state is not a genuinely finished, valid run.
export function makeRow(s){
  if(!s||s.status!=='done'||typeof s.sid!=='string'||!s.sid)return null;
  const m=validMinutes(s.durationMin);
  if(m===null||!MODULE_LABEL[s.module]||!Number.isFinite(s.completedAt)||s.completedAt<=0)return null;
  const day=dayKey(s.completedAt);
  return {id:rowId(s.sid),day,area:AREA[s.module]||s.module,minutes:m,note:'Focus timer',src:SRC,sid:s.sid,module:s.module,durationMin:m,completedAt:new Date(s.completedAt).toISOString(),dateKey:day};
}

// Save a finished run once. db = {get, put} (js/db.js). Returns {ok, duplicate, row, reason?}; a database error is thrown to the caller.
export async function logSession(s,db){
  const row=makeRow(s);if(!row)return {ok:false,duplicate:false,row:null,reason:'not-complete'};
  const have=await db.get('sessions',row.id);
  if(have)return {ok:true,duplicate:true,row:have};
  await db.put('sessions',row);
  return {ok:true,duplicate:false,row};
}

// Monday..Sunday date keys of the week that contains `now` (local time, same key as Dashboard and header).
export function weekKeys(now){
  const d=new Date(now),iso=d.getDay()||7;
  return Array.from({length:7},(_,i)=>dayKey(new Date(d.getFullYear(),d.getMonth(),d.getDate()-iso+i+1)));
}
const minutes=r=>r&&Number.isFinite(+r.minutes)&&+r.minutes>0?+r.minutes:0;

// Totals over ALL saved sessions (Dashboard entries and timer runs), the same rule as the header's "Studied today".
export function totals(rows,now,goal){
  const list=Array.isArray(rows)?rows:[],keys=weekKeys(now),today=dayKey(now),by=Object.fromEntries(keys.map(k=>[k,0]));
  for(const r of list){const k=r&&r.day;if(k in by)by[k]+=minutes(r)}
  const todayMin=list.reduce((n,r)=>n+(r&&r.day===today?minutes(r):0),0),weekMin=keys.reduce((n,k)=>n+by[k],0);
  const g=Number.isFinite(goal)&&goal>0?goal:null;
  return {today,todayMin,weekMin,weekKeys:keys,goal:g,pct:g?Math.min(100,Math.round(todayMin/g*100)):null,reached:g?todayMin>=g:false,leftMin:g?Math.max(0,g-todayMin):null};
}

// Completed focus sessions only (rows made by the timer), newest first. Damaged rows are skipped.
export function focusSessions(rows){
  return (Array.isArray(rows)?rows:[]).filter(r=>r&&r.src===SRC&&MODULE_LABEL[r.module]&&validMinutes(r.durationMin)!==null&&Number.isFinite(Date.parse(r.completedAt)))
    .map(r=>({id:r.id,module:r.module,minutes:r.durationMin,completedAt:Date.parse(r.completedAt),day:r.day})).sort((a,b)=>b.completedAt-a.completedAt);
}
