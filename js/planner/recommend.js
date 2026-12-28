// Study Planner part 2C-1: recommendation engine for the Study Planner tab (#planner). Pure logic only:
// no DOM, no UI, no storage reads or writes, no clock (the only date it uses is summary.generatedAt).
// Same input = same output, and the input is never changed.
//
//   import {recommend} from './planner/recommend.js';
//   const plan = recommend(await loadSummary(), goalMinutes);     // summary from part 2B, goal from effectiveGoal()
//
// Returns ONE JSON-safe object:
//   {version, generatedAt, status:'ok'|'empty', goalMin, plannedMin, unallocatedMin,
//    focus:{type:'module'|'assessment'|null, module, band, gap, reason},
//    tasks:[task], notice:null|{code, level, title, message, action}, notes:[{code, message}]}
// A task has every field the planner's own tasks have (id, title, module, description, durationMin, completed, isCustom:false,
// route, createdAt) so a later part can save it as is, plus kind ('assessment'|'focus'|'vocabulary'|'phrases'), reason,
// register ('Speaking'|'Neutral'|'Academic Writing'|null) and count (words/phrases the task is sized for, or null).
//
// Rules this file keeps (each one is covered by tests/planner-recommend.mjs):
//   - The weakest assessed module comes first. Ties are rotated by the day of summary.generatedAt, so the same module does not win every day.
//   - Nothing assessed = an initial assessment task (Band Score Engine) and an inline notice. An unreadable record never counts as "no data".
//   - Vocabulary / Phrases tasks exist only when REVISION counts exist (due or Learning/Difficult words; Learning phrases). New items are never revision.
//   - Registers (Speaking, Neutral, Academic Writing) are used only where the summary tracks them; Vocabulary has no Neutral (null), so none is invented.
//   - The total never goes above the daily goal; no single task is above its own cap; at most four tasks.
import {GOAL_MIN,GOAL_MAX} from './store.js';
import {MODULES,REGISTERS} from './summary.js';

export const RECOMMEND_VERSION=1;
export const MODULE_LABEL={listening:'Listening',reading:'Reading',writing:'Writing',speaking:'Speaking'};
// Modules whose practice page is really built (SECTIONS stage 1 in app.js; tests/planner-recommend.mjs fails if this list drifts).
// For the others the focus task opens that module's Tips & Tricks, which is real content today.
export const PRACTICE_BUILT=['listening','reading','writing','speaking'];
// Which register a module's revision should lean on. Reading and Listening have no register of their own, so they use Neutral.
export const MODULE_REGISTER={listening:'Neutral',reading:'Neutral',writing:'Academic Writing',speaking:'Speaking'};
const REGISTER_MODULE={Speaking:'speaking','Academic Writing':'writing'};
// Routes that already exist in the app. Phrases & Idioms is a tab inside #vocabulary, so both revision tasks open that page.
export const ROUTES={assess:'#bands',vocabulary:'#vocabulary',phrases:'#vocabulary',planner:'#planner'};

// Sizing (minutes). Every task length is a multiple of 5 and the plan total never passes the goal.
export const FOCUS_SHARE=0.6, FOCUS_CAP=60, ASSESS_MIN=15, ASSESS_PARTIAL=10, MAX_TASKS=4;
export const VOCAB={perMin:2,cap:20}, PHRASES={perMin:1,cap:15};
const MIN_TASK=5, TITLE_MAX=80, DESC_MAX=200;

const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=x=>typeof x==='number'&&Number.isFinite(x);
const cnt=x=>num(x)&&x>0?Math.floor(x):0;
const floor5=n=>Math.floor(n/5)*5;
const clip=(s,n)=>{s=String(s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1).trimEnd()+'…':s};
const bandTxt=n=>num(n)?n.toFixed(1):'';
const plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

// Daily goal: whole minutes inside the planner's range (5 to 720), else null. Strings of digits are accepted, nothing else.
export function resolveGoal(goal){
  if(!(typeof goal==='number'||(typeof goal==='string'&&goal.trim()!=='')))return null;
  const v=Math.round(+goal);return Number.isFinite(v)&&v>=GOAL_MIN&&v<=GOAL_MAX?v:null;
}

/* ---------- notices ---------- */
const notice=(code,level,title,message,action=null)=>({code,level,title,message,action});
const NOTICES={
  'invalid-goal':()=>notice('invalid-goal','warning','Set a daily study goal','Recommendations are sized to your daily goal. Enter whole minutes from '+GOAL_MIN+' to '+GOAL_MAX+' in the planner header.',{label:'Set your goal',route:ROUTES.planner}),
  'invalid-summary':()=>notice('invalid-summary','warning','No study summary available','Your saved progress could not be read, so no recommendations were made. Reload the page and try again.',null),
  'no-module-data':()=>notice('no-module-data','info','No module data yet','None of the four modules has a saved band estimate. Start with an initial assessment so your plan can focus on your weakest module.',{label:'Open Band Score Engine',route:ROUTES.assess}),
  'module-data-unavailable':()=>notice('module-data-unavailable','warning','Module data could not be read','Your Band Score Engine data could not be read, so no module is recommended right now. Nothing was changed. Reload the page to try again.',null)
};

/* ---------- reading the summary defensively ---------- */
function readBands(s){
  const b=isObj(s)&&isObj(s.bands)&&isObj(s.bands.modules)?s.bands:null;if(!b)return null;
  const mod={};
  for(const m of MODULES){const x=isObj(b.modules[m])?b.modules[m]:{};mod[m]={assessed:x.assessed===true&&num(x.band),band:num(x.band)?x.band:null,gap:num(x.gap)?x.gap:null,meetsTarget:typeof x.meetsTarget==='boolean'?x.meetsTarget:null,reason:typeof x.reason==='string'?x.reason:null}}
  const assessed=MODULES.filter(m=>mod[m].assessed),unreadable=MODULES.every(m=>mod[m].reason==='read-failed');
  const w=isObj(b.weakest)&&Array.isArray(b.weakest.modules)?b.weakest.modules.filter(m=>assessed.includes(m)):[];
  return {mod,assessed,unassessed:MODULES.filter(m=>!assessed.includes(m)),weakest:assessed.length>=2&&w.length?w:null,unreadable,
    target:isObj(b.target)&&num(b.target.value)?b.target.value:null};
}

// Which module leads today. Several tied modules take turns by the day number of summary.generatedAt.
function pickModule(B,generatedAt){
  const t=Date.parse(generatedAt),day=Number.isFinite(t)?Math.floor(t/864e5):0;
  if(B.weakest){const list=MODULES.filter(m=>B.weakest.includes(m));return {module:list[((day%list.length)+list.length)%list.length],reason:list.length>1?(B.weakest.length===B.assessed.length&&B.assessed.length===MODULES.length?'tie-all':'tie'):'weakest'}}
  if(B.assessed.length===1)return {module:B.assessed[0],reason:'only-assessed'};
  return null;
}

/* ---------- task builders (sizes are filled in later) ---------- */
function focusTask(B,pick,summary){
  const m=pick.module,x=B.mod[m],L=MODULE_LABEL[m],met=x.meetsTarget===true||(x.gap===0&&B.target!==null);
  const built=PRACTICE_BUILT.includes(m),tip=isObj(summary?.tips?.modules?.[m])?summary.tips.modules[m]:null;
  const untried=tip&&num(tip.untried)?tip.untried:0,tipRoute=tip&&typeof tip.route==='string'&&tip.route.startsWith('#')?tip.route:'#tips-'+m;
  const where=pick.reason==='weakest'?`${L} is your weakest module`:pick.reason==='only-assessed'?`${L} is the only module assessed so far`:`${L} is tied for your weakest module`;
  const status=x.band!==null?` Estimated band ${bandTxt(x.band)}`+(B.target!==null?(met?`, which meets your ${bandTxt(B.target)} target.`:`, ${bandTxt(x.gap??Math.max(0,B.target-x.band))} below your ${bandTxt(B.target)} target.`):'.'):'';
  const title=built?(met?`${L} practice: keep your level`:`${L} practice`):(untried>0?`${L} tips: ${untried} ${untried===1?'strategy':'strategies'} to try`:`${L} study`);
  const desc=built?`${where}.${status} Work through a ${L} passage and review your mistakes.`:`${where}.${status} ${untried>0?'Read and try the strategies you have not marked as tried.':'Open the module and revise your strategies.'}`;
  return {kind:'focus',module:m,title,description:desc,route:built?'#'+m:(untried>0?tipRoute:'#'+m),
    reason:met?'maintain':pick.reason,register:null,count:null,desired:FOCUS_CAP};
}
function assessmentTask(B,none){
  const missing=B.unassessed.map(m=>MODULE_LABEL[m]);
  return {kind:'assessment',module:'reading',title:none?'Initial assessment: set your four module bands':`Estimate your ${missing.join(', ')} ${missing.length===1?'band':'bands'}`,
    description:none?'Estimate your current band in each module in the Band Score Engine. Your plan will then focus on your weakest module.':`Add the missing estimate${missing.length===1?'':'s'} so every module can be compared. Estimates are not official scores.`,
    route:ROUTES.assess,reason:none?'no-module-data':'partial-data',register:null,count:null,desired:none?ASSESS_MIN:ASSESS_PARTIAL};
}

// Revision counts. `b` is summary.vocab or summary.phrases; null counts (unreadable record) never become tasks.
const vocabMetric=(b,due)=>due?cnt(b?.reviewReady):cnt(b?.difficult)+cnt(b?.learning);
const phraseMetric=b=>cnt(b?.learning);
function revisionTask(kind,summary,focusModule){
  const isV=kind==='vocabulary',blk=isV?summary.vocab:summary.phrases;
  if(!isObj(blk)||blk.available!==true||!cnt(blk.total))return null;
  const due=isV&&cnt(blk.reviewReady)>0,metric=isV?b=>vocabMetric(b,due):phraseMetric,all=metric(blk);if(!all)return null;
  // Lean on the register that matches the lead module when it has revision items; otherwise use everything.
  const pref=focusModule?MODULE_REGISTER[focusModule]:null,rb=pref&&isObj(blk.byRegister)&&isObj(blk.byRegister[pref])?blk.byRegister[pref]:null;
  const scoped=rb?metric(rb):0,register=scoped>0&&REGISTERS.includes(pref)?pref:null,n=register?scoped:all;
  const cfg=isV?VOCAB:PHRASES,minutes=Math.max(MIN_TASK,Math.min(cfg.cap,Math.ceil(n/cfg.perMin/5)*5));
  const what=isV?(register?`${register} vocabulary`:'vocabulary'):(register?`${register} phrases`:'phrases & idioms');
  const verb=isV&&due?'Review':'Revise';
  const title=isV?(due?`Review ${plural(n,'due word')}${register?` (${register} topic)`:''}`:`Revise ${plural(n,'word')} you are still learning${register?` (${register} topic)`:''}`):`Revise ${plural(n,'phrase')}${register?` (${register})`:''}`;
  const sub=isV?(due?`${all} ${all===1?'word is':'words are'} due for review in total.`:`Includes difficult and Learning words.`):`These are phrases you marked as Learning.`;
  const desc=`${verb} your ${what}. ${sub}`+(register?` Counts shown are for the ${register} ${isV?'topic':'register'}.`:'');
  return {kind,module:register?REGISTER_MODULE[register]||focusModule||'reading':focusModule||'reading',title,description:desc,route:isV?ROUTES.vocabulary:ROUTES.phrases,
    reason:isV?(due?'due-words':'learning-words'):'learning-phrases',register,count:n,desired:minutes};
}

/* ---------- fitting the plan inside the goal ---------- */
function fit(goal,lead,revs){
  const ordered=[...lead,...revs];let left=goal;const out=[];
  const shared=ordered.length>1;   // the focus task keeps only its share when other tasks (assessment or revision) also need time
  for(const t of ordered){
    let want=t.desired;
    if(t.kind==='focus')want=Math.max(MIN_TASK,Math.min(FOCUS_CAP,floor5(shared?goal*FOCUS_SHARE:goal)));   // always at least 5 min, even for a 5-minute goal
    const give=Math.min(want,floor5(left));
    if(give<MIN_TASK)continue;
    out.push({...t,durationMin:give});left-=give;
  }
  return out;
}

/* ---------- public API ---------- */
export function recommend(summary,dailyGoalMin){
  const goal=resolveGoal(dailyGoalMin),gen=isObj(summary)&&typeof summary.generatedAt==='string'?summary.generatedAt:null;
  const stamp=Date.parse(gen),createdAt=Number.isFinite(stamp)?stamp:0;
  const base={version:RECOMMEND_VERSION,generatedAt:gen,status:'empty',goalMin:goal,plannedMin:0,unallocatedMin:goal??0,focus:{type:null,module:null,band:null,gap:null,reason:null},tasks:[],notice:null,notes:[]};
  if(goal===null)return {...base,notice:NOTICES['invalid-goal']()};
  const B=readBands(summary);
  if(!B)return {...base,notice:NOTICES['invalid-summary']()};

  const lead=[],notes=[];let nt=null,focus=base.focus;
  const pick=B.assessed.length?pickModule(B,gen):null;
  if(B.unreadable){nt=NOTICES['module-data-unavailable']()}
  else if(!B.assessed.length){nt=NOTICES['no-module-data']();lead.push(assessmentTask(B,true));focus={type:'assessment',module:null,band:null,gap:null,reason:'no-module-data'}}
  else{
    if(pick){const f=focusTask(B,pick,summary);lead.push(f);const x=B.mod[pick.module];focus={type:'module',module:pick.module,band:x.band,gap:x.gap,reason:f.reason}}
    if(B.unassessed.length&&!B.assessed.every(m=>B.mod[m].reason==='read-failed'))lead.push(assessmentTask(B,false));
    if(pick&&B.mod[pick.module].meetsTarget===true&&B.assessed.length===MODULES.length&&B.weakest&&B.weakest.every(m=>B.mod[m].meetsTarget===true))notes.push({code:'target-met',message:'Every module meets your target band, so today’s plan is about keeping your level.'});
  }
  const lm=focus.module;
  const revs=[];
  for(const k of ['vocabulary','phrases']){
    const blk=summary[k==='vocabulary'?'vocab':'phrases'];
    if(isObj(blk)&&blk.available===false)notes.push({code:k+'-unavailable',message:(k==='vocabulary'?'Vocabulary':'Phrases & Idioms')+' data could not be read, so no revision task was added for it.'});
    const r=revisionTask(k,summary,lm);if(r)revs.push(r);
  }
  const tasks=fit(goal,lead,revs).slice(0,MAX_TASKS).map(t=>{
    const {desired,...rest}=t,slug=rest.kind==='focus'||rest.kind==='assessment'?rest.kind+(rest.module&&rest.kind==='focus'?'-'+rest.module:''):rest.kind+(rest.register?'-'+rest.register.toLowerCase().replace(/\s+/g,'-'):'');
    return {id:'rec-'+slug,title:clip(rest.title,TITLE_MAX),module:rest.module,description:clip(rest.description,DESC_MAX),durationMin:rest.durationMin,completed:false,isCustom:false,route:rest.route,createdAt,
      kind:rest.kind,reason:rest.reason,register:rest.register,count:rest.count};
  });
  const planned=tasks.reduce((n,t)=>n+t.durationMin,0);
  return {...base,status:tasks.length?'ok':'empty',plannedMin:planned,unallocatedMin:goal-planned,focus,tasks,notice:nt,notes};
}
