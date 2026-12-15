// Grammar Academy content checks. Run: node tests/grammar.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {LESSONS,PILLARS,BANDS,check,norm} from '../js/grammar-data.js';

test('lessons: unique ids, known pillar and band, required fields', () => {
  const ids=new Set(),P=new Set(PILLARS.map(p=>p[0]));
  for(const l of LESSONS){
    assert.ok(!ids.has(l.id),'duplicate id '+l.id);ids.add(l.id);
    assert.ok(P.has(l.p),'pillar '+l.id);assert.ok(BANDS.includes(l.band),'band '+l.id);
    for(const k of ['title','bnTitle','rule','bn','src'])assert.ok(l[k],k+' '+l.id);
    assert.ok(l.formula.length&&l.examples.length>=3&&l.mistakes.length>=2&&l.ex.length>=4,'thin lesson '+l.id);
    assert.ok(l.ielts.w&&l.ielts.s,'ielts notes '+l.id);
  }
  for(const [k] of PILLARS)assert.ok(LESSONS.some(l=>l.p===k),'empty pillar '+k);
});
test('exercises: every stored answer passes its own check and wrong choices fail', () => {
  for(const l of LESSONS)l.ex.forEach((x,i)=>{
    const w=l.id+' #'+(i+1);assert.ok(x.e,'explanation '+w);
    if(x.t==='choose'){assert.ok(x.o[x.a]!=null,w);assert.ok(check(x,x.a),w);x.o.forEach((_,k)=>assert.equal(check(x,k),k===x.a,w))}
    else if(x.t==='error'){assert.ok(x.s[x.a]!=null,w);assert.ok(x.fix,'fix '+w)}
    else if(x.t==='fill'||x.t==='transform'){assert.ok(check(x,x.a),w);assert.ok(!check(x,''),'empty '+w);if(x.t==='fill')assert.match(x.q,/___/,w)}
    else assert.fail('unknown type '+w);
  });
});
test('answer matching ignores case, curly apostrophes, spacing and a final stop', () => {
  assert.equal(norm('  Don’t   go. '),"don't go");
  assert.ok(check({t:'fill',a:'don’t have to'},"DON'T have to."));
  assert.ok(!check({t:'fill',a:'were'},'was'));
});
