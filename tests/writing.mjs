// Writing bank and storage rules. Run: node --test tests/writing.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as Bank from '../js/qbank/writing/index.js';
import {createStore,createDraftSaver,recoverJournal,statusOf,countWords,JOURNAL_KEY} from '../js/writing/store.js';

const memDb=()=>{const s={writing:new Map,evaluations:new Map,notes:new Map},c=v=>v&&structuredClone(v);
  return {s,all:async n=>[...s[n].values()].map(c),get:async(n,id)=>c(s[n].get(id)),put:async(n,v)=>void s[n].set(v.id,c(v)),
    add:async(n,v)=>{if(s[n].has(v.id))throw new Error('exists');s[n].set(v.id,c(v))},del:async(n,id)=>void s[n].delete(id)}};
const mem=()=>{const m=new Map;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const D=(o={})=>({questionId:'cw-t2-remote',attemptId:'a1',mode:'exam',responses:{'cw-t2-remote':{text:'Some words here.'}},...o});

test('bank is valid, original, long enough and offline',()=>{
  assert.deepEqual(Bank.errors,[]);
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const q of Bank.listQuestions()){
    assert.equal(q.sourceBook,null);assert.ok(countWords(q.modelAnswer.text)>=q.minWords,q.id);
    if(q.visualAsset){assert.ok(existsSync(new URL('../'+q.visualAsset.src,import.meta.url)),q.id);assert.ok(sw.includes(`'${q.visualAsset.src}'`),q.id)}
  }
  for(const f of ['index','schema','task1','task2','full-tests'])assert.ok(sw.includes(`'js/qbank/writing/${f}.js'`),f);
  for(const f of ['store','db-store','visual','studio','hub','review','review-view','criteria','history'])assert.ok(sw.includes(`'js/writing/${f}.js'`),f);
});
test('empty work is not a draft; modes stay separate',async()=>{
  const s=createStore(memDb());
  assert.equal(await s.saveDraft(D({responses:{x:{text:'  '}}})),null);
  await s.saveDraft(D());await s.saveDraft(D({mode:'practice',attemptId:'a2',responses:{'cw-t2-remote':{text:'Practice only'}}}));
  const snap=await s.snapshot();
  assert.equal(snap.drafts.length,2);assert.equal(statusOf(snap,'cw-t2-remote','exam').draft.attemptId,'a1');
});
test('submitting is idempotent, needs text, and blocks late autosaves',async()=>{
  const s=createStore(memDb());
  await assert.rejects(s.completeAttempt(D({responses:{}})));
  await s.saveDraft(D());
  const [a,b]=await Promise.all([s.completeAttempt(D()),s.completeAttempt(D())]);
  assert.equal(a.id,b.id);assert.equal((await s.attempts()).length,1);assert.equal((await s.drafts()).length,0);
  assert.equal(await s.saveDraft(D()),null);
  let snap=await s.snapshot();assert.equal(statusOf(snap,'cw-t2-remote','exam').status,'Submitted');
  await assert.rejects(s.saveEvaluation({attemptId:'a1',criteria:{task2:{task:7.3}}}));
  await s.saveEvaluation({attemptId:'a1',criteria:{task2:{task:7,coherence:6.5}}});
  snap=await s.snapshot();assert.equal(statusOf(snap,'cw-t2-remote','exam').status,'Reviewed');
  await assert.rejects(s.saveEvaluation({attemptId:'none',criteria:{task2:{task:7}}}));
});
test('malformed and newer rows are skipped, never destroyed',async()=>{
  const db=memDb(),s=createStore(db);
  db.s.writing.set('junk',{id:'junk',kind:'draft'});
  const id='draft|exam|cw-t2-remote|a1';db.s.writing.set(id,{id,schema:99});
  assert.equal((await s.snapshot()).drafts.length,0);
  await assert.rejects(s.saveDraft(D()),/newer version/);assert.equal(db.s.writing.size,2);
});
test('custom prompts: images are validated; removal keeps submitted essays',async()=>{
  const s=createStore(memDb());
  const p=await s.savePrompt({questionId:'custom-1',task:'task1',promptText:'Describe the chart.',visualAsset:{dataUrl:'javascript:alert(1)'}});
  assert.equal(p.visualAsset,null);
  const d=D({questionId:'custom-1',custom:p});await s.saveDraft(d);await s.completeAttempt(d);await s.removePrompt('custom-1');
  const snap=await s.snapshot();assert.equal(snap.prompts.length,0);assert.equal(snap.attempts[0].custom.promptText,'Describe the chart.');
});
test('a journal left by an interrupted save is recovered once',async()=>{
  const db=memDb(),s=createStore(db),ls=mem();
  const broken=createStore({...db,put:async()=>{throw new Error('closed')}});
  const saver=createDraftSaver(broken,{storage:ls,delay:1e6});saver.schedule(D());await saver.flush();
  assert.ok(ls.getItem(JOURNAL_KEY));assert.equal(await recoverJournal(s,ls),1);
  assert.equal(ls.getItem(JOURNAL_KEY),null);assert.equal((await s.drafts()).length,1);
});

const E=await import('../js/writing/engine.js');
test('timer is timestamp based, warns once and an exam clock cannot pause',()=>{
  let t=E.newTimer('exam',3600,1000);
  assert.equal(E.remainingMs(t,1000+90_000),3_510_000);assert.equal(E.pause(t,5000),t);
  assert.deepEqual(E.dueWarnings(t,1000+3_001_000),[600]);t.warned.push(600);
  assert.deepEqual(E.dueWarnings(t,1000+3_301_000),[300]);
  assert.ok(E.expired(t,1000+3_600_000));assert.equal(E.clock(3_600_000),'1:00:00');
  assert.deepEqual(E.dueWarnings(E.newTimer('exam',300,0),1),[]);
});
test('a practice clock does not count time after the app was killed',()=>{
  const t={...E.newTimer('stopwatch',0,1),lastSeenAt:60_001};
  assert.equal(E.elapsedMs(E.restore(t,999_000),999_000),60_000);
});
test('word status and undo history',()=>{
  const w=n=>'a '.repeat(n);
  assert.deepEqual([149,150,170,400].map(n=>E.wordStatus(w(n),'task1',150).key),['below','met','healthy','met']);
  const h=E.createHistory('');h.record('a',1,0);h.record('ab',2,100);h.record('ab ',3,200);h.record('ab pasted text',14,300);
  assert.equal(h.undo().v,'ab ');assert.equal(h.undo().v,'ab');assert.equal(h.undo().v,'');assert.equal(h.undo(),null);assert.equal(h.redo().v,'ab');
});
test('a started exam survives a reload before any typing; typing without pause still saves',async()=>{
  const s=createStore(memDb());
  await s.saveDraft(D({responses:{},timer:E.newTimer('exam',3600)}));
  const snap=await s.snapshot();assert.equal(statusOf(snap,'cw-t2-remote','exam').status,'In progress');assert.equal(snap.drafts[0].timer.limitSeconds,3600);
  let n=0;const saver=createDraftSaver({saveDraft:async()=>{n++}},{storage:null,delay:50,maxWait:120});
  for(let i=0;i<20;i++){saver.schedule(D());await new Promise(r=>setTimeout(r,20))}
  assert.ok(n>=2,String(n));saver.cancel();
});

const C=await import('../js/writing/criteria.js');
const H=await import('../js/writing/history.js');
const {createNotebook}=await import('../js/notebook-core.js');
test('an indicative estimate needs all four ratings; a full test needs eight',()=>{
  assert.equal(C.indicative({task:7,coherence:7,lexical:6,grammar:null}),null);
  assert.equal(C.indicative({task:0,coherence:0,lexical:0,grammar:0}),0);
  assert.equal(C.indicative({task:7,coherence:6,lexical:6,grammar:6}),6.5);
  assert.equal(C.indicative({task:7,coherence:7,lexical:7,grammar:6}),7);
  assert.equal(C.combined(6,null),null);assert.equal(C.combined(6,7),6.5);
  assert.deepEqual(C.criteriaFor('task1').map(c=>c.name)[0],'Task Achievement');assert.equal(C.criteriaFor('task2')[0].name,'Task Response');
});
test('review detail and status persist; a half-finished review is not "Reviewed"; emptying it removes the row',async()=>{
  const s=createStore(memDb());await s.completeAttempt(D());
  const detail={task2:{task:{checks:{parts:'no',bad:'maybe'},notes:'n'}}};
  await s.saveEvaluation({attemptId:'a1',criteria:{},comment:'',detail,status:'in-progress'});
  let snap=await s.snapshot();assert.equal(statusOf(snap,'cw-t2-remote','exam').status,'Submitted');
  assert.equal(H.historyOf(snap)[0].status,'Review in progress');assert.deepEqual((await s.getEvaluation('a1')).detail.task2.task.checks,{parts:'no'});
  await s.saveEvaluation({attemptId:'a1',criteria:{},comment:'',status:'reviewed'});
  assert.equal((await s.getEvaluation('a1')).detail.task2.task.notes,'n');
  snap=await s.snapshot();assert.equal(statusOf(snap,'cw-t2-remote','exam').status,'Reviewed');
  const r=H.historyOf(snap)[0];assert.equal(r.taskType,'task2');assert.equal(r.words,3);assert.equal(r.estimate,null);assert.equal(r.answers['cw-t2-remote'].text,'Some words here.');
  await s.clearEvaluation('a1');assert.equal(await s.getEvaluation('a1'),null);
});
test('revisions keep their category and can be deleted; nothing else is deleted by that call',async()=>{
  const s=createStore(memDb());await s.completeAttempt(D());
  const r=await s.saveRevision({attemptId:'a1',original:'He go.',revised:'He goes.',category:'agreement',taskId:'cw-t2-remote'});
  assert.equal((await s.revisions())[0].category,'agreement');
  await s.deleteRevision('attempt|a1');assert.equal((await s.attempts()).length,1);
  await s.deleteRevision(r.id);assert.equal((await s.revisions()).length,0);
});
test('two sentences from one attempt are two notebook entries; repeating one is not',()=>{
  const n=createNotebook({storage:mem(),notify:()=>{}}),add=t=>n.add({skill:'writing',title:'Writing: Articles',myMistake:t,sourceModule:'writing',attemptId:'a1'});
  assert.ok(add('First mistake').added);assert.ok(add('Second mistake').added);assert.ok(add('first  MISTAKE').duplicate);assert.equal(n.list().length,2);
});
test('useful expressions really occur in their model answer',()=>{
  for(const q of Bank.listQuestions())for(const x of q.expressions)assert.ok(q.modelAnswer.text.includes(x),`${q.id}: ${x}`);
});
