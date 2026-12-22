// Phrases & Idioms dataset (Stage 1: audit + enrichment of the first 48 entries). Run: node tests/phrases-data.mjs  (Node 18+)
// Guards the things other modules depend on: the phrase text is the key (kv `phrases`, quiz progress, quiz history, Notebook questionId),
// so the original fields must never change; enrichment fields are additive and validated here.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import D, { CATEGORIES, CAUTIONS } from '../js/phrases-data.js';

const BASE = 48, BASE_HASH = '991c8e12722c930b1a392e87907c615d8b3d5a854f2dcb92dcea60149a1305d9';
const PROTECTED = ['phrase', 'kind', 'register', 'meaning', 'bengali', 'usage', 'example', 'exampleBn', 'band', 'category'];
const words = s => String(s).trim().split(/\s+/).length;

test('original 48 entries are unchanged (phrase key, meaning, Bengali, usage, example, band, category, order)', () => {
  const h = crypto.createHash('sha256').update(JSON.stringify(D.slice(0, BASE).map(p => PROTECTED.map(k => p[k])))).digest('hex');
  assert.equal(h, BASE_HASH);
});

test('schema: keys, categories, kinds, registers, bands, no duplicate phrase keys', () => {
  assert.deepEqual(CATEGORIES, ['Speaking Idioms', 'Discourse Markers & Hedging', 'Academic Collocations']);
  const seen = new Set();
  for (const p of D) {
    for (const k of PROTECTED) assert.ok(String(p[k]).trim(), `${p.phrase}: ${k} is empty`);
    assert.ok(['idiom', 'phrase'].includes(p.kind), p.phrase);
    assert.ok(['Speaking', 'Neutral', 'Academic Writing'].includes(p.register), p.phrase);
    assert.ok(['7.5', '8.0', '8.5'].includes(p.band), p.phrase);
    assert.ok(CATEGORIES.includes(p.category), p.phrase);
    assert.equal(p.status, 'new');
    assert.equal(p.phrase, p.phrase.trim());
    const key = p.phrase.toLowerCase().replace(/\s+/g, ' ');
    assert.ok(!seen.has(key), 'duplicate phrase key: ' + p.phrase);
    seen.add(key);
  }
});

test('enrichment: every entry has an IELTS example, section, register note and caution list in the right shape', () => {
  for (const p of D) {
    assert.ok(p.ieltsExample && words(p.ieltsExample) <= 25, `${p.phrase}: ieltsExample missing or over 25 words`);
    assert.notEqual(p.ieltsExample, p.example, `${p.phrase}: ieltsExample must differ from the original example`);
    assert.ok(/[.!?]$/.test(p.ieltsExample), p.phrase);
    assert.ok(['Speaking', 'Writing', 'Both'].includes(p.exampleFor), p.phrase);
    assert.ok(p.registerNote && words(p.registerNote) <= 32, `${p.phrase}: registerNote missing or over 32 words`);
    assert.ok(Array.isArray(p.caution), p.phrase);
    assert.equal(new Set(p.caution).size, p.caution.length, `${p.phrase}: repeated caution tag`);
    for (const t of p.caution) assert.ok(CAUTIONS[t], `${p.phrase}: unknown caution tag ${t}`);
  }
  for (const [tag, label] of Object.entries(CAUTIONS)) assert.ok(/^[a-z-]+$/.test(tag) && label.trim(), tag);
});

test('caution tags: informal idioms and hedging/discourse frames are kept apart', () => {
  const by = n => D.find(p => p.phrase === n);
  for (const n of ['it is conceivable that', 'there is little doubt that', 'it could be argued that']) {
    assert.ok(by(n).caution.includes('hedging-frame'), n);
    assert.ok(!by(n).caution.includes('informal-idiom'), n);
    assert.equal(by(n).exampleFor, 'Writing', n);
  }
  for (const p of D) {
    assert.ok(!(p.caution.includes('informal-idiom') && p.caution.includes('hedging-frame')), p.phrase);
    if (p.kind === 'idiom' && p.register === 'Speaking') assert.ok(p.caution.includes('informal-idiom') || p.caution.includes('overused'), `${p.phrase}: Speaking idiom needs a flag`);
    if (p.caution.includes('informal-idiom')) assert.notEqual(p.register, 'Academic Writing', p.phrase);
    if (p.register === 'Speaking' && p.kind === 'idiom') assert.notEqual(p.exampleFor, 'Writing', p.phrase);
  }
  assert.ok(D.filter(p => p.caution.includes('informal-idiom')).length >= 10);
  assert.ok(D.filter(p => p.caution.includes('hedging-frame')).length >= 5);
});

test('quiz mapping inputs: phrase is the id, category is the topic, ask/answer fields are present for every format', () => {
  for (const p of D) {
    for (const k of ['phrase', 'meaning', 'bengali', 'category', 'kind']) assert.ok(p[k], `${p.phrase}: ${k}`);
  }
  const meanings = D.map(p => p.meaning.toLowerCase()), bn = D.map(p => p.bengali);
  assert.equal(new Set(meanings).size, D.length, 'two phrases share a meaning (quiz would drop the shared answer from choices)');
  assert.equal(new Set(bn).size, D.length, 'two phrases share a Bengali meaning');
});
