import fs from 'node:fs';
import vm from 'node:vm';
export function makeEl(log) {
  const store = {};
  const fn = () => undefined;
  const el = new Proxy(function () {}, {
    get(t, k) {
      if (k === 'then' || typeof k === 'symbol') return store[k];
      if (k in store) return store[k];
      if (k === 'classList') return (store.classList = { add() {}, remove() {}, toggle() {}, contains: () => false });
      if (k === 'style') return (store.style = {});
      if (k === 'dataset') return (store.dataset = {});
      if (k === 'firstChild') return makeEl(log);
      if (k === 'children' || k === 'childNodes' || k === 'options' || k === 'files') return (store[k] = []);
      if (k === 'clientWidth' || k === 'offsetWidth' || k === 'scrollLeft') return 0;
      if (k === 'value' || k === 'textContent' || k === 'innerHTML' || k === 'className') return '';
      if (k === 'hidden' || k === 'disabled' || k === 'checked') return false;
      if (k === 'getContext') return () => new Proxy({}, { get: (t2, k2) => (k2 in t2 ? t2[k2] : fn), set: () => true });
      if (k === 'querySelectorAll') return () => [];
      if (k === 'querySelector') return () => makeEl(log);
      return (store[k] = fn);
    },
    set(t, k, v) { store[k] = v; return true; },
    apply() { return undefined; },
  });
  return el;
}
// Load index.html's inline scripts into a vm context with a DOM stand-in.
export function loadApp({ extra = {} } = {}) {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const els = {};
  const log = [];
  const document = {
    getElementById(id) { return els[id] || (els[id] = makeEl(log)); },
    querySelectorAll: () => [],
    querySelector: () => null,
    createElement: () => makeEl(log),
    addEventListener() {},
    body: makeEl(log),
    documentElement: makeEl(log),
  };
  const played = [];
  class Audio {
    constructor(src) { this.src = src; this.volume = 1; this.loop = false; played.push(this); }
    play() { this.playing = true; return Promise.resolve(); }
    pause() { this.playing = false; }
  }
  const sandbox = {
    console, Math, Float32Array, Array, Set, Map, Promise, Object, Number, String, Boolean, JSON, Date,
    parseFloat, parseInt, isNaN, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, URL,
    document, Audio, played, els,
    location: { hash: '', protocol: 'https:', href: '' },
    history: { replaceState() {}, pushState() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener() {}, navigator: {},
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    devicePixelRatio: 1, innerWidth: 1024, innerHeight: 768,
    ...extra,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  scripts.forEach((s, i) => {
    try { vm.runInContext(s, sandbox, { filename: 'index.html#' + i }); }
    catch (e) { throw new Error('index.html script ' + i + ' failed: ' + e.message); }
  });
  return sandbox;
}
