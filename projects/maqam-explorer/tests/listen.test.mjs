// Tests for listen.js (Find the maqam). Runs in Node with no audio output and no browser:
// the pitch tracker and matcher are pure JavaScript, so the tests feed them synthetic
// sine tones. The real maqam table and note spelling are read from ../index.html so the
// tests always use the app's own data. Run with:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const listenSrc = fs.readFileSync(path.join(root, 'listen.js'), 'utf8');

// Copy a top-level block out of index.html, from `start` through the first line equal to `end`.
function block(start, end) {
  const i = html.indexOf(start);
  if (i < 0) throw new Error('index.html is missing: ' + start);
  const j = html.indexOf(end, i);
  return html.slice(i, j + end.length);
}

const SR = 11025;

// A do-nothing element, enough for listen.js to attach handlers and read/write fields.
function stubEl() {
  return {
    value: '', textContent: '', innerHTML: '', hidden: false, offsetWidth: 0, style: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, appendChild() {}, scrollIntoView() {}, getContext: () => null,
  };
}

function loadListen() {
  const sandbox = {
    console, Math, Float32Array, Array, Set, Map, Promise, Object, Number, String, parseFloat, isNaN,
    setTimeout, URL,
    document: { getElementById: () => stubEl(), createElement: () => stubEl() },
    addEventListener() {},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  // Real data and helper from index.html, then a stub for the accidentals dropdown.
  vm.runInContext([
    block('const ALL_ROOTS', '\n'),
    block('const MOST_COMMON', '\n'),
    block('const MAQAMAT = {', '\n};'),
    block('function noteName(', '\n}'),
    "const ddAcc = { get: () => 'auto' };",
  ].join('\n'), sandbox);
  vm.runInContext(listenSrc, sandbox);
  return { L: sandbox.MaqamListen, MAQAMAT: vm.runInContext('MAQAMAT', sandbox) };
}

const { L, MAQAMAT } = loadListen();

// Sine tones, one per [frequency, seconds] pair, joined end to end.
function tones(notes) {
  const parts = notes.map(([f, sec]) => {
    const n = Math.round(sec * SR), x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin(2 * Math.PI * f * i / SR);
    return x;
  });
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  parts.forEach(p => { out.set(p, o); o += p.length; });
  return out;
}

const medianOf = a => { const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };

test('track: a steady 440 Hz tone is found within 10 cents', async () => {
  const frames = await L.track(tones([[440, 2]]));
  const voiced = frames.filter(p => p.f > 0).map(p => p.f);
  assert.ok(voiced.length > 20, 'expected most frames to be voiced');
  const cents = 1200 * Math.log2(medianOf(voiced) / 440);
  assert.ok(Math.abs(cents) < 10, `pitch off by ${cents.toFixed(1)} cents`);
});

test('track: silence gives no pitch', async () => {
  const frames = await L.track(new Float32Array(SR * 2));
  assert.equal(frames.filter(p => p.f > 0).length, 0);
});

test('binName: even bins are whole notes, odd bins are quarter tones', () => {
  assert.equal(L.binName(0), 'C');
  assert.equal(L.binName(2), 'Db');
  assert.equal(L.binName(1), 'Db¼♭');
  assert.equal(L.binName(24), 'C', 'bins wrap around the octave');
});

// Each test plays a maqam's scale up to the octave and back down, ending on the tonic.
const MAQAM_TESTS = ['Rast', 'Hijaz', 'Saba'];
for (const name of MAQAM_TESTS) {
  test(`match: a ${name} melody ranks ${name} first`, async () => {
    const intervals = MAQAMAT[name].intervals;
    // Cumulative semitones from the tonic to each degree, then the octave.
    const degrees = [0];
    let cum = 0;
    intervals.forEach(s => { cum += s; degrees.push(cum); });
    const up = degrees.slice(0, -1).concat([12]);
    const seq = up.concat(up.slice(0, -1).reverse()); // up to the octave and back to the tonic
    const tonicHz = 220;
    const notes = seq.map(semi => [tonicHz * Math.pow(2, semi / 12), 0.5]);
    const frames = await L.track(tones(notes));
    const sum = L.summarise(frames);
    const ranks = L.match(sum);
    const top = ranks[0];
    assert.ok(top.names.includes(name),
      `top match was ${top.names.join('/')} (${Math.round(top.p * 100)}%), expected ${name}`);
  });
}

test('match: probabilities are sorted and sum to 1', async () => {
  const frames = await L.track(tones([[220, 1], [246.9, 1], [261.6, 1], [293.7, 1]]));
  const ranks = L.match(L.summarise(frames));
  const total = ranks.reduce((s, r) => s + r.p, 0);
  assert.ok(Math.abs(total - 1) < 1e-9, `probabilities sum to ${total}`);
  for (let i = 1; i < ranks.length; i++) assert.ok(ranks[i - 1].score >= ranks[i].score);
});
