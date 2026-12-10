/* Cube Studio: one local progress bank for the desktop shell and its lessons.
 * No network requests. Backups use the existing portable CubeStore v3 format.
 */
(function (global) {
  'use strict';
  const S = global.CubeStore;
  if (!S) throw Error('Load state.js before desktop-progress.js.');
  const MEMO = 'm2-guide-memo-v2', MEMO_UI = 'm2-guide-memo-ui-v2';
  const keys = Object.freeze([
    'three-style-cube-appearance-v1', 'three-style-corner-learning-v1', 'speffz-commutator-workshop-v1',
    'three-style-visual-atlas-v1', 'three-style-worked-examples-v1','three-style-fingertricks-v1',
    'three-style-finish-lab-v1', 'three-style-twist-helper-v1',
    'three-style-discovery-lessons-v1', 'cube-course-v1', 'cube-challenges-v1'
  ]);
  const listeners = new Set(), copy = value => JSON.parse(JSON.stringify(value));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  let mirroring = false, capturing = false, warning = '';
  function read(key) {
    try { const value = global.localStorage.getItem(key); return value ? JSON.parse(value) : null; }
    catch (_) { return null; }
  }
  function writeIfChanged(key, value) {
    const text = JSON.stringify(value);
    if (global.localStorage.getItem(key) !== text) global.localStorage.setItem(key, text);
  }
  function hydrate() {
    if (mirroring || capturing) return;
    mirroring = true;
    try {
      const state = S.get(), previous = read(MEMO) || {};
      writeIfChanged(MEMO, { version: 2, vocab: state.vocab, pictures: state.pictures,
        ui: { ...(previous.ui || {}), ...(state.ui.legacy?.[MEMO_UI] || {}) } });
      for (const key of keys) if (state.ui.legacy?.[key] !== undefined) writeIfChanged(key, state.ui.legacy[key]);
      warning = '';
    } catch (_) { warning = 'Some lesson settings could not be saved. Export a backup before closing the app.'; }
    finally { mirroring = false; }
  }
  function capture(onlyKey, missingOnly = false) {
    if (mirroring || capturing) return;
    capturing = true;
    try {
      const current = S.get(), updates = {}, unsaved = S.status().saved === false;
      for (const key of onlyKey ? [onlyKey] : keys) {
        if (!keys.includes(key) || unsaved && !onlyKey && current.ui.legacy?.[key] !== undefined) continue;
        const value = read(key);
        if (value !== null && (!missingOnly || current.ui.legacy?.[key] === undefined) && !same(value, current.ui.legacy?.[key])) updates[key] = value;
      }
      const memoUI = read(MEMO)?.ui;
      if (!(unsaved && !onlyKey && current.ui.legacy?.[MEMO_UI] !== undefined) && object(memoUI) && Object.keys(memoUI).length && (!missingOnly || current.ui.legacy?.[MEMO_UI] === undefined) && !same(memoUI, current.ui.legacy?.[MEMO_UI])) updates[MEMO_UI] = memoUI;
      if (Object.keys(updates).length) S.update(state => { state.ui.legacy = { ...state.ui.legacy, ...updates }; });
    } catch (error) { warning = 'Some lesson settings were not included: ' + error.message; }
    finally { capturing = false; }
  }
  function describe(state) {
    const legacy = state.ui?.legacy || {}, learning = legacy['three-style-corner-learning-v1'] || {};
    const progress = Object.values(learning.progress || {}).flatMap(value => Object.values(value || {}));
    const reviews = Object.values(state.reviews || {}), cornerChoices = Object.keys(state.vocab?.corner || {}).length;
    const edgeChoices = Object.keys(state.vocab?.edge || {}).length;
    const lessonRecords = Object.keys(legacy).filter(key => key !== MEMO_UI && key !== 'three-style-cube-appearance-v1').length;
    const dueReviews = ['corner', 'edge'].reduce((count, type) => count + Object.entries(state.vocab?.[type] || {}).filter(([pair, word]) => {
      const review = state.reviews?.[type + ':' + pair];
      return !review || review.word && review.word !== word || review.due <= Date.now();
    }).length, 0);
    return { cornerChoices, edgeChoices, customPictures: Object.values(state.pictures || {}).reduce((count, bank) => count + Object.keys(bank || {}).length, 0),
      reviewedPairs: reviews.length, dueReviews,
      learningCases: progress.filter(status => status === 'learning').length, fluentCases: progress.filter(status => status === 'fluent').length,
      preferredRoutes: Object.values(learning.preferred || {}).reduce((count, bank) => count + Object.keys(bank || {}).length, 0),
      courseCompleted: Object.keys(legacy['cube-course-v1']?.solved || {}).length,
      challengeSolved: Object.keys(legacy['cube-challenges-v1']?.solved || {}).length,
      lessonRecords, updatedAt: state.updatedAt || 0, hasProgress: !!(cornerChoices + edgeChoices + reviews.length + lessonRecords) };
  }
  function stats() { return { ...describe(S.get()), ...S.status(), ...(warning ? { message: warning } : {}) }; }
  function emit() { const current = stats(); for (const fn of listeners) { try { fn(current); } catch (error) { global.console?.warn?.(error); } } }
  function parse(text) {
    if (typeof text !== 'string' || text.length > 65 * 1024 * 1024) throw Error('Choose a cube backup smaller than 65 MB.');
    let input; try { input = JSON.parse(text); } catch (_) { throw Error('This file is not valid JSON. Choose an exported cube backup.'); }
    if (typeof S.validate !== 'function') throw Error('The progress validator is unavailable. Reload Cube Studio.');
    return { input, normalized: S.validate(input) };
  }
  function previewBackup(text) {
    const { input, normalized } = parse(text);
    return { ...describe(normalized), version: input.version, exportedAt: typeof input.exportedAt === 'string' ? input.exportedAt : null,
      strategy: input.version === 3 ? 'Keep newer choices and combine lesson records.' : 'Fill empty choices; keep your current choices when both contain the same pair.' };
  }
  // Preserve independent entries such as preferred UFR/UBL algorithms when two
  // snapshots contain different pairs. Conflicts take the more recent record.
  function combine(older, newer) {
    if (!object(older) || !object(newer)) return copy(newer);
    const result = copy(older);
    for (const [key, value] of Object.entries(newer)) result[key] = object(value) && object(result[key]) ? combine(result[key], value) : copy(value);
    return result;
  }
  function importBackup(text) {
    const { input, normalized } = parse(text); // Validate every field before mutation.
    capture();
    const before = S.get(), incoming = { ...normalized, format: 'speffz-pocket', alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWX' };
    if (input.version < 3) {
      // Older exports have no record timestamps. They must not overwrite edits
      // made here or resurrect choices the user deliberately cleared.
      for (const type of ['corner', 'edge']) for (const pair of Object.keys(incoming.vocab[type])) {
        if (own(before.vocab[type], pair) || own(before.tombstones.choices, type + ':' + pair)) {
          delete incoming.vocab[type][pair]; delete incoming.pictures[type][pair];
        }
      }
      for (const key of Object.keys(incoming.ui)) if (key !== 'legacy' && own(before.ui, key)) delete incoming.ui[key];
    }
    for (const [key, value] of Object.entries(incoming.ui.legacy || {})) {
      if (!keys.includes(key) && key !== MEMO_UI || before.ui.legacy?.[key] === undefined) continue;
      const stampKey = 'legacy:' + key, localStamp = before.stamps.ui[stampKey] ?? before.updatedAt;
      const incomingStamp = incoming.stamps.ui[stampKey] ?? incoming.updatedAt;
      const local = before.ui.legacy[key];
      const combined = input.version === 3 && incomingStamp > localStamp ? combine(local, value) : combine(value, local);
      if (!same(combined, value)) {
        incoming.ui.legacy[key] = combined;
        const stamp = Math.max(Date.now(), before.updatedAt + 1, incoming.updatedAt + 1);
        incoming.stamps.ui[stampKey] = stamp; incoming.updatedAt = Math.max(incoming.updatedAt, stamp);
        delete incoming.tombstones.ui[stampKey];
      }
    }
    const changed = S.mergeRemote(incoming);
    hydrate(); emit();
    global.dispatchEvent?.(new global.CustomEvent('cube:synced', { detail: { source: 'desktop-import' } }));
    return { stats: stats(), incoming: describe(normalized), mode: 'merge', changed };
  }
  function exportBackup() {
    capture();
    return JSON.stringify({ ...S.exportObject(), exportedAt: new Date().toISOString() }, null, 2);
  }
  S.onChange(() => { hydrate(); emit(); });
  global.addEventListener?.('storage', event => {
    if (mirroring) return;
    // Ignore queued writes that have already been superseded in another frame.
    if (event.newValue !== null && event.newValue !== undefined) {
      try { if (global.localStorage.getItem(event.key) !== event.newValue) return; } catch (_) { return; }
    }
    if (keys.includes(event.key) || event.key === MEMO) capture(event.key);
    if (event.key === S.key) hydrate();
    emit();
  });
  global.addEventListener?.('focus', () => { capture(); emit(); });
  capture(null, true); hydrate();
  global.DesktopProgress = Object.freeze({ stats, describe, capture, hydrate, exportBackup, importBackup, previewBackup, legacyKeys: keys,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); } });
})(window);
