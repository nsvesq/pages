// Extra tests for listen.js: tuning offset, and consistency of the maqam data table.
// Same setup as listen.test.mjs: Node only, no audio output, real data from ../index.html.
// Run with:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const listenSrc = fs.readFileSync(path.join(root, 'listen.js'), 'utf8');
function block(start, end) {
  const i = html.indexOf(start); const j = html.indexOf(end, i);
  return html.slice(i, j + end.length);
}
const SR = 11025;
const stubEl = () => ({ value: '', textContent: '', innerHTML: '', hidden: false, offsetWidth: 0, style: {},
  classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, appendChild() {}, scrollIntoView() {}, getContext: () => null });
const sandbox = { console, Math, Float32Array, Array, Set, Map, Promise, Object, Number, String, parseFloat, isNaN, setTimeout, URL,
  document: { getElementById: () => stubEl(), createElement: () => stubEl() }, addEventListener() {} };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext([block('const ALL_ROOTS', '\n'), block('const MOST_COMMON', '\n'), block('const MAQAMAT = {', '\n};'),
  block('function noteName(', '\n}'), "const ddAcc = { get: () => 'auto' };"].join('\n'), sandbox);
vm.runInContext(listenSrc, sandbox);
const L = sandbox.MaqamListen;
const MAQAMAT = vm.runInContext('MAQAMAT', sandbox);
const MOST_COMMON = vm.runInContext('MOST_COMMON', sandbox);

function tones(notes) {
  const parts = notes.map(([f, sec]) => { const n = Math.round(sec * SR), x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin(2 * Math.PI * f * i / SR); return x; });
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0;
  parts.forEach(p => { out.set(p, o); o += p.length; }); return out;
}
function melody(name, tonicHz, centsShift) {
  const degrees = [0]; let cum = 0;
  MAQAMAT[name].intervals.forEach(s => { cum += s; degrees.push(cum); });
  const up = degrees.slice(0, -1).concat([12]);
  const seq = up.concat(up.slice(0, -1).reverse());
  return seq.map(semi => [tonicHz * Math.pow(2, (semi + centsShift / 100) / 12), 0.5]);
}

test('tuning: a melody 30 cents sharp is detected as offset ~30 cents (mod 50)', async () => {
  const frames = await L.track(tones(melody('Rast', 220, 30)));
  const sum = L.summarise(frames);
  const err = ((sum.off - 30 + 25) % 50 + 50) % 50 - 25;
  assert.ok(Math.abs(err) < 6, `offset ${sum.off.toFixed(1)} cents, error ${err.toFixed(1)}`);
});

test('tuning: a melody 30 cents sharp still ranks Rast first', async () => {
  const ranks = L.match(L.summarise(await L.track(tones(melody('Rast', 220, 30)))));
  assert.ok(ranks[0].names.includes('Rast'), `top was ${ranks[0].names.join('/')}`);
});

test('tuning: a 440 Hz tone reports about 0 cents offset', async () => {
  const sum = L.summarise(await L.track(tones([[440, 2]])));
  assert.ok(Math.abs(sum.off) < 6, `offset ${sum.off.toFixed(1)}`);
});

test('data: every maqam in the table spans one octave (intervals sum to 12 semitones)', () => {
  const bad = Object.keys(MAQAMAT).filter(n => Math.abs(MAQAMAT[n].intervals.reduce((a, b) => a + b, 0) - 12) > 1e-9);
  assert.deepEqual(bad, []);
});

test('data: every featured maqam in MOST_COMMON exists in the table', () => {
  const missing = Array.from(MOST_COMMON).filter(n => !(n in MAQAMAT));
  assert.deepEqual(missing, []);
});

test('match: returns one candidate per distinct interval pattern, each with a tonic in 0..23', async () => {
  const ranks = L.match(L.summarise(await L.track(tones(melody('Hijaz', 220, 0)))));
  const sigs = new Set(Object.keys(MAQAMAT).map(n => MAQAMAT[n].intervals.join(',')));
  assert.equal(ranks.length, sigs.size);
  ranks.forEach(r => assert.ok(r.T >= 0 && r.T < 24));
});
