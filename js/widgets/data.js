// Read-only snapshot of saved data for the widgets. Nothing here writes. null = could not be read.
import * as DB from '../db.js';
import {loadSummary,resolveTarget} from '../planner/summary.js';
import {dayKey} from '../planner/store.js';
import {CLASSES} from '../masterclass-data.js';
import {createNotebook} from '../notebook-core.js';
import {createSpeakingStore} from '../speaking-core.js';
import {createUpgradesStore} from '../vocab-upgrades-store.js';
import {COMPOUNDS} from '../compounds-core.js';
const ls=k=>JSON.parse(localStorage.getItem(k)||'{}')||{};
const safe=async f=>{try{return await f()}catch{return null}};
export async function snapshot(now=Date.now()){
  const today=dayKey(now),due=t=>Number.isFinite(t)&&t>0&&t<=now;
  const [exam,master,errors,vocab,plan,sum,tests,weak]=await Promise.all([
    safe(async()=>{const p=await DB.get('profile','me')||{};return {date:p.examDate||'',days:p.examDate?Math.round((new Date(p.examDate+'T00:00')-new Date(today+'T00:00'))/864e5):null,target:resolveTarget(p).value}}),
    safe(()=>{const done=ls('ielts_masterclass_v1').done||{};return {done:CLASSES.filter(c=>done[c.id]).length,total:CLASSES.length,next:CLASSES.find(c=>!done[c.id]),
      tracks:['listening','reading','writing','speaking'].map(t=>{const a=CLASSES.filter(c=>c.track===t);return [t,a.filter(c=>done[c.id]).length,a.length]})}}),
    safe(()=>{const a=createNotebook().list(),open=a.filter(e=>e.status!=='mastered');return {open:open.length,mastered:a.length-open.length,titles:open.slice(0,4).map(e=>e.title)}}),
    safe(async()=>{const words=await DB.all('vocab'),ph=await DB.get('kv','phrases'),up=createUpgradesStore().read();
      return {Words:words.filter(v=>v.status&&v.status!=='new'&&due(v.due)).length,
        Phrases:Object.values(ph?.items||{}).filter(v=>v.status&&v.status!=='new'&&due(v.due)).length,
        Upgrades:Object.values(up.progress||{}).filter(v=>v.status!=='new'&&due(Date.parse(v.nextReviewAt??v.dueAt))).length,
        learned:words.filter(v=>v.status==='learned').length,saved:words.length}}),
    safe(async()=>{const r=await DB.get('kv','planner:tasks'),t=(r?.tasks||[]).map(x=>({...x,completed:r.day===today&&x.completed}));return {tasks:t,done:t.filter(x=>x.completed).length,min:t.reduce((s,x)=>s+(x.completed?+x.durationMin||0:0),0)}}),
    safe(()=>loadSummary({now})),
    safe(async()=>{const a=(await DB.all('attempts')).map(x=>[x.date,x.module,x.band!=null?'band '+x.band:x.score!=null?x.score+'/'+x.total:'saved']),
      w=(await DB.all('writing')).filter(x=>x.kind==='attempt').map(x=>[x.submittedAt||x.createdAt,'writing','submitted']),
      s=createSpeakingStore().listSessions().filter(x=>x.status==='completed').map(x=>[x.completedAt,'speaking','completed']);
      return [...a,...w,...s].filter(x=>x[0]).sort((x,y)=>String(y[0]).localeCompare(String(x[0]))).slice(0,5)}),
    safe(()=>({total:COMPOUNDS.length,weak:Object.entries(ls('ielts_spelling_bee_v1').items||{}).filter(([k,v])=>k.startsWith('compound')&&v.weakStatus).length}))]);
  const study=await safe(async()=>{const s=await DB.all('sessions'),days=new Set(s.map(x=>x.day)),min=d=>s.filter(x=>x.day===d).reduce((t,x)=>t+(+x.minutes||0),0);
    let week=0,streak=0,t=now;for(let i=0;i<7;i++)week+=min(dayKey(now-i*864e5));if(!days.has(today))t-=864e5;while(days.has(dayKey(t))){streak++;t-=864e5}
    return {days:days.size,today:min(today),week,streak}});
  return {study,exam,master,errors,vocab,plan,bands:sum?.bands||null,tests,weak};
}
