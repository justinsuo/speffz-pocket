'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(__dirname + '/../state.js', 'utf8');
const seeds = { corner: { DI: 'dinosaur', UK: 'United Kingdom' }, edge: {} };
function host(existing = {}, options = {}) {
  const memory = { ...existing }, events = [], handlers = {};
  const window = {
    CUBE_DATA: { seeds, requestedChoices: options.requestedChoices || [], photos: { dinosaur: { src: 'dinosaur.webp', columns: 1, rows: 1, index: 0 } } },
    localStorage: {
      getItem(k) { if (options.readFail) throw Error('denied'); return memory[k] ?? null; },
      setItem(k, v) { if (options.writeFail) throw Error('full'); memory[k] = v; }
    },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    dispatchEvent(e) { events.push(e); }, addEventListener(name, fn) { handlers[name] = fn; }, console
  };
  vm.runInNewContext(source, { window, Date: options.Date || Date }, { filename: 'state.js' });
  return { store: window.CubeStore, memory, events, handlers };
}
const plain = x => JSON.parse(JSON.stringify(x));
const legacy = { format: 'cube-memo-choices', version: 2, alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWX', vocab: { edge: { AA: 'ah-ah' }, corner: { UK: 'ukulele', BQ: 'barbecue' } }, pictures: { edge: {}, corner: {} } };
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS', name); }
test('Seeds fill missing choices without overwriting saved personal words; reload preserves choices', () => {
  const h = host({ 'm2-guide-memo-v2': JSON.stringify(legacy) });
  assert.equal(h.store.getWord('corner', 'UK'), 'ukulele');
  assert.equal(h.store.getWord('corner', 'DI'), 'dinosaur');
  assert.equal(h.store.getWord('edge', 'AA'), 'ah-ah');
  h.store.choose('corner', 'AB', 'airbag');
  assert.equal(host(h.memory).store.getWord('corner', 'AB'), 'airbag');
  const snapshot = h.store.get(); snapshot.vocab.corner.AB = 'external mutation';
  assert.equal(h.store.getWord('corner', 'AB'), 'airbag');
});
test('v1 shared choices migrate into both banks; A and double-letter pairs remain available', () => {
  const h = host();
  h.store.importObject({ version: 1, choices: { AA: 'aardvark', AX: 'axe', XX: 'x-ray xylophone' } });
  for (const type of ['edge', 'corner']) assert.equal(h.store.getWord(type, 'AA'), 'aardvark');
  h.store.choose('edge', 'AX', 'ax');
  assert.equal(h.store.getWord('corner', 'AX'), 'axe');
});
test('All-or-nothing validation preserves existing choices on malformed import', () => {
  const h = host(), before = JSON.stringify(h.store.get());
  for (const bad of [
    { ...legacy, vocab: { edge: {}, corner: { AZ: 'bad' } } },
    { ...legacy, pictures: { edge: {}, corner: { BQ: { word: 'wrong', data: 'data:image/png;base64,YQ==' } } } },
    { ...legacy, pictures: { edge: {}, corner: { BQ: { word: 'barbecue', data: 'data:image/svg+xml;base64,YQ==' } } } },
    { ...legacy, ui: JSON.parse('{"__proto__":{"polluted":true}}') },
    { version: 3, vocab: { edge: {}, corner: {} }, reviews: { 'corner:AB': { due: -1, interval: 1, reps: 0, lapses: 0 } } }
  ]) { assert.throws(() => h.store.importObject(bad)); assert.equal(JSON.stringify(h.store.get()), before); }
});
test('Uploads stay with their exact word; duplicate corner images rejected without loss', () => {
  const h = host();
  h.store.choose('corner', 'AB', 'airbag', { word: 'airbag', data: 'data:image/png;base64,YQ==' });
  assert.equal(h.store.image('airbag', 'AB', 'corner').data, 'data:image/png;base64,YQ==');
  assert.throws(() => h.store.choose('corner', 'DX', 'dinosaur'), /DI/);
  h.store.choose('edge', 'DX', 'dinosaur');
  assert.equal(h.store.image('dinosaur', 'DI').src, 'dinosaur.webp');
  h.store.choose('corner', 'AB', 'acrobat');
  assert.equal(h.store.image('acrobat', 'AB'), null);
  assert.equal(h.store.get().pictures.corner.AB, undefined);
});
test('Ratings persist; changing a chosen word clears its old review schedule', () => {
  const h = host(); h.store.choose('corner', 'AB', 'airbag');
  const again = h.store.setReview('corner', 'AB', 'again');
  assert(again.due - Date.now() > 59000 && again.due - Date.now() <= 60000);
  assert.equal(again.lapses, 1);
  assert.equal(h.store.setReview('corner', 'AB', 'good').interval, 1);
  assert.equal(h.store.setReview('corner', 'AB', 'good').interval, 2);
  assert.equal(h.store.setReview('corner', 'AB', 'easy').interval, 5);
  assert.equal(host(h.memory).store.get().reviews['corner:AB'].reps, 4);
  h.store.choose('corner', 'AB', 'acrobat');
  assert.equal(h.store.get().reviews['corner:AB'], undefined);
});
test('Storage failures retain live progress and expose an honest backup warning', () => {
  const h = host({}, { writeFail: true });
  h.store.choose('corner', 'AB', 'airbag');
  assert.equal(h.store.status().saved, false);
  assert.match(h.store.status().message, /Export a backup/);
  assert.equal(h.store.getWord('corner', 'AB'), 'airbag');
  assert.equal(h.store.exportObject().vocab.corner.AB, 'airbag');
});
test('Metadata stamps only changed records and external snapshots merge independently', () => {
  const a = host(); a.store.choose('corner', 'AB', 'airbag'); const base = a.store.exportObject();
  const b = host({ 'cube-pocket-v3': JSON.stringify(base) });
  const oldAB = a.store.get().stamps.choices['corner:AB'];
  a.store.choose('corner', 'BC', 'beach'); b.store.choose('edge', 'CD', 'code');
  assert.equal(a.store.get().stamps.choices['corner:AB'], oldAB);
  const sa = a.store.exportObject(), sb = b.store.exportObject();
  assert.equal(a.store.mergeRemote(sb), true); assert.equal(b.store.mergeRemote(sa), true);
  assert.deepEqual(plain(a.store.get().vocab), plain(b.store.get().vocab));
  assert.equal(a.store.mergeRemote(b.store.exportObject()), false);
});
test('Tombstones survive reload and merge; concurrent ties converge deterministically', () => {
  const a = host(); a.store.choose('corner', 'AB', 'airbag');
  const old = a.store.exportObject();
  a.store.update(s => { delete s.vocab.corner.AB; });
  const b = host({ 'cube-pocket-v3': JSON.stringify(old) });
  b.store.mergeRemote(a.store.exportObject());
  assert.equal(b.store.getWord('corner', 'AB'), '');
  b.store.mergeRemote(old); assert.equal(b.store.getWord('corner', 'AB'), '');
  a.store.update(s => { delete s.vocab.corner.DI; });
  assert.equal(host(a.memory).store.getWord('corner', 'DI'), '');
  const x = host(), y = host();
  const sx = x.store.exportObject(), sy = y.store.exportObject();
  sx.vocab.corner.AB = 'airbag'; sy.vocab.corner.AB = 'acrobat';
  sx.stamps.choices['corner:AB'] = sy.stamps.choices['corner:AB'] = 100;
  sx.updatedAt = sy.updatedAt = 100;
  x.store.mergeRemote(sx); y.store.mergeRemote(sy);
  x.store.mergeRemote(sy); y.store.mergeRemote(sx);
  assert.equal(x.store.getWord('corner', 'AB'), y.store.getWord('corner', 'AB'));
});
test('Old review schedules cannot attach to a newly chosen word after a merge', () => {
  const a = host(); a.store.choose('corner', 'AB', 'airbag'); a.store.setReview('corner', 'AB', 'easy');
  const old = a.store.exportObject(); a.store.choose('corner', 'AB', 'acrobat');
  const b = host({ 'cube-pocket-v3': JSON.stringify(old) });
  b.store.mergeRemote(a.store.exportObject());
  assert.equal(b.store.getWord('corner', 'AB'), 'acrobat');
  assert.equal(b.store.get().reviews['corner:AB'], undefined);
});
test('onChange, DOM state events, cross-tab storage and full backup round trip work', () => {
  const a = host(); let calls = 0; a.store.onChange(() => calls++);
  a.store.choose('edge', 'AB', 'ab'); assert.equal(calls, 1); assert.equal(a.events.at(-1).type, 'cube:state');
  const b = host(); b.handlers.storage({ key: 'cube-pocket-v3', newValue: JSON.stringify(a.store.exportObject()) });
  assert.equal(b.store.getWord('edge', 'AB'), 'ab');
  b.store.importObject(a.store.exportObject()); assert.equal(b.store.getWord('edge', 'AB'), 'ab');
});
test('Different lesson pages merge independently while preserving the public ui.legacy shape', () => {
  const a = host(), b = host();
  a.store.update(s => { s.ui.legacy = { 'three-style-corner-learning-v1': { buffer: 'UFR', progress: { UFR: { BP: 'fluent' } } } }; });
  b.store.update(s => { s.ui.legacy = { 'speffz-commutator-workshop-v1': { example: 'AH', stage: 2 } }; });
  const sa = a.store.exportObject(), sb = b.store.exportObject();
  a.store.mergeRemote(sb); b.store.mergeRemote(sa);
  assert.deepEqual(plain(a.store.get().ui.legacy), plain(b.store.get().ui.legacy));
  assert.equal(a.store.get().ui.legacy['three-style-corner-learning-v1'].progress.UFR.BP, 'fluent');
  assert.equal(a.store.get().ui.legacy['speffz-commutator-workshop-v1'].example, 'AH');
  assert(a.store.get().stamps.ui['legacy:three-style-corner-learning-v1']);
  assert.equal(a.store.get().stamps.ui.legacy, undefined);
});
test('Backup import preserves other guides and replaces the matching lesson with the imported snapshot', () => {
  const phone = host(), desktop = host();
  const key = 'three-style-discovery-lessons-v1';
  const unrelated = { buffer: 'UFR', progress: { UFR: { AH: 'fluent' } } };
  phone.store.update(s => { s.ui.legacy = {
    'three-style-corner-learning-v1': unrelated,
    [key]: { pair: 'DG', stage: 'geometry', completed: ['PH'], oldField: true }
  }; });
  const incoming = { pair: 'BP', stage: 'close', step: 1, traceIndex: 0, speed: .5,
    answers: { 'BP/interchange': 'U', 'BP/open': "R'" }, completed: ['DG'] };
  desktop.store.update(s => { s.ui.legacy = { [key]: incoming }; });
  phone.store.importObject(plain(desktop.store.exportObject()));
  assert.deepEqual(plain(phone.store.get().ui.legacy), {
    'three-style-corner-learning-v1': unrelated, [key]: incoming
  });
  const reloaded = host(phone.memory);
  assert.deepEqual(plain(reloaded.store.get().ui.legacy), plain(phone.store.get().ui.legacy));
  const fresh = host();
  fresh.store.importObject(plain(phone.store.exportObject()));
  assert.deepEqual(plain(fresh.store.get().ui.legacy), plain(phone.store.get().ui.legacy));
});
const dvRequest = { id: 'dv-dva-2026-12-09', pair: 'DV', word: 'D.Va' };
const dvReceipt = 'requested-choice:' + dvRequest.id;
test('Requested D.Va migration changes only DV and stamps the choice and receipt together', () => {
  const before = host();
  before.store.choose('corner', 'DV', 'diver', { word: 'diver', data: 'data:image/png;base64,YQ==' });
  before.store.setReview('corner', 'DV', 'easy');
  before.store.choose('corner', 'AB', 'airbag', { word: 'airbag', data: 'data:image/png;base64,Yg==' });
  before.store.setReview('corner', 'AB', 'good');
  before.store.update(s => { s.ui.appliedRequests = ['unrelated-request']; s.ui.legacy = { lesson: { pair: 'AB', step: 3 } }; });
  const old = plain(before.store.get());
  const h = host(before.memory, { requestedChoices: [dvRequest] }), next = plain(h.store.get());
  assert.equal(next.vocab.corner.DV, 'D.Va');
  assert.equal(next.pictures.corner.DV, undefined);
  assert.equal(next.reviews['corner:DV'], undefined);
  assert.equal(next.ui[dvReceipt], true);
  assert.equal(next.stamps.ui[dvReceipt], next.stamps.choices['corner:DV']);
  assert.equal(next.tombstones.reviews['corner:DV'], next.stamps.choices['corner:DV']);
  assert.deepEqual(next.pictures.corner.AB, old.pictures.corner.AB);
  assert.deepEqual(next.reviews['corner:AB'], old.reviews['corner:AB']);
  assert.equal(next.stamps.choices['corner:AB'], old.stamps.choices['corner:AB']);
  assert.deepEqual(next.ui.appliedRequests, old.ui.appliedRequests);
  assert.deepEqual(next.ui.legacy, old.ui.legacy);
  assert.equal(h.events.length, 1, 'one atomic change notification');
});
test('Matching D.Va upload and reviews survive migration; later rechoices survive reload, backup and merge', () => {
  const before = host();
  before.store.choose('corner', 'DV', 'D.Va', { word: 'D.Va', data: 'data:image/png;base64,YQ==' });
  before.store.setReview('corner', 'DV', 'easy');
  const old = plain(before.store.get());
  const h = host(before.memory, { requestedChoices: [dvRequest] });
  assert.deepEqual(plain(h.store.get().pictures), old.pictures);
  assert.deepEqual(plain(h.store.get().reviews), old.reviews);
  assert.equal(h.store.get().stamps.choices['corner:DV'], old.stamps.choices['corner:DV']);
  h.store.choose('corner', 'DV', 'my diving helmet', { word: 'my diving helmet', data: 'data:image/png;base64,Yg==' });
  h.store.setReview('corner', 'DV', 'good');
  const reloaded = host(h.memory, { requestedChoices: [dvRequest] });
  assert.equal(reloaded.store.getWord('corner', 'DV'), 'my diving helmet');
  assert.equal(reloaded.store.image('my diving helmet', 'DV').data, 'data:image/png;base64,Yg==');
  assert.equal(reloaded.store.get().reviews['corner:DV'].reps, 1);
  for (const method of ['importObject', 'mergeRemote']) {
    const other = host(); other.store[method](h.store.exportObject());
    const restored = host(other.memory, { requestedChoices: [dvRequest] });
    assert.equal(restored.store.getWord('corner', 'DV'), 'my diving helmet');
    assert.equal(restored.store.get().ui[dvReceipt], true);
    assert(restored.store.get().stamps.ui[dvReceipt] > 0);
  }
});
test('Requested migration never overwrites corrupt storage or marks invalid/conflicting requests applied', () => {
  for (const options of [{}, { readFail: true }]) {
    const raw = '{broken';
    const h = host({ 'cube-pocket-v3': raw }, { ...options, requestedChoices: [dvRequest] });
    assert.equal(h.memory['cube-pocket-v3'], raw);
    assert.equal(h.store.get().ui[dvReceipt], undefined);
    assert.equal(h.store.status().saved, false);
  }
  const before = host(); before.store.choose('corner', 'AB', 'D.Va');
  const h = host(before.memory, { requestedChoices: [null, { ...dvRequest, pair: 'ZZ' }, { ...dvRequest, word: '' }, dvRequest] });
  assert.equal(h.store.getWord('corner', 'AB'), 'D.Va');
  assert.equal(h.store.getWord('corner', 'DV'), '');
  assert.equal(h.store.get().ui[dvReceipt], undefined);
});
console.log(`All ${count} state tests passed.`);
