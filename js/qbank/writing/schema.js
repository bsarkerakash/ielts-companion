// Writing question schema and validator. Pure: no DOM, no storage, so Node can test it.
export const WRITING_SCHEMA=1;
export const SUBTYPES={
  task1:{'line-graph':'Line graph','bar-chart':'Bar chart','pie-chart':'Pie chart',table:'Table',map:'Map',process:'Process',mixed:'Mixed charts'},
  task2:{opinion:'Opinion',discussion:'Discussion','advantages-disadvantages':'Advantages and disadvantages','problem-solution':'Problem and solution','causes-effects':'Causes and effects','two-part':'Two-part question'},
};
export const TASKS={task1:{label:'Task 1',minWords:150,minutes:20,instructions:'Summarise the information by selecting and reporting the main features, and make comparisons where relevant.'},
  task2:{label:'Task 2',minWords:250,minutes:40,instructions:'Give reasons for your answer and include any relevant examples from your own knowledge or experience.'}};
export const BANDS=[8,8.5,9];
const DIFF=['Easy','Medium','Hard'],ID=/^[a-z0-9][a-z0-9._-]*$/;
const text=v=>typeof v==='string'&&v.trim()!=='';
const texts=v=>Array.isArray(v)&&v.length>0&&v.every(text);

export const subTypeLabel=(task,sub)=>SUBTYPES[task]?.[sub]||'';

export function validateQuestion(q){
  const e=[];
  if(!q||typeof q!=='object')return ['not an object'];
  if(!ID.test(q.id||''))e.push('id');
  if(!TASKS[q.task])e.push('task');
  if(!SUBTYPES[q.task]?.[q.subType])e.push('subType');
  for(const k of ['title','promptText','instructions','origin','category'])if(!text(q[k]))e.push(k);
  // sourceBook is only ever a real publication; Companion-created questions must leave it null.
  if(q.origin==='companion'&&q.sourceBook!==null)e.push('sourceBook must be null for Companion content');
  if(!(q.minWords>=TASKS[q.task]?.minWords))e.push('minWords');
  if(!(q.estimatedMinutes>0))e.push('estimatedMinutes');
  if(!DIFF.includes(q.difficulty))e.push('difficulty');
  if(!texts(q.tags))e.push('tags');
  if(!texts(q.outlineHints))e.push('outlineHints');
  if(!q.modelAnswer||!BANDS.includes(q.modelAnswer.targetBand)||!text(q.modelAnswer.text))e.push('modelAnswer');
  if(!Array.isArray(q.keyVocab)||!q.keyVocab.length||!q.keyVocab.every(v=>text(v?.term)&&text(v?.meaning)))e.push('keyVocab');
  if(q.task==='task1'){const v=q.visualAsset;if(!v||!text(v.src)||!text(v.alt)||!v.data?.columns?.length||!v.data?.rows?.length)e.push('visualAsset');}
  else if(q.visualAsset!==null)e.push('visualAsset must be null');
  return e;
}
export function validateFullTest(t,get){
  const e=[];
  if(!ID.test(t?.id||''))e.push('id');
  if(!text(t?.title)||!text(t?.category))e.push('title/category');
  if(get(t?.task1Id)?.task!=='task1')e.push('task1Id');
  if(get(t?.task2Id)?.task!=='task2')e.push('task2Id');
  if(!(t?.estimatedMinutes>0))e.push('estimatedMinutes');
  return e;
}
