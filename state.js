/* Persistent memo choices and spaced practice. No account or network calls. */
(function (global) {
  'use strict';
  const KEY = 'cube-pocket-v3';
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWX';
  const DAY = 86400000;
  const MAX_DATE = 253402300799999;
  const data = global.CUBE_DATA || { seeds: { edge: {}, corner: {} }, photos: {} };
  const types = ['edge', 'corner'];
  const listeners = new Set();
  const clone = value => JSON.parse(JSON.stringify(value));
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const pairOK = pair => typeof pair === 'string' && /^[A-X]{2}$/.test(pair);
  const normalize = word => String(word).trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const safeKey = key => key !== 'prototype' && !Object.prototype.hasOwnProperty.call(Object.prototype, key);
  let saved = true;
  let message = 'Saved on this device. Export a backup before changing browsers.';
  function empty() {
    return { version: 3, vocab: { edge: {}, corner: {} }, pictures: { edge: {}, corner: {} }, reviews: {}, ui: {}, updatedAt: 0,
      stamps: { choices: {}, reviews: {}, ui: {} }, tombstones: { choices: {}, reviews: {}, ui: {} } };
  }
  function assertObject(value, name) { if (!object(value)) throw Error(name + ' must be an object.'); }
  function validWord(word) {
    if (typeof word !== 'string' || !word.trim() || word.trim().length > 100 || /[\u0000-\u001f]/.test(word)) throw Error('Memo words must contain 1–100 characters.');
    return word.trim();
  }
  function words(input) {
    assertObject(input, 'Choices'); const out = {};
    for (const [pair, word] of Object.entries(input)) {
      if (!pairOK(pair)) throw Error('Each choice must have an uppercase A–X letter pair.');
      out[pair] = validWord(word);
    }
    return out;
  }
  function photos(input, vocab) {
    if (input === undefined) return {};
    assertObject(input, 'Pictures'); const out = {};
    for (const [pair, pic] of Object.entries(input)) {
      if (!pairOK(pair) || !object(pic) || pic.word !== vocab[pair] || typeof pic.data !== 'string' || pic.data.length > 700000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(pic.data)) throw Error('A picture is invalid, too large, or does not match its saved word.');
      out[pair] = { word: pic.word, data: pic.data };
    }
    return out;
  }
  function finite(value, min, max, name) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw Error('Invalid ' + name + '.');
    return value;
  }
  function validReview(value) {
    assertObject(value, 'Review');
    const out = { due: finite(value.due, 0, MAX_DATE, 'review due date'), interval: finite(value.interval, 0, 3650, 'review interval'), reps: finite(value.reps, 0, 1000000, 'review count'), lapses: finite(value.lapses, 0, 1000000, 'lapse count') };
    if (!Number.isInteger(out.reps) || !Number.isInteger(out.lapses)) throw Error('Review counts must be whole numbers.');
    if (value.word !== undefined) out.word = validWord(value.word);
    return out;
  }
  function validUI(input) {
    if (input === undefined) return {};
    assertObject(input, 'Preferences');
    if (input.legacy !== undefined) assertObject(input.legacy, 'Legacy lesson progress');
    if (Object.keys(input).some(k => k.startsWith('legacy:'))) throw Error('Reserved preference key.');
    const appearance = input.legacy?.['three-style-cube-appearance-v1'];
    if (appearance !== undefined) {
      assertObject(appearance, 'Cube appearance');
      if (appearance.version !== 1 || !['classic', 'stickerless', 'white', 'pastel'].includes(appearance.style) || Object.keys(appearance).some(key => !['version', 'style'].includes(key))) throw Error('Invalid cube appearance preference.');
    }
    function check(v, depth) {
      if (depth > 8) throw Error('Preferences are too deeply nested.');
      if (v === null || typeof v === 'boolean' || typeof v === 'string') return;
      if (typeof v === 'number' && Number.isFinite(v)) return;
      if (Array.isArray(v)) { v.forEach(x => check(x, depth + 1)); return; }
      if (object(v)) { for (const [k, x] of Object.entries(v)) { if (!safeKey(k)) throw Error('Invalid preference key.'); check(x, depth + 1); } return; }
      throw Error('Preferences must contain JSON values.');
    }
    check(input, 0);
    if (JSON.stringify(input).length > 65536) throw Error('Preferences are too large.');
    return clone(input);
  }
  function decode(input) {
    assertObject(input, 'Backup');
    if (input.alphabet !== undefined && input.alphabet !== ALPHABET) throw Error('This backup does not use the A–X alphabet.');
    if (input.format !== undefined && !['cube-memo-choices', 'speffz-pocket', 'cube-pocket'].includes(input.format)) throw Error('Choose a cube memo backup.');
    const out = empty();
    if (input.version === 1) {
      const shared = words(input.choices); out.vocab = { edge: { ...shared }, corner: { ...shared } };
    } else if (input.version === 2 || input.version === 3) {
      assertObject(input.vocab, 'Vocabulary');
      for (const type of types) {
        out.vocab[type] = words(input.vocab[type]);
        out.pictures[type] = photos(input.pictures?.[type], out.vocab[type]);
      }
    } else throw Error('Unknown backup version. Use an export from your cube guide or Cube Pocket.');
    if (Object.values(out.pictures).flatMap(Object.values).reduce((n, pic) => n + pic.data.length, 0) > 60000000) throw Error('Picture collection exceeds 60 MB.');
    out.ui = validUI(input.ui);
    if (input.version === 3) {
      if (input.updatedAt !== undefined) out.updatedAt = finite(input.updatedAt, 0, MAX_DATE, 'updated time');
      if (input.reviews !== undefined) {
        assertObject(input.reviews, 'Reviews');
        for (const [key, value] of Object.entries(input.reviews)) {
          if (!/^(corner|edge):[A-X]{2}$/.test(key)) throw Error('Invalid review pair.');
          out.reviews[key] = validReview(value);
        }
      }
      for (const field of ['stamps', 'tombstones']) {
        if (input[field] === undefined) continue;
        assertObject(input[field], field);
        for (const bucket of ['choices', 'reviews', 'ui']) {
          if (input[field][bucket] === undefined) continue;
          assertObject(input[field][bucket], bucket);
          for (const [key, value] of Object.entries(input[field][bucket])) {
            if (bucket === 'ui' ? !safeKey(key) : !/^(corner|edge):[A-X]{2}$/.test(key)) throw Error('Invalid change-history key.');
            out[field][bucket][key] = finite(value, 0, MAX_DATE, 'change time');
          }
        }
      }
    }
    return out;
  }
  function records(s) {
    const choices = {};
    for (const type of types) for (const [pair, word] of Object.entries(s.vocab[type])) choices[type + ':' + pair] = { word, ...(s.pictures[type][pair] ? { picture: s.pictures[type][pair] } : {}) };
    const ui = { ...s.ui };
    delete ui.legacy;
    for (const [key, value] of Object.entries(s.ui.legacy || {})) ui['legacy:' + key] = value;
    return { choices, reviews: s.reviews, ui };
  }
  function assign(s, bucket, key, value) {
    if (bucket === 'choices') {
      const [type, pair] = key.split(':');
      delete s.vocab[type][pair]; delete s.pictures[type][pair];
      if (value !== undefined) { s.vocab[type][pair] = value.word; if (value.picture) s.pictures[type][pair] = clone(value.picture); }
    } else if (bucket === 'ui' && key.startsWith('legacy:')) {
      const legacyKey = key.slice(7);
      s.ui.legacy = { ...(s.ui.legacy || {}) };
      if (value === undefined) delete s.ui.legacy[legacyKey]; else s.ui.legacy[legacyKey] = clone(value);
    } else if (value === undefined) delete s[bucket][key];
    else s[bucket][key] = clone(value);
  }
  function ensureStamps(s) {
    // Older local snapshots used one timestamp for the whole guide collection.
    // Expand it once; future guide edits are stamped independently.
    const oldLegacy = s.stamps.ui.legacy;
    if (oldLegacy !== undefined) {
      for (const key of Object.keys(s.ui.legacy || {})) if (!own(s.stamps.ui, 'legacy:' + key)) s.stamps.ui['legacy:' + key] = oldLegacy;
      delete s.stamps.ui.legacy;
    }
    for (const [bucket, entries] of Object.entries(records(s))) for (const key of Object.keys(entries)) if (!own(s.stamps[bucket], key)) s.stamps[bucket][key] = s.updatedAt;
    return s;
  }
  let state = empty(), corrupt = false;
  try {
    const raw = global.localStorage.getItem(KEY);
    const legacy = raw ? null : global.localStorage.getItem('m2-guide-memo-v2') || global.localStorage.getItem('m2-guide-memo-v1');
    if (raw || legacy) state = ensureStamps(decode(JSON.parse(raw || legacy)));
  } catch (error) { saved = false; corrupt = true; message = 'Could not read saved progress: ' + error.message + ' Existing browser data was not overwritten.'; }
  for (const type of types) for (const [pair, word] of Object.entries(data.seeds?.[type] || {})) {
    const key = type + ':' + pair;
    if (pairOK(pair) && !own(state.vocab[type], pair) && !own(state.tombstones.choices, key)) { state.vocab[type][pair] = validWord(word); state.stamps.choices[key] = 0; }
  }
  function write() {
    try { global.localStorage.setItem(KEY, JSON.stringify(state)); saved = true; message = 'Saved on this device. Export a backup before changing browsers.'; }
    catch (_) { saved = false; message = 'Browser storage is unavailable or full. Export a backup now; this tab still holds your progress.'; }
  }
  function notify() {
    for (const fn of listeners) { try { fn(clone(state)); } catch (e) { global.console?.error?.(e); } }
    if (global.dispatchEvent && global.CustomEvent) global.dispatchEvent(new global.CustomEvent('cube:state', { detail: { updatedAt: state.updatedAt } }));
  }
  function commit(candidate) {
    const next = ensureStamps(decode(candidate));
    const before = records(state), after = records(next);
    let changed = false;
    const now = Math.max(Date.now(), state.updatedAt + 1);
    // Mutation callers cannot forge timestamps; only changed records receive a new stamp.
    next.stamps = clone(state.stamps); next.tombstones = clone(state.tombstones);
    for (const bucket of ['choices', 'reviews', 'ui']) for (const key of new Set([...Object.keys(before[bucket]), ...Object.keys(after[bucket])])) {
      if (equal(before[bucket][key], after[bucket][key])) continue;
      changed = true;
      if (after[bucket][key] === undefined) { delete next.stamps[bucket][key]; next.tombstones[bucket][key] = now; }
      else { next.stamps[bucket][key] = now; delete next.tombstones[bucket][key]; }
    }
    if (!changed) return false;
    next.updatedAt = now; state = next; write(); notify(); return true;
  }
  function update(mutator) {
    if (typeof mutator !== 'function') throw Error('Provide a function to update progress.');
    const next = clone(state); mutator(next); commit(next); return clone(state);
  }
  function choose(type, pair, word, picture) {
    if (!types.includes(type) || !pairOK(pair)) throw Error('Choose an edge or corner pair from A–X.');
    word = validWord(word);
    if (type === 'corner' && normalize(state.vocab.corner[pair] || '') !== normalize(word)) {
      const clash = Object.entries(state.vocab.corner).find(([p, w]) => p !== pair && normalize(w) === normalize(word));
      if (clash) throw Error('“' + word + '” is already your image for ' + clash[0] + '. Choose a different image for ' + pair + '.');
    }
    if (picture !== undefined && picture !== null) photos({ [pair]: picture }, { [pair]: word });
    return update(next => {
      const changed = next.vocab[type][pair] !== word;
      next.vocab[type][pair] = word;
      if (changed) { delete next.pictures[type][pair]; delete next.reviews[type + ':' + pair]; }
      if (picture) next.pictures[type][pair] = clone(picture);
    });
  }
  function importObject(input) {
    const incoming = decode(input); // Validate the complete backup before changing any live state.
    update(next => {
      for (const type of types) for (const [pair, word] of Object.entries(incoming.vocab[type])) {
        if (next.vocab[type][pair] !== word) { delete next.pictures[type][pair]; delete next.reviews[type + ':' + pair]; }
        next.vocab[type][pair] = word;
        if (incoming.pictures[type][pair]) next.pictures[type][pair] = incoming.pictures[type][pair];
      }
      Object.assign(next.reviews, incoming.reviews);
      const previousLessons = next.ui.legacy;
      Object.assign(next.ui, incoming.ui);
      if (incoming.ui.legacy) next.ui.legacy = { ...previousLessons, ...incoming.ui.legacy };
    });
    return { edge: Object.keys(incoming.vocab.edge).length, corner: Object.keys(incoming.vocab.corner).length, reviews: Object.keys(incoming.reviews).length };
  }
  function setReview(type, pair, rating) {
    if (!types.includes(type) || !pairOK(pair) || !['again', 'good', 'easy'].includes(rating)) throw Error('Invalid flashcard rating.');
    const key = type + ':' + pair, old = state.reviews[key] || { interval: 0, reps: 0, lapses: 0 };
    const interval = rating === 'again' ? 1 / 1440 : Math.min(3650, rating === 'good' ? Math.max(1, old.interval * 2) : Math.max(3, old.interval * 2.5));
    const review = { ...(state.vocab[type][pair] ? { word: state.vocab[type][pair] } : {}), due: Date.now() + interval * DAY, interval, reps: Math.min(1000000, old.reps + 1), lapses: Math.min(1000000, old.lapses + (rating === 'again' ? 1 : 0)) };
    update(next => { next.reviews[key] = review; }); return clone(review);
  }
  function mergeRemote(input) {
    if (input?.version !== 3) throw Error('Cloud progress must use version 3.');
    const remote = ensureStamps(decode(input)), next = clone(state), localRecords = records(state), remoteRecords = records(remote);
    for (const bucket of ['choices', 'reviews', 'ui']) {
      const keys = new Set([...Object.keys(localRecords[bucket]), ...Object.keys(remoteRecords[bucket]), ...Object.keys(state.tombstones[bucket]), ...Object.keys(remote.tombstones[bucket])]);
      for (const key of keys) {
        const lv = localRecords[bucket][key], rv = remoteRecords[bucket][key];
        const ls = Math.max(state.stamps[bucket][key] ?? -1, state.tombstones[bucket][key] ?? -1);
        const rs = Math.max(remote.stamps[bucket][key] ?? -1, remote.tombstones[bucket][key] ?? -1);
        const ld = (state.tombstones[bucket][key] ?? -1) >= (state.stamps[bucket][key] ?? -1);
        const rd = (remote.tombstones[bucket][key] ?? -1) >= (remote.stamps[bucket][key] ?? -1);
        // Ties converge: deletion wins, otherwise compare the JSON value deterministically.
        const take = rs > ls || rs === ls && (rd && !ld || rd === ld && JSON.stringify(rv ?? null) > JSON.stringify(lv ?? null));
        if (!take) continue;
        assign(next, bucket, key, rd ? undefined : rv);
        if (rd) { delete next.stamps[bucket][key]; next.tombstones[bucket][key] = rs; }
        else { next.stamps[bucket][key] = rs; delete next.tombstones[bucket][key]; }
      }
    }
    for (const [key, review] of Object.entries(next.reviews)) {
      const [type, pair] = key.split(':');
      if (review.word && next.vocab[type][pair] && review.word !== next.vocab[type][pair]) {
        const stamp = Math.max(next.stamps.choices[key] || 0, next.stamps.reviews[key] || 0);
        delete next.reviews[key]; delete next.stamps.reviews[key]; next.tombstones.reviews[key] = stamp;
      }
    }
    next.updatedAt = Math.max(state.updatedAt, remote.updatedAt);
    if (equal(next, state)) return false;
    state = decode(next); write(); notify(); return true;
  }
  const api = {
    key: KEY, get: () => clone(state), update, choose, importObject, setReview, mergeRemote, normalize,
    exportObject: () => ({ format: 'speffz-pocket', alphabet: ALPHABET, ...clone(state) }),
    validate: input => clone(decode(input)),
    status: () => ({ saved, message }),
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    getWord: (type, pair) => state.vocab[type]?.[pair] || '',
    image(word, pair, type = 'corner') {
      const pic = state.pictures[type]?.[pair];
      if (pic && pic.word === word) return { data: pic.data };
      const photo = data.photos?.[normalize(word)]; return photo ? { ...photo } : null;
    }
  };
  global.CubeStore = Object.freeze(api);
  // A requested choice is a one-time edit, separate from defaults. Stamp its
  // receipt independently so backups and cross-tab merges preserve later picks.
  if (!corrupt && Array.isArray(data.requestedChoices)) for (const item of data.requestedChoices) {
    if (!object(item) || typeof item.id !== 'string' || !/^[A-Za-z0-9._:-]{1,160}$/.test(item.id) || !pairOK(item.pair)) continue;
    const receipt = 'requested-choice:' + item.id;
    if (state.ui[receipt] === true) continue;
    let word;
    try { word = validWord(item.word); } catch (_) { continue; }
    if (Object.entries(state.vocab.corner).some(([pair, value]) => pair !== item.pair && normalize(value) === normalize(word))) continue;
    update(next => {
      const changed = next.vocab.corner[item.pair] !== word;
      next.vocab.corner[item.pair] = word;
      if (changed) { delete next.pictures.corner[item.pair]; delete next.reviews['corner:' + item.pair]; }
      next.ui[receipt] = true;
    });
  }
  if (!corrupt) write();
  global.addEventListener?.('storage', event => {
    if (event.key !== KEY || !event.newValue) return;
    try { mergeRemote(JSON.parse(event.newValue)); } catch (_) { /* A malformed external snapshot cannot replace current choices. */ }
  });
})(window);
