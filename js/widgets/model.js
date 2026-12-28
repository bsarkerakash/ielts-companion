// Pure derivations for the widgets: raw saved records in, plain numbers out. No DOM, no storage, no writes.
// Every function accepts missing or damaged records. Nothing is estimated: a value appears only if it was saved.
import {dayKey,daysUntil,effectiveGoal,normSettings,normTasks,rollover,KEY as SETTINGS,TASKS_KEY} from '../planner/store.js';
import {buildSummary,resolveTarget} from '../planner/summary.js';
import {CLASSES,LESSONS} from '../masterclass-data.js';
import {isDue as upgradeDue,normStatus} from '../vocab-upgrades-srs.js';
import {VOCABULARY_UPGRADES} from '../vocab-upgrades-data.js';
import {COMPOUNDS} from '../compounds-core.js';

export const SKILLS=['listening','reading','writing','speaking'];
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const arr=x=>(Array.isArray(x)?x:[]).filter(v=>v&&typeof v==='object');
const str=x=>typeof x==='string'?x.trim():'';
const num=x=>Number.isFinite(+x)&&+x>0?+x:0;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const rec=(kv,id)=>arr(kv).find(r=>r.id===id);
// Saved dates are ISO strings or epoch numbers; anything else counts as "no date".
export const time=x=>{const t=typeof x==='number'?x:typeof x==='string'&&x?Date.parse(x):NaN;return Number.isFinite(t)&&t>0?t:0};

/* ---------- General & productivity ---------- */
const DEFAULT_MINUTES=60; // the same default the Dashboard "Today's goals" card uses when nothing was chosen
export function study({sessions,kv,profile},now){
  const byDay={};for(const s of arr(sessions)){const d=str(s.day);if(/^\d{4}-\d{2}-\d{2}$/.test(d))byDay[d]=(byDay[d]||0)+num(s.minutes)}
  const today=dayKey(now),me=rec(profile,'me'),settings=normSettings(rec(kv,SETTINGS));
  const chosen=settings.dailyMinutes!=null||me?.dailyMinutes!==undefined;
  const goal=chosen?effectiveGoal(settings,me):DEFAULT_MINUTES;
  const back=n=>{const d=new Date(now);return dayKey(new Date(d.getFullYear(),d.getMonth(),d.getDate()-n,12))};
  const week=Array.from({length:7},(_,i)=>{const day=back(6-i);return {day,min:byDay[day]||0}});
  // Same rule as the Dashboard streak pill: consecutive days with a logged session; a quiet today does not break it yet.
  let streak=0,i=own(byDay,today)?0:1;while(own(byDay,back(i))){streak++;i++}
  return {any:Object.keys(byDay).length>0,today:byDay[today]||0,studiedToday:own(byDay,today),goal,goalDefault:!chosen,
    week,weekMin:week.reduce((t,d)=>t+d.min,0),activeDays:week.filter(d=>own(byDay,d.day)).length,streak,days:Object.keys(byDay).length};
}
export function exam({profile},now){
  const me=rec(profile,'me'),date=str(me?.examDate),days=daysUntil(date,now);
  return {date:days==null?'':date,days,target:resolveTarget(me).value};
}

/* ---------- Masterclass ---------- */
export function masterclass({master,notebook}){
  const s=obj(master),done=obj(s.done),saved=obj(s.saved);
  const tracks=SKILLS.map(t=>{const a=CLASSES.filter(c=>c.track===t);return {track:t,done:a.filter(c=>done[c.id]).length,total:a.length,next:a.find(c=>!done[c.id]&&LESSONS[c.id])||null}});
  const ready=c=>c&&LESSONS[c.id]&&!done[c.id];
  const last=CLASSES.find(c=>c.id===s.last);
  // Continue: the lesson last opened if it is unfinished, else the first unfinished one with a published lesson.
  const next=ready(last)?last:CLASSES.find(ready)||null;
  const favourites=CLASSES.filter(c=>saved[c.id]).sort((a,b)=>time(saved[b.id])-time(saved[a.id]));
  // Revision queue = the Revision Centre's "Difficult concepts": open Error Notebook items added from a lesson.
  const by=Object.fromEntries(CLASSES.map(c=>[c.id,c])),count=new Map();
  for(const e of arr(notebook?.entries))if(e.sourceModule==='masterclass'&&e.status!=='mastered'&&by[e.attemptId])count.set(e.attemptId,(count.get(e.attemptId)||0)+1);
  const queue=[...count].map(([id,n])=>({...by[id],items:n}));
  return {done:tracks.reduce((t,x)=>t+x.done,0),total:CLASSES.length,tracks,next,resumed:!!next&&next===last,favourites,queue,queueItems:queue.reduce((t,c)=>t+c.items,0)};
}

/* ---------- Vocabulary ---------- */
const words=vocab=>arr(vocab).filter(v=>str(v.word));
export function vocabulary({vocab,kv,upgrades,bee},now){
  const sum=buildSummary({vocab:arr(vocab),phrases:rec(kv,'phrases')},now),progress=obj(upgrades?.progress);
  const up={total:VOCABULARY_UPGRADES.length,mastered:0,learning:0,due:0};
  for(const u of VOCABULARY_UPGRADES){
    const row=own(progress,u.id)?obj(progress[u.id]):null;if(!row)continue;
    const st=normStatus(row.status);if(st==='mastered')up.mastered++;else if(st!=='new')up.learning++;
    if(upgradeDue(row,now))up.due++;
  }
  // Compound Words stores no status of its own; the only saved evidence is Spelling Bee practice.
  const rows=Object.entries(obj(bee?.items)).filter(([,v])=>v&&typeof v==='object'&&num(v.attempts));
  const compounds={total:COMPOUNDS.length,practised:rows.filter(([k])=>k.startsWith('compound:')).length,weak:rows.filter(([k,v])=>k.startsWith('compound:')&&v.weakStatus).length};
  const all=words(vocab);
  return {
    words:{total:sum.vocab.total,mastered:sum.vocab.mastered,learning:sum.vocab.learning+sum.vocab.difficult,fresh:sum.vocab.new},
    upgrades:up,
    phrases:{total:sum.phrases.total,mastered:sum.phrases.mastered,learning:sum.phrases.learning},
    compounds,
    // Due = words the learner has reviewed whose own review time has arrived. Never-reviewed words are listed separately.
    due:{words:sum.vocab.reviewReady,upgrades:up.due,unreviewed:all.filter(v=>!v.status||v.status==='new').length},
    recent:all.filter(v=>time(v.createdAt)).sort((a,b)=>time(b.createdAt)-time(a.createdAt)).slice(0,6).map(v=>({word:str(v.word),bn:str(v.bn),at:time(v.createdAt)})),
  };
}
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
// Same word all day; adding more words rarely changes it (lowest per-day hash wins).
export function wordOfDay({vocab},now){
  const day=dayKey(now);let best=null,low=Infinity;
  for(const v of words(vocab)){const h=hash(day+'|'+str(v.word).toLowerCase());if(h<low){low=h;best=v}}
  return best&&{word:str(best.word),ipa:str(best.ipa),pos:str(best.pos),def:str(best.def),bn:str(best.bn),ex:str(best.ex)};
}
export function spellingBee({bee}){
  const rows=Object.values(obj(bee?.items)).filter(v=>v&&typeof v==='object'&&num(v.attempts));
  const attempts=rows.reduce((t,v)=>t+num(v.attempts),0),right=rows.reduce((t,v)=>t+num(v.correct)+num(v.acceptedVariants),0);
  return {practised:rows.length,attempts,accuracy:attempts?Math.min(100,Math.round(right/attempts*100)):null,
    weak:rows.filter(v=>v.weakStatus).length,mastered:rows.filter(v=>num(v.mastery)>=5).length,best:rows.reduce((t,v)=>Math.max(t,num(v.longestStreak)),0)};
}

/* ---------- Performance: actual records only ---------- */
const ROUTE={listening:'listening',reading:'history',writing:'writing',speaking:'speaking',overall:'history'};
const bandOk=b=>typeof b==='number'&&Number.isFinite(b)&&b>=0&&b<=9;
// Every saved practice result, newest first. The Band Score Engine's estimates are deliberately not used.
export function results({attempts,writing,speaking}){
  const out=[];
  for(const a of arr(attempts)){
    const skill=str(a.module),at=time(a.date);if(!at||!own(ROUTE,skill))continue;
    const band=bandOk(a.band)?a.band:null;
    out.push({skill,at,band,label:band!=null?'Band '+band.toFixed(1):num(a.total)&&Number.isFinite(+a.score)?`${+a.score}/${+a.total}`:'Saved',route:ROUTE[skill]});
  }
  for(const w of arr(writing))if(w.kind==='attempt'){const at=time(w.submittedAt||w.createdAt);if(at)out.push({skill:'writing',at,band:null,label:'Submitted',route:'writing'})}
  for(const s of arr(speaking?.sessions))if(s.status==='completed'){const at=time(s.completedAt);if(at)out.push({skill:'speaking',at,band:null,label:'Completed',route:'speaking'})}
  return out.sort((a,b)=>b.at-a.at);
}
export function fourSkills(d){
  const all=results(d);
  return SKILLS.map(skill=>{const mine=all.filter(r=>r.skill===skill);return {skill,count:mine.length,last:mine[0]||null}});
}
export function targetProgress(d){
  const target=resolveTarget(rec(d.profile,'me')),all=results(d).filter(r=>r.band!=null);
  const latest=skill=>all.find(r=>r.skill===skill)?.band??null;
  const modules=SKILLS.map(skill=>{const band=latest(skill);return {skill,band,gap:band!=null&&target.value!=null?Math.max(0,target.value-band):null}});
  // Same rule as the Dashboard ruler: an overall needs all four.
  const overall=modules.every(m=>m.band!=null)?Math.round(modules.reduce((t,m)=>t+m.band,0)/4*2)/2:null;
  return {target:target.value,isDefault:target.source==='app-default',modules,overall,any:modules.some(m=>m.band!=null)};
}

/* ---------- Quick access ---------- */
export function todayTasks({kv},now){
  const t=rollover(normTasks(rec(kv,TASKS_KEY)),dayKey(now)).tasks;
  return {tasks:[...t.filter(x=>!x.completed),...t.filter(x=>x.completed)],total:t.length,done:t.filter(x=>x.completed).length,
    leftMin:t.reduce((s,x)=>s+(x.completed?0:x.durationMin),0)};
}
// Unfinished work that really can be resumed, newest first where a time was saved.
export function unfinished(d){
  const out=[];
  for(const r of arr(d.kv)){
    const m=/^read:(exam|practice)(?::|$)/.exec(str(r.id));
    if(m&&r.done===false){const n=Object.values(obj(r.answers)).filter(v=>v!=null&&v!==''&&!(Array.isArray(v)&&!v.length)).length;
      out.push({skill:'reading',title:`Reading, ${m[1]} mode`,note:n+' answered',at:0,route:'reading'})}
  }
  for(const w of arr(d.writing))if(w.kind==='draft')out.push({skill:'writing',title:'Writing draft',note:str(w.mode)?w.mode+' mode':'saved',at:time(w.updatedAt),route:'writing'});
  for(const s of arr(d.speaking?.sessions))if(s.status==='in-progress')out.push({skill:'speaking',title:'Speaking session',note:str(s.mode)?s.mode+' mode':'in progress',at:time(s.updatedAt),route:'speaking'});
  const {next,resumed}=masterclass(d);
  if(resumed)out.push({skill:next.track,title:next.title,note:'Masterclass lesson',at:0,route:'masterclass-'+next.id});
  return out.sort((a,b)=>b.at-a.at);
}
