// Launch hook for the writing editor (js/writing/editor.js). setStudioLauncher(fn) can replace it, e.g. in tests.
//
// sessionConfig {
//   kind:'task'|'full', mode:'exam'|'practice', questionId (question id, full-test id or custom id),
//   source:'bank'|'custom', custom?: prompt snapshot, attemptId? (set when resuming),
//   el?: host element for the editor, back?: ()=>void
// }
// The normalised config passed on adds: attemptId, tasks[], timeLimitSeconds (0 = untimed), draft (or null).
import * as Bank from '../qbank/writing/index.js';
import {MODES,newId,cleanPrompt} from './store.js';

let launcher=null;
export const setStudioLauncher=fn=>{launcher=typeof fn==='function'?fn:null};

export function buildSession(cfg){
  if(!cfg||!MODES.includes(cfg.mode))throw new Error('Choose Exam Mode or Practice Mode.');
  let tasks,title,kind='task';
  if(cfg.source==='custom'){
    const c=cleanPrompt(cfg.custom);if(!c)throw new Error('This custom prompt is incomplete.');
    const t=Bank.TASKS[c.task];
    tasks=[{...c,id:c.questionId,instructions:t.instructions,minWords:t.minWords,estimatedMinutes:t.minutes,origin:'custom'}];title=c.title;
  }else{
    const f=Bank.getFullTest(cfg.questionId),q=Bank.getQuestion(cfg.questionId);
    if(!f&&!q)throw new Error('That writing question is no longer available.');
    kind=f?'full':'task';tasks=f?[Bank.getQuestion(f.task1Id),Bank.getQuestion(f.task2Id)]:[q];title=(f||q).title;
  }
  const questionId=kind==='full'?cfg.questionId:tasks[0].id,minutes=kind==='full'?Bank.getFullTest(questionId).estimatedMinutes:tasks[0].estimatedMinutes;
  return {version:1,kind,mode:cfg.mode,source:cfg.source==='custom'?'custom':'bank',questionId,title,tasks,custom:cfg.source==='custom'?cleanPrompt(cfg.custom):null,
    attemptId:cfg.attemptId||newId('wa'),timeLimitSeconds:cfg.mode==='exam'?minutes*60:0,draft:cfg.draft||null,el:cfg.el||null,back:cfg.back||null};
}

export async function openWritingStudio(cfg){
  const session=buildSession(cfg);
  if(launcher)return launcher(session);
  return (await import('./editor.js')).mountStudio(session);
}
