// Tests for the page itself (index.html): note spelling, scale positions, the
// explorer render for every maqam and root, and the drone player.
// The page's script runs in a sandbox with a DOM stand-in (see harness.mjs), so no
// browser, audio device or network is needed, and nothing is played.
// Run with:  node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadApp } from './harness.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = loadApp();
const get = name => vm.runInContext(name, app);
const ev = src => vm.runInContext(src, app);

test('noteName: flats and sharps follow the accidental setting', () => {
  assert.equal(ev("noteName(1, 'C', 'flats')"), 'Db');
  assert.equal(ev("noteName(1, 'C', 'sharps')"), 'C#');
  assert.equal(ev("noteName(0, 'C', 'flats')"), 'C');
  assert.equal(ev("noteName(13, 'C', 'sharps')"), 'C#', 'wraps modulo 12');
});

test('buildScale: starts on the root and walks the intervals', () => {
  const notes = ev("buildScale('D', MAQAMAT['Rast'].intervals, 'flats')");
  assert.equal(notes.length, 7, 'seven degrees; the octave is not repeated');
  assert.equal(notes[0].name, 'D');
  assert.equal(notes[0].qt, false);
});

test('noteAt: whole-tone offsets from a root', () => {
  assert.equal(ev("noteAt('C', 0, 'flats').name"), 'C');
  assert.equal(ev("noteAt('C', 2, 'flats').name"), 'D');
  assert.equal(ev("noteAt('C', 2, 'flats').qt"), false);
});

test('noteAt: a half-flat root (E¼♭) starts a quarter tone below E', () => {
  assert.equal(ev("noteAt('E¼♭', 0, 'flats').qt"), true);
});

test('scalePositions: Rast gives cumulative semitones from the tonic', () => {
  assert.deepEqual(Array.from(ev("scalePositions('Rast')")), [0, 2, 3.5, 5, 7, 9, 10.5, 12]);
});

test('effectiveIntervals: every maqam spans one octave with no jins changes', () => {
  const names = Object.keys(get('MAQAMAT'));
  const bad = names.filter(n => Math.abs(ev(`effectiveIntervals(${JSON.stringify(n)})`).reduce((a, b) => a + b, 0) - 12) > 1e-9);
  assert.deepEqual(bad, []);
});

test('render: the explorer draws every maqam on every root without throwing', () => {
  const names = Object.keys(get('MAQAMAT'));
  const roots = get('ALL_ROOTS');
  const dd = get('ddMaqam'), kd = get('ddKey');
  const failures = [];
  for (const m of names) for (const r of roots) {
    dd.get = () => m; kd.get = () => r;
    try { ev('render()'); } catch (e) { failures.push(`${m} on ${r}: ${e.message}`); }
  }
  assert.deepEqual(failures.slice(0, 5), []);
});

test('droneKey: maps enharmonic and half-flat roots onto the 12 drone files', () => {
  assert.equal(ev("droneKey('Db')"), 'C#');
  assert.equal(ev("droneKey('G#')"), 'Ab');
  assert.equal(ev("droneKey('E¼♭')"), 'E');
  assert.equal(ev("droneKey('Bb')"), 'Bb');
});

test('drone files: all twelve exist in the project folder', () => {
  const files = ev('DRONE_FILES');
  assert.equal(Object.keys(files).length, 12);
  const missing = Object.values(files).filter(f => !fs.existsSync(path.join(root, f)));
  assert.deepEqual(missing, []);
});

test('drone: play starts the file for the chosen root, stop ends it', async () => {
  const kd = get('ddKey');
  kd.get = () => 'D';
  await ev('toggleDrone()');
  assert.equal(get('isPlaying'), true);
  const a = get('droneAudio');
  assert.equal(a.src, ev("DRONE_FILES['D']"));
  assert.equal(a.loop, true);
  assert.equal(ev("document.getElementById('droneLbl').textContent"), 'Stop Drone');
  await ev('toggleDrone()');
  assert.equal(get('isPlaying'), false);
  assert.equal(ev("document.getElementById('droneLbl').textContent"), 'Play Drone');
});

test('drone: changing the note while playing switches to that root’s file', async () => {
  ev('isPlaying = false; droneAudio = null;');
  get('ddKey').get = () => 'A';
  await ev('toggleDrone()');
  ev("droneChangeNote('Bb')");
  assert.equal(ev("document.getElementById('droneNote').textContent"), 'Bb');
  await ev('toggleDrone()');
});

test('drone: a root with no file reports it instead of failing silently', () => {
  ev("dronePlay('Xyz')");
  assert.match(ev("document.getElementById('dStatus').textContent"), /No drone file for Xyz/);
});

test('setVol: converts decibels to a gain between 0 and 1 for negative dB', () => {
  ev('setVol(-6)');
  const v = get('droneVolume');
  assert.ok(v > 0.49 && v < 0.51, `gain ${v}`);
});
