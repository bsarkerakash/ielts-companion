// Quizzes: deterministic grading, progress bridges and Quiz History. localStorage keys are versioned and isolated; none is in Settings & Backup.
import * as DB from './db.js';
export const PROGRESS_KEY='ielts_quiz_progress_v1',HISTORY_KEY='ielts_quiz_history_v1';
const MASTER=3,MAX=50,DAY=()=>new Date().toLocaleDateString('en-CA');
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
// Typed answers: case, spacing, apostrophe style, hyphens and outer punctuation are ignored. Synonyms are never accepted.
export const normText=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[‘’]/g,"'").replace(/[-‐–—]/g,' ').replace(/^[\s.,;:!?"'“”()]+|[\s.,;:!?"'“”()]+$/g,'').replace(/\s+/g,' ');
export const isCorrect=(q,given)=>q.choices?q.choices.includes(given)&&given===q.ans:normText(given)!==''&&normText(given)===normText(q.ans);
// Missing = empty. Unreadable or wrong shape = damaged (raw copy kept in <key>_bad before the next write). Newer version = never written.
function read(k,empty){
  try{const raw=localStorage.getItem(k);if(raw==null)return {data:empty};
    let d;try{d=JSON.parse(raw)}catch{}
    if(obj(d)&&d.version>1)return {data:empty,locked:true};
    if(!obj(d)||d.version!==1||Object.keys(empty).some(n=>n!=='version'&&(Array.isArray(empty[n])?!Array.isArray(d[n]):!obj(d[n]))))return {data:empty,bad:raw};
    return {data:d}}catch{return {data:empty,locked:true}}
}
function write(k,r){if(r.locked)return false;try{if(r.bad!=null)localStorage.setItem(k+'_bad',r.bad);localStorage.setItem(k,JSON.stringify(r.data));return true}catch{return false}}
const progress=()=>read(PROGRESS_KEY,{version:1,words:{},phrases:{}});
export function clearWordStreaks(){const r=progress();r.data.words={};write(PROGRESS_KEY,r)}
// A miss resets the streak. A success counts once per local day and never in a retry round.
function step(map,id,right,retry,tag){
  let p=obj(map[id])&&map[id].tag===tag?map[id]:{tag,streak:0,day:''};
  if(!right)p={tag,streak:0,day:''};else if(!retry&&p.day!==DAY())p={tag,streak:(p.streak||0)+1,day:DAY()};
  map[id]=p;return p.streak;
}
// Saves one graded answer by stable id. Returns {saved, mastered}. schedule() is the existing Words SRS from vocab.js.
export async function record(src,id,right,retry,schedule){
  if(src==='upgrades'){const {upgradesStore:u}=await import('./vocab-upgrades-store.js');
    // rateQuick already allows one rating per word per day; retry successes are not rated.
    const r=retry&&right?null:u.rateQuick(id,right?'got':'review');
    return {saved:!r||r.ok,mastered:u.read().progress?.[id]?.status==='mastered'}}
  const r=progress();
  if(src==='words'){const v=await DB.get('vocab',id);if(!v)return {saved:false};
    const streak=step(r.data.words,id,right,retry,normText(v.word)),now=Date.now();
    const next=!right?schedule(v,'difficult'):!retry&&(v.status==='learned'||streak>=MASTER)?schedule(v,'learned')
      :{...v,status:!v.status||v.status==='new'?'unfamiliar':v.status,reviews:(v.reviews||0)+1,lastReview:now};
    await DB.put('vocab',next);write(PROGRESS_KEY,r);return {saved:true,mastered:next.status==='learned'}}
  const streak=step(r.data.phrases,id,right,retry,id),kv=(await DB.get('kv','phrases'))||{id:'phrases',items:{}},items={...kv.items},old=items[id]||{status:'new'};
  const status=!right?'unfamiliar':old.status==='learned'||streak>=MASTER?'learned':'unfamiliar';
  items[id]={...old,status};await DB.put('kv',{...kv,items});write(PROGRESS_KEY,r);return {saved:true,mastered:status==='learned'};
}
export const stats=z=>{const done=z.list.filter(q=>q.done),ok=done.filter(q=>q.right).length,ids=new Set(z.list.map(q=>q.id)),m=new Set(done.filter(q=>q.mastered).map(q=>q.id));
  return {total:z.list.length,answered:done.length,correct:ok,completion:Math.round(done.length/z.list.length*100),accuracy:done.length?Math.round(ok/done.length*100):0,mastered:m.size,items:ids.size}};
const history=()=>read(HISTORY_KEY,{version:1,sessions:[]});
const valid=s=>obj(s)&&typeof s.sid==='string'&&!Number.isNaN(Date.parse(s.at))&&['total','answered','correct'].every(k=>Number.isInteger(s[k])&&s[k]>=0)&&s.total>0;
// Reading never writes. Unusable rows are skipped and counted; unusable wrong-answer entries are dropped and flagged.
const full=x=>obj(x)&&(typeof x.id==='string'||typeof x.id==='number')&&['text','given','ans'].every(k=>typeof x[k]==='string');
export function readHistory(){
  const r=history(),list=[];let skipped=0,partial=0;
  for(const h of r.data.sessions){
    if(!valid(h)||!['words','upgrades','phrases','unc'].includes(h.src)||h.correct>h.answered||h.answered>h.total){skipped++;continue}
    const wrong=Array.isArray(h.wrong)?h.wrong.filter(full):[];
    if(wrong.length!==h.answered-h.correct)partial++;
    list.push({...h,wrong});
  }
  list.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  return {list,skipped,partial,problem:r.bad!=null||!!r.locked||skipped>0||partial>0};
}
// Called after every answer, so an abandoned quiz is still recorded. One row per session.
export function saveHistory(z){
  const r=history(),s=stats(z);
  const row={sid:z.sid,at:z.at,src:z.src,label:z.label,retry:!!z.retry,total:s.total,answered:s.answered,correct:s.correct,mastered:s.mastered,
    wrong:z.list.filter(q=>q.done&&!q.right).map(q=>({id:q.id,text:q.text,given:q.given,ans:q.ans}))};
  r.data={...r.data,sessions:[row,...r.data.sessions.filter(x=>x?.sid!==z.sid)].slice(0,MAX)};return write(HISTORY_KEY,r);
}
export function logMistake(z,q){
  try{const r=window.IELTSNotebook?.addError({skill:'vocabulary',title:q.text.slice(0,120),myMistake:'I answered: '+q.given,correction:q.ans,note:q.why||'',sourceModule:'vocabulary-quiz',attemptId:'vocab-quiz',questionId:`${z.src}:${z.fmt}:${q.id}`.slice(0,80)});
    return !r?.ok?'Could not save':r.added?'Logged':'Already in Notebook'}catch{return 'Could not save'}
}

// Spelling Bee rows live in their own 'spelling' array of the same history key, so 'sessions', its cap and every Progress total stay as they were.
export function readSpelling(){
  const l=history().data.spelling;
  return (Array.isArray(l)?l:[]).filter(h=>obj(h)&&typeof h.sid==='string'&&!Number.isNaN(Date.parse(h.at))&&h.attempted>0).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
export function saveSpelling(row){
  const r=history(),old=Array.isArray(r.data.spelling)?r.data.spelling:[];
  r.data={...r.data,spelling:[row,...old.filter(x=>x?.sid!==row.sid)].slice(0,MAX)};return write(HISTORY_KEY,r);
}
