// Error & Revision Notebook, storage core (Step 1A, edit/delete/status rules added in 1B). No DOM, no IndexedDB.
// One localStorage key holds everything: 'ielts_error_notebook_v1' = {v:1, entries:[...]}. Like 'theme' and 'vocabAccent' it is NOT part of backup/restore/erase.
// Missing, empty or damaged data reads as an empty notebook and is never fatal. Reading never writes. The first write after damaged data, or after unusable rows were dropped, keeps the old text under '<key>_bad' (once) instead of silently destroying it; a write is refused while storage cannot be read, so unreadable data is never overwritten.
// app.js imports this file and exposes window.IELTSNotebook, so addError() works from any page (later steps hook it to Reading, Grammar and Vocabulary).
export const KEY='ielts_error_notebook_v1';
export const SKILLS=['listening','reading','writing','speaking','vocabulary','grammar','pronunciation','general'];
export const STATUSES=['needs-review','mastered'];
export const LIMITS={title:120,myMistake:500,correction:500,note:1000};
const EVENT='ielts:notebook-change';

const str=v=>typeof v==='string'?v.trim():(typeof v==='number'&&Number.isFinite(v)?String(v):'');
const cut=(v,n)=>str(v).slice(0,n);
export const norm=s=>str(s).normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();
export const normStatus=v=>norm(v).replace(/_/g,'-');
const nowIso=()=>new Date().toISOString();
const newId=()=>'nb_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const posInt=n=>Number.isInteger(n)&&n>=0?n:0;

// Clean one stored or incoming row. Returns null when it has no usable title or mistake.
export function cleanEntry(x){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  const skill=norm(x.skill),title=cut(x.title,LIMITS.title),myMistake=cut(x.myMistake,LIMITS.myMistake);
  if(!title||!myMistake)return null;
  const created=typeof x.createdAt==='string'&&!Number.isNaN(Date.parse(x.createdAt))?x.createdAt:nowIso();
  return {id:str(x.id)||newId(),skill:SKILLS.includes(skill)?skill:'general',title,myMistake,
    correction:cut(x.correction,LIMITS.correction),note:cut(x.note,LIMITS.note),
    sourceModule:cut(x.sourceModule,60),attemptId:cut(x.attemptId,80),questionId:cut(x.questionId,80),
    status:STATUSES.includes(normStatus(x.status))?normStatus(x.status):'needs-review',reviewCount:posInt(x.reviewCount),
    lastReviewedAt:typeof x.lastReviewedAt==='string'&&!Number.isNaN(Date.parse(x.lastReviewedAt))?x.lastReviewedAt:'',
    createdAt:created,updatedAt:typeof x.updatedAt==='string'&&!Number.isNaN(Date.parse(x.updatedAt))?x.updatedAt:created};
}

// Duplicate key: sourceModule + attemptId + questionId when all three are present, otherwise normalised skill + title + myMistake.
export function dedupeKey(e){
  const s=norm(e.sourceModule),a=norm(e.attemptId),q=norm(e.questionId);
  return s&&a&&q?['src',s,a,q].join('\u241F'):['txt',norm(e.skill)||'general',norm(e.title),norm(e.myMistake)].join('\u241F');
}

// Step 2A: pure client-side filter (no storage). f = {status:'all'|'needs-review'|'mastered', skill:'all'|<skill>, q:string}.
// Search is case-insensitive over title, myMistake, correction and note; every word typed must appear (in any of those fields).
export function filterEntries(entries,f={}){
  const st=f.status&&f.status!=='all'?normStatus(f.status):'',sk=f.skill&&f.skill!=='all'?norm(f.skill):'',words=norm(f.q).split(' ').filter(Boolean);
  return entries.filter(e=>{
    if(st&&e.status!==st)return false;
    if(sk&&e.skill!==sk)return false;
    if(!words.length)return true;
    const hay=norm([e.title,e.myMistake,e.correction,e.note].join(' '));
    return words.every(w=>hay.includes(w));
  });
}

export function createNotebook({storage,notify}={}){
  const store=()=>{try{return storage||globalThis.localStorage||null}catch{return null}};
  const fire=detail=>{try{(notify||(d=>globalThis.dispatchEvent?.(new CustomEvent(EVENT,{detail:d}))))(detail)}catch{}};
  // -> {entries, damaged, raw}
  const read=()=>{
    const s=store();let raw=null;
    try{raw=s?s.getItem(KEY):null}catch{return {entries:[],damaged:false,raw:null,unavailable:true}}
    if(raw==null||raw==='')return {entries:[],damaged:false,raw};
    try{
      const d=JSON.parse(raw),arr=Array.isArray(d)?d:(d&&Array.isArray(d.entries)?d.entries:null);
      if(!arr)return {entries:[],damaged:true,raw};
      const seen=new Set(),out=[];
      for(const r of arr){const e=cleanEntry(r);if(e&&!seen.has(e.id)){seen.add(e.id);out.push(e)}}
      return {entries:out,damaged:false,dropped:arr.length-out.length,raw};
    }catch{return {entries:[],damaged:true,raw}}
  };
  const write=(entries,prev)=>{
    const s=store();if(!s||(prev&&prev.unavailable))return {ok:false,code:'storage-unavailable'};
    try{
      // Unreadable text, or readable text whose rows were discarded as unusable, is kept once under '_bad' before it is replaced.
      if(prev&&(prev.damaged||prev.dropped>0)&&prev.raw&&s.getItem(KEY+'_bad')==null)s.setItem(KEY+'_bad',prev.raw);
      s.setItem(KEY,JSON.stringify({v:1,entries}));return {ok:true};
    }catch{return {ok:false,code:'write-failed'}}
  };
  const list=()=>read().entries.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const get=id=>read().entries.find(e=>e.id===id)||null;
  const stats=(entries=read().entries)=>{
    const mastered=entries.filter(e=>e.status==='mastered').length;
    return {total:entries.length,needsReview:entries.length-mastered,mastered,totalReviews:entries.reduce((n,e)=>n+e.reviewCount,0)};
  };

  // addError(entry) -> {ok:true, added:true, entry} | {ok:true, added:false, duplicate:true, entry} | {ok:false, code, message}
  function add(input){
    const e=cleanEntry({...(input&&typeof input==='object'?input:{}),id:undefined,status:'needs-review',reviewCount:0,lastReviewedAt:undefined,createdAt:undefined,updatedAt:undefined});
    if(!e){
      const t=input&&typeof input==='object'?input:{};
      return {ok:false,code:'invalid',message:!str(t.title)?'Enter a short title.':'Describe what you got wrong.'};
    }
    const cur=read(),k=dedupeKey(e),hit=cur.entries.find(x=>dedupeKey(x)===k);
    if(hit)return {ok:true,added:false,duplicate:true,entry:hit};
    const w=write([...cur.entries,e],cur);
    if(!w.ok)return {ok:false,code:w.code,message:'Could not save to this browser\u2019s storage.'};
    fire({type:'add',id:e.id});return {ok:true,added:true,entry:e};
  }
  // update(id, patch): only these fields can change. A real change stamps updatedAt; an identical save is a no-op ({ok:true, unchanged:true}).
  // An edit that would make the row match a DIFFERENT saved error is refused ({ok:false, code:'duplicate', entry}) and both records stay as they were.
  function update(id,patch={}){
    const cur=read(),i=cur.entries.findIndex(e=>e.id===id);
    if(i<0)return {ok:false,code:'not-found'};
    const old=cur.entries[i],p=patch&&typeof patch==='object'?patch:{};
    const F=['skill','title','myMistake','correction','note','status','reviewCount'];
    const next=cleanEntry({...old,...Object.fromEntries(F.filter(k=>k in p).map(k=>[k,p[k]])),id:old.id,createdAt:old.createdAt,updatedAt:old.updatedAt});
    if(!next){const m=Object.assign({},old,p);return {ok:false,code:'invalid',message:!str(m.title)?'Enter a short title.':'Describe what you got wrong.'}}
    if(F.every(k=>next[k]===old[k]))return {ok:true,unchanged:true,entry:old};
    const k=dedupeKey(next);
    if(k!==dedupeKey(old)){const hit=cur.entries.find(x=>x.id!==id&&dedupeKey(x)===k);if(hit)return {ok:false,code:'duplicate',message:'Another saved error already matches this.',entry:hit}}
    next.updatedAt=nowIso();
    const rows=cur.entries.slice();rows[i]=next;
    const w=write(rows,cur);if(!w.ok)return {ok:false,code:w.code,message:'Could not save to this browser\u2019s storage.'};
    fire({type:'update',id});return {ok:true,entry:next};
  }
  // Step 4A: Revision Quiz. queue(skill) = needs-review entries (optionally one skill), least recently reviewed first, then oldest added.
  const queue=(skill='all')=>{const sk=skill&&skill!=='all'?norm(skill):'';
    return read().entries.filter(e=>e.status==='needs-review'&&(!sk||e.skill===sk)).sort((a,b)=>a.lastReviewedAt.localeCompare(b.lastReviewedAt)||a.createdAt.localeCompare(b.createdAt))};
  // review(id,'learning'|'mastered'): the only place reviewCount and lastReviewedAt change. 'learning' keeps needs-review, 'mastered' sets mastered. Revealing an answer never calls this.
  function review(id,outcome){
    if(outcome!=='learning'&&outcome!=='mastered')return {ok:false,code:'invalid'};
    const cur=read(),i=cur.entries.findIndex(e=>e.id===id);if(i<0)return {ok:false,code:'not-found'};
    const old=cur.entries[i],t=nowIso(),next={...old,status:outcome==='mastered'?'mastered':'needs-review',reviewCount:old.reviewCount+1,lastReviewedAt:t,updatedAt:t};
    const rows=cur.entries.slice();rows[i]=next;
    const w=write(rows,cur);if(!w.ok)return {ok:false,code:w.code,message:'Could not save to this browser\u2019s storage.'};
    fire({type:'review',id});return {ok:true,entry:next};
  }
  function remove(id){
    const cur=read();if(!cur.entries.some(e=>e.id===id))return {ok:false,code:'not-found'};
    const w=write(cur.entries.filter(e=>e.id!==id),cur);if(!w.ok)return {ok:false,code:w.code,message:'Could not save to this browser\u2019s storage.'};
    fire({type:'remove',id});return {ok:true};
  }
  return {list,get,add,update,remove,stats,read,queue,review};
}

export const notebook=createNotebook();
export const NOTEBOOK_EVENT=EVENT;
