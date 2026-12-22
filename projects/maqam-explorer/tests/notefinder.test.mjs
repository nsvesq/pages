// Tests for notefinder.js (Note Finder): pitch detection, note naming, cents, and
// note segmentation, driven through the page's own loadBuffer(). Synthetic tones only;
// nothing is played.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = loadApp();
vm.runInContext(fs.readFileSync(path.join(root, 'notefinder.js'), 'utf8'), app);
const NF = app.MaqamNoteFinder;

const SR = 22050;
function fakeBuffer(parts) {
  // parts: [frequency Hz (0 = silence), seconds]
  const total = parts.reduce((s, [, sec]) => s + Math.round(sec * SR), 0);
  const x = new Float32Array(total);
  let o = 0;
  for (const [f, sec] of parts) {
    const n = Math.round(sec * SR);
    if (f) for (let i = 0; i < n; i++) x[o + i] = 0.5 * Math.sin(2 * Math.PI * f * i / SR);
    o += n;
  }
  return { sampleRate: SR, numberOfChannels: 1, length: total, duration: total / SR, getChannelData: () => x };
}

test('a steady A4 (440 Hz) is named A4 at 0 cents', async () => {
  await NF.loadBuffer(fakeBuffer([[440, 1]]), 'A test');
  const notes = NF.notes;
  assert.ok(notes.length >= 1, 'expected at least one note');
  const n = notes[0];
  assert.equal(n.name, 'A');
  assert.equal(n.oct, 4);
  assert.ok(Math.abs(n.cents) <= 3, `cents ${n.cents}`);
  assert.equal(n.ar, 'Husayni'); // A is bin 18 in the Arabic table
});

test('a tone 15 cents sharp reads as about +15 cents on A', async () => {
  const f = 440 * Math.pow(2, 15 / 1200);
  await NF.loadBuffer(fakeBuffer([[f, 1]]), 'sharp test');
  const n = NF.notes[0];
  assert.equal(n.name, 'A');
  assert.ok(Math.abs(n.cents - 15) <= 5, `cents ${n.cents}`);
});

test('two notes, A4 then C5, come out in order', async () => {
  await NF.loadBuffer(fakeBuffer([[440, 0.6], [523.25, 0.6]]), 'two notes');
  const seq = Array.from(NF.notes, n => n.name + n.oct);
  assert.deepEqual(seq, ['A4', 'C5']);
});

test('silence gives no notes', async () => {
  await NF.loadBuffer(fakeBuffer([[0, 1]]), 'silence');
  assert.equal(NF.notes.length, 0);
});

test('a note shorter than the minimum length is ignored', async () => {
  // Default minimum is 90 ms; a 40 ms blip should not register.
  await NF.loadBuffer(fakeBuffer([[0, 0.2], [440, 0.04], [0, 0.2]]), 'blip');
  assert.equal(NF.notes.length, 0);
});

test('note times are ordered and inside the recording', async () => {
  const buf = fakeBuffer([[440, 0.5], [0, 0.3], [659.25, 0.5]]);
  await NF.loadBuffer(buf, 'ordered');
  const ns = NF.notes;
  assert.ok(ns.length >= 2);
  for (let i = 0; i < ns.length; i++) {
    assert.ok(ns[i].start >= 0 && ns[i].end <= buf.duration + 0.05, 'inside recording');
    assert.ok(ns[i].end > ns[i].start, 'positive length');
    if (i) assert.ok(ns[i].start >= ns[i - 1].start, 'in time order');
  }
});
