/* No browser or external dependency required. Uses the real model, controller,
 * and SVG renderer, with minimal DOM/select behavior and a controlled RAF clock. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const HERE = __dirname;

class EventTarget {
  constructor() { this.events = {}; }
  addEventListener(name, fn) { (this.events[name] ||= []).push(fn); }
  dispatchEvent(event) {
    event.target ||= this;
    event.preventDefault ||= () => { event.defaultPrevented = true; };
    for (const fn of this.events[event.type] || []) fn(event);
  }
}
class Element extends EventTarget {
  constructor(tag) {
    super(); this.tagName = tag.toLowerCase(); this.attrs = {}; this.children = [];
    this.style = {}; this.parentElement = null; this._text = ''; this._value = undefined;
    this.hidden = false; this.disabled = false; this.clientWidth = 600;
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === 'value') this._value = String(value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
  }
  getAttribute(name) { return this.attrs[name] ?? null; }
  hasAttribute(name) { return Object.hasOwn(this.attrs, name); }
  get id() { return this.attrs.id || ''; }
  set id(value) { this.setAttribute('id', value); }
  set className(value) { this.setAttribute('class', value); }
  get className() { return this.attrs.class || ''; }
  get options() { return this.children.filter(child => child.tagName === 'option'); }
  get value() {
    if (this.tagName === 'select') {
      if (this._value !== undefined) return this.options.some(o => o.value === this._value) ? this._value : '';
      return (this.options.find(o => o.hasAttribute('selected')) || this.options[0])?.value || '';
    }
    return this._value ?? (this.tagName === 'option' ? this.textContent : '');
  }
  set value(value) { this._value = String(value); }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  replaceChildren(...children) { this.children = []; this._text = ''; this._value = this.tagName === 'select' ? undefined : this._value; this.append(...children); }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  matches(selector) {
    if (selector[0] === '#') return this.id === selector.slice(1);
    if (selector[0] === '.') return this.className.split(/\s+/).includes(selector.slice(1));
    const attr = selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
    if (attr) return this.hasAttribute(attr[1]) && (attr[2] === undefined || this.getAttribute(attr[1]) === attr[2]);
    return this.tagName === selector.toLowerCase();
  }
  querySelectorAll(selector) {
    let nodes = [this];
    for (const part of selector.trim().split(/\s+/)) {
      const found = [];
      const walk = node => { for (const child of node.children) { if (child.matches(part)) found.push(child); walk(child); } };
      nodes.forEach(walk); nodes = [...new Set(found)];
    }
    return nodes;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  getBoundingClientRect() { return { width: this.clientWidth, height: 500, top: 0, left: 0 }; }
  setPointerCapture() {}
}
function documentFromHTML(html) {
  const body = new Element('body'), stack = [body];
  const voids = new Set(['input', 'br', 'hr', 'img', 'meta', 'link']);
  for (const token of html.replace(/<style[\s\S]*?<\/style>/g, '').match(/<[^>]+>|[^<]+/g) || []) {
    if (token.startsWith('</')) { stack.pop(); continue; }
    if (token.startsWith('<')) {
      const match = token.match(/^<([\w-]+)([\s\S]*?)\/?\s*>$/); if (!match) continue;
      const node = new Element(match[1]);
      for (const attr of match[2].matchAll(/([\w:-]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)) node.setAttribute(attr[1], attr[2] ?? attr[3] ?? attr[4] ?? '');
      stack.at(-1).append(node); if (!voids.has(node.tagName) && !token.endsWith('/>')) stack.push(node);
    } else {
      const node = new Element('#text'); node.textContent = token; stack.at(-1).append(node);
    }
  }
  return { body, createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
    createTextNode: text => { const n = new Element('#text'); n.textContent = text; return n; },
    getElementById: id => body.querySelector('#' + id) };
}

function harness(options = {}) {
  const document = documentFromHTML(fs.readFileSync(path.join(HERE, 'commutator-workshop-shell.html'), 'utf8'));
  const window = new EventTarget(), raf = [], timers = [], storage = new Map(), memo = new Map();
  window.CornerMemoUI = { show: (container, pair) => memo.set(container, pair), clear: container => memo.delete(container) };
  let clock = 0, writes = 0, latest = null, reduced = options.reduced !== false;
  const examples = JSON.parse(fs.readFileSync(path.join(HERE, 'scramble-example-data.json'), 'utf8')).examples;
  window.COMMUTATOR_WORKSHOP_CASES = Object.fromEntries(['DG', 'AH', 'PH'].map(pair => [pair, examples.flatMap(e => e.solutions).find(s => s.pair === pair)]));
  window.matchMedia = () => ({ matches: reduced });
  window.openai = { widgetState: options.saved ? { privateContent: options.saved } : null,
    setWidgetState(snapshot) {
      writes++; latest = snapshot; window.openai.widgetState = snapshot;
      if (options.echo) queueMicrotask(() => window.dispatchEvent({ type: 'openai:set_globals', detail: { globals: { widgetState: snapshot } } }));
      return Promise.resolve();
    } };
  const context = vm.createContext({ window, document, console, Map, Set, Math, Date, Promise,
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    requestAnimationFrame: fn => { raf.push(fn); return raf.length; },
    setTimeout: fn => { timers.push(fn); return timers.length; } });
  for (const name of ['cube-visual.js', 'discovery-view.js', 'commutator-workshop.js']) vm.runInContext(fs.readFileSync(path.join(HERE, name), 'utf8'), context, { filename: name });
  const debug = window.CommutatorWorkshopDebug;
  assert.ok(debug, 'shell/controller initialized');
  const $ = id => document.getElementById('cw-' + id);
  async function pump() {
    const callbacks = raf.splice(0); clock += 400;
    for (const cb of callbacks) cb(clock);
    for (const cb of timers.splice(0)) cb();
    await Promise.resolve(); await Promise.resolve();
  }
  async function settle(promise) {
    let done = false, failure; Promise.resolve(promise).then(() => { done = true; }, e => { done = true; failure = e; });
    for (let n = 0; !done && n < 2000; n++) await pump();
    assert.ok(done, 'animation promise settled'); if (failure) throw failure;
  }
  async function finish() { while (debug.getState().step < debug.getState().moves.length) await settle(debug.move(1)); }
  function restore(pair, overrides = {}) {
    const r = window.COMMUTATOR_WORKSHOP_CASES[pair];
    debug.restore({ example: pair, mode: 'guided', stage: 3, first: 'D', second: 'G', speed: 2, trial: 'geometry', step: 0,
      draft: { b: r.B[0], open: r.A[0], load: r.A[1], order: r.order, aText: r.A.join(' '), bText: r.B.join(' '), setup: r.setup.join(' '), ...(overrides.draft || {}) },
      ...Object.fromEntries(Object.entries(overrides).filter(([key]) => key !== 'draft')) });
  }
  return { window, document, debug, $, pump, settle, finish, restore, memo,
    setReduced: value => { reduced = value; }, get writes() { return writes; }, get latest() { return latest; } };
}

const reports = [];
async function test(name, fn) { await fn(); reports.push(name); console.log('PASS ' + name); }
async function main() {
  const h = harness({ echo: true }), { debug: D, $ } = h, C = D.C;
  const frozenSlot = () => {
    const marker = $('cube').querySelector('[data-dv-fixed-slot="UFR"]');
    assert.ok(marker, 'fixed UFR marker exists'); assert.ok(marker.getAttribute('data-dv-roles').split(' ').includes('buffer'));
    assert.match(marker.textContent, /BUFFER(?: \+ [A-Z]+)* C/); assert.doesNotMatch(marker.textContent, /BUFFER [ABDEFGHIJKLMNOPQRSTUVWX](?: ·| ↻|$)/);
  };
  await test('DG, AH, PH: interchange, insertion, full cycle and inverse-case solve', async () => {
    for (const pair of ['DG', 'AH', 'PH']) {
      h.restore(pair);
      for (const kind of ['interchange', 'open', 'load', 'insertion', 'full']) {
        D.tryKind(kind, false); await h.finish(); const s = D.getState();
        if (kind !== 'open') assert.equal(s.result.ok, true, pair + ' ' + kind);
        assert.ok(!s.result.checks.some(([ok]) => !ok), pair + ' ' + kind + ' checks'); frozenSlot();
      }
      D.chooseStage(4); assert.match($('trace').textContent, new RegExp('memo ' + pair));
      D.tryKind('scramble', false); await h.finish();
      const scrambled = D.getState().state; assert.equal(C.moved(scrambled).length, 9);
      const atBuffer = scrambled.find(s => C.address(s.p, s.n) === 'UFR');
      assert.equal(h.window.DiscoveryView.letters[atBuffer.id], pair[0]);
      D.tryKind('solve', false); await h.finish();
      assert.equal(D.getState().result.ok, true); assert.equal(C.moved(D.getState().state).length, 0); frozenSlot();
    }
  });
  await test('Wrong DG insertion fails the target while preserving the other U-layer pieces', async () => {
    h.restore('DG', { stage: 2, draft: { open: "R'", load: "D'" } });
    D.tryKind('insertion', false); await h.finish();
    assert.deepEqual(Array.from(D.getState().result.checks, row => row[0]), [false, true]);
    assert.match($('checks').textContent, /✗ Outside sticker reaches/); assert.match($('checks').textContent, /✓ Every other U-layer/);
  });
  await test('Alternative free DG construction L D L′ / U, B-first is accepted and solves', async () => {
    h.restore('DG', { mode: 'free', draft: { aText: "L D L'", bText: 'U', order: 'BA' } });
    D.tryKind('full', false); await h.finish(); assert.equal(D.getState().result.ok, true);
    assert.match($('sequence').textContent, /^BUALD/);
    D.tryKind('solve', false); await h.finish(); assert.equal(C.moved(D.getState().state).length, 0);
  });
  await test('Invalid A, invalid B and incomplete drafts produce visible parse feedback', async () => {
    for (const draft of [{ aText: 'R3' }, { bText: 'Uw' }, { aText: '' }, { setup: 'x' }]) {
      h.restore('DG', { mode: 'free', draft }); D.tryKind('full', false);
      assert.equal(D.getState().result, null); assert.match($('feedback').textContent, /Use spaced face turns|Enter both A and B/);
    }
    h.restore('DG', { mode: 'free', draft: { aText: "L D L'", bText: '' } });
    D.tryKind('previewA', false); await h.finish(); assert.equal(D.getState().moves.length, 3);
    h.restore('DG', { mode: 'free', draft: { aText: '', bText: 'U' } });
    D.tryKind('previewB', false); await h.finish(); assert.equal(D.getState().moves.length, 1);
  });
  await test('Custom picker exposes exactly 378 valid ordered pairs and excludes the buffer piece', async () => {
    D.chooseCase('custom'); assert.equal(D.getState().mode, 'free');
    assert.equal($('first').options.length, 21); const pairs = new Set();
    const addresses = h.window.DiscoveryView.addresses;
    const piece = letter => C.home.find(s => s.id === addresses[letter]).home;
    for (const option of [...$('first').options]) {
      $('first').value = option.value; $('first').dispatchEvent({ type: 'change' });
      assert.equal($('second').options.length, 18);
      assert.ok(!['C', 'J', 'M'].includes(option.value));
      for (const second of $('second').options) {
        assert.ok(!['C', 'J', 'M'].includes(second.value));
        assert.equal(C.same(piece(option.value), piece(second.value)), false);
        pairs.add(option.value + second.value);
      }
    }
    assert.equal(pairs.size, 378);
    D.restore({ example: 'custom', mode: 'guided', first: 'D', second: 'F', stage: 1, draft: {} });
    assert.equal(D.getState().mode, 'free'); assert.equal(D.getState().stage, 3);
    assert.equal(C.same(piece($('first').value), piece($('second').value)), false);
  });
  await test('Autoplay survives echoed widget saves; replay, backwards and boundaries remain valid', async () => {
    h.restore('AH'); D.tryKind('full', false); const total = D.getState().moves.length;
    await h.settle(D.play()); assert.equal(D.getState().step, total); assert.equal(D.getState().playing, false); assert.ok(h.writes > total);
    await h.settle(D.move(1)); assert.equal(D.getState().step, total);
    await h.settle(D.play()); assert.equal(D.getState().step, total);
    for (let i = 0; i < total; i++) await h.settle(D.move(-1));
    assert.equal(D.getState().step, 0); assert.equal(C.moved(D.getState().state).length, 0);
    await h.settle(D.move(-1)); assert.equal(D.getState().step, 0);
  });
  await test('Pause/case change cancels in-flight frames without stale commits', async () => {
    h.setReduced(false); h.restore('DG'); D.tryKind('full', false);
    const oldPlay = D.play(); await h.pump(); assert.equal(D.getState().busy, true);
    await D.play(); assert.equal(D.getState().busy, false); assert.equal(D.getState().playing, false);
    await h.settle(oldPlay); assert.equal(D.getState().step, 0);
    const oldMove = D.move(1); await h.pump(); assert.equal(D.getState().busy, true);
    D.chooseCase('PH'); await h.settle(oldMove);
    assert.equal(D.getState().example, 'PH'); assert.equal(D.getState().step, 0); assert.equal(C.moved(D.getState().state).length, 0);
    frozenSlot(); h.setReduced(true);
  });
  await test('Saved restore and external widget snapshots are bounded and reconstruct the cube', async () => {
    h.restore('PH'); D.tryKind('full', false); await h.settle(D.move(1)); await h.settle(D.move(1));
    const saved = JSON.parse(JSON.stringify(h.latest.privateContent));
    const second = harness({ saved, echo: true });
    assert.equal(second.debug.getState().pair, 'PH'); assert.equal(second.debug.getState().step, 2);
    assert.deepEqual(JSON.parse(JSON.stringify(second.debug.getState().state)), JSON.parse(JSON.stringify(D.getState().state)));
    second.window.dispatchEvent({ type: 'openai:set_globals', detail: { globals: { widgetState: { privateContent: { ...saved, step: 999, source: 'external' } } } } });
    assert.equal(second.debug.getState().step, second.debug.getState().moves.length);
    second.debug.restore({ example: 'constructor', first: 'C', second: 'J', mode: 'evil', stage: -100, draft: { aText: 'invalid', order: 'evil' }, trial: 'full', step: -10 });
    assert.equal(second.debug.getState().example, 'DG'); assert.equal(second.debug.getState().stage, 0); assert.equal(second.debug.getState().step, 0);
    assert.ok(second.document.getElementById('cw-cube').querySelector('[data-dv-fixed-slot="UFR"]'));
  });
  await test('Memo image follows guided and ordered custom targets', () => {
    D.chooseCase('AH'); assert.equal(h.memo.get('cw-memo-card'), 'AH');
    D.chooseCase('PH'); assert.equal(h.memo.get('cw-memo-card'), 'PH');
    D.restore({ example: 'custom', first: 'B', second: 'P' }); assert.equal(h.memo.get('cw-memo-card'), 'BP');
    D.restore({ example: 'custom', first: 'P', second: 'B' }); assert.equal(h.memo.get('cw-memo-card'), 'PB');
  });
  await test('Front and rear cubes follow drag direction without changing stickers', () => {
    const drag = (svg, dx, dy, shiftKey = false) => {
      svg.dispatchEvent({ type: 'pointerdown', pointerId: 1, button: 0, clientX: 100, clientY: 100 });
      svg.dispatchEvent({ type: 'pointermove', pointerId: 1, clientX: 100 + dx, clientY: 100 + dy, shiftKey });
      svg.dispatchEvent({ type: 'pointerup', pointerId: 1 });
    };
    const classicSvg = new Element('svg'), classic = new C.View(classicSvg, null);
    classic.set(C.run(['R']), []);
    const state = JSON.stringify(D.getState().state), classicState = JSON.stringify(classic.state);
    for (const [preset, face, yaw, pitch] of [['front', 'F', .57, .48], ['back', 'B', .57 + Math.PI, -.48]]) {
      const position = (svg, label) => {
        const text = svg.querySelectorAll('text').find(n => n.textContent === label);
        assert.ok(text, `${preset} center face is rendered`);
        return [Number(text.getAttribute('x')), Number(text.getAttribute('y'))];
      };
      for (const [view, svg, reset] of [[D.view, $('cube'), () => D.view.camera(preset)], [classic, classicSvg, () => classic.camera(yaw, pitch)]]) {
        reset(); const right = position(svg, face); drag(svg, 10, 0);
        assert.ok(position(svg, face)[0] > right[0], `${preset} visible surface follows rightward drag`);
        reset(); const down = position(svg, face); drag(svg, 0, 10);
        assert.ok(position(svg, face)[1] > down[1], `${preset} visible surface follows downward drag`);
      }
      D.view.camera(preset); const beforePan = position($('cube'), face);
      drag($('cube'), 10, 8, true); const afterPan = position($('cube'), face);
      assert.ok(Math.abs(afterPan[0] - beforePan[0] - 10) < 1e-6, 'Shift-pan moves right by the pointer delta');
      assert.ok(Math.abs(afterPan[1] - beforePan[1] - 8) < 1e-6, 'Shift-pan moves down by the pointer delta');
    }
    assert.equal(JSON.stringify(D.getState().state), state, 'Workshop camera motion preserves all stickers');
    assert.equal(JSON.stringify(classic.state), classicState, 'Main-player camera motion preserves all stickers');
  });
  await test('See-through workshop keeps all three numbered targets with explicit BACK tags', () => {
    h.restore('DG');const before=JSON.stringify(D.getState().state);$('xray').dispatchEvent({type:'click'});assert.equal(D.view.xray,true);
    for(const preset of ['front','back']){D.view.camera(preset);const labels=$('cube').querySelectorAll('[data-dv-target-label]');assert.equal(labels.length,3);assert.deepEqual(labels.map(n=>n.textContent).sort(),['1','2','3']);}
    assert.ok($('cube').querySelectorAll('[data-xray-back-label]').some(n=>n.textContent==='BACK'));
    assert.equal(JSON.stringify(D.getState().state),before);$('xray').dispatchEvent({type:'click'});assert.equal(D.view.xray,false);
  });
  console.log(JSON.stringify({ passed: reports.length, tests: reports }, null, 2));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
