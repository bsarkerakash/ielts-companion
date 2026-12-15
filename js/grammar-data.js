// Grammar Academy content index. Lessons live in js/grammar/*.js (data only, no DOM).
// Never reuse or rename a lesson id: saved progress refers to it.
import tenses from './grammar/tenses.js';
import clauses from './grammar/clauses.js';
import usage from './grammar/usage.js';

export const PILLARS=[
  ['tenses','Tenses & Aspect','Present, past, perfect and future forms'],
  ['conditionals','Conditionals & Modals','If-sentences, wish, deduction and obligation'],
  ['clauses','Clauses & Complex Sentences','Conjunctions, relatives, participles, noun clauses'],
  ['passive','Passive & Reported Speech','Passive, impersonal forms, reporting, subjunctive'],
  ['usage','Articles, Prepositions & Agreement','Articles, quantifiers, agreement, prepositions, verb patterns'],
  ['cohesion','Punctuation & Cohesion','Commas, linkers, reference, word order, formal register']
];
export const BANDS=['6.5','7.0','7.5+'];
export const SOURCES=[['b1','Book 1'],['b2','Book 2'],['both','Both Books']];
export const BOOKS={b1:'Book 1 · English Grammar in Use (Murphy)',b2:'Book 2 · English Sentence Builder (Swick)'};
export const CTX={W1:'Writing Task 1',W2:'Writing Task 2',S1:'Speaking Part 1',S2:'Speaking Part 2',S3:'Speaking Part 3'};

// "src" is the book-tag shown on a lesson. Lessons that only list notes for one book are tagged for that book.
export const LESSONS=[...tenses,...clauses,...usage].map(l=>({...l,src:l.src==='both'&&!l.b1?.length?'b2':l.src==='both'&&!l.b2?.length?'b1':l.src}));
export const byId=id=>LESSONS.find(l=>l.id===id);
export const exCount=l=>l.ex.length;

// Answer comparison: case, curly quotes, spaces and one final stop are ignored.
export const norm=s=>String(s??'').trim().toLowerCase().replace(/[’‘`´]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g,' ').replace(/\s+([,.;!?])/g,'$1').replace(/[.!?]+$/,'').trim();
export function check(ex,resp){
  if(ex.t==='choose')return +resp===ex.a;
  if(ex.t==='error')return +resp===ex.a;
  const r=norm(resp),nc=s=>norm(s).replace(/,/g,'').replace(/\s+/g,' '); // missing or extra commas do not make an answer wrong
  return !!r&&[ex.a,...(ex.alt||[])].some(x=>norm(x)===r||(nc(x)&&nc(x)===nc(resp)));
}
