// Vocabulary Bank > Band Upgrades: isolated storage (Step 1). Pure + injectable; no DOM, no IndexedDB, no other localStorage key.
// ONE localStorage key holds everything: 'ielts_vocabulary_upgrades_v1' = {version:1, progress:{[upgradeId]:{status, bookmarked, updatedAt}}}.
// It is separate from the Vocabulary Bank's IndexedDB 'vocab' store, 'ielts_error_notebook_v1', 'ielts_personal_library_v1' and
// Settings & Backup (like those localStorage keys it is NOT in backup/restore/erase). Reading never writes; the key is created by the first real save.
// Step 1 shipped the API; Step 3 adds the browse UI that saves favourites/status. Step 3 additions are OPTIONAL and additive (version stays 1): row fields `dueAt`;
// top-level `activity` {YYYY-MM-DD:[ids studied that day]} and `session` {queueIds[<=5],currentIndex,answers,completedIds,startedAt,topic?,open?,finishedAt?}. They are only written once they hold data, so older files read/write unchanged.
// Step 4B adds one more OPTIONAL top-level field, `drills` {stats,errors,log,run} (practice-drill attempts; see cleanDrills). Drills never change a word's status, favourites or activity.
import {normStatus,STATUS_LIST,applyRecall,applyManual,blankRow,MASTER_STREAK} from './vocab-upgrades-srs.js';
// Step 5A: rows also carry the spaced-repetition fields {lastReviewedAt,nextReviewAt,successCount,incorrectCount,totalAttempts,streak} (see vocab-upgrades-srs.js).
// Older rows migrate in memory on read (status 'review' -> 'review_later', dueAt -> nextReviewAt, counters 0) and are rewritten in the new shape by the next save.
export const KEY='ielts_vocabulary_upgrades_v1';
export const VERSION=1;
export const EVENT='ielts:vocab-upgrades-change';
export const STATUSES=STATUS_LIST; // 'review_later' = Review Later (saved as 'review' before Step 5A; still read)
export const SESSION_SIZE=5;
export const LIMITS_ACTIVITY={days:400,perDay:200};
export const LIMITS={id:80,items:5000,bytes:1500000};
const dayOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'));
export const dayKey=(d=new Date())=>{const x=d instanceof Date?d:new Date(d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`};
const MESSAGES={'storage-unavailable':'This browser is blocking storage, so Band Upgrades progress cannot be saved.',
  'newer-version':'Saved Band Upgrades data comes from a newer version of the app, so it was left unchanged.',
  'too-large':'Band Upgrades progress is too large to save.','write-failed':'Could not save to this browser\u2019s storage.',
  'invalid':'That upgrade id or status is not valid.','limit':'Too many saved Band Upgrades items.'};
const nowIso=()=>new Date().toISOString();
const isoOk=s=>typeof s==='string'&&!Number.isNaN(Date.parse(s));
// Ids come from the offline dataset (Step 2): letters, digits and . _ : - only, never renumbered.
export const idOf=x=>{const s=typeof x==='string'?x.trim():'';return s&&s.length<=LIMITS.id&&/^[A-Za-z0-9._:-]+$/.test(s)?s:''};
// Whitelist: anything else (including audio-like or object values) is dropped, never stored.
export function cleanProgress(x,now=nowIso){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const status=normStatus(x.status),cnt=n=>Number.isInteger(n)&&n>=0?Math.min(n,1000000):0;
  const successCount=cnt(x.successCount),incorrectCount=cnt(x.incorrectCount);
  let streak=Number.isInteger(x.streak)&&x.streak>=0?Math.min(x.streak,1000000):(status==='mastered'?MASTER_STREAK:0);
  if(status==='new'||status==='review_later')streak=0;else if(status==='mastered')streak=Math.max(streak,MASTER_STREAK);else streak=Math.min(streak,MASTER_STREAK-1);
  const next=isoOk(x.nextReviewAt)?x.nextReviewAt:isoOk(x.dueAt)?x.dueAt:null; // dueAt = the pre-5A name
  return {status,bookmarked:x.bookmarked===true,updatedAt:isoOk(x.updatedAt)?x.updatedAt:now(),
    lastReviewedAt:isoOk(x.lastReviewedAt)?x.lastReviewedAt:null,nextReviewAt:status==='new'?null:next,
    successCount,incorrectCount,totalAttempts:Math.max(cnt(x.totalAttempts),successCount+incorrectCount),streak};
}
// activity: {day:[ids]} (distinct words studied per local day, capped); session: {ids,index,startedAt,topic?} or null. Anything else is dropped.
export function cleanActivity(x){
  const out={};if(!x||typeof x!=='object'||Array.isArray(x))return out;
  const days=Object.keys(x).filter(dayOk).sort().slice(-LIMITS_ACTIVITY.days);
  for(const d of days){const a=Array.isArray(x[d])?[...new Set(x[d].map(idOf).filter(Boolean))].slice(0,LIMITS_ACTIVITY.perDay):[];if(a.length)out[d]=a}
  return out;
}
// Step 4A session: {queueIds[<=5], currentIndex, answers:{[id]:{text?,revealed?,result?:'got'|'review',from?:status}}, completedIds (= queue ids that have a result), startedAt, topic?, open?, finishedAt?}.
// Step 3 sessions ({ids,index,startedAt,topic}) are still read (as an unopened session with no answers) and are rewritten in the new shape on the next save.
export const RESULTS=['got','review'];
export const LIMITS_SESSION={text:500};
export function cleanSession(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const src=Array.isArray(x.queueIds)?x.queueIds:Array.isArray(x.ids)?x.ids:null;if(!src)return null;
  const queueIds=[...new Set(src.map(idOf).filter(Boolean))].slice(0,SESSION_SIZE);if(!queueIds.length)return null;
  const ci=Number.isInteger(x.currentIndex)?x.currentIndex:Number.isInteger(x.index)?x.index:0;
  const answers={};
  if(x.answers&&typeof x.answers==='object'&&!Array.isArray(x.answers))for(const id of queueIds){
    const r=x.answers[id];if(!r||typeof r!=='object'||Array.isArray(r))continue;
    const o={};
    if(typeof r.text==='string'&&r.text)o.text=r.text.slice(0,LIMITS_SESSION.text);
    if(r.revealed===true||RESULTS.includes(r.result))o.revealed=true;
    if(RESULTS.includes(r.result))o.result=r.result;
    if(STATUSES.includes(normStatus(r.from))&&r.from)o.from=normStatus(r.from);
    if(Object.keys(o).length)answers[id]=o;
  }
  const completedIds=queueIds.filter(id=>answers[id]?.result);
  const out={queueIds,currentIndex:ci>=0&&ci<queueIds.length?ci:0,answers,completedIds,startedAt:isoOk(x.startedAt)?x.startedAt:nowIso()};
  if(typeof x.topic==='string'&&x.topic.length<=40)out.topic=x.topic;
  if(x.open===true)out.open=true;
  if(x.kind==='weak')out.kind='weak'; // Step 5A: started from Practice Weak Items
  if(completedIds.length===queueIds.length&&isoOk(x.finishedAt))out.finishedAt=x.finishedAt;
  return out;
}
// ---- Step 4B: practice drills ------------------------------------------------------------------------------------------------------------
// drills = {stats:{[mode]:{attempts,correct,wrong,revealed,lastAt?}}, errors:{[id]:{[mode]:{n,lastAt?}}} (wrong answers only), log:[{at,mode,id,result}] (last 300),
//           run?:{mode,topic?,asked,correct,wrong,revealed,seen[<=250 ids],startedAt}} (the current drill; Reset Drill clears only this).
// Rebuilt from a whitelist on every read; written only once it holds data; never touches progress rows, favourites or activity.
export const DRILL_IDS=['upgrade','best','colloc','mistake','speaking','writing'];
export const DRILL_RESULTS=['correct','wrong','revealed'];
export const LIMITS_DRILLS={log:300,errors:200,seen:250,count:1000000};
const cnt=n=>Number.isInteger(n)&&n>=0?Math.min(n,LIMITS_DRILLS.count):0;
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function cleanDrills(x){
  const out={stats:{},errors:{},log:[]};
  if(!isObj(x))return out;
  if(isObj(x.stats))for(const m of DRILL_IDS){
    const r=x.stats[m];if(!isObj(r))continue;
    const row={attempts:cnt(r.attempts),correct:cnt(r.correct),wrong:cnt(r.wrong),revealed:cnt(r.revealed)};
    if(isoOk(r.lastAt))row.lastAt=r.lastAt;
    if(row.attempts||row.correct||row.wrong||row.revealed)out.stats[m]=row;
  }
  if(isObj(x.errors)){
    let n=0;
    for(const [k,v] of Object.entries(x.errors)){
      const id=idOf(k);if(!id||!isObj(v)||n>=LIMITS_DRILLS.errors)continue;
      const row={};
      for(const m of DRILL_IDS){const e=v[m];if(isObj(e)&&cnt(e.n)>0){row[m]={n:cnt(e.n)};if(isoOk(e.lastAt))row[m].lastAt=e.lastAt}}
      if(Object.keys(row).length){out.errors[id]=row;n++}
    }
  }
  if(Array.isArray(x.log))out.log=x.log.filter(e=>isObj(e)&&isoOk(e.at)&&DRILL_IDS.includes(e.mode)&&idOf(e.id)&&DRILL_RESULTS.includes(e.result)).map(e=>({at:e.at,mode:e.mode,id:idOf(e.id),result:e.result})).slice(-LIMITS_DRILLS.log);
  const r=x.run;
  if(isObj(r)&&DRILL_IDS.includes(r.mode)){
    const run={mode:r.mode,asked:cnt(r.asked),correct:cnt(r.correct),wrong:cnt(r.wrong),revealed:cnt(r.revealed),
      seen:Array.isArray(r.seen)?[...new Set(r.seen.map(idOf).filter(Boolean))].slice(0,LIMITS_DRILLS.seen):[],startedAt:isoOk(r.startedAt)?r.startedAt:nowIso()};
    if(typeof r.topic==='string'&&r.topic&&r.topic.length<=40&&r.topic!=='All')run.topic=r.topic;
    out.run=run;
  }
  return out;
}
export const hasDrills=d=>!!d&&(Object.keys(d.stats||{}).length>0||Object.keys(d.errors||{}).length>0||(d.log||[]).length>0||!!d.run);
export function createUpgradesStore({storage,notify}={}){
  const store=()=>{try{return storage||globalThis.localStorage||null}catch{return null}};
  const fire=d=>{try{(notify||(x=>globalThis.dispatchEvent?.(new CustomEvent(EVENT,{detail:x}))))(d)}catch{}};
  const empty=extra=>({progress:{},activity:{},session:null,drills:cleanDrills(null),damaged:false,dropped:0,newer:false,unavailable:false,migrated:false,raw:null,...extra});
  // -> {progress, damaged, dropped, newer, unavailable, migrated, raw}. Never writes.
  const read=()=>{
    const s=store();let raw=null;
    try{raw=s?s.getItem(KEY):null}catch{return empty({unavailable:true})}
    if(!s)return empty({unavailable:true});
    if(raw==null||raw==='')return empty({raw});
    let d;try{d=JSON.parse(raw)}catch{return empty({damaged:true,raw})}
    if(!d||typeof d!=='object'||Array.isArray(d))return empty({damaged:true,raw});
    const hasV=Object.prototype.hasOwnProperty.call(d,'version');
    if(hasV&&!(Number.isInteger(d.version)&&d.version>=1))return empty({damaged:true,raw});
    if('progress' in d&&(!d.progress||typeof d.progress!=='object'||Array.isArray(d.progress)))return empty({damaged:true,raw});
    const src=d.progress||{},out={};let dropped=0;
    for(const [k,v] of Object.entries(src)){const id=idOf(k),c=id&&cleanProgress(v);if(c)out[id]=c;else dropped++}
    return {progress:out,activity:cleanActivity(d.activity),session:cleanSession(d.session),drills:cleanDrills(d.drills),damaged:false,dropped,newer:hasV&&d.version>VERSION,unavailable:false,migrated:!hasV,raw};
  };
  // The single place that writes. Unreadable text, or readable text whose rows were dropped, is kept once under KEY+'_bad'.
  const write=(progress,prev,extra)=>{
    const s=store();
    if(!s||prev.unavailable)return {ok:false,code:'storage-unavailable'};
    if(prev.newer)return {ok:false,code:'newer-version'};
    const act=extra&&'activity' in extra?extra.activity:prev.activity,ses=extra&&'session' in extra?extra.session:prev.session,drl=extra&&'drills' in extra?extra.drills:prev.drills;
    const doc={version:VERSION,progress};if(act&&Object.keys(act).length)doc.activity=act;if(ses)doc.session=ses;if(hasDrills(drl))doc.drills=drl; // every write keeps the saved drills
    const text=JSON.stringify(doc);
    if(text.length>LIMITS.bytes)return {ok:false,code:'too-large'};
    try{
      if((prev.damaged||prev.dropped>0)&&prev.raw&&s.getItem(KEY+'_bad')==null)s.setItem(KEY+'_bad',prev.raw);
      s.setItem(KEY,text);return {ok:true};
    }catch{return {ok:false,code:'write-failed'}}
  };
  const fail=w=>({ok:false,code:w.code,message:MESSAGES[w.code]||MESSAGES['write-failed']});
  const getProgress=id=>read().progress[idOf(id)]||null;
  // setProgress(id,{status?,bookmarked?}) -> {ok,progress} | {ok:false,code,message}. Unchanged = no write.
  function setProgress(id,patch){
    const k=idOf(id),p=patch&&typeof patch==='object'?patch:{};
    if(!k||('status' in p&&!STATUSES.includes(p.status))||('bookmarked' in p&&typeof p.bookmarked!=='boolean'))return {ok:false,code:'invalid',message:MESSAGES.invalid};
    const cur=read(),old=cur.progress[k];
    if(!old&&Object.keys(cur.progress).length>=LIMITS.items)return {ok:false,code:'limit',message:MESSAGES.limit};
    let row={...blankRow(),...(old||{})};
    // A manual status change reschedules (applyManual); it is not a recall attempt. A favourite toggle never touches the schedule.
    if('status' in p&&p.status!==row.status)row=applyManual(row,p.status,new Date());
    if('bookmarked' in p&&p.bookmarked!==row.bookmarked)row={...row,bookmarked:p.bookmarked,updatedAt:nowIso()};
    if(old&&JSON.stringify(cleanProgress(row))===JSON.stringify(old))return {ok:true,unchanged:true,progress:old};
    const w=write({...cur.progress,[k]:cleanProgress(row)},cur);
    if(!w.ok)return fail(w);
    fire({type:'progress',id:k});return {ok:true,progress:cleanProgress(row)};
  }
  // markStudied(id,day?) -> records that this word was studied today (distinct ids per local day). Used when the learner sets a studied status; Step 4A will call it per reviewed word.
  function markStudied(id,day=dayKey()){
    const k=idOf(id);if(!k||!dayOk(day))return {ok:false,code:'invalid',message:MESSAGES.invalid};
    const cur=read(),list=cur.activity[day]||[];
    if(list.includes(k))return {ok:true,unchanged:true};
    if(list.length>=LIMITS_ACTIVITY.perDay)return {ok:true,unchanged:true};
    const w=write(cur.progress,cur,{activity:cleanActivity({...cur.activity,[day]:[...list,k]})});
    if(!w.ok)return fail(w);
    fire({type:'activity',id:k});return {ok:true};
  }
  // startSession(ids,topic?) saves an unfinished session (max 5 ids); clearSession() removes it. Step 4A will advance `index` through the same API.
  function startSession(ids,topic,kind){
    const s=cleanSession({queueIds:ids,currentIndex:0,answers:{},startedAt:nowIso(),topic,open:true,kind});
    if(!s)return {ok:false,code:'invalid',message:MESSAGES.invalid};
    const cur=read(),w=write(cur.progress,cur,{session:s});
    if(!w.ok)return fail(w);
    fire({type:'session'});return {ok:true,session:s};
  }
  // updateSession(patch): {currentIndex?, open?, answers?:{[id]:{text?,revealed?}}}. Saves at once; unchanged = no write. Ratings go through rateCard (they also change a word's status).
  function updateSession(patch){
    const cur=read(),p=patch&&typeof patch==='object'?patch:{};
    if(!cur.session)return {ok:false,code:'invalid',message:MESSAGES.invalid};
    const raw={...cur.session,answers:{...cur.session.answers}};
    if('currentIndex' in p)raw.currentIndex=p.currentIndex;
    if('open' in p){if(p.open)raw.open=true;else delete raw.open}
    for(const [id,a] of Object.entries(p.answers||{})){
      if(!raw.queueIds.includes(id)||!a||typeof a!=='object')return {ok:false,code:'invalid',message:MESSAGES.invalid};
      const keep={...raw.answers[id]};if('text' in a)keep.text=String(a.text??'');if(a.revealed===true)keep.revealed=true;raw.answers[id]=keep;
    }
    const next=cleanSession(raw);if(!next)return {ok:false,code:'invalid',message:MESSAGES.invalid};
    if(JSON.stringify(next)===JSON.stringify(cur.session))return {ok:true,unchanged:true,session:cur.session};
    const w=write(cur.progress,cur,{session:next});if(!w.ok)return fail(w);
    fire({type:'session'});return {ok:true,session:next};
  }
  // rateCard(id,{result:'got'|'review'},day?): ONE write that saves the card's result, runs the spaced-repetition rules (applyRecall: 'got' = successful recall,
  // 'review' = Review Later = incorrect recall) and records today's studied day. Each card counts once per session: rating an already-rated card changes nothing.
  // Opening a card never calls this.
  function rateCard(id,o,day=dayKey(),now=new Date()){
    const k=idOf(id),cur=read(),res=o?.result;
    if(!k||!cur.session||!cur.session.queueIds.includes(k)||!RESULTS.includes(res)||!dayOk(day))return {ok:false,code:'invalid',message:MESSAGES.invalid};
    const prevA=cur.session.answers[k]||{};
    if(prevA.result)return {ok:true,unchanged:true,session:cur.session,progress:cur.progress[k]};
    const old=cur.progress[k];
    if(!old&&Object.keys(cur.progress).length>=LIMITS.items)return {ok:false,code:'limit',message:MESSAGES.limit};
    const row=cleanProgress(applyRecall({...blankRow(),...(old||{})},res==='got'?'success':'miss',now));
    const raw={...cur.session,answers:{...cur.session.answers,[k]:{...prevA,revealed:true,result:res,from:old?.status||'new'}}};
    if(raw.queueIds.every(q=>raw.answers[q]?.result))raw.finishedAt=nowIso();
    const session=cleanSession(raw),list=cur.activity[day]||[];
    const activity=list.includes(k)||list.length>=LIMITS_ACTIVITY.perDay?cur.activity:cleanActivity({...cur.activity,[day]:[...list,k]});
    const w=write({...cur.progress,[k]:row},cur,{session,activity});if(!w.ok)return fail(w);
    fire({type:'rate',id:k});return {ok:true,session,progress:row};
  }
  // Band Upgrades final UI: rateQuick(id,'got'|'review',day?,now?) backs the two quick buttons on a browse card. It uses the SAME spaced-repetition rule as rateCard
  // (applyRecall) and records today's studied day, but needs no session and never touches one. One quick rating per word per local day, so a double tap cannot inflate the streak.
  function rateQuick(id,result,day=dayKey(),now=new Date()){
    const k=idOf(id),cur=read();
    if(!k||!RESULTS.includes(result)||!dayOk(day))return {ok:false,code:'invalid',message:MESSAGES.invalid};
    const old=cur.progress[k];
    if(old?.lastReviewedAt&&dayKey(old.lastReviewedAt)===day)return {ok:true,unchanged:true,already:true,progress:old};
    if(!old&&Object.keys(cur.progress).length>=LIMITS.items)return {ok:false,code:'limit',message:MESSAGES.limit};
    const row=cleanProgress(applyRecall({...blankRow(),...(old||{})},result==='got'?'success':'miss',now)),list=cur.activity[day]||[];
    const activity=list.includes(k)||list.length>=LIMITS_ACTIVITY.perDay?cur.activity:cleanActivity({...cur.activity,[day]:[...list,k]});
    const w=write({...cur.progress,[k]:row},cur,{activity});if(!w.ok)return fail(w);
    fire({type:'rate',id:k});return {ok:true,progress:row};
  }
  function clearSession(){
    const cur=read();if(!cur.session)return {ok:true,unchanged:true};
    const w=write(cur.progress,cur,{session:null});
    if(!w.ok)return fail(w);
    fire({type:'session'});return {ok:true};
  }
  // recordDrill({mode,id,result:'correct'|'wrong'|'revealed',topic?}): ONE write that adds the attempt to the lifetime stats, the error map (wrong only),
  // the capped log and the current run (a run for another mode/topic is replaced). It never changes a word's status, favourite or studied-today record.
  function recordDrill(o,now=nowIso()){
    const mode=o?.mode,id=idOf(o?.id),result=o?.result;
    if(!DRILL_IDS.includes(mode)||!id||!DRILL_RESULTS.includes(result))return {ok:false,code:'invalid',message:MESSAGES.invalid};
    const cur=read(),d=cleanDrills(cur.drills),topic=typeof o.topic==='string'&&o.topic&&o.topic!=='All'?o.topic:undefined;
    const st={attempts:0,correct:0,wrong:0,revealed:0,...(d.stats[mode]||{})};
    st.attempts++;st[result]++;st.lastAt=now;d.stats[mode]=st;
    if(result==='wrong'){
      const had=d.errors[id],room=had||Object.keys(d.errors).length<LIMITS_DRILLS.errors;
      if(room){const prev=had?.[mode]?.n||0;d.errors[id]={...(had||{}),[mode]:{n:prev+1,lastAt:now}}}
    }
    d.log=[...d.log,{at:now,mode,id,result}].slice(-LIMITS_DRILLS.log);
    const same=d.run&&d.run.mode===mode&&(d.run.topic||undefined)===topic;
    const run=same?{...d.run}:{mode,...(topic?{topic}:{}),asked:0,correct:0,wrong:0,revealed:0,seen:[],startedAt:now};
    run.asked++;run[result]++;if(!run.seen.includes(id))run.seen=[...run.seen,id].slice(-LIMITS_DRILLS.seen);
    d.run=run;
    const next=cleanDrills(d),w=write(cur.progress,cur,{drills:next});
    if(!w.ok)return fail(w);
    fire({type:'drill',id});return {ok:true,drills:next,run:next.run};
  }
  // resetDrill(): the "Reset Drill" action. Clears only the current run (score and seen list); lifetime stats, errors and the log are kept.
  function resetDrill(){
    const cur=read();if(!cur.drills.run)return {ok:true,unchanged:true};
    const next=cleanDrills({...cur.drills,run:undefined}),w=write(cur.progress,cur,{drills:next});
    if(!w.ok)return fail(w);
    fire({type:'drill'});return {ok:true,drills:next};
  }
  // resetProgress(): the Vocabulary Bank > Progress "Reset Progress" action for Band Upgrades. Clears every item's status, favourite and review history, the open session
  // and the drill mistake list (which feeds "Difficult"). Practice totals, the drill log and study activity are kept.
  function resetProgress(){
    const cur=read();
    if(cur.unavailable)return fail({code:'storage-unavailable'});
    if(cur.newer)return fail({code:'newer-version'});
    const drills=cleanDrills({...cur.drills,errors:{},run:undefined}),w=write({},cur,{session:null,drills});
    if(!w.ok)return fail(w);
    fire({type:'reset'});return {ok:true};
  }
  // recover(): the "Start fresh" action. Only acts on unreadable data: keeps the text once under '_bad', then writes an empty store. A newer version or readable data is never replaced.
  function recover(){
    const cur=read();
    if(cur.unavailable)return fail({code:'storage-unavailable'});
    if(cur.newer)return fail({code:'newer-version'});
    if(!cur.damaged)return {ok:true,unchanged:true}; // readable data is never replaced
    const w=write({},cur);
    if(!w.ok)return fail(w);
    fire({type:'recover'});return {ok:true};
  }
  return {read,getProgress,setProgress,markStudied,startSession,updateSession,rateCard,rateQuick,clearSession,recordDrill,resetDrill,resetProgress,recover};
}
export const upgradesStore=createUpgradesStore();
