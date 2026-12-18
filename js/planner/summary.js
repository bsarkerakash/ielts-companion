// Study Planner part 2B: study summary helper. No DOM, no UI, and it never writes to storage.
// It reads what the learner has really saved in the Band Score Engine, Vocabulary Bank, Phrases & Idioms and Tips & Tricks,
// and returns ONE plain, JSON-safe object that later planner parts (recommendations, weekly overview) can use.
//
//   import {loadSummary} from './planner/summary.js';   const s = await loadSummary();      // reads IndexedDB
//   import {buildSummary} from './planner/summary.js';   const s = buildSummary({...raw});  // pure, used by the Node tests
//
// Rules this file keeps (each one is covered by tests/planner-summary.mjs):
//   - Nothing is invented. A score, count or date appears only if it is in saved data (or shipped content, for totals).
//   - "No saved data" is 0 (the module was read and is empty). "Not tracked / could not be read" is null.
//   - No review date is ever created. Only a due time the learner's own reviews saved can make a word review-ready.
import * as DB from '../db.js';
import {bandRound,mean} from '../bands-core.js';
import PHRASES from '../phrases-data.js';
import {TIPS,ORDER,SPEAKING_EXTRA,WRITING_EXTRA,READING_EXTRA} from '../tips-data.js';

export const SUMMARY_VERSION=1;
export const MODULES=['listening','reading','writing','speaking'];
const LABEL={listening:'Listening',reading:'Reading',writing:'Writing',speaking:'Speaking'};
// Register labels used by Phrases & Idioms (phrases-data.js).
export const REGISTERS=['Speaking','Neutral','Academic Writing'];
// Vocabulary has no register field. Its topic list holds two register-like topics, so those are used (and labelled "topic").
export const VOCAB_REGISTER_TOPICS=['Speaking','Academic Writing'];
// Values the app itself fills in when the learner has not set anything (bands.js fresh() and app.js PROFILE0).
export const DEFAULT_SCORE=6, DEFAULT_TARGET=8;

const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(o,k)=>isObj(o)&&Object.prototype.hasOwnProperty.call(o,k);
const len=a=>Array.isArray(a)?a.length:0;
const bandOk=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=9&&Number.isInteger(n*2); // IELTS bands move in half steps

/* ---------- target band ---------- */
// Same behaviour as the rest of the app: no saved target = the app default (8), an emptied field = not set.
// `source` says where the number came from so a caller never mistakes the default for a choice the learner made.
export function resolveTarget(profile){
  if(!isObj(profile)||profile.target===undefined)return {value:DEFAULT_TARGET,source:'app-default'};
  const t=profile.target;
  if(typeof t==='number'||(typeof t==='string'&&t.trim()!=='')){const n=+t;if(n>=4&&n<=9&&Number.isInteger(n*2))return {value:n,source:'profile'}}
  return {value:null,source:null};
}

/* ---------- Band Score Engine (kv "bands") ---------- */
// The engine starts every module slider at 6.0 and saves the whole record on the first edit, so a stored 6.0 can be a
// slider nobody touched. A module counts as assessed only when its value is real evidence: any value other than the
// untouched default, or a 6.0 when the learner has saved at least one estimate (they saw all four values and kept them).
// Otherwise the module is reported as unassessed and its band is withheld (null), never shown as a guessed 6.0.
// Reasons: no-engine-data | untouched-default | invalid-value | read-failed.
function bandsBlock(rec,target,readFailed){
  const scores=isObj(rec)&&isObj(rec.scores)?rec.scores:null;
  const savedEstimates=isObj(rec)&&Array.isArray(rec.saved)?rec.saved.filter(isObj).length:0;
  const t=target.value,modules={};
  for(const m of MODULES){
    const v=scores?scores[m]:undefined;let band=null,reason=null;
    if(readFailed)reason='read-failed';
    else if(v===undefined||v===null)reason='no-engine-data';
    else if(!bandOk(v))reason='invalid-value';
    else if(v===DEFAULT_SCORE&&!savedEstimates)reason='untouched-default';
    else band=v;
    const has=band!==null;
    modules[m]={label:LABEL[m],assessed:has,band,reason,gap:has&&t!==null?Math.max(0,t-band):null,meetsTarget:has&&t!==null?band>=t:null};
  }
  const assessed=MODULES.filter(m=>modules[m].assessed),unassessed=MODULES.filter(m=>!modules[m].assessed);
  // "Weakest" needs something to compare with, so it is null until at least two modules are assessed. Ties list every tied module.
  let weakest=null;
  if(assessed.length>=2){const lo=Math.min(...assessed.map(m=>modules[m].band));weakest={band:lo,modules:assessed.filter(m=>modules[m].band===lo),allEqual:assessed.every(m=>modules[m].band===lo)}}
  // Overall only when all four are assessed: averaging with a missing module would invent a number. Same rounding as the engine.
  let overall=null;
  if(assessed.length===MODULES.length){const b=bandRound(mean(assessed.map(m=>modules[m].band)));overall={band:b,gap:t!==null?Math.max(0,t-b):null,meetsTarget:t!==null?b>=t:null}}
  return {hasData:assessed.length>0,target,savedEstimates,modules,assessed,unassessed,weakest,overall};
}

/* ---------- Vocabulary Bank (store "vocab") and Phrases & Idioms (kv "phrases") ---------- */
// Counts per bucket. new / learning / difficult / mastered partition `total`; reviewReady is a separate lens.
//   stored status: new (or missing) = New, unfamiliar = Learning, difficult = Difficult, learned = Mastered.
const bucket=()=>({total:0,new:0,learning:0,difficult:0,mastered:0,reviewReady:0});
const VSTATUS=new Map([['new','new'],['unfamiliar','learning'],['difficult','difficult'],['learned','mastered']]);

// reviewReady (vocabulary) = the word has been studied (status is not New) AND the learner's own review saved a due time that has arrived.
// A word with no saved due time is never review-ready; it is counted in `unscheduled` instead. This is stricter than the
// Vocabulary page's "Due now" tile, which also counts words that have never been reviewed. New words stay in `new`.
function vocabBlock(rows,now,readFailed){
  if(readFailed)return {available:false,total:null,new:null,learning:null,difficult:null,mastered:null,reviewReady:null,unscheduled:null,registerBasis:'topic',byRegister:null};
  const all=bucket(),reg=Object.fromEntries(VOCAB_REGISTER_TOPICS.map(r=>[r,bucket()]));let unscheduled=0;
  for(const v of Array.isArray(rows)?rows:[]){   // no rows saved = an empty bank (0), not a failure (null)
    if(!isObj(v))continue;
    const st=VSTATUS.get(v.status)||'new',hasDue=typeof v.due==='number'&&Number.isFinite(v.due)&&v.due>0,ready=st!=='new'&&hasDue&&v.due<=now;
    const topic=typeof v.topic==='string'?v.topic.trim():'';
    for(const c of [all,VOCAB_REGISTER_TOPICS.includes(topic)?reg[topic]:null]){if(!c)continue;c.total++;c[st]++;if(ready)c.reviewReady++}
    if(!hasDue)unscheduled++;
  }
  return {available:true,...all,unscheduled,registerBasis:'topic',byRegister:{...reg,Neutral:null}};
}

// Phrases are shipped content; only status and bookmark are saved per phrase (kv "phrases" = {items:{[phrase]:{status,bookmarked}}}).
// The module has no Difficult status and no review schedule, so those two fields are null (not tracked), never 0.
// Untouched phrases are New, exactly as the Phrases tab shows them. Saved entries for phrases that no longer exist are ignored.
const PST=new Map([['new','new'],['unfamiliar','learning'],['learned','mastered']]);
function phrasesBlock(rec,readFailed){
  const items=isObj(rec)&&isObj(rec.items)?rec.items:{};
  const names=[...REGISTERS,...new Set(PHRASES.map(p=>p.register).filter(r=>!REGISTERS.includes(r)))]; // an unexpected register still gets counted
  const all=bucket(),reg=Object.fromEntries(names.map(r=>[r,bucket()]));
  for(const p of PHRASES){
    const st=readFailed?null:PST.get(own(items,p.phrase)&&isObj(items[p.phrase])?items[p.phrase].status:undefined)||'new';
    for(const c of [all,reg[p.register]]){if(!c)continue;c.total++;if(st)c[st]++}
  }
  const shape=c=>({total:c.total,new:readFailed?null:c.new,learning:readFailed?null:c.learning,difficult:null,mastered:readFailed?null:c.mastered,reviewReady:null});
  return {available:!readFailed,...shape(all),hasProgress:!readFailed&&all.learning+all.mastered>0,registerBasis:'register',byRegister:Object.fromEntries(names.map(r=>[r,shape(reg[r])]))};
}

/* ---------- Tips & Tricks (static content + kv "tips:progress") ---------- */
// What each module's Tips tab offers. Counts come from tips-data.js; `tried` from the learner's saved "Mark as tried" ticks
// (ids that no longer exist are ignored). Sub-tab keys and labels match tips.js.
const sum=(o,ks)=>ks.reduce((n,k)=>n+len(o?.[k]?.groups),0);
function sectionsFor(m){
  const S={
    reading:[['qtypes','Question Types',len(READING_EXTRA?.qtypes)],['examples','Examples',len(READING_EXTRA?.examples)]],
    writing:[['criteria','4 Writing Criteria',len(WRITING_EXTRA?.criteria)],['examples','Examples',len(WRITING_EXTRA?.examples)]],
    speaking:[['criteria','The 4 Speaking Criteria',len(SPEAKING_EXTRA?.criteria)],['pron','Pronunciation Tips & Common Mistakes',len(SPEAKING_EXTRA?.pron?.tips)+len(SPEAKING_EXTRA?.pron?.mistakes)],
      ['topics','Common Topics',sum(SPEAKING_EXTRA?.topics,['part1','part2','part3'])],['examples','Examples',len(SPEAKING_EXTRA?.examples)]]}[m]||[];
  return S.filter(x=>x[2]>0).map(([key,label,count])=>({key,label,count}));
}
function tipsBlock(progress,readFailed,weakest){
  const done=isObj(progress)&&isObj(progress.done)?progress.done:{},modules={};let totalTips=0,totalTried=0;
  for(const m of ORDER){
    const T=TIPS[m];if(!T)continue;
    const ids=T.tips.map(t=>t.id),n=readFailed?null:ids.filter(id=>own(done,id)&&done[id]).length;
    modules[m]={name:T.name,route:'#tips-'+m,tips:ids.length,tried:n,untried:n===null?null:ids.length-n,sections:sectionsFor(m),forWeakest:weakest.includes(m)};
    totalTips+=ids.length;if(n!==null)totalTried+=n;
  }
  return {available:true,progressAvailable:!readFailed,totalTips,totalTried:readFailed?null:totalTried,modules};
}

/* ---------- public API ---------- */
// Pure. `input` = {profile, bands, vocab, phrases, tipsProgress, errors}: the raw saved records (undefined when a record does not exist).
// `errors` = [{source, message}] with source one of profile | bands | vocab | phrases | tips; a source listed there was unreadable, so its
// numbers are null rather than 0. `now` (ms) is only used to decide which vocabulary due times have arrived.
export function buildSummary(input={},now=Date.now()){
  const t=Number.isFinite(now)?now:Date.now(),{profile,bands,vocab,phrases,tipsProgress}=input||{},errors=Array.isArray(input?.errors)?input.errors:[];
  const bad=new Set(errors.map(e=>e?.source));
  const target=bad.has('profile')?{value:null,source:null}:resolveTarget(profile);
  const b=bandsBlock(bands,target,bad.has('bands'));
  return {version:SUMMARY_VERSION,generatedAt:new Date(t).toISOString(),bands:b,vocab:vocabBlock(vocab,t,bad.has('vocab')),phrases:phrasesBlock(phrases,bad.has('phrases')),
    tips:tipsBlock(tipsProgress,bad.has('tips'),b.weakest?b.weakest.modules:[]),errors:errors.map(e=>({source:String(e?.source??''),message:String(e?.message??'')}))};
}

// Reads the five saved records (read-only; one unreadable record never stops the others) and returns buildSummary(...).
export async function loadSummary({now=Date.now()}={}){
  const jobs=[['profile',()=>DB.get('profile','me')],['bands',()=>DB.get('kv','bands')],['vocab',()=>DB.all('vocab')],['phrases',()=>DB.get('kv','phrases')],['tips',()=>DB.get('kv','tips:progress')]];
  const res=await Promise.allSettled(jobs.map(([,f])=>f())),input={errors:[]};
  res.forEach((r,i)=>{const k=jobs[i][0];if(r.status==='fulfilled')input[k==='tips'?'tipsProgress':k]=r.value;else input.errors.push({source:k,message:String(r.reason?.message||r.reason)})});
  return buildSummary(input,now);
}
