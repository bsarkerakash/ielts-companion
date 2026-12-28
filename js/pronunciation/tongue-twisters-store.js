// Tongue Twisters: isolated storage. Pure + injectable; no DOM, no IndexedDB.
// ONE localStorage key, 'ielts_tongue_twisters_v1' = {version:1, preferences, personalBests, progression, attemptHistory, selfAssessments}.
// Reading never writes. Missing or damaged data reads as empty; the first write after damaged data keeps the old text under KEY+'_bad'.
// Data from a newer version is never overwritten. Settings & Backup carries this key through backupValue() (js/db.js).
export const KEY='ielts_tongue_twisters_v1', VERSION=1, HISTORY_CAP=50;
export const WINDOWS=[30,45,60];
export const LEVELS=['all','beginner','intermediate','advanced','marathon'];
export const RATINGS=['needs-improvement','fair','clear'];

const TWISTER=/^tt-[biam]\d{2}$/, ATTEMPT=/^[A-Za-z0-9][\w-]{0,39}$/;
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const count=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
const stamp=v=>Number.isFinite(v)&&v>0;

export const empty=()=>({version:VERSION,preferences:{difficulty:'all',seconds:30},personalBests:{},progression:{},attemptHistory:[],selfAssessments:{}});

// Rebuilds the record from a whitelist: unknown fields and unusable rows are dropped.
export function normalize(o){
  const out=empty(), src=obj(o), pref=obj(src.preferences);
  if(LEVELS.includes(pref.difficulty))out.preferences.difficulty=pref.difficulty;
  if(WINDOWS.includes(pref.seconds))out.preferences.seconds=pref.seconds;
  for(const [id,r] of Object.entries(obj(src.personalBests))){
    if(!TWISTER.test(id))continue;
    const best={};
    for(const s of WINDOWS){const b=obj(r)[s];if(b&&count(b.reps,999)&&stamp(b.at))best[s]={reps:b.reps,at:b.at}}
    if(Object.keys(best).length)out.personalBests[id]=best;
  }
  for(const [id,r] of Object.entries(obj(src.progression)))
    if(TWISTER.test(id)&&r&&count(r.attempts,1e6)&&r.attempts>0&&stamp(r.lastAt))out.progression[id]={attempts:r.attempts,lastAt:r.lastAt};
  const seen=new Set(), rows=[];
  for(const a of Array.isArray(src.attemptHistory)?src.attemptHistory:[]){
    if(!a||typeof a.id!=='string'||!ATTEMPT.test(a.id)||seen.has(a.id))continue;
    if(!TWISTER.test(a.twisterId)||!WINDOWS.includes(a.seconds)||!count(a.reps,999)||!stamp(a.at))continue;
    seen.add(a.id);rows.push({id:a.id,twisterId:a.twisterId,seconds:a.seconds,reps:a.reps,at:a.at});
  }
  out.attemptHistory=rows.slice(-HISTORY_CAP); // oldest first
  const marks=obj(src.selfAssessments);
  for(const {id} of out.attemptHistory){ // an assessment lives only as long as its attempt
    const m=Object.hasOwn(marks,id)?marks[id]:null;
    if(m&&RATINGS.includes(m.rating)&&stamp(m.at))out.selfAssessments[id]={rating:m.rating,at:m.at};
  }
  return out;
}

// status: 'empty' | 'ok' | 'damaged' | 'newer'. Never throws.
export function parse(raw){
  if(raw==null||raw==='')return {status:'empty',data:empty()};
  try{
    const o=JSON.parse(raw);
    if(o&&typeof o==='object'&&!Array.isArray(o)){
      if(o.version===VERSION)return {status:'ok',data:normalize(o)};
      if(Number.isInteger(o.version)&&o.version>VERSION)return {status:'newer',data:empty()};
    }
  }catch{}
  return {status:'damaged',data:empty()};
}

// Backup export and restore validation: a clean JSON string, or null when there is nothing safe to carry.
export function backupValue(raw){
  if(typeof raw!=='string')return null;
  const r=parse(raw);
  return r.status==='ok'?JSON.stringify(r.data):null;
}

export function createTwisterStore(d={}){
  const store=()=>{try{return d.storage||globalThis.localStorage||null}catch{return null}};
  const now=d.now||Date.now;
  function open(){
    try{const s=store();if(!s)return {status:'unavailable',data:empty()};const raw=s.getItem(KEY);return {...parse(raw),raw,s}}
    catch{return {status:'unavailable',data:empty()}}
  }
  const read=()=>{const {status,data}=open();return {status,data}};
  function change(fn){
    const r=open();
    if(!r.s)return {ok:false,code:'storage'};
    if(r.status==='newer')return {ok:false,code:'newer'};
    const extra=fn(r.data);
    if(extra.ok===false)return extra;
    try{
      const next=JSON.stringify(normalize(r.data));
      if(r.raw&&(r.status==='damaged'||JSON.stringify(parse(r.raw).data)!==r.raw))r.s.setItem(KEY+'_bad',r.raw);
      r.s.setItem(KEY,next);
      return {ok:true,...extra};
    }catch{return {ok:false,code:'storage'}}
  }

  const setPreferences=patch=>change(data=>{
    const p={...data.preferences,...obj(patch)};
    if(!LEVELS.includes(p.difficulty)||!WINDOWS.includes(p.seconds))return {ok:false,code:'invalid'};
    data.preferences=p;return {};
  });
  const recordAttempt=({twisterId,seconds,reps}={})=>change(data=>{
    if(!TWISTER.test(twisterId)||!WINDOWS.includes(seconds)||!count(reps,999))return {ok:false,code:'invalid'};
    const at=now(), used=new Set(data.attemptHistory.map(a=>a.id));
    let n=0, id=`${at}-${n}`;while(used.has(id))id=`${at}-${++n}`;
    data.attemptHistory.push({id,twisterId,seconds,reps,at});
    data.progression[twisterId]={attempts:(data.progression[twisterId]?.attempts||0)+1,lastAt:at};
    const best=data.personalBests[twisterId]??={}, newBest=reps>0&&(!best[seconds]||reps>best[seconds].reps);
    if(newBest)best[seconds]={reps,at};
    return {id,newBest};
  });
  const assess=(attemptId,rating)=>change(data=>{
    if(!RATINGS.includes(rating)||!data.attemptHistory.some(a=>a.id===attemptId))return {ok:false,code:'invalid'};
    data.selfAssessments[attemptId]={rating,at:now()};return {};
  });
  return {read,setPreferences,recordAttempt,assess};
}

export const twisterStore=createTwisterStore();
