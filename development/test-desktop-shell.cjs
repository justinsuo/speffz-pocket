/* Behavioral desktop integration checks using the real HTML, routes, progress
 * controller, focus adapter and memo app. No browser automation or network. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const { parseHTML } = require(process.env.CORNER_QA_DOM || 'linkedom');
const ROOT = path.resolve(__dirname, '..');
const source = name => fs.readFileSync(path.join(ROOT, name), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
function environment(html, url) {
  const dom = parseHTML(html), events = {}, timers = new Map(); let timerID = 0;
  const location = new URL(url), document = dom.document;
  dom.window.HTMLElement.prototype.scrollIntoView = function () { this.ownerDocument.lastScrollTarget = this.id; };
  dom.window.HTMLElement.prototype.focus = function () { this.ownerDocument.lastFocused = this; };
  Object.defineProperty(dom.window.HTMLSelectElement.prototype, 'value', { configurable: true,
    get() { const opts = [...this.querySelectorAll('option')], selected = opts.find(o => o.hasAttribute('selected')) || opts[0]; return selected?.getAttribute('value') ?? selected?.textContent ?? ''; },
    set(value) { for (const o of this.querySelectorAll('option')) o.toggleAttribute('selected', (o.getAttribute('value') ?? o.textContent) === String(value)); }
  });
  const window = { document, location, console, __CUBE_DESKTOP__: true, matchMedia: () => ({ matches: false }), scrollTo() {},
    addEventListener(name, fn) { (events[name] ||= []).push(fn); }, dispatchEvent(event) { for (const fn of events[event.type] || []) fn(event); },
    CustomEvent: class { constructor(type, value) { this.type = type; Object.assign(this, value); } }
  };
  const context = vm.createContext({ window, document, location, console, URL, Blob, Date, Map, Set,
    history: { replaceState(_state, _title, value) { location.href = new URL(value, location.href).href; } },
    setTimeout(fn, delay) { timers.set(++timerID, { fn, delay }); return timerID; }, clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame() {}, fetch() { throw Error('Unexpected network request'); } });
  const run = name => vm.runInContext(source(name), context, { filename: name });
  const fire = (target, type = 'click', properties = {}) => {
    if (typeof target === 'string') target = document.getElementById(target);
    assert(target, 'Event target exists');
    const event = new dom.window.Event(type, { bubbles: true, cancelable: true }); Object.assign(event, { button: 0, ...properties }); target.dispatchEvent(event); return event;
  };
  for (const d of document.querySelectorAll('dialog')) { d.showModal = function () { this.open = true; }; d.close = function () { this.open = false; }; }
  return { window, document, location, context, timers, fire, run, $: id => document.getElementById(id) };
}
function host() {
  const h = environment(source('desktop.html'), 'http://127.0.0.1:49731/desktop.html'), memory = {}, messages = [];
  h.window.localStorage = { getItem: key => memory[key] ?? null, setItem(key, value) { memory[key] = String(value); } };
  h.window.CUBE_DATA = { alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWX', corner: {}, edge: {}, seeds: { corner: {}, edge: {} }, photos: {} };
  h.window.webkit = { messageHandlers: { desktop: { postMessage(value) { messages.push(clone(value)); } } } };
  h.window.open = (url, target) => { h.opened = { url, target }; };
  for (const file of ['state.js', 'desktop-progress.js', 'desktop-focus.js']) h.run(file);
  h.context.DesktopFocus = h.window.DesktopFocus;
  h.run('desktop.js');
  const frame = h.$('lesson-frame'); let lesson = null;
  Object.defineProperties(frame, { contentDocument: { configurable: true, get: () => lesson?.document }, contentWindow: { configurable: true, get: () => lesson?.window } });
  function load(url = frame.src, { memo = true } = {}) {
    const full = new URL(url, h.location.href), relative = full.pathname.slice(1), html = relative === '' || full.protocol === 'about:' ? '<html><head></head><body></body></html>' : source(relative);
    lesson = environment(html, full.href);
    if (relative === 'index.html' && memo) {
      lesson.window.CUBE_DATA = h.window.CUBE_DATA; lesson.window.CubeStore = h.window.CubeStore;
      lesson.window.localStorage = h.window.localStorage; lesson.run('app.js');
    }
    h.fire(frame, 'load'); return lesson;
  }
  return { ...h, memory, messages, frame, load, get lesson() { return lesson; }, get opened() { return h.opened; }, A: h.window.DesktopApp, S: h.window.CubeStore, P: h.window.DesktopProgress };
}
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS', name); }
test('Every advertised library route resolves to bundled content and visible target sections', () => {
  const h = host();
  assert.equal(h.A.current(), 'home'); assert.equal(h.$('home-screen').hidden, false);
  for (const route of h.A.routes.filter(r => r.file)) {
    h.A.navigate(route.id); const doc = h.load().document;
    assert.equal(h.$('route-title').textContent, route.title); assert.equal(h.$('lesson-screen').hidden, false);
    assert.equal(h.$('frame-loading').hidden, true, route.id + ' loaded');
    assert.equal(h.$('frame-error').hidden, true, route.id + ' without error');
    for (const id of route.sections || []) { const target = doc.getElementById(id); assert(target, route.id + ' target ' + id + ' exists'); assert(!target.closest('[data-desktop-hidden]'), route.id + '/' + id + ' remains visible'); }
    if (route.anchor && route.kind !== 'memo' && route.kind !== 'flashcards') assert(doc.getElementById(route.anchor), route.id + ' scroll target exists');
  }
  h.A.navigate('home'); assert.equal(h.frame.src, 'about:blank'); assert.equal(h.$('lesson-screen').hidden, true);
});
test('Changing sections reuses the live guide, retaining controls and revealing the requested content', () => {
  const h = host(); h.A.navigate('concepts'); const lesson = h.load();
  lesson.document.getElementById('speed').value = '2'; const sameDocument = lesson.document;
  h.A.navigate('examples');
  assert.equal(h.frame.contentDocument, sameDocument); assert.equal(lesson.document.getElementById('speed').value, '2');
  assert.equal(lesson.document.lastScrollTarget, 'worked-examples');
  assert(!lesson.document.getElementById('worked-examples').hasAttribute('data-desktop-hidden'));
  assert(lesson.document.getElementById('casebook').hasAttribute('data-desktop-hidden'));
  h.A.navigate('cases'); assert(!lesson.document.getElementById('casebook').hasAttribute('data-desktop-hidden'));
});
test('Late iframe loads cannot mark the wrong route ready or consume its requested pair', () => {
  const h = host(); h.A.navigate('cases'); h.A.navigate('corner-memo', { pair: 'BQ' });
  h.load('guides/desktop/3style-corner-guide.html');
  assert.equal(h.$('frame-loading').hidden, false); assert.equal(h.A.current(), 'corner-memo');
  const memo = h.load('index.html#choose');
  assert.equal(h.$('frame-loading').hidden, true); assert.equal(memo.window.CubePocketDebug.getSession().pair, 'BQ');
  h.A.navigate('home'); h.load('index.html#choose'); assert.equal(h.A.current(), 'home'); assert.equal(h.$('lesson-screen').hidden, true);
});
test('Corner and edge memo routes keep independent choices, use all A–X pairs, and support reselection', () => {
  const h = host(); h.S.choose('corner', 'AA', 'aardvark'); h.S.choose('edge', 'AA', 'ah-ah');
  h.A.navigate('corner-memo'); const memo = h.load();
  assert.equal(memo.window.CubePocketDebug.getSession().type, 'corner'); assert.equal(memo.document.querySelectorAll('.desktop-pair-table button').length, 576);
  memo.fire(memo.document.querySelector('.desktop-pair-table button[data-pair="AA"]'));
  assert.equal(memo.$('current-pair').textContent, 'AA'); assert.equal(memo.$('current-word').textContent, 'aardvark');
  memo.$('custom-word').value = 'armadillo'; memo.fire('custom-form', 'submit'); assert.equal(h.S.getWord('corner', 'AA'), 'armadillo');
  h.A.navigate('edge-memo'); assert.equal(memo.window.CubePocketDebug.getSession().type, 'edge'); assert.equal(memo.$('current-word').textContent, 'ah-ah');
  assert.equal(memo.document.querySelectorAll('.desktop-memo-map').length, 1);
  assert.match(memo.document.querySelector('.desktop-memo-map summary').textContent, /Edge sounds/);
  h.A.navigate('flashcards'); assert.equal(memo.window.CubePocketDebug.getSession().tab, 'study'); assert.equal(memo.$('panel-study').hidden, false); assert.equal(memo.$('panel-choose').hidden, true);
});
test('Command search, native menu aliases and in-lesson keyboard commands open actual routes', () => {
  const h = host(); h.A.search(); assert.equal(h.$('command-dialog').open, true);
  h.$('command-input').value = 'twist'; h.fire('command-input', 'input'); h.fire('command-input', 'keydown', { key: 'Enter' });
  assert.equal(h.A.current(), 'twists'); assert.equal(h.$('command-dialog').open, false);
  const lesson = h.load(); lesson.fire(lesson.document.body, 'keydown', { key: '4', metaKey: true });
  assert.equal(h.A.current(), 'corner-memo');
  h.A.exportBackup(); assert.equal(h.messages.at(-1).action, 'export'); assert.equal(JSON.parse(h.messages.at(-1).data).format, 'speffz-pocket');
  h.fire('import-studio'); assert.equal(h.messages.at(-1).action, 'import');
});
test('Native import previews without mutating, cancel preserves choices, and confirm merges once', () => {
  const h = host(); h.S.choose('corner', 'BQ', 'barbecue'); h.A.navigate('cases'); h.load();
  const incoming = JSON.stringify({ format: 'speffz-pocket', version: 2, vocab: { corner: { EN: 'engine', BQ: 'banquet' }, edge: { AB: 'ab' } } });
  h.window.DesktopNative.onImport(incoming);
  assert.equal(h.A.current(), 'backups'); assert.equal(h.frame.src, 'about:blank'); assert.equal(h.$('import-preview').hidden, false);
  assert.equal(h.S.getWord('corner', 'EN'), ''); assert.equal(h.S.getWord('corner', 'BQ'), 'barbecue');
  h.fire('cancel-import'); assert.equal(h.$('import-preview').hidden, true); assert.equal(h.S.getWord('corner', 'EN'), '');
  h.window.DesktopNative.onImport(incoming); h.fire('confirm-import');
  assert.equal(h.S.getWord('corner', 'EN'), 'engine'); assert.equal(h.S.getWord('corner', 'BQ'), 'barbecue'); assert.equal(h.S.getWord('edge', 'AB'), 'ab');
  const after = JSON.stringify(h.S.get()); h.fire('confirm-import'); assert.equal(JSON.stringify(h.S.get()), after);
  h.window.DesktopNative.onImport('not json'); assert.equal(h.$('import-preview').hidden, true); assert.match(h.$('backup-status').textContent, /Could not import/);
});
test('Native export completion distinguishes saved files from cancel and failure', () => {
  const h = host(); assert.equal(h.S.get().ui.desktopLastExport, undefined);
  h.A.exportBackup(); assert.equal(h.S.get().ui.desktopLastExport, undefined, 'Opening save panel is not a completed backup');
  h.window.DesktopNative.onStatus('Backup canceled.'); assert.equal(h.S.get().ui.desktopLastExport, undefined);
  h.window.DesktopNative.onStatus('Backup could not be saved: disk full'); assert.equal(h.S.get().ui.desktopLastExport, undefined);
  h.window.DesktopNative.onStatus('Backup saved: example.json'); assert(h.S.get().ui.desktopLastExport > 0);
});
test('Lesson links remain inside the correct workspace and external sources leave the lesson intact', () => {
  const h = host(); h.A.navigate('concepts'); const lesson = h.load();
  const link = lesson.document.createElement('a'); link.href = 'm2-edge-guide.html#exceptions'; lesson.document.body.append(link); lesson.fire(link);
  assert.equal(h.A.current(), 'exceptions'); const m2 = h.load();
  const external = m2.document.createElement('a'); external.href = 'https://www.youtube.com/watch?v=Bq9oz1k5wP4'; m2.document.body.append(external); m2.fire(external);
  assert.equal(h.A.current(), 'exceptions'); assert.equal(h.opened?.url, external.href);
});
console.log(`All ${count} desktop shell integration tests passed.`);
