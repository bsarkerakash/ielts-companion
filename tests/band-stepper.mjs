// Band stepper: the target band (and level estimates) move in half-band steps and cannot be typed. Run: node tests/band-stepper.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { snapBand, fmtBand, stepBand, bandStepperHtml } from '../js/band-stepper.js';
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('stepBand walks 7.0 -> 7.5 -> 8.0 -> 8.5, stops at 9.0, and 4.0 down returns to "Not set"', () => {
  let v = 7; const up = []; for (let i = 0; i < 6; i++) { v = stepBand(v, 1); up.push(v); }
  assert.deepEqual(up, [7.5, 8, 8.5, 9, 9, 9]);
  v = 5; const dn = []; for (let i = 0; i < 4; i++) { v = stepBand(v, -1); dn.push(v); }
  assert.deepEqual(dn, [4.5, 4, '', 7]); // "Not set" -> either arrow starts at 7.0
  assert.equal(stepBand('', 1), 7); assert.equal(stepBand(null, -1), 7); assert.equal(stepBand('', 1, { min: 0, max: 9, start: 5 }), 5);
  assert.equal(stepBand(0, -1, { min: 0, max: 9 }), ''); assert.equal(stepBand(0, 1, { min: 0, max: 9 }), .5);
});
test('values typed or saved by older versions snap to the nearest half band within range', () => {
  assert.deepEqual([8.6, 8.75, 7.3, '7.8', 3, 9.4, 4].map(v => snapBand(v)), [8.5, 9, 7.5, 8, 4, 9, 4]);
  assert.deepEqual(['', null, undefined, 'abc', NaN, true].map(v => snapBand(v)), [null, null, null, null, null, null]);
  assert.equal(stepBand(8.6, 1), 9); assert.equal(snapBand(0.3, 0, 9), .5);
  assert.equal(fmtBand(8), '8.0'); assert.equal(fmtBand(''), '');
});
test('markup: read-only (no phone keyboard), spinbutton, up and down arrows, shows the snapped value', () => {
  const h = bandStepperHtml({ id: 'gt', value: 8.6, label: 'Target band' });
  assert.match(h, /type="text" readonly inputmode="none"/); assert.match(h, /role="spinbutton"/);
  assert.match(h, /value="8\.5"/); assert.match(h, /aria-valuenow="8\.5"/);
  assert.match(h, /data-bd="1"/); assert.match(h, /data-bd="-1"/); assert.equal((h.match(/type="button"/g) || []).length, 2, 'arrows never submit the form');
  assert.match(bandStepperHtml({ id: 'x', value: '' }), /value="" placeholder="Not set"/);
  assert.match(bandStepperHtml({ id: 'x', k: 'target' }), /data-k="target" data-band/);
  assert.doesNotMatch(h, /type="number"/);
});
test('wiring: dashboard and profile use the stepper, no free-typing number field is left for bands', () => {
  const app = src('js/app.js');
  assert.match(app, /bandStepperHtml\(\{id:'gt'/); assert.match(app, /band\('target'/); assert.match(app, /band\('self'\+k/);
  assert.equal((app.match(/bindBandSteppers\(el\)/g) || []).length, 2, 'bound after both renders');
  assert.doesNotMatch(app, /id="gt" type="number"/); assert.doesNotMatch(app, /f\('target'/); assert.doesNotMatch(app, /f\('self'\+k/);
  assert.match(app, /e\.target\.dataset\.band!==undefined\)v=v===''\?'':\+v/, 'profile autosave stores a number');
  assert.match(app, /snapBand\(q\.target\)/, 'old saved values such as 8.6 are shown as the nearest half band');
  assert.match(src('sw.js'), /'js\/band-stepper\.js'/); assert.match(src('css/styles.css'), /\.bstep\{/);
});
