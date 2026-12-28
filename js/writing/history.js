// Completed-attempt records for the Recent tab, the Evaluation card and the review screen. No DOM, no storage.
import * as Bank from '../qbank/writing/index.js';
import {indicative,combined} from './criteria.js';

// The task snapshots saved with the attempt; rebuilt from the bank or custom prompt if an older row has none.
export function tasksOf(a){
  if(a.meta?.tasks?.length)return a.meta.tasks;
  if(a.custom)return [{id:a.questionId,task:a.custom.task,title:a.custom.title,promptText:a.custom.promptText,minWords:Bank.TASKS[a.custom.task].minWords}];
  const f=Bank.getFullTest(a.questionId),ids=f?[f.task1Id,f.task2Id]:[a.questionId];
  return ids.map(id=>Bank.getQuestion(id)||{id,task:'task2',title:'Writing task',promptText:'',minWords:250});
}
export const titleOf=a=>a.meta?.title||a.custom?.title||(Bank.getQuestion(a.questionId)||Bank.getFullTest(a.questionId))?.title||'Writing attempt';
export const reviewStatus=e=>!e?'Not reviewed':e.status==='in-progress'?'Review in progress':'Reviewed';
export function estimateOf(tasks,evaluation){
  const by=Object.fromEntries(tasks.map(t=>[t.task,indicative(evaluation?.criteria?.[t.task])]));
  return tasks.length>1?combined(by.task1??null,by.task2??null):by[tasks[0].task];
}
export function record(a,evaluation){
  const tasks=tasksOf(a),wordCounts=a.wordCounts||{};
  return {attemptId:a.attemptId,questionId:a.questionId,title:titleOf(a),taskType:tasks.length>1?'full':tasks[0].task,mode:a.mode,source:a.custom?'custom':'bank',
    date:a.submittedAt,duration:a.elapsedSeconds||0,wordCounts,words:Object.values(wordCounts).reduce((n,v)=>n+(Number(v)||0),0),
    answers:a.responses,evaluation:evaluation||null,notes:evaluation?.comment||'',status:reviewStatus(evaluation),estimate:estimateOf(tasks,evaluation)};
}
export const historyOf=snap=>snap.attempts.map(a=>record(a,snap.evaluations.find(e=>e.attemptId===a.attemptId))).sort((a,b)=>b.date.localeCompare(a.date));
export const TYPE_LABEL={task1:'Task 1',task2:'Task 2',full:'Full Test'};
export const duration=s=>s<60?`${s} sec`:`${Math.floor(s/60)} min${s%60?` ${s%60} sec`:''}`;
export const day=iso=>{const d=new Date(iso);return Number.isNaN(+d)?'':d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})};
