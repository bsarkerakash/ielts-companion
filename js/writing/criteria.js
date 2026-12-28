// Self-evaluation rules for Writing review. Original Companion guidance, NOT the official IELTS band descriptors. No DOM, no storage.
export const KEYS=['task','coherence','lexical','grammar'];
export const BAND_STEPS=Array.from({length:19},(_,i)=>i/2);

// Each check is [id, "I did this" statement, weakness if not yet, suggested revision action]. Ids are stored, so never reuse one.
const SHARED={
  coherence:{name:'Coherence and Cohesion',about:'How logically your ideas are organised and how clearly they connect: paragraphing, the order of information, referring words and linking words.',checks:[
    ['paragraphs','Each paragraph has one clear job.','Paragraphs mix several ideas or have no clear purpose.','Write a three-word label beside each paragraph. Split or merge any that need two labels.'],
    ['order','Information follows a logical order the reader can predict.','The order of ideas is hard to follow.','Rebuild a five-line plan from your answer and reorder the points before rewriting.'],
    ['links','Linking words are accurate and not overused.','Linking words are missing, repeated or used with the wrong meaning.','Underline every linker. Delete the unnecessary ones and check the meaning of the rest.'],
    ['reference','Words such as "this", "it" and "they" clearly point to one thing.','Some referring words are unclear.','Circle each pronoun and name what it refers to. Replace any you cannot name at once.']]},
  lexical:{name:'Lexical Resource',about:'The range and precision of your vocabulary, natural word combinations, word formation and spelling.',checks:[
    ['precise','Words express the exact meaning I intended.','Some words are vague or slightly wrong for the context.','Replace three vague words (thing, good, big) with precise ones you are sure of.'],
    ['range','I avoided repeating the same key words.','The same words are repeated often.','List your three most repeated words and write two accurate alternatives for each.'],
    ['collocation','Word combinations sound natural.','Some word combinations sound unnatural.','Check doubtful pairs in a learner dictionary and log them as sentence revisions.'],
    ['spelling','Spelling and word forms are correct.','There are spelling or word-form errors.','Proofread once only for spelling and endings, reading from the last sentence backwards.']]},
  grammar:{name:'Grammatical Range and Accuracy',about:'The variety of sentence structures you use, and how accurate your grammar and punctuation are.',checks:[
    ['variety','I used a mix of simple, compound and complex sentences.','Sentence structures are repetitive.','Rewrite three short sentences using a relative clause, a contrast clause and a passive.'],
    ['verbs','Tenses and subject-verb agreement are correct.','There are tense or agreement errors.','Highlight every verb and check its subject and time reference.'],
    ['articles','Articles, plurals and prepositions are correct.','There are article, plural or preposition errors.','Check each noun: does it need a, an, the, a plural ending or nothing?'],
    ['punctuation','Punctuation marks sentence boundaries correctly.','Sentences run together or are broken into fragments.','Read sentence by sentence and fix comma splices and fragments.']]},
};
const TASK={
  task1:{name:'Task Achievement',about:'Task 1: whether you report the main features of the visual accurately, give a clear overview, support it with well-chosen data and make relevant comparisons.',checks:[
    ['overview','A clear overview states the main trends, differences or stages.','The overview is missing or unclear.','Write a two-sentence overview naming the biggest patterns, without detailed figures.'],
    ['features','I selected the key features instead of listing everything.','Key features are missing, or minor details take over.','Mark the highest, lowest, biggest change and any exception, then build paragraphs around them.'],
    ['accuracy','Figures, units and labels match the visual.','Some data is inaccurate or missing.','Check every number and unit against the visual.'],
    ['compare','I compared items where it helps the reader.','Items are described one by one without comparison.','Add two comparisons using whereas, while or than.'],
    ['neutral','I reported only what is shown, with no opinions or causes.','The report includes opinions or unsupported explanations.','Delete any "because" or "I think" statement the visual does not show.']]},
  task2:{name:'Task Response',about:'Task 2: whether you answer every part of the question, keep a clear position and develop your main ideas with explanation and examples.',checks:[
    ['parts','I answered every part of the question.','Part of the question is not answered.','Number the parts of the question and note which paragraph answers each.'],
    ['position','My position is clear from the introduction to the conclusion.','The position is unclear or changes.','Write your opinion in one sentence and check the introduction and conclusion match it.'],
    ['developed','Each main idea is explained and supported.','Main ideas are stated but not developed.','Extend each idea with why it is true, then a specific example or result.'],
    ['relevant','Everything stays relevant to the question.','Some content drifts off the topic.','Cut any sentence that does not help answer the question.']]},
};
export const criteriaFor=task=>KEYS.map(key=>({key,...(key==='task'?TASK[task]:SHARED[key])}));

export const CATEGORIES=[
  ['Grammar',[['articles','Articles'],['tense','Tense and verb form'],['agreement','Subject-verb agreement'],['prepositions','Prepositions'],['structure','Sentence structure'],['punctuation','Punctuation']]],
  ['Vocabulary',[['word-choice','Word choice'],['collocation','Collocation'],['word-form','Word form'],['spelling','Spelling'],['register','Formal style'],['linking','Linking words']]],
];
export const categoryLabel=id=>CATEGORIES.flatMap(g=>g[1]).find(c=>c[0]===id)?.[1]||'Uncategorised';

// Nearest half band; an average ending .25 or .75 goes up. null unless every value is a number (0 is a valid band).
const half=n=>Math.round(n*2)/2;
export const ratedCount=c=>KEYS.filter(k=>typeof c?.[k]==='number').length;
export const indicative=c=>ratedCount(c)===4?half(KEYS.reduce((n,k)=>n+c[k],0)/4):null;
// A full test combines both tasks, Task 2 counting twice. Needs all eight ratings.
export const combined=(t1,t2)=>t1===null||t2===null?null:half((t1+2*t2)/3);

export const weaknessesOf=(task,key,checks={})=>criteriaFor(task).find(c=>c.key===key).checks.filter(([id])=>checks[id]==='no').map(([id,,weakness,action])=>({id,weakness,action}));
