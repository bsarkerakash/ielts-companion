// Tips & Tricks content checks. Run: node tests/tips.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {TIPS,ORDER,SPEAKING_EXTRA,WRITING_EXTRA,READING_EXTRA} from '../js/tips-data.js';
test('four modules, unique tip ids, complete tips',()=>{
  assert.deepEqual(ORDER,['listening','reading','writing','speaking']);
  const ids=new Set();
  for(const k of ORDER){const m=TIPS[k];assert.ok(m.name&&m.intro&&m.bn,k);assert.ok(m.tips.length>=5,k);
    for(const t of m.tips){assert.ok(!ids.has(t.id),'dup '+t.id);ids.add(t.id);assert.ok(t.t&&t.trap&&t.steps.length>=3,t.id)}}
});
test('speaking extras: four criteria and pronunciation block are complete, with Bengali notes',()=>{
  assert.deepEqual(SPEAKING_EXTRA.criteria.map(c=>c.t),['Fluency and Coherence','Lexical Resource','Grammatical Range and Accuracy','Pronunciation']);
  for(const c of SPEAKING_EXTRA.criteria){assert.ok(c.need.length>=3&&c.habit&&/[\u0980-\u09FF]/.test(c.bn),c.id)}
  const P=SPEAKING_EXTRA.pron;assert.equal(P.tips.length,4);assert.ok(/[\u0980-\u09FF]/.test(P.bn));
  assert.equal(P.mistakes.length,5);for(const m of P.mistakes){assert.ok(m.t&&m.fix&&/[\u0980-\u09FF]/.test(m.bn),m.id)}
});
test('speaking sub-switcher is wired in tips.js',async()=>{
  const {readFile}=await import('node:fs/promises');
  const src=await readFile(new URL('../js/tips.js',import.meta.url),'utf8');
  for(const l of ['The 4 Speaking Criteria','Pronunciation Tips & Common Mistakes','Other Tips','Common Topics','Examples'])assert.ok(src.includes(l),l);
  assert.ok(src.includes("speaking:'other'"),'defaults to Other Tips');
});
test('writing extras: four criteria and mock tasks with model answers, with Bengali notes',()=>{
  const bn=/[\u0980-\u09FF]/;
  assert.deepEqual(WRITING_EXTRA.criteria.map(c=>c.id),['tar','cc','lr','gra']);
  for(const c of WRITING_EXTRA.criteria)assert.ok(c.need.length>=3&&c.habit&&bn.test(c.bn),c.id);
  const X=WRITING_EXTRA.examples;assert.ok(X.filter(e=>e.task===1).length>=2&&X.filter(e=>e.task===2).length>=2);
  const ids=new Set();
  for(const e of X){assert.ok(!ids.has(e.id));ids.add(e.id);assert.ok(e.q&&e.notes.length>=3&&bn.test(e.bn),e.id);
    const n=e.answer.join(' ').trim().split(/\s+/).length;assert.ok(n>=(e.task===1?150:250),e.id+' words '+n)}
});
test('writing sub-switcher is wired in tips.js',async()=>{
  const {readFile}=await import('node:fs/promises');
  const src=await readFile(new URL('../js/tips.js',import.meta.url),'utf8');
  for(const l of ['Tips & Strategy','4 Writing Criteria','Examples'])assert.ok(src.includes(l),l);
  assert.ok(src.includes("writing:'tips'"),'defaults to Tips & Strategy');
});
test('reading extras: four question types and two excerpts with answers and Bengali notes',()=>{
  const bn=/[\u0980-\u09FF]/;
  assert.deepEqual(READING_EXTRA.qtypes.map(q=>q.id),['tfng','mh','sc','mi']);
  for(const q of READING_EXTRA.qtypes)assert.ok(q.t&&q.tag&&q.tactics.length>=3&&q.trap&&bn.test(q.bn),q.id);
  const X=READING_EXTRA.examples;assert.ok(X.length>=1&&X.length<=2);
  for(const e of X){assert.ok(e.title&&e.paras.length>=3&&bn.test(e.bn),e.id);
    for(const s of e.sets){assert.ok(s.type&&s.instr&&s.qs.length>=1,e.id);for(const q of s.qs)assert.ok(q.q&&q.a&&q.why,e.id)}}
});
test('reading sub-switcher is wired in tips.js and defaults to Tips & Strategy',async()=>{
  const {readFile}=await import('node:fs/promises');
  const src=await readFile(new URL('../js/tips.js',import.meta.url),'utf8');
  assert.ok(src.includes("reading:[['tips','Tips & Strategy'],['qtypes','Question Types'],['examples','Examples']]"));
  assert.ok(src.includes("reading:'tips'"),'defaults to Tips & Strategy');
});
test('speaking topics: Part 1 (8), Part 2 (4) and Part 3 (4) groups, each with a Bengali note',()=>{
  const bn=/[\u0980-\u09FF]/,T=SPEAKING_EXTRA.topics;
  assert.deepEqual(T.part1.groups.map(g=>g.t),['Work','Study','Hometown','Home','Daily routines','Free time','Books and apps','Food']);
  assert.deepEqual(T.part2.groups.map(g=>g.t),['People','Places','Events and experiences','Objects and activities']);
  assert.deepEqual(T.part3.groups.map(g=>g.t),['Education','Technology','Work and society','Environment and change']);
  for(const k of ['part1','part2','part3']){assert.ok(T[k].title&&T[k].intro&&bn.test(T[k].bn),k);for(const g of T[k].groups)assert.ok(g.items.length>=4&&g.items.every(Boolean),k+g.t)}
  for(const g of T.part2.groups)assert.ok(g.pat,g.t);
});
test('speaking examples: Parts 1, 2 and 3 with model answers, structure notes and Bengali takeaways',()=>{
  const bn=/[\u0980-\u09FF]/,X=SPEAKING_EXTRA.examples,ids=new Set(),wc=a=>a.join(' ').trim().split(/\s+/).length;
  for(const n of [1,2,3])assert.ok(X.filter(e=>e.part===n).length>=2,'part '+n);
  for(const e of X){assert.ok(!ids.has(e.id),'dup '+e.id);ids.add(e.id);assert.ok(e.type&&e.own&&e.notes.length>=4&&bn.test(e.bn),e.id);
    if(e.part===2){assert.ok(e.cue.topic&&e.cue.points.length===4,e.id);assert.ok(wc(e.answer)>=150,e.id+' words '+wc(e.answer))}
    else{assert.ok(e.q&&e.thin,e.id);assert.ok(wc(e.answer)>wc([e.thin])*5,e.id+' answer should clearly extend the short one')}}
});
test('speaking topics and examples are wired in tips.js',async()=>{
  const {readFile}=await import('node:fs/promises');
  const src=await readFile(new URL('../js/tips.js',import.meta.url),'utf8');
  assert.ok(src.includes("speaking:[['criteria','The 4 Speaking Criteria'],['pron','Pronunciation Tips & Common Mistakes'],['other','Other Tips'],['topics','Common Topics'],['examples','Examples']]"),'sub-tab order');
  assert.ok(src.includes("sub==='topics'")&&src.includes("sub==='examples'"));
});

test('speaking examples have a Listen button wired to speech.js',async()=>{
  const {readFile}=await import('node:fs/promises');
  const src=await readFile(new URL('../js/tips.js',import.meta.url),'utf8');
  assert.ok(src.includes("from './speech.js'"),'imports speech');
  assert.ok(src.includes('listenBtn(e.id)'),'button rendered in speaking example cards');
  assert.ok(src.includes('ev.preventDefault()'),'click must not toggle the <details>');
  assert.ok(src.includes('stopSpeech()'),'speech stops on redraw');
  for(const e of SPEAKING_EXTRA.examples)assert.ok(Array.isArray(e.answer)&&e.answer.length&&e.id,e.id);
});
