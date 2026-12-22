// Tappable sounds + Shadowing speaker buttons. Run: node tests/pron-sounds.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {PHONEMES} from '../js/pron-data.js';
import {BUNDLED} from '../js/pron-audio.js';
import {guideHtml,symbolsIn,PLACES,MANNERS} from '../js/pron-guide.js';
import {vowelCard} from '../js/pronunciation.js';
import {promptHtml,SHADOW_PROMPTS} from '../js/pron-shadow.js';
const url=p=>new URL('../'+p,import.meta.url);
test('every one of the 44 sounds has a real clip on disk and in the service-worker cache list',async()=>{
  const sw=await readFile(url('sw.js'),'utf8');
  assert.equal(PHONEMES.length,44);
  for(const p of PHONEMES){const e=BUNDLED[p.id];assert.ok(e&&e.any,p.id);await access(url(e.any));assert.ok(sw.includes(`'${e.any}'`),e.any)}
});
test('guide symbols are buttons that map to a phoneme with audio',()=>{
  const h=guideHtml();assert.ok(!/<span class="pn-gs">/.test(h));
  const ipas=new Set(PHONEMES.map(p=>p.ipa));
  for(const s of [...PLACES,...MANNERS].flatMap(r=>symbolsIn(r[2]))){assert.ok(ipas.has(s),s);assert.ok(h.includes(`data-ipa="${s}"`),s)}
});
test('card sound tile is a button',()=>{assert.match(vowelCard(PHONEMES[0],0),/<button type="button" class="pn-ipa pn-ipab" data-snd aria-label="Hear the sound/)});
test('shadowing: a speaker button for every model sentence plus Play Model',()=>{
  for(const p of SHADOW_PROMPTS){const h=promptHtml(p);assert.equal((h.match(/data-sh-line=/g)||[]).length,p.model.length,p.id);assert.match(h,/data-sh-play=/)}
});
