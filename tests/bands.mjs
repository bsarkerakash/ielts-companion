import test from 'node:test';
import assert from 'node:assert/strict';
import {bandRound,rawBand,nextSteps,writingBand,describe} from '../js/bands-core.js';
test('band engine: rounding, raw tables, writing weight, rubric text',()=>{
  assert.deepEqual([6.125,6.25,6.625,6.75,6.875].map(bandRound),[6,6.5,6.5,7,7]);
  for(const [m,n,b] of [['listening',32,7.5],['listening',31,7],['reading',32,7],['reading',33,7.5],['reading',40,9],['listening',0,0]])assert.equal(rawBand(m,n),b);
  assert.deepEqual(nextSteps('reading',32)[0],{band:7.5,min:33,more:1});
  assert.equal(writingBand(6,7),6.5);
  for(const k of ['TA','TR','CC','LR','GRA','FC','P'])for(let b=0;b<10;b++)assert.equal(describe(k,b).length,2);
});
