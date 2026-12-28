// Writing Studio storage. Uses the EXISTING IndexedDB stores (no version change), so backup, restore and erase already cover it:
//   writing      kind 'draft' | 'attempt' | 'revision' | 'prompt'
//   evaluations  kind 'writing-self'
//   notes        kind 'writing-notebook'
// Readers skip malformed rows (never delete them). Rows written by a newer schema are never overwritten.
// The database adapter is injected so Node can test every rule. No DOM here.
export const SCHEMA=1;
export const JOURNAL_KEY='ielts_writing_journal_v1';
export const MODES=['exam','practice'];
export const CRITERIA_KEYS=['task','coherence','lexical','grammar'];
export const LIMITS={id:80,title:160,text:20000,notes:5000,prompt:3000,image:2500000};
const ID=/^[A-Za-z0-9._-]{1,80}$/;
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const iso=v=>typeof v==='string'&&!Number.isNaN(Date.parse(v))?v:'';
export const newId=prefix=>`${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
export const countWords=s=>(String(s??'').trim().match(/\S+/g)||[]).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;
export const draftId=(mode,questionId,attemptId)=>`draft|${mode}|${questionId}|${attemptId}`;
const imageOk=u=>typeof u==='string'&&u.length<=LIMITS.image&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u);

export function cleanPrompt(p){
  if(!isObj(p)||!ID.test(p.questionId||'')||!['task1','task2'].includes(p.task))return null;
  const promptText=str(p.promptText,LIMITS.prompt).trim();if(!promptText)return null;
  const v=p.visualAsset;
  return {questionId:p.questionId,task:p.task,subType:str(p.subType,40),title:str(p.title,LIMITS.title).trim()||'Custom prompt',promptText,
    visualAsset:p.task==='task1'&&isObj(v)&&imageOk(v.dataUrl)?{type:'image',dataUrl:v.dataUrl,alt:str(v.alt,300)||'Attached chart or diagram'}:null};
}
function cleanResponses(r){
  const out={};
  if(isObj(r))for(const [k,v] of Object.entries(r))if(ID.test(k)&&isObj(v))out[k]={text:str(v.text,LIMITS.text),notes:str(v.notes,LIMITS.notes)};
  return out;
}
export const hasWork=r=>Object.values(r||{}).some(v=>String(v.text||'').trim()||String(v.notes||'').trim());
const base=(x,kind)=>isObj(x)&&x.kind===kind&&x.schema===SCHEMA&&ID.test(x.questionId||'')&&ID.test(x.attemptId||'')&&MODES.includes(x.mode);

export function cleanTimer(t){
  if(!isObj(t)||!['exam','countdown','stopwatch','none'].includes(t.type)||!(t.startedAt>0))return null;
  const num=v=>Number.isFinite(v)&&v>0?v:0;
  return {type:t.type,limitSeconds:num(t.limitSeconds),startedAt:t.startedAt,accumulatedMs:num(t.accumulatedMs),runningSince:num(t.runningSince),lastSeenAt:num(t.lastSeenAt),warned:Array.isArray(t.warned)?t.warned.filter(Number.isFinite):[]};
}
export function cleanPlans(p){
  const out={};
  if(isObj(p))for(const [k,v] of Object.entries(p))if(ID.test(k)&&isObj(v))out[k]=Object.fromEntries(Object.entries(v).filter(([f])=>ID.test(f)).map(([f,x])=>[f,str(x,LIMITS.notes)]));
  return out;
}
export const hasPlan=p=>Object.values(p||{}).some(o=>Object.values(o).some(v=>String(v).trim()));
export function cleanDraft(x){
  if(!base(x,'draft')||x.id!==draftId(x.mode,x.questionId,x.attemptId))return null;
  return {id:x.id,kind:'draft',schema:SCHEMA,questionId:x.questionId,attemptId:x.attemptId,mode:x.mode,responses:cleanResponses(x.responses),
    elapsedSeconds:Number.isFinite(x.elapsedSeconds)&&x.elapsedSeconds>0?Math.round(x.elapsedSeconds):0,custom:x.custom?cleanPrompt(x.custom):null,
    plans:cleanPlans(x.plans),timer:cleanTimer(x.timer),activeTask:ID.test(x.activeTask||'')?x.activeTask:'',
    createdAt:iso(x.createdAt),updatedAt:iso(x.updatedAt)};
}
export function cleanAttempt(x){
  if(!base(x,'attempt')||x.id!==`attempt|${x.attemptId}`)return null;
  const responses=cleanResponses(x.responses);if(!hasWork(responses)||!iso(x.submittedAt))return null;
  return {...x,responses,custom:x.custom?cleanPrompt(x.custom):null};
}
// Each criterion is null (not rated) or a band from 0 to 9 in half steps.
export const bandOk=v=>v===null||(typeof v==='number'&&v>=0&&v<=9&&Number.isInteger(v*2));
export function cleanEvaluation(x){
  if(!isObj(x)||x.kind!=='writing-self'||x.schema!==SCHEMA||!ID.test(x.attemptId||'')||!isObj(x.criteria))return null;
  const criteria={};
  for(const [task,c] of Object.entries(x.criteria))if(['task1','task2'].includes(task)&&isObj(c))criteria[task]=Object.fromEntries(CRITERIA_KEYS.map(k=>[k,bandOk(c[k])?c[k]:null]));
  const comment=str(x.comment,LIMITS.notes),detail=cleanDetail(x.detail);
  if(x.status!=='reviewed'&&!comment.trim()&&!Object.keys(detail).length&&!Object.values(criteria).some(c=>Object.values(c).some(v=>v!==null)))return null;
  // rows written before review status existed count as reviewed
  return {...x,criteria,comment,detail,status:x.status==='in-progress'?'in-progress':'reviewed'};
}
// Per task, per criterion: checklist answers and the person's notes. Empty entries are dropped.
export function cleanDetail(d){
  const out={};
  if(isObj(d))for(const task of ['task1','task2'])for(const key of CRITERIA_KEYS){
    const c=d[task]?.[key];if(!isObj(c))continue;
    const checks=Object.fromEntries(Object.entries(isObj(c.checks)?c.checks:{}).filter(([id,v])=>ID.test(id)&&(v==='yes'||v==='no')));
    const row={checks,notes:str(c.notes,LIMITS.notes),weaknesses:str(c.weaknesses,LIMITS.notes),actions:str(c.actions,LIMITS.notes)};
    if(Object.keys(checks).length||`${row.notes}${row.weaknesses}${row.actions}`.trim())(out[task]??={})[key]=row;
  }
  return out;
}

export function createStore(db){
  const now=()=>new Date().toISOString();
  const rows=async(store,clean)=>(await db.all(store)).map(clean).filter(Boolean);
  const newer=async(store,id)=>{const old=await db.get(store,id);if(old&&old.schema>SCHEMA)throw new Error('This item was saved by a newer version of the app. Update the app to change it.')};
  const kindOf=k=>x=>isObj(x)&&x.kind===k&&x.schema===SCHEMA?x:null;

  const attempts=()=>rows('writing',cleanAttempt);
  const drafts=()=>rows('writing',cleanDraft);
  const getDraft=async(mode,questionId,attemptId)=>cleanDraft(await db.get('writing',draftId(mode,questionId,attemptId)));

  // Returns the saved draft, or null when there is nothing worth saving (an untouched editor never counts as progress).
  async function saveDraft(d){
    const id=draftId(d.mode,d.questionId,d.attemptId);
    await newer('writing',id);
    if(await db.get('writing',`attempt|${d.attemptId}`))return null; // already submitted: a late autosave must not revive it
    const old=await getDraft(d.mode,d.questionId,d.attemptId);
    const row=cleanDraft({...d,id,kind:'draft',schema:SCHEMA,createdAt:old?.createdAt||d.createdAt||now(),updatedAt:d.updatedAt||now(),custom:d.custom||old?.custom});
    if(!row)throw new Error('The draft could not be saved: invalid identifiers.');
    if(!old&&!hasWork(row.responses)&&!hasPlan(row.plans)&&row.timer?.type!=='exam')return null; // a started exam clock must survive a reload
    await db.put('writing',row);return row;
  }
  // Idempotent: the key is the attemptId, so a double tap or a retry can never create a second attempt.
  async function completeAttempt(d){
    const id=`attempt|${d.attemptId}`,found=cleanAttempt(await db.get('writing',id));
    if(found)return found;
    const responses=cleanResponses(d.responses);
    const row=cleanAttempt({id,kind:'attempt',schema:SCHEMA,questionId:d.questionId,attemptId:d.attemptId,mode:d.mode,responses,
      wordCounts:Object.fromEntries(Object.entries(responses).map(([k,v])=>[k,countWords(v.text)])),
      elapsedSeconds:Math.max(0,Math.round(d.elapsedSeconds||0)),custom:d.custom||null,plans:cleanPlans(d.plans),meta:isObj(d.meta)?d.meta:null,submittedAt:now()});
    if(!row)throw new Error('Nothing to submit yet.');
    try{await db.add('writing',row)}catch(e){const again=cleanAttempt(await db.get('writing',id));if(again)return again;throw e}
    await db.del('writing',draftId(d.mode,d.questionId,d.attemptId));
    return row;
  }
  const getAttempt=async attemptId=>cleanAttempt(await db.get('writing',`attempt|${attemptId}`));
  const discardDraft=(mode,questionId,attemptId)=>db.del('writing',draftId(mode,questionId,attemptId));
  async function saveEvaluation({attemptId,criteria,comment,detail,status}){
    const id=`eval|${attemptId}`;await newer('evaluations',id);
    const old=await db.get('evaluations',id);
    if(!cleanAttempt(await db.get('writing',`attempt|${attemptId}`)))throw new Error('Only a submitted attempt can be evaluated.');
    const row=cleanEvaluation({id,kind:'writing-self',schema:SCHEMA,attemptId,criteria,comment,detail:detail??old?.detail,status:status??old?.status,updatedAt:now()});
    if(!row)throw new Error('Rate at least one criterion or write a comment.');
    if(row.status==='reviewed')row.reviewedAt=old?.reviewedAt||row.updatedAt;else delete row.reviewedAt;
    await db.put('evaluations',row);return row;
  }
  const getEvaluation=async attemptId=>cleanEvaluation(await db.get('evaluations',`eval|${attemptId}`));
  // Used when the person empties every field, so that old values do not come back.
  async function clearEvaluation(attemptId){const id=`eval|${attemptId}`;await newer('evaluations',id);await db.del('evaluations',id)}
  const revisions=async()=>(await db.all('writing')).filter(x=>kindOf('revision')(x)&&typeof x.original==='string'&&typeof x.revised==='string');
  async function deleteRevision(id){
    await newer('writing',id);
    if((await db.get('writing',id))?.kind==='revision')await db.del('writing',id);
  }
  async function saveRevision({id,attemptId,original,revised,note,category,taskId}){
    if(!ID.test(attemptId||'')||!str(original,LIMITS.notes).trim()||!str(revised,LIMITS.notes).trim())throw new Error('A revision needs the original and the revised sentence.');
    const row={id:id||newId('rev'),kind:'revision',schema:SCHEMA,attemptId,original:str(original,LIMITS.notes),revised:str(revised,LIMITS.notes),note:str(note,LIMITS.notes),
      category:ID.test(category||'')?category:'',taskId:ID.test(taskId||'')?taskId:'',updatedAt:now()};
    await newer('writing',row.id);await db.put('writing',row);return row;
  }
  async function saveNote({id,type,title,text,questionId}){
    if(!['essay','correction','note'].includes(type)||!str(text,LIMITS.text).trim())throw new Error('A notebook item needs a type and some text.');
    const row={id:id||newId('wnote'),kind:'writing-notebook',schema:SCHEMA,type,title:str(title,LIMITS.title),text:str(text,LIMITS.text),questionId:ID.test(questionId||'')?questionId:'',updatedAt:now()};
    await newer('notes',row.id);await db.put('notes',row);return row;
  }
  async function deleteNote(id){
    await newer('notes',id);
    if((await db.get('notes',id))?.kind==='writing-notebook')await db.del('notes',id);
  }
  const promptRows=async()=>(await db.all('writing')).map(x=>{const p=kindOf('prompt')(x)&&cleanPrompt(x);return p&&x.id===`prompt|${p.questionId}`?{...p,createdAt:iso(x.createdAt)}:null}).filter(Boolean);
  async function savePrompt(p){
    const c=cleanPrompt(p);if(!c)throw new Error('Enter the question text first.');
    await db.put('writing',{id:`prompt|${c.questionId}`,kind:'prompt',schema:SCHEMA,...c,createdAt:now()});return c;
  }
  // Removes the saved prompt and its unfinished drafts. Submitted attempts keep their own snapshot.
  async function removePrompt(questionId){
    for(const d of await drafts())if(d.questionId===questionId)await db.del('writing',d.id);
    await db.del('writing',`prompt|${questionId}`);
  }
  // Everything the hub shows, read once.
  async function snapshot(){
    const [w,ev,nt]=await Promise.all([db.all('writing'),db.all('evaluations'),db.all('notes')]);
    return {drafts:w.map(cleanDraft).filter(Boolean),attempts:w.map(cleanAttempt).filter(Boolean),revisions:w.map(kindOf('revision')).filter(Boolean),
      prompts:await promptRows(),evaluations:ev.map(cleanEvaluation).filter(Boolean),notes:nt.map(kindOf('writing-notebook')).filter(x=>x&&str(x.text,1))};
  }
  return {getAttempt,discardDraft,saveDraft,getDraft,drafts,attempts,completeAttempt,saveEvaluation,getEvaluation,clearEvaluation,saveRevision,revisions,deleteRevision,saveNote,deleteNote,savePrompt,removePrompt,snapshot};
}

// Status of one question (or full test) in one mode. Current unfinished work wins over older finished work.
export function statusOf(snap,questionId,mode){
  const mine=x=>x.questionId===questionId&&x.mode===mode,newest=(a,b)=>String(b.updatedAt||b.submittedAt).localeCompare(String(a.updatedAt||a.submittedAt));
  const draft=snap.drafts.filter(x=>mine(x)&&(hasWork(x.responses)||hasPlan(x.plans)||x.timer?.type==='exam')).sort(newest)[0]||null,done=snap.attempts.filter(mine).sort(newest);
  const reviewed=done.some(a=>snap.evaluations.some(e=>e.attemptId===a.attemptId&&e.status!=='in-progress'));
  return {draft,status:draft?(hasWork(draft.responses)||hasPlan(draft.plans)?'Draft saved':'In progress'):reviewed?'Reviewed':done.length?'Submitted':'Not started',last:draft?.updatedAt||done[0]?.submittedAt||''};
}

/* ---------- autosave with interruption safety ---------- */
const ls=()=>{try{return globalThis.localStorage||null}catch{return null}};
const readJournal=s=>{try{const j=JSON.parse(s.getItem(JOURNAL_KEY)||'{}');return isObj(j)?j:{}}catch{return {}}};
const writeJournal=(s,j)=>{try{Object.keys(j).length?s.setItem(JOURNAL_KEY,JSON.stringify(j)):s.removeItem(JOURNAL_KEY);return true}catch{return false}};

// Debounced autosave with a maximum wait (continuous typing still saves). Writes run strictly one after another.
// flush() first writes a synchronous journal copy, because an IndexedDB write may not finish while the page is closing.
export function createDraftSaver(store,{delay=800,maxWait=4000,storage=ls(),onState=()=>{}}={}){
  let pending=null,timer=0,since=0,chain=Promise.resolve();
  const flush=()=>{
    clearTimeout(timer);since=0;const d=pending;pending=null;
    if(!d)return chain;
    const key=draftId(d.mode,d.questionId,d.attemptId);
    if(storage){const j=readJournal(storage);j[key]=d;writeJournal(storage,j)}
    return chain=chain.then(async()=>{
      try{await store.saveDraft(d);if(storage){const j=readJournal(storage);if(j[key]?.updatedAt===d.updatedAt){delete j[key];writeJournal(storage,j)}}onState('saved')}
      catch(e){onState('error',e)}
    });
  };
  return {schedule(d){
      pending={...d,updatedAt:new Date().toISOString()};onState('saving');clearTimeout(timer);since||=Date.now();
      timer=setTimeout(flush,Math.max(0,Math.min(delay,since+maxWait-Date.now())));
    },flush,cancel(){clearTimeout(timer);since=0;pending=null}};
}
// Applies journal copies that never reached IndexedDB. Older copies and already-submitted attempts are ignored.
export async function recoverJournal(store,storage=ls()){
  if(!storage)return 0;
  const j=readJournal(storage),keep={};let n=0;
  for(const [key,d] of Object.entries(j)){
    try{if(!isObj(d))continue;const old=await store.getDraft(d.mode,d.questionId,d.attemptId);
      if(!old||String(d.updatedAt)>old.updatedAt){if(await store.saveDraft(d))n++}}
    catch{keep[key]=d}
  }
  writeJournal(storage,keep);return n;
}
