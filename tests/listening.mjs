import {readFileSync,existsSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {markAnswer} from '../js/qbank/listening/validators/answer.js';
import {validateTest} from '../js/qbank/listening/validators/test.js';
import {listTests,canStartExam} from '../js/qbank/listening/index.js';
import stub from '../js/qbank/listening/tests/test-001.js';
const ok=(answer,response,extra={})=>markAnswer({answer,format:'text',acceptedVariants:[],...extra},response).correct;
test('harmless typography is ignored',()=>{
  assert.ok(ok('Green Park','  green   PARK. '));assert.ok(ok("children's",'Children’s'));
  assert.ok(ok('part-time','part – time'));assert.ok(ok('1500','1,500',{format:'number'}));
  assert.ok(ok('07712 345678','07712-345 678',{format:'phone'}));
});
test('distinct values stay distinct unless listed',()=>{
  for(const [a,r] of [['15','fifteen'],['15','50'],['fifteen','fifty'],['15','015'],['1.5','15'],['map','maps'],['colour','color'],['part-time','part time'],["children's",'childrens']])assert.equal(ok(a,r,{format:'number'}),false,`${a}/${r}`);
  assert.ok(ok('colour','color',{acceptedVariants:['color']}));
});
test('word limits',()=>{
  const one={wordLimit:{words:1,number:false}};
  assert.equal(ok('library','the library',{...one,acceptedVariants:['the library']}),false);
  assert.ok(ok('check-in','check-in',one));
  assert.ok(ok('25 King Street','25 king street',{wordLimit:{words:2,number:true}}));
  assert.equal(ok('15','15 16',{wordLimit:{words:0,number:true}}),false);
});
test('test-001 full test',()=>{
  assert.deepEqual(validateTest(stub),[]);assert.equal(listTests().length,1);assert.equal(canStartExam(stub),stub.audioStatus==='ready');
  if(stub.audioStatus==='ready')for(const p of stub.parts)assert.ok(existsSync(new URL('../'+p.audio,import.meta.url)),p.audio);
  assert.deepEqual(stub.questions.map(q=>q.number),Array.from({length:40},(_,i)=>i+1));
  for(const q of stub.questions){
    for(const a of [q.answer,...q.acceptedVariants])assert.ok(markAnswer(q,a).correct,q.id);
    assert.ok(stub.groups.some(g=>q.number>=g.from&&q.number<=g.to),q.id);
  }
});
test('validator rejects broken manifests',()=>{
  const bad=structuredClone(stub);bad.questions[1].id=bad.questions[0].id;bad.questions[10].answer='Z';bad.audioStatus='x';
  assert.equal(validateTest(bad).length,3);
});
test('build tools stay out of the offline cache',()=>{
  assert.ok(!readFileSync(new URL('../sw.js',import.meta.url),'utf8').includes('tools/'));
});
test('player pauses in the background and releases audio on cleanup (fake DOM)',async()=>{
  const {mountPlayer,stopListening}=await import('../js/listening/player.js');
  const on={},log={pause:0,removed:0},el=()=>({dataset:{},addEventListener(){}});
  const add=(n,f)=>on[n]=f,remove=n=>delete on[n];
  globalThis.document={hidden:false,addEventListener:add,removeEventListener:remove};
  globalThis.addEventListener=add;globalThis.removeEventListener=remove;
  globalThis.Audio=class{pause(){log.pause++}load(){}removeAttribute(){log.removed++}};
  mountPlayer({querySelector:el,querySelectorAll:()=>[]},{src:'x.mp3'});
  on.visibilitychange();assert.equal(log.pause,0);
  document.hidden=true;on.visibilitychange();on.pagehide();on['ielts:pause']();assert.equal(log.pause,3);
  stopListening();assert.equal(log.pause,4);assert.equal(log.removed,1);assert.deepEqual(Object.keys(on),[]);
});
