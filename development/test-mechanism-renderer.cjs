/* Local-only geometric regression checks for opt-in teaching overlays. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const HERE = [__dirname, path.resolve(__dirname, '..'), path.resolve(__dirname, '../..')].find(dir => fs.existsSync(path.join(dir, 'lesson-cube.js')) && fs.existsSync(path.join(dir, 'commutator-examples.html')));
if (!HERE) throw new Error('Cannot find Cube Pocket runtime beside this test or its development folder.');
class Element {
  constructor(tag = 'svg', width = 600) { this.tagName = tag; this.attrs = {}; this.children = []; this.style = {}; this.clientWidth = width; this._text = ''; }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  addEventListener() {}
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  getBoundingClientRect() { return { width: this.clientWidth }; }
  set textContent(value) { this._text = String(value); }
  get textContent() { return this._text + this.children.map(node => node.textContent).join(''); }
}
const context = { window: {}, document: { createElementNS: (_, tag) => new Element(tag) } };
vm.createContext(context);
for (const file of ['guides/corner-lab-assets/cube-visual.js', 'lesson-data.js', 'lesson-cube.js']) vm.runInContext(fs.readFileSync(path.join(HERE, file), 'utf8'), context, { filename: file });
const C = context.window.CubeLab, D = context.window.CUBE_LESSONS, View = context.window.DiscoveryView;
function checkBadgeShapes(nodes) {
  const badges = nodes.filter(node => node.attrs['data-xray-back'] !== undefined);
  assert.equal(badges.length, 3, 'each tracked sticker receives exactly one shaped number badge');
  for (const badge of badges) {
    const back = badge.attrs['data-xray-back'] === 'true';
    assert.equal(badge.tagName, back ? 'rect' : 'circle', 'hidden numbers are squares; visible numbers are circles');
    if (back) {
      assert.equal(badge.attrs.width, badge.attrs.height, 'hidden badge is square');
      assert.equal(badge.attrs.rx, '2.5', 'square corners remain only slightly rounded');
      assert.equal(badge.attrs['stroke-dasharray'], '3 2', 'BACK badge retains its dashed rim');
    } else assert.equal(badge.attrs['stroke-dasharray'], '', 'visible circular badge has a solid rim');
  }
}

const near = (a, b, message) => { assert.equal(a.length, b.length); a.forEach((n, i) => assert(Math.abs(n - b[i]) < 1e-8, message)); };
const at = (state, slot) => state.find(s => C.address(s.p, s.n) === slot);
const pos = (state, id) => { const s = state.find(s => s.id === id); return C.address(s.p, s.n); };
const all = node => [node, ...node.children.flatMap(all)];
function checkTrace(state, identity, moves) {
  const result = View.traceMotion({ state, identity, moves });
  assert(result); assert.equal(result.identity, identity);
  const expected = C.run(moves, state).find(s => s.id === identity);
  assert.equal(result.start.slot, pos(state, identity));
  assert.equal(result.end.slot, C.address(expected.p, expected.n));
  near(result.end.p, expected.p, 'endpoint matches full cube simulation');
  near(result.end.n, expected.n, 'endpoint sticker orientation matches simulation');
  for (const segment of result.segments) {
    const turn = C.info(segment.move), base = C.run(moves.slice(0, segment.moveIndex), state).find(s => s.id === identity);
    assert.equal(base.p[turn.axis], turn.layer, 'stationary stickers do not receive a path');
    for (let i = 0; i < segment.samples.length; i++) {
      const sample = segment.samples[i], fraction = i / (segment.samples.length - 1);
      near(sample.p, C.rotate(base.p, turn.axis, turn.angle * fraction), 'path follows the actual cubie arc');
      near(sample.n, C.rotate(base.n, turn.axis, turn.angle * fraction), 'sticker orientation follows the same rotation');
      near(sample.point, sample.p.map((v, j) => v + sample.n[j] * 0.54), 'path stays just above the physical sticker');
      assert(sample.point.every(Number.isFinite));
    }
    near(segment.samples[0].p, segment.from.p);
    near(segment.samples.at(-1).p, segment.to.p);
  }
  return result;
}
let checked = 0;
for (const lesson of D.lessons) {
  for (const initial of [C.home, C.run(lesson.inverseScramble)]) {
    const prepared = C.run(lesson.S, initial);
    const sharedIdentity = at(prepared, lesson.shared).id, outsideIdentity = at(prepared, lesson.outside).id;
    const opened = C.run([lesson.open.move], prepared), loaded = C.run([lesson.open.move, lesson.load.move], prepared);
    checkTrace(prepared, sharedIdentity, [lesson.open.move]);
    checkTrace(opened, outsideIdentity, [lesson.load.move]);
    checkTrace(loaded, outsideIdentity, [lesson.close.move]);
    checkTrace(prepared, outsideIdentity, lesson.A);
    const phaseMoves = lesson.order === 'AB' ? [lesson.A, lesson.B, C.inverse(lesson.A), C.inverse(lesson.B)] : [lesson.B, lesson.A, C.inverse(lesson.B), C.inverse(lesson.A)];
    let phaseStart = prepared;
    for (const moves of phaseMoves) {
      // Check all three target identities at their actual block-start slots.
      for (const identity of [lesson.buffer, ...lesson.targets]) { checkTrace(phaseStart, identity, moves); checked++; }
      phaseStart = C.run(moves, phaseStart);
    }
  }
}
const dg = D.lessons.find(l => l.pair === 'DG');
const wrong = checkTrace(C.home, dg.outsideIdentity, dg.wrongLoad.A);
assert.equal(wrong.end.slot, dg.wrongLoad.outsideEnd);
assert.notEqual(wrong.end.slot, dg.shared, 'wrong choices must not show the intended successful path');
assert.equal(View.traceMotion({ state: C.home, identity: 'RDF', moves: ['L'] }).segments.length, 0);
assert.equal(View.traceMotion({ state: C.home, identity: 'U', moves: ['U'] }).segments.length, 0, 'a spinning center has no positional path');
assert.equal(View.traceMotion({ state: C.home, identity: 'bogus', moves: ['R'] }), null);
assert.equal(View.traceMotion({ state: C.home, identity: 'RDF', moves: ['M2'] }), null);
console.log(`PASS ${checked} actual phase/identity paths, five examples in both solved and scrambled starts, opening/loading/closing, and wrong-answer geometry`);

for (const width of [320, 600, 960]) {
  const svg = new Element('svg', width), view = new View(svg);
  const defaults = { tracked: ['UFR', 'UBR', 'RDF'], buffer: 'UFR', shared: 'UFR', destination: 'UBR', showWorkingLayer: true, workingLayer: 'U' };
  view.set(C.home, defaults);
  assert(!all(svg).some(n => n.attrs['data-dv-layer'] || n.attrs['data-dv-trail'] || n.attrs['data-dv-teaching-legend']), 'existing callers receive no teaching overlays');
  const trail = { identity: 'RDF', state: C.home, moves: ["R'", "D'", 'R'], color: 2 };
  const options = { ...defaults, layerEmphasis: true, motionTrail: trail };
  const geometry = view.motionGeometry(trail);
  assert.strictEqual(view.motionGeometry({ ...trail, moves: trail.moves.slice() }), geometry, 'equivalent descriptor objects reuse cached geometry');
  assert.notStrictEqual(view.motionGeometry({ ...trail, moves: ['R2'] }), geometry, 'changed moves invalidate the cache');
  for (const face of ['U', 'D']) for (const camera of ['front', 'back', 'U', 'D']) {
    view.set(C.home, { ...options, workingLayer: face }).camera(camera);
    const nodes = all(svg), slab = nodes.find(n => n.attrs['data-dv-layer']);
    assert.equal(slab.attrs['data-dv-layer'], face); assert.equal(slab.attrs['data-dv-cubies'], '9');
    assert(slab.children.filter(n => n.attrs['data-dv-layer-edge']).length >= 12, 'the entire layer has a boundary, not just its face');
    const moving = nodes.find(n => n.attrs['data-dv-trail']); assert(moving);
    assert.equal(moving.attrs['data-dv-to'], 'UFR');
    assert(nodes.filter(n => n.attrs['data-dv-direction']).length >= 2, 'actual moving segments carry directional arrows');
    assert.equal(nodes.filter(n => n.attrs['data-dv-trail-marker']).length, 2, 'start ghost and destination ring');
    const working = nodes.filter(n => n.attrs['data-dv-working'] === 'true');
    assert(working.some(n => !/^[UD]/.test(n.attrs['data-dv-slot'])), 'side-facing stickers belong to the layer');
    for (const n of nodes) for (const attr of ['d', 'points', 'x', 'y', 'cx', 'cy']) if (n.attrs[attr]) assert(!/NaN|Infinity/.test(n.attrs[attr]), 'finite SVG geometry at every viewport/camera');
    assert(svg.textContent.includes(`INTERCHANGE LAYER ${face}`));
    assert(svg.textContent.includes('dashed = hidden'));
    const originalState = view.state;
    view.setXray(true);
    const transparent = all(svg), labels = transparent.filter(n => n.attrs['data-dv-target-label']);
    checkBadgeShapes(transparent);
    assert.equal(labels.length, 3, 'all three target stickers remain labeled through every camera');
    for (const [i, id] of defaults.tracked.entries()) {
      assert.equal(labels.find(n => n.attrs['data-dv-target-label'] === id)?.textContent, String(i + 1), 'number follows a stable physical sticker');
      assert.equal(view.visible(id), true);
    }
    if (camera === 'back') assert(transparent.some(n => n.attrs['data-xray-back-label']), 'hidden stickers have an explicit BACK tag');
    assert.equal(transparent.find(n => n.attrs['data-dv-context']).attrs.opacity, '0.15');
    assert.equal(view.state, originalState, 'camera mode does not mutate the cube');
    assert(transparent.some(n => n.attrs['data-dv-trail']), 'Xray retains actual motion trails');
    assert(transparent.some(n => n.attrs['data-dv-layer']), 'Xray retains complete layer bands');
    view.setTrackingMode('labels');
    const solid = all(svg), solidContext = solid.find(n => n.attrs['data-dv-context']), tracking = solid.find(n => n.attrs['data-dv-tracking-overlay']);
    assert.equal(view.xray, true); assert.equal(view.transparent, false); assert.equal(view.trackingMode, 'labels');
    checkBadgeShapes(solid);
    assert.equal(solidContext.attrs.opacity, '1', 'hidden-number mode leaves the entire cube opaque');
    assert(solid.filter(n => n.attrs['data-cube-body']).every(n => n.attrs.opacity === '1'), 'every visible cubie shell is fully opaque');
    assert.equal(solid.filter(n => n.attrs['data-dv-target-label']).length, 3, 'solid mode shows all three physical targets');
    assert(solid.filter(n => n.attrs['data-dv-sticker']).every(n => n.attrs['data-dv-rear'] === 'false'), 'hidden stickers never become foreground faces in solid mode');
    assert.equal(solid.find(n => n.attrs['data-dv-focus']).children.length, 0, 'tracked faces remain in the depth-sorted cube');
    assert.strictEqual(svg.children.at(-1), tracking, 'only the tracking badges occupy the final overlay');
    assert(!all(tracking).some(n => n.attrs['data-cube-sticker-surface'] || n.attrs['data-cube-body']), 'number overlay contains no sticker faces or cubie bodies');
    assert(solid.some(n => n.attrs['data-dv-trail']) && solid.some(n => n.attrs['data-dv-layer']), 'solid tracking preserves lesson paths and layer outlines');
    if (camera === 'back') assert(solid.some(n => n.attrs['data-xray-back-label']), 'solid hidden numbers are honestly marked BACK');
    const opaqueOrder = solidContext.children.map(n => n.attrs['data-dv-sticker'] || n.attrs.points);
    view.setTrackingMode('normal');
    const normalContext = all(svg).find(n => n.attrs['data-dv-context']);
    assert.deepEqual(normalContext.children.map(n => n.attrs['data-dv-sticker'] || n.attrs.points), opaqueOrder, 'solid number tracking retains the normal painter order');
    assert.equal(view.xray, false); assert.equal(view.transparent, false);
    const overlayIndex = svg.children.findIndex(n => n.attrs['clip-path']);
    for (let i = 0; i < svg.children.length; i++) if (svg.children[i].attrs['data-dv-label']) assert(i > overlayIndex, 'letter bubbles protect labels from crossing trails');
  }
  view.set(C.home, options, { ...C.info("R'"), angle: Math.PI / 4 });
  assert(all(svg).some(n => n.attrs['data-dv-trail']), 'overlay survives in-progress turns');
  view.setXray(true);
  assert.equal(all(svg).filter(n => n.attrs['data-dv-target-label']).length, 3, 'Xray labels persist during an in-progress turn');
  assert(all(svg).some(n => n.attrs['data-dv-trail']), 'Xray preserves in-progress motion trails');
  view.setTrackingMode('labels');
  assert.equal(all(svg).filter(n => n.attrs['data-dv-target-label']).length, 3, 'solid hidden numbers persist during a turn');
  checkBadgeShapes(all(svg));
  assert.equal(all(svg).find(n => n.attrs['data-dv-context']).attrs.opacity, '1');
  assert(all(svg).some(n => n.attrs['data-dv-trail']), 'solid tracking preserves in-progress paths');
  view.setXray(true); assert.equal(view.trackingMode, 'transparent', 'legacy setXray retains its transparent behavior');
  view.setXray(false); assert.equal(view.trackingMode, 'normal');
  view.setTrackingMode('invalid'); assert.equal(view.trackingMode, 'normal', 'unsupported modes fall back safely');
}
console.log('PASS opt-in compatibility; 320/600/960 widths; front/back/U/D cameras; complete layer bands; actual routes; label stacking; cache invalidation; animation geometry');

console.log('PASS normal / solid-number / transparent modes: opaque depth order, three identities and BACK labels, final badge-only overlay, teaching trails, and mid-turn continuity');
