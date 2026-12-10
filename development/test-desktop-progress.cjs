'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const stateSource = fs.readFileSync(__dirname + '/../state.js', 'utf8');
const desktopSource = fs.readFileSync(__dirname + '/../desktop-progress.js', 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const APPEARANCE = 'three-style-cube-appearance-v1';
const LEARN = 'three-style-corner-learning-v1', TWIST = 'three-style-twist-helper-v1', MEMO = 'm2-guide-memo-v2';
function host(initial = {}, options = {}) {
  const memory = { ...initial }, handlers = {}, reads = [];
  let now = options.now || 1800000000000;
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const window = { console, CUBE_DATA: { seeds: { corner: {}, edge: {} } },
    localStorage: { getItem(key) { reads.push(key); return memory[key] ?? null; }, setItem(key, value) { if (options.writeFail) throw Error('full'); memory[key] = String(value); } },
    addEventListener(name, fn) { (handlers[name] ||= []).push(fn); },
    dispatchEvent(event) { for (const fn of handlers[event.type] || []) fn(event); },
    CustomEvent: class { constructor(type, detail) { this.type = type; Object.assign(this, detail); } }
  };
  const context = vm.createContext({ window, Date: Clock });
  vm.runInContext(stateSource, context); vm.runInContext(desktopSource, context);
  return { window, memory, reads, S: window.CubeStore, P: window.DesktopProgress,
    advance() { now += 10000; },
    storage(key, value) { memory[key] = typeof value === 'string' ? value : JSON.stringify(value); window.dispatchEvent({ type: 'storage', key, newValue: memory[key] }); }
  };
}
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS', name); }
function learning(preferred, progress = {}) { return { version: 1, buffer: 'UFR', pair: 'BP', preferred, progress }; }
test('An empty read has no invented progress, requests, or access to unrelated storage', () => {
  const h = host({ unrelated: 'private' });
  assert.equal(h.P.stats().hasProgress, false); assert.equal(h.P.stats().updatedAt, 0);
  h.P.stats(); const exported = JSON.parse(h.P.exportBackup());
  assert.equal(exported.updatedAt, 0); assert.equal(h.P.stats().lessonRecords, 0);
  assert(!h.reads.includes('unrelated')); assert.equal(exported.unrelated, undefined);
});
test('Preview validates all backup fields without writing live progress', () => {
  const h = host(); h.S.choose('corner', 'BQ', 'barbecue'); const before = JSON.stringify(h.memory);
  const valid = h.P.exportBackup(); assert.equal(h.P.previewBackup(valid).cornerChoices, 1);
  for (const invalid of ['nope', JSON.stringify({ version: 3, vocab: { edge: {}, corner: { ZZ: 'invalid' } } }),
    JSON.stringify({ version: 3, vocab: { edge: {}, corner: {} }, ui: JSON.parse('{"__proto__":{"polluted":true}}') }),
    JSON.stringify({ ...JSON.parse(valid), pictures: { corner: { BQ: { word: 'wrong', data: 'data:image/png;base64,YQ==' } }, edge: {} } })]) {
    assert.throws(() => h.P.previewBackup(invalid)); assert.throws(() => h.P.importBackup(invalid));
  }
  assert.equal(JSON.stringify(h.memory), before);
});
test('Full backup captures all lesson keys, custom pictures, memo UI and both buffers', () => {
  const h = host(); h.S.choose('corner', 'BQ', 'barbecue', { word: 'barbecue', data: 'data:image/png;base64,YQ==' });
  for (const key of h.P.legacyKeys) h.memory[key] = JSON.stringify(key === APPEARANCE ? { version: 1, style: 'stickerless' } : { example: 'BP' });
  h.memory[LEARN] = JSON.stringify(learning({ UFR: { BP: 'original' }, UBL: { CD: 'route-123456789abc' } }, { UFR: { BP: 'fluent' }, UBL: { CD: 'learning' } }));
  h.memory[MEMO] = JSON.stringify({ ...JSON.parse(h.memory[MEMO]), ui: { cornerBuffer: 'all', guidePairs: { corner: 'BQ' } } });
  h.memory['three-style-fingertricks-v1'] = JSON.stringify({version:1,lesson:'bp',speed:.5,completed:['u']});
  const out = JSON.parse(h.P.exportBackup());
  assert.equal(out.format, 'speffz-pocket'); assert(out.exportedAt);
  assert.equal(out.pictures.corner.BQ.data, 'data:image/png;base64,YQ==');
  assert.equal(out.ui.legacy[LEARN].preferred.UBL.CD, 'route-123456789abc');
  assert.equal(out.ui.legacy['m2-guide-memo-ui-v2'].guidePairs.corner, 'BQ');
  assert.equal(h.P.stats().lessonRecords, h.P.legacyKeys.length - 1);
  assert.equal(h.P.stats().learningCases, 1); assert.equal(h.P.stats().fluentCases, 1); assert.equal(h.P.stats().preferredRoutes, 2);
  const restored = host(); restored.P.importBackup(JSON.stringify(out));
  assert.deepEqual(clone(restored.S.get().pictures), out.pictures);
  assert.deepEqual(JSON.parse(restored.memory[LEARN]), out.ui.legacy[LEARN]);
  assert.deepEqual(JSON.parse(restored.memory['three-style-fingertricks-v1']), {version:1,lesson:'bp',speed:.5,completed:['u']});
});
test('Merge preserves newer words, independent algorithm preferences and the other buffer', () => {
  const a = host(), b = host();
  a.S.choose('corner', 'BQ', 'barbecue'); a.S.update(s => { s.ui.legacy = { [LEARN]: learning({ UFR: { BP: 'original' }, UBL: { CD: 'route-123456789abc' } }) }; });
  b.P.importBackup(a.P.exportBackup());
  b.advance(); b.S.choose('corner', 'EN', 'engine'); b.S.update(s => { s.ui.legacy[LEARN].preferred.UFR.EN = 'route-abcdef123456'; });
  a.advance(); a.advance(); a.S.choose('corner', 'BQ', 'barbecue grill', { word: 'barbecue grill', data: 'data:image/webp;base64,YQ==' });
  a.S.update(s => { s.ui.legacy[LEARN].preferred.UFR.BP = 'route-111111111111'; });
  const result = a.P.importBackup(b.P.exportBackup());
  assert.equal(result.mode, 'merge'); assert.equal(a.S.getWord('corner', 'BQ'), 'barbecue grill'); assert.equal(a.S.getWord('corner', 'EN'), 'engine');
  assert.equal(a.S.get().pictures.corner.BQ.word, 'barbecue grill');
  assert.deepEqual(clone(a.S.get().ui.legacy[LEARN].preferred), { UFR: { BP: 'route-111111111111', EN: 'route-abcdef123456' }, UBL: { CD: 'route-123456789abc' } });
});
test('Older backups fill missing choices and never resurrect a cleared choice', () => {
  const h = host(); h.S.choose('corner', 'BQ', 'barbecue'); h.S.choose('corner', 'DI', 'dinosaur'); h.S.update(s => { delete s.vocab.corner.DI; });
  h.P.importBackup(JSON.stringify({ version: 2, vocab: { corner: { BQ: 'banquet', DI: 'dinosaur', EN: 'engine' }, edge: { AB: 'ab' } } }));
  assert.equal(h.S.getWord('corner', 'BQ'), 'barbecue'); assert.equal(h.S.getWord('corner', 'DI'), ''); assert.equal(h.S.getWord('corner', 'EN'), 'engine'); assert.equal(h.S.getWord('edge', 'AB'), 'ab');
  h.P.importBackup(JSON.stringify({ version: 1, choices: { CD: 'code' } }));
  assert.equal(h.S.getWord('corner', 'CD'), 'code'); assert.equal(h.S.getWord('edge', 'CD'), 'code');
});
test('Cross-frame writes update dashboard and portable backup, including twists', () => {
  const h = host(); let calls = 0; const stop = h.P.onChange(() => calls++);
  h.storage(TWIST, { version: 1, corner: 'A', side: 'R', speed: .5, step: 3 });
  assert.equal(h.S.get().ui.legacy[TWIST].step, 3); assert(calls > 0);
  const backup = JSON.parse(h.P.exportBackup()); assert.equal(backup.ui.legacy[TWIST].side, 'R');
  stop(); const previous = calls; h.S.choose('edge', 'BC', 'back'); assert.equal(calls, previous);
  const imported = host(); imported.P.importBackup(JSON.stringify(backup)); assert.equal(JSON.parse(imported.memory[TWIST]).step, 3);
});
test('A stale queued storage event cannot overwrite a newer local mirror', () => {
  const h = host(); h.S.update(s => { s.ui.legacy = { [TWIST]: { step: 7 } }; });
  h.window.dispatchEvent({ type: 'storage', key: TWIST, newValue: JSON.stringify({ step: 2 }) });
  assert.equal(h.S.get().ui.legacy[TWIST].step, 7);
});
test('Storage failures keep live progress exportable and report unsaved state', () => {
  const h = host({}, { writeFail: true }); h.S.choose('corner', 'AB', 'airbag');
  assert.equal(h.P.stats().saved, false); assert.match(h.P.stats().message, /backup/i);
  assert.equal(JSON.parse(h.P.exportBackup()).vocab.corner.AB, 'airbag');
});
test('A failed disk write cannot replace a newer in-memory lesson during export', () => {
  const options = {}, h = host({}, options);
  h.S.update(s => { s.ui.legacy = { [TWIST]: { step: 2 } }; });
  options.writeFail = true; h.S.update(s => { s.ui.legacy[TWIST] = { step: 7 }; });
  assert.equal(JSON.parse(h.memory[TWIST]).step, 2);
  assert.equal(JSON.parse(h.P.exportBackup()).ui.legacy[TWIST].step, 7);
});
test('Dashboard review count includes all unreviewed saved pairs and due reviews', () => {
  const h = host(); h.S.choose('corner', 'AB', 'airbag'); h.S.choose('corner', 'BQ', 'barbecue'); h.S.choose('edge', 'AB', 'ab');
  assert.equal(h.P.stats().dueReviews, 3);
  h.S.setReview('corner', 'AB', 'easy'); assert.equal(h.P.stats().dueReviews, 2);
  h.S.update(s => { s.reviews['corner:AB'].due = 0; }); assert.equal(h.P.stats().dueReviews, 3);
  h.S.update(s => { delete s.vocab.edge.AB; }); assert.equal(h.P.stats().dueReviews, 2);
});
test('Actual repository snapshot imports explicitly with its five lesson records', () => {
  const h = host(); assert.equal(h.P.stats().cornerChoices, 0);
  const text = fs.readFileSync(__dirname + '/../progress/latest.json', 'utf8');
  const preview = h.P.previewBackup(text); assert.equal(preview.cornerChoices, 32); assert.equal(preview.edgeChoices, 0); assert.equal(preview.lessonRecords, 5);
  assert.equal(h.P.stats().cornerChoices, 0); h.P.importBackup(text);
  assert.equal(h.P.stats().cornerChoices, 32); assert.equal(h.P.stats().lessonRecords, 5);
});
test('Cube appearance survives backup, restart and merge without changing lesson progress', () => {
  const h = host(); h.S.choose('corner', 'UA', 'United Airlines');
  h.storage(APPEARANCE, { version: 1, style: 'stickerless' });
  assert.equal(h.P.stats().lessonRecords, 0, 'A material preference is not a lesson record');
  const exported = h.P.exportBackup(), snapshot = JSON.parse(exported);
  assert.equal(snapshot.ui.legacy[APPEARANCE].style, 'stickerless');
  const restored = host(); restored.P.importBackup(exported);
  assert.equal(JSON.parse(restored.memory[APPEARANCE]).style, 'stickerless');
  assert.equal(restored.S.getWord('corner', 'UA'), 'United Airlines');
  const restarted = host(restored.memory);
  assert.equal(restarted.S.get().ui.legacy[APPEARANCE].style, 'stickerless');
  restarted.advance(); restarted.storage(APPEARANCE, { version: 1, style: 'pastel' });
  restarted.P.importBackup(exported);
  assert.equal(restarted.S.get().ui.legacy[APPEARANCE].style, 'pastel', 'Older imports keep the newer appearance');
  assert.equal(restarted.P.stats().lessonRecords, 0);
});
test('Unknown or malformed appearance preferences are rejected before backup mutation', () => {
  const h = host(); const valid = JSON.parse(h.P.exportBackup()), before = JSON.stringify(h.memory);
  for (const style of ['classic', 'stickerless', 'white', 'pastel']) {
    const input = { ...valid, ui: { legacy: { [APPEARANCE]: { version: 1, style } } } };
    assert.equal(h.P.previewBackup(JSON.stringify(input)).lessonRecords, 0);
  }
  for (const appearance of [null, { version: 1, style: 'mirror' }, { version: 2, style: 'classic' }, { style: 'white' }, { version: 1, style: 'pastel', unrelated: 'data' }]) {
    const input = JSON.stringify({ ...valid, ui: { legacy: { [APPEARANCE]: appearance } } });
    assert.throws(() => h.P.previewBackup(input), /appearance/i);
    assert.throws(() => h.P.importBackup(input), /appearance/i);
  }
  assert.equal(JSON.stringify(h.memory), before);
});
console.log(`All ${count} desktop progress tests passed.`);
