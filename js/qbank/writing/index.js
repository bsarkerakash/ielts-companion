// Writing question bank API. UI code imports this file only, never the data files.
import {validateQuestion,validateFullTest,TASKS,SUBTYPES,subTypeLabel} from './schema.js';
import {TASK1} from './task1.js';
import {TASK2} from './task2.js';
import {FULL_TESTS} from './full-tests.js';

export const errors=[];
const questions=new Map(),full=new Map();
for(const q of [...TASK1,...TASK2]){
  const e=validateQuestion(q),dup=questions.has(q.id);
  if(e.length||dup)errors.push(`${q.id}: ${dup?'duplicate id':e.join(', ')}`);else questions.set(q.id,Object.freeze(q));
}
for(const t of FULL_TESTS){
  const e=validateFullTest(t,id=>questions.get(id));
  if(e.length)errors.push(`${t.id}: ${e.join(', ')}`);else full.set(t.id,Object.freeze(t));
}
if(errors.length)console.warn('Writing bank: skipped invalid entries',errors);

export const listQuestions=({task}={})=>[...questions.values()].filter(q=>!task||q.task===task);
export const getQuestion=id=>questions.get(id)||null;
export const listFullTests=()=>[...full.values()];
export const getFullTest=id=>full.get(id)||null;
export {TASKS,SUBTYPES,subTypeLabel};
