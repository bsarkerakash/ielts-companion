// Speaking Tests, storage core (Step 1A). No DOM, no IndexedDB; storage is injectable so Node tests can run it.
// ONE localStorage key holds everything: 'ielts_speaking_v1' = {version:1, tests:[...], sessions:[...]}.
// Like 'ielts_error_notebook_v1' and 'ielts_personal_library_v1' it is NOT part of backup/restore/erase.
// Rules: reading never writes. Missing/empty data = empty module (no seed data, no demo attempts). Damaged JSON or a wrong shape reads as empty and
// the text is kept once under '<key>_bad' before the first write replaces it. Data from a NEWER version is shown but never rewritten.
// Only text and numbers are stored. Every row is rebuilt from a whitelist of fields, so audio (Blob, data: / blob: URLs, base64) can never be saved here.
export const KEY='ielts_speaking_v1';
export const VERSION=1;
export const EVENT='ielts:speaking-change';
export const MODES=['exam','practice'];
export const STATUSES=['in-progress','completed'];
export const CRITERIA=['fluency','lexical','grammar','pronunciation'];
export const CRITERIA_LABEL={fluency:'Fluency & Coherence',lexical:'Lexical Resource',grammar:'Grammatical Range & Accuracy',pronunciation:'Pronunciation'};
export const LIMITS={id:64,itemId:80,title:120,topic:80,source:80,text:5000,notes:2000,comment:1000,critNote:500,answers:200,tests:500,sessions:500,bytes:1500000};
const ID_RE=/^[A-Za-z0-9._:-]+$/;

const str=v=>typeof v==='string'?v.trim():(typeof v==='number'&&Number.isFinite(v)?String(v):'');
// Free text: control characters out (line breaks and tabs stay), length checked by the caller, media payloads refused.
const AUDIO_RE=/^(?:data|blob):|;base64,[A-Za-z0-9+/=]{200,}/i;
const plain=v=>{const s=str(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'');return AUDIO_RE.test(s)?'':s};
const cut=(v,n)=>plain(v).slice(0,n);
const idOf=(v,n)=>{const s=str(v);return s&&s.length<=n&&ID_RE.test(s)?s:''};
const isoOf=v=>typeof v==='string'&&v&&!Number.isNaN(Date.parse(v))?v:'';
const nowIso=()=>new Date().toISOString();
const newId=()=>'sps_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const posInt=n=>Number.isInteger(n)&&n>=0?n:0;
export const norm=s=>str(s).normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();

// A criterion band: null (not rated) or 0-9 in half-band steps. Returns undefined when the value is not acceptable.
export const bandOf=v=>{
  if(v===null||v===undefined||v==='')return null;
  const n=typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''?Number(v):NaN);
  return Number.isFinite(n)&&n>=0&&n<=9&&Number.isInteger(n*2)?n:undefined;
};

/* ---------- row cleaners (pure) ---------- */
export function cleanTest(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const id=idOf(x.id,LIMITS.id),title=cut(x.title,LIMITS.title);
  if(!id||!title)return null;
  const parts=[...new Set((Array.isArray(x.parts)?x.parts:[]).map(Number).filter(n=>n===1||n===2||n===3))].sort();
  const created=isoOf(x.createdAt)||nowIso();
  return {id,title,topic:cut(x.topic,LIMITS.topic),source:cut(x.source,LIMITS.source),parts:parts.length?parts:[1,2,3],createdAt:created,updatedAt:isoOf(x.updatedAt)||created};
}
export function cleanAnswer(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const itemId=idOf(x.itemId,LIMITS.itemId),text=cut(x.text,LIMITS.text),notes=cut(x.notes,LIMITS.notes);
  if(!itemId||(!text&&!notes))return null;
  const part=Number(x.part);
  return {itemId,part:part===1||part===2||part===3?part:null,text,notes,updatedAt:isoOf(x.updatedAt)||''};
}
export function cleanSelfAssessment(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const o={};let any=false;
  for(const k of CRITERIA){const b=bandOf(x[k]);o[k]=b===undefined?null:b;if(o[k]!==null)any=true}
  o.comment=cut(x.comment,LIMITS.comment);
  // Step 2A-1a: one short written note per criterion (additive; absent when empty, so older rows keep their exact shape).
  const notes={};
  if(x.notes&&typeof x.notes==='object'&&!Array.isArray(x.notes))for(const k of CRITERIA){const t=cut(x.notes[k],LIMITS.critNote);if(t)notes[k]=t}
  if(!any&&!o.comment&&!Object.keys(notes).length)return null;
  if(Object.keys(notes).length)o.notes=notes;
  o.assessedAt=isoOf(x.assessedAt);
  return o;
}
// Step 1B-2: run state of the Exam and Practice runners (cursor, Part 2 timestamps, practice timers, flags, attempts). Additive field of a session, still version 1:
// a session without it reads exactly as before. Numbers, short ids and short text only; everything is rebuilt from a whitelist, so audio can never be stored here.
const ms=v=>Number.isInteger(v)&&v>=0&&v<=8.64e15?v:0;
const upTo=(v,n)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?Math.min(Math.floor(v),n):0;
const idList=(v,n)=>[...new Set((Array.isArray(v)?v:[]).map(x=>idOf(x,LIMITS.itemId)).filter(Boolean))].slice(0,n);
export const RUN_SCOPES=['full','1','2','3'];
export function cleanRun(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const secs={},px={},attempts={};
  if(x.secs&&typeof x.secs==='object'&&!Array.isArray(x.secs))for(const k of Object.keys(x.secs).slice(0,60)){const id=idOf(k,LIMITS.itemId);if(id){const n=upTo(x.secs[k],86400);if(n>0)secs[id]=n}}
  if(x.px&&typeof x.px==='object'&&!Array.isArray(x.px))for(const k of Object.keys(x.px).slice(0,60)){const id=idOf(k,LIMITS.itemId),r=x.px[k];
    if(id&&r&&typeof r==='object')px[id]={a:upTo(r.a,99),f:r.f===true,s:upTo(r.s,7200)}}
  if(x.attempts&&typeof x.attempts==='object'&&!Array.isArray(x.attempts))for(const k of Object.keys(x.attempts).slice(0,30)){const id=idOf(k,LIMITS.itemId);if(!id||!Array.isArray(x.attempts[k]))continue;
    const rows=x.attempts[k].map(a=>a&&typeof a==='object'?{t:cut(a.t,2000),s:upTo(a.s,7200)}:null).filter(a=>a&&(a.t||a.s)).slice(-4);if(rows.length)attempts[id]=rows}
  const scope=String(x.scope??'');
  return {v:1,scope:RUN_SCOPES.includes(scope)?scope:'',step:upTo(x.step,500),cur:idOf(x.cur,LIMITS.itemId),ph:x.ph==='think'||x.ph==='talk'?x.ph:'',
    endsAt:ms(x.endsAt),accMs:upTo(x.accMs,86400000),since:ms(x.since),voice:x.voice===true,leftAt:ms(x.leftAt),
    seen:idList(x.seen,60),skipped:idList(x.skipped,60),flags:idList(x.flags,60),secs,px,attempts};
}

// A session without a valid id, test id, mode, status or start time is dropped, never repaired with invented values.
export function cleanSession(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const id=idOf(x.id,LIMITS.id),testId=idOf(x.testId,LIMITS.id),mode=norm(x.mode),status=norm(x.status).replace(/_/g,'-'),startedAt=isoOf(x.startedAt);
  if(!id||!testId||!MODES.includes(mode)||!STATUSES.includes(status)||!startedAt)return null;
  const part=Number(x.part),seen=new Map();
  for(const a of Array.isArray(x.answers)?x.answers:[]){const c=cleanAnswer(a);if(c)seen.set(c.itemId,c)}
  const updatedAt=isoOf(x.updatedAt)||startedAt,run=cleanRun(x.run);
  return {id,testId,mode,status,part:part===1||part===2||part===3?part:null,itemIndex:posInt(x.itemIndex),startedAt,updatedAt,
    completedAt:status==='completed'?(isoOf(x.completedAt)||updatedAt):'',
    answers:[...seen.values()].slice(0,LIMITS.answers),selfAssessment:cleanSelfAssessment(x.selfAssessment),...(run?{run}:{})};
}

/* ---------- pure view helpers (used by the page; tested in Node) ---------- */
export const sourceOf=title=>/^(.+?)\s·\s/.exec(String(title||''))?.[1]||'Original practice';
// Catalogue = tests from the question bank (authoritative) + metadata saved in this module. Saved metadata only fills blanks for a bank test.
// Bank-only display fields (Step 1B-1). They are read from the bank, shown by the page and never written to 'ielts_speaking_v1'.
const listOf=(v,n)=>[...new Set((Array.isArray(v)?v:[]).map(x=>cut(x,n)).filter(Boolean))];
const countsOf=v=>{const o={};for(const k of [1,2,3]){const n=v&&v[k];if(Number.isInteger(n)&&n>0)o[k]=n}return o};
export const bankExtra=t=>({book:cut(t.book,LIMITS.source),testNo:Number.isInteger(t.testNo)&&t.testNo>0?t.testNo:null,topics:listOf(t.topics,LIMITS.topic),
  counts:countsOf(t.counts),official:t.official===true,search:cut(t.search,30000)});
export function buildCatalog(bankTests=[],saved=[]){
  const out=new Map();
  for(const t of Array.isArray(bankTests)?bankTests:[]){const c=cleanTest(t);if(c)out.set(c.id,{id:c.id,title:c.title,topic:c.topic,source:c.source||sourceOf(c.title),parts:c.parts,...bankExtra(t)})}
  for(const t of Array.isArray(saved)?saved:[]){
    const c=cleanTest(t);if(!c)continue;const o=out.get(c.id);
    if(o){o.topic=o.topic||c.topic;o.source=o.source||c.source}
    else out.set(c.id,{id:c.id,title:c.title,topic:c.topic,source:c.source||sourceOf(c.title),parts:c.parts});
  }
  return [...out.values()].sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
}
export const statusOf=(sessions,testId,mode)=>{
  const mine=(sessions||[]).filter(s=>s.testId===testId&&s.mode===mode);
  return mine.some(s=>s.status==='in-progress')?'In progress':mine.some(s=>s.status==='completed')?'Completed':'Available';
};
// ui = {mode:'exam'|'practice', cat:'all'|'recent', status:'all'|'Available'|'In progress'|'Completed', src:'all'|<source or topic>, q:string}
// Returns rows [{test,status,sessions}] in catalogue order. "Recent" = tests with a saved session in the selected mode.
export function filterCatalog(catalog,sessions,ui={}){
  const mode=MODES.includes(ui.mode)?ui.mode:'exam',words=norm(ui.q).split(' ').filter(Boolean);
  return (catalog||[]).map(test=>({test,status:statusOf(sessions,test.id,mode),sessions:(sessions||[]).filter(s=>s.testId===test.id&&s.mode===mode)})).filter(r=>{
    if(ui.cat==='recent'&&!r.sessions.length)return false;
    if(ui.status&&ui.status!=='all'&&r.status!==ui.status)return false;
    if(ui.src&&ui.src!=='all'&&r.test.source!==ui.src&&r.test.topic!==ui.src&&r.test.book!==ui.src&&!(r.test.topics||[]).includes(ui.src))return false;
    if(!words.length)return true;
    const hay=norm([r.test.title,r.test.topic,r.test.source,r.test.book,(r.test.topics||[]).join(' '),r.test.testNo?'set '+r.test.testNo:'',r.test.search].join(' '));
    return words.every(w=>hay.includes(w));
  });
}
export const facets=catalog=>[...new Set((catalog||[]).flatMap(t=>[t.source,t.topic]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
// Grouped options for the Topic / Book select: books and sources first, then every topic (a set's parts can cover several).
export const facetGroups=catalog=>{
  const by=(a,b)=>a.localeCompare(b,undefined,{numeric:true}),rows=catalog||[];
  return {books:[...new Set(rows.map(t=>t.source).filter(Boolean))].sort(by),
    topics:[...new Set(rows.flatMap(t=>[t.topic,...(t.topics||[])]).filter(Boolean))].sort(by)};
};
export const overview=(catalog,sessions)=>({
  tests:(catalog||[]).length,
  inProgress:(sessions||[]).filter(s=>s.status==='in-progress').length,
  completed:(sessions||[]).filter(s=>s.status==='completed').length,
  selfAssessed:(sessions||[]).filter(s=>s.selfAssessment).length});

/* ---------- the store ---------- */
export function createSpeakingStore({storage,notify}={}){
  const store=()=>{try{return storage||globalThis.localStorage||null}catch{return null}};
  const fire=detail=>{try{(notify||(d=>globalThis.dispatchEvent?.(new CustomEvent(EVENT,{detail:d}))))(detail)}catch{}};
  const empty=extra=>({tests:[],sessions:[],damaged:false,dropped:0,newer:false,unavailable:false,migrated:false,raw:null,...extra});

  // -> {tests, sessions, damaged, dropped, newer, unavailable, migrated, raw}. Never writes.
  const read=()=>{
    const s=store();let raw=null;
    try{raw=s?s.getItem(KEY):null}catch{return empty({unavailable:true})}
    if(!s)return empty({unavailable:true});
    if(raw==null||raw==='')return empty({raw});
    let d;try{d=JSON.parse(raw)}catch{return empty({damaged:true,raw})}
    if(!d||typeof d!=='object'||Array.isArray(d))return empty({damaged:true,raw});
    // A missing version is read as 1 (and written as 1 next time). A version that is not a whole number >= 1 is unusable.
    const hasV=Object.prototype.hasOwnProperty.call(d,'version');
    if(hasV&&!(Number.isInteger(d.version)&&d.version>=1))return empty({damaged:true,raw});
    for(const k of ['tests','sessions'])if(k in d&&!Array.isArray(d[k]))return empty({damaged:true,raw});
    const rawTests=d.tests||[],rawSessions=d.sessions||[],tIds=new Set(),sIds=new Set(),tests=[],sessions=[];
    for(const r of rawTests){const c=cleanTest(r);if(c&&!tIds.has(c.id)){tIds.add(c.id);tests.push(c)}}
    for(const r of rawSessions){const c=cleanSession(r);if(c&&!sIds.has(c.id)){sIds.add(c.id);sessions.push(c)}}
    return {tests,sessions,damaged:false,dropped:rawTests.length+rawSessions.length-tests.length-sessions.length,
      newer:hasV&&d.version>VERSION,unavailable:false,migrated:!hasV,raw};
  };
  // write(tests, sessions, prev): the single place that touches storage for writing.
  const write=(tests,sessions,prev)=>{
    const s=store();
    if(!s||prev.unavailable)return {ok:false,code:'storage-unavailable'};
    if(prev.newer)return {ok:false,code:'newer-version'};
    const text=JSON.stringify({version:VERSION,tests,sessions});
    if(text.length>LIMITS.bytes)return {ok:false,code:'too-large'};
    try{
      // Unreadable text, or readable text whose rows were dropped as unusable, is kept once under '_bad' before it is replaced.
      if((prev.damaged||prev.dropped>0)&&prev.raw&&s.getItem(KEY+'_bad')==null)s.setItem(KEY+'_bad',prev.raw);
      s.setItem(KEY,text);return {ok:true};
    }catch{return {ok:false,code:'write-failed'}}
  };
  const fail=(w,extra)=>({ok:false,code:w.code,message:MESSAGES[w.code]||MESSAGES['write-failed'],...extra});
  const MESSAGES={'storage-unavailable':'This browser is blocking storage, so Speaking data cannot be saved.','newer-version':'Saved Speaking data comes from a newer version of the app, so it was left unchanged.',
    'too-large':'Speaking data is too large to save. Remove some old sessions first.','write-failed':'Could not save to this browser\u2019s storage.'};

  const listTests=()=>read().tests.slice().sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
  const listSessions=()=>read().sessions.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const getSession=id=>read().sessions.find(x=>x.id===id)||null;

  // registerTest({id,title,topic?,source?,parts?}) saves test METADATA only (no questions). Same id again = update, unchanged = no write.
  function registerTest(input){
    const c=cleanTest({...(input&&typeof input==='object'?input:{}),createdAt:undefined,updatedAt:undefined});
    if(!c)return {ok:false,code:'invalid',message:'A test needs an id (letters, digits, . _ : -) and a title.'};
    const cur=read(),i=cur.tests.findIndex(t=>t.id===c.id);
    if(i<0){
      if(cur.tests.length>=LIMITS.tests)return {ok:false,code:'limit',message:'Too many saved tests.'};
      const w=write([...cur.tests,c],cur.sessions,cur);if(!w.ok)return fail(w);
      fire({type:'test',id:c.id});return {ok:true,added:true,test:c};
    }
    const old=cur.tests[i],same=['title','topic','source'].every(k=>old[k]===c[k])&&old.parts.join()===c.parts.join();
    if(same)return {ok:true,added:false,unchanged:true,test:old};
    const next={...c,createdAt:old.createdAt,updatedAt:nowIso()},rows=cur.tests.slice();rows[i]=next;
    const w=write(rows,cur.sessions,cur);if(!w.ok)return fail(w);
    fire({type:'test',id:c.id});return {ok:true,added:false,test:next};
  }

  // startSession({testId,mode}): one in-progress session per test + mode; asking again returns it (resumed:true).
  function startSession(input){
    const i=input&&typeof input==='object'?input:{},testId=idOf(i.testId,LIMITS.id),mode=norm(i.mode);
    if(!testId||!MODES.includes(mode))return {ok:false,code:'invalid',message:'A session needs a test and a mode (exam or practice).'};
    const cur=read(),hit=cur.sessions.find(s=>s.testId===testId&&s.mode===mode&&s.status==='in-progress');
    if(hit)return {ok:true,added:false,resumed:true,session:hit};
    if(cur.sessions.length>=LIMITS.sessions)return {ok:false,code:'limit',message:'Too many saved sessions.'};
    const t=nowIso(),ses={id:newId(),testId,mode,status:'in-progress',part:null,itemIndex:0,startedAt:t,updatedAt:t,completedAt:'',answers:[],selfAssessment:null};
    const w=write(cur.tests,[...cur.sessions,ses],cur);if(!w.ok)return fail(w);
    fire({type:'start',id:ses.id});return {ok:true,added:true,session:ses};
  }
  // Applies fn(oldSession) -> patch object | {error:{code,message}} | null (no change). A real change stamps updatedAt.
  function mutate(id,type,fn){
    const cur=read(),i=cur.sessions.findIndex(s=>s.id===id);
    if(i<0)return {ok:false,code:'not-found',message:'That session no longer exists.'};
    const old=cur.sessions[i],r=fn(old);
    if(r&&r.error)return {ok:false,...r.error};
    const next=cleanSession({...old,...(r||{}),id:old.id,testId:old.testId,mode:old.mode,startedAt:old.startedAt,updatedAt:old.updatedAt});
    if(!next)return {ok:false,code:'invalid',message:'The session could not be saved.'};
    if(JSON.stringify(next)===JSON.stringify(old))return {ok:true,unchanged:true,session:old};
    next.updatedAt=nowIso();
    const rows=cur.sessions.slice();rows[i]=next;
    const w=write(cur.tests,rows,cur);if(!w.ok)return fail(w);
    fire({type,id});return {ok:true,session:next};
  }
  const open=s=>s.status==='completed'?{error:{code:'completed',message:'This session is finished.'}}:null;

  // saveAnswer(sessionId,{itemId,part?,text?,notes?}): both fields empty removes the saved answer. Text only; audio is never accepted.
  const saveAnswer=(id,input)=>mutate(id,'answer',s=>{
    const a=input&&typeof input==='object'?input:{},itemId=idOf(a.itemId,LIMITS.itemId);
    if(!itemId)return {error:{code:'invalid',message:'Missing question id.'}};
    const e=open(s);if(e)return e;
    if(str(a.text).length>LIMITS.text)return {error:{code:'too-long',message:`Answer text is limited to ${LIMITS.text} characters.`}};
    if(str(a.notes).length>LIMITS.notes)return {error:{code:'too-long',message:`Notes are limited to ${LIMITS.notes} characters.`}};
    const row=cleanAnswer({itemId,part:a.part,text:a.text,notes:a.notes,updatedAt:nowIso()}),rest=s.answers.filter(x=>x.itemId!==itemId);
    const old=s.answers.find(x=>x.itemId===itemId);
    if(row&&old&&old.text===row.text&&old.notes===row.notes&&old.part===row.part)return null;
    if(!row&&!old)return null;
    return {answers:row?[...rest,row]:rest};
  });
  // setProgress(sessionId,{part:1|2|3,itemIndex:n})
  const setProgress=(id,input)=>mutate(id,'progress',s=>{
    const e=open(s);if(e)return e;
    const p=input&&typeof input==='object'?input:{},part=Number(p.part);
    if(!(part===1||part===2||part===3)||!Number.isInteger(p.itemIndex)||p.itemIndex<0)return {error:{code:'invalid',message:'Progress needs a part (1-3) and a question number.'}};
    return {part,itemIndex:p.itemIndex};
  });
  // setRun(sessionId,{run,part?,itemIndex?}) (Step 1B-2): the runners' cursor, timestamps and flags in one write. Refused once the session is finished.
  const setRun=(id,input)=>mutate(id,'run',s=>{
    const e=open(s);if(e)return e;
    const i=input&&typeof input==='object'?input:{},run=cleanRun(i.run);
    if(!run)return {error:{code:'invalid',message:'Session progress could not be saved.'}};
    const patch={run},part=Number(i.part);
    if(part===1||part===2||part===3)patch.part=part;
    if(Number.isInteger(i.itemIndex)&&i.itemIndex>=0)patch.itemIndex=i.itemIndex;
    return patch;
  });
  // setSelfAssessment(sessionId,{fluency,lexical,grammar,pronunciation,comment,notes:{fluency,lexical,grammar,pronunciation}}): each band null or 0-9 in half steps; notes optional (500 chars each). Allowed after completion.
  const setSelfAssessment=(id,input)=>mutate(id,'self-assessment',s=>{
    const a=input&&typeof input==='object'?input:{},errors={};
    for(const k of CRITERIA)if(bandOf(a[k])===undefined)errors[k]='Use a band from 0 to 9 in steps of 0.5, or leave it empty.';
    if(str(a.comment).length>LIMITS.comment)errors.comment=`Comment is limited to ${LIMITS.comment} characters.`;
    const nin=a.notes&&typeof a.notes==='object'&&!Array.isArray(a.notes)?a.notes:{};
    for(const k of CRITERIA)if(str(nin[k]).length>LIMITS.critNote)errors['note_'+k]=`Notes are limited to ${LIMITS.critNote} characters.`;
    if(Object.keys(errors).length)return {error:{code:'invalid',message:'Check the highlighted fields.',errors}};
    const next=cleanSelfAssessment({...a,assessedAt:nowIso()}),oldN=(s.selfAssessment&&s.selfAssessment.notes)||{},newN=(next&&next.notes)||{};
    if(next&&s.selfAssessment&&CRITERIA.every(k=>s.selfAssessment[k]===next[k]&&(oldN[k]||'')===(newN[k]||''))&&s.selfAssessment.comment===next.comment)return null;
    return {selfAssessment:next};
  });
  const completeSession=id=>mutate(id,'complete',s=>s.status==='completed'?null:{status:'completed',completedAt:nowIso()});

  function removeSession(id){
    const cur=read();if(!cur.sessions.some(s=>s.id===id))return {ok:false,code:'not-found'};
    const w=write(cur.tests,cur.sessions.filter(s=>s.id!==id),cur);if(!w.ok)return fail(w);
    fire({type:'remove',id});return {ok:true};
  }
  // recover(): for damaged data only. Keeps the unreadable text under '_bad' (once) and starts a clean, empty module.
  function recover(){
    const cur=read();
    if(!cur.damaged)return {ok:false,code:'not-damaged',message:'Saved Speaking data is readable, so nothing was changed.'};
    const w=write([],[],cur);if(!w.ok)return fail(w);
    fire({type:'recover'});return {ok:true};
  }
  return {read,listTests,listSessions,getSession,registerTest,startSession,saveAnswer,setProgress,setRun,setSelfAssessment,completeSession,removeSession,recover};
}

export const speakingStore=createSpeakingStore();
