// Vocabulary Bank > Band Upgrades, Step 5A: the deterministic spaced-repetition rules. Pure: no DOM, no storage, no clock (every function takes `now`).
// Transparent schedule, counted in LOCAL calendar days (an item rated on any day is due at 00:00 of the target day):
//   Review Later / incorrect recall -> +1 day, ladder reset (streak 0), status review_later  (goes to the Weak queue)
//   1st consecutive successful recall -> +1 day,  learning
//   2nd                                -> +3 days, learning
//   3rd                                -> +7 days, mastered (streak >= 3)
//   4th                                -> +14 days, mastered
//   5th and later                      -> +30 days, mastered
// `streak` = consecutive successful recalls since the last miss; `successCount`/`incorrectCount`/`totalAttempts` are lifetime counters.
export const LADDER=[1,3,7,14,30];
export const MASTER_STREAK=3;
export const STATUS_LIST=['new','learning','review_later','mastered'];
export const normStatus=s=>s==='review'?'review_later':STATUS_LIST.includes(s)?s:'new'; // Steps 3-4B saved "review"
export const intervalDays=streak=>streak>=1?LADDER[Math.min(streak,LADDER.length)-1]:LADDER[0];
const iso=s=>typeof s==='string'&&!Number.isNaN(Date.parse(s));
// Local midnight `n` calendar days after `now`, as ISO text.
export const dayStart=(now,n=0)=>new Date(now.getFullYear(),now.getMonth(),now.getDate()+n).toISOString();
export const blankRow=()=>({status:'new',bookmarked:false,lastReviewedAt:null,nextReviewAt:null,successCount:0,incorrectCount:0,totalAttempts:0,streak:0});
const toDate=n=>n instanceof Date?n:new Date(n);
// One recall attempt. result: 'success' | 'miss'. Returns a NEW row (never mutates). Favourite is kept.
export function applyRecall(row,result,now=new Date()){
  const d=toDate(now),r={...blankRow(),...row,status:normStatus(row?.status)};
  const at=d.toISOString();
  if(result==='success'){
    const streak=(r.streak||0)+1;
    return {...r,status:streak>=MASTER_STREAK?'mastered':'learning',streak,successCount:r.successCount+1,totalAttempts:r.totalAttempts+1,lastReviewedAt:at,nextReviewAt:dayStart(d,intervalDays(streak)),updatedAt:at};
  }
  return {...r,status:'review_later',streak:0,incorrectCount:r.incorrectCount+1,totalAttempts:r.totalAttempts+1,lastReviewedAt:at,nextReviewAt:dayStart(d,LADDER[0]),updatedAt:at};
}
// The manual "Mark as" control. It is NOT a recall attempt: counters and lastReviewedAt are untouched.
export function applyManual(row,status,now=new Date()){
  const d=toDate(now),r={...blankRow(),...row,status:normStatus(row?.status)},st=normStatus(status),at=d.toISOString();
  if(st==='new')return {...r,status:'new',streak:0,nextReviewAt:null,updatedAt:at};
  if(st==='review_later')return {...r,status:'review_later',streak:0,nextReviewAt:dayStart(d,LADDER[0]),updatedAt:at};
  if(st==='mastered'){const streak=Math.max(r.streak||0,MASTER_STREAK);return {...r,status:'mastered',streak,nextReviewAt:dayStart(d,intervalDays(streak)),updatedAt:at}}
  const streak=Math.min(r.streak||0,MASTER_STREAK-1);
  return {...r,status:'learning',streak,nextReviewAt:r.nextReviewAt&&iso(r.nextReviewAt)?r.nextReviewAt:dayStart(d,LADDER[0]),updatedAt:at};
}
// Due = studied (not New) and its review date has arrived. A Review Later row from an older version with no date counts as due now.
export function isDue(row,now=Date.now()){
  if(!row||normStatus(row.status)==='new')return false;
  const t=Date.parse(row.nextReviewAt??row.dueAt);
  if(Number.isNaN(t))return normStatus(row.status)==='review_later';
  return t<=toDate(now).getTime();
}
// Misses = in-session/manual incorrect recalls + wrong drill answers for this word (from drills.errors[id]).
export function missCount(row,drillErrors){
  let n=row?.incorrectCount||0;
  for(const e of Object.values(drillErrors||{}))n+=e?.n||0;
  return n;
}
// Weak / Missed Queue: marked Review Later, or missed 2+ times and not yet back to Mastered. Studied or not; a never-seen word with 2+ drill misses counts too.
export const WEAK_MISSES=2;
export function isWeak(row,drillErrors){
  const st=normStatus(row?.status);
  if(st==='review_later')return true;
  return st!=='mastered'&&missCount(row,drillErrors)>=WEAK_MISSES;
}
export function weakIds(items,progress,drills){
  const errs=drills?.errors||{};
  return items.filter(u=>isWeak(progress?.[u.id],errs[u.id])).map(u=>u.id);
}
// Up to `size` weak ids: due first, then most missed, then dataset order.
export function pickWeak(items,progress,drills,{size=5,now=Date.now()}={}){
  const errs=drills?.errors||{};
  return items.map((u,i)=>({u,i,r:progress?.[u.id],e:errs[u.id]})).filter(x=>isWeak(x.r,x.e))
    .map(x=>({...x,due:isDue(x.r,now)?0:1,miss:missCount(x.r,x.e)}))
    .sort((a,b)=>a.due-b.due||b.miss-a.miss||a.i-b.i).slice(0,size).map(x=>x.u.id);
}
// "Due now" / "Tomorrow" / "In 3 days" from a saved nextReviewAt, by local calendar day.
export function dueLabel(nextReviewAt,now=Date.now()){
  const t=Date.parse(nextReviewAt);if(Number.isNaN(t))return '';
  const a=toDate(now),b=new Date(t),da=new Date(a.getFullYear(),a.getMonth(),a.getDate()).getTime(),db=new Date(b.getFullYear(),b.getMonth(),b.getDate()).getTime();
  const n=Math.round((db-da)/864e5);
  return n<=0?'Due now':n===1?'Tomorrow':`In ${n} days`;
}
