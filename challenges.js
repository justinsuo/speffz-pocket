/* Model-derived practice. No requests, trackers, or remote dependencies. */
(function (global) {
  'use strict';
  const C = global.CubeLab, D = global.CUBE_LESSONS;
  if (!C || !D) return;
  const KEY = 'cube-challenges-v1', letters = D.letters, addresses = D.addresses;
  const faceNames = { U: 'Up', D: 'Down', F: 'Front', B: 'Back', L: 'Left', R: 'Right' };
  const modes = { hunt: 'Sticker explorer', turn: 'Predict the turn', load: 'Insertion detective', order: 'Choose the direction' };
  const plain = value => JSON.parse(JSON.stringify(value));
  const pretty = moves => moves.map(move => move.replace("'", '′')).join(' ');
  const label = address => (letters[address] || address) + ' · ' + address;
  const pos = (state, id) => { const s = state.find(s => s.id === id); return C.address(s.p, s.n); };
  const dayKey = (date = new Date()) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  function hash(value) { let h = 2166136261; for (const ch of value) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function shuffled(items, seed) {
    const out = items.slice(); let n = hash(seed) || 1;
    for (let i = out.length - 1; i > 0; i--) { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; const j = (n >>> 0) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  const stickerIds = Object.keys(letters);
  const choicesFor = (answer, suggestions, seed) => shuffled([...new Set([answer, ...suggestions, ...shuffled(stickerIds, seed)])].slice(0, 4), seed + '/choices').map(value => ({ value, label: label(value) }));
  function expand(lesson, order) { const { A, B, S } = lesson; return [...S, ...(order === 'AB' ? [...A, ...B, ...C.inverse(A), ...C.inverse(B)] : [...B, ...A, ...C.inverse(B), ...C.inverse(A)]), ...C.inverse(S)]; }
  function buildBank() {
    const out = [];
    stickerIds.forEach((sticker, i) => {
      const home = C.home.find(s => s.id === sticker), others = stickerIds.filter(id => C.same(C.home.find(s => s.id === id).p, home.p));
      out.push({ id: 'hunt:' + sticker, mode: 'hunt', sticker, answer: sticker,
        title: 'Which Speffz sticker is marked ?',
        context: 'Name the marked sticker, not the whole corner. Drag the cube or tap Find the marked sticker.',
        choices: choicesFor(sticker, [...others, ...stickerIds.filter(id => id[0] === sticker[0])], sticker),
        hint: 'It faces ' + faceNames[sticker[0]] + '. Its corner also touches ' + faceNames[sticker[1]] + ' and ' + faceNames[sticker[2]] + '. The first letter of an address tells you the sticker face.' });
      [...sticker].forEach((face, j) => {
        const move = face + ['', "'", '2'][(i + j) % 3], end = C.run([move]), answer = pos(end, sticker), id = 'turn:' + sticker + ':' + move;
        out.push({ id, mode: 'turn', sticker, move, answer,
          title: 'Where will ' + letters[sticker] + ' go after ' + pretty([move]) + '?',
          context: 'Follow the sticker starting at ' + label(sticker) + '. Predict its exact destination, including which face it points at.',
          choices: choicesFor(answer, [sticker, pos(C.run([face]), sticker), pos(C.run([face + "'"]), sticker), pos(C.run([face + '2']), sticker)], id),
          hint: 'Look directly at the ' + faceNames[face] + ' face: the plain turn is clockwise, a prime reverses it, and 2 turns halfway. Camera rotation never renames the faces.' });
      });
    });
    for (const lesson of D.lessons) {
      const base = C.run(lesson.S), opened = C.run([lesson.A[0]], base), outside = lesson.outsideIdentity, entrance = pos(opened, lesson.sharedIdentity), load = lesson.A[1];
      out.push({ id: 'load:' + lesson.pair, mode: 'load', lesson, sticker: outside, entrance, answer: load,
        title: lesson.pair + ' · Fill the entrance, then close',
        context: (lesson.S.length ? 'Setup ' + pretty(lesson.S) + ' is already applied. ' : '') + 'Open = ' + pretty([lesson.A[0]]) + ' is already applied. Which loading turn takes sticker ' + letters[outside] + ' from slot ' + label(pos(opened, outside)) + ' to entrance ' + label(entrance) + '?',
        choices: shuffled([load[0], load[0] + "'", load[0] + '2'], lesson.pair + '/load').map(value => ({ value, label: pretty([value]) })),
        hint: 'Track the outside sticker after Open. It is now at ' + label(pos(opened, outside)) + ', not necessarily its original address. After loading, ' + pretty([lesson.A[2]]) + ' will undo Open and carry the entrance into shared slot ' + label(lesson.shared) + '.' });
      for (const reverse of [false, true]) {
        const targets = reverse ? lesson.targets.slice().reverse() : lesson.targets.slice(), order = reverse ? (lesson.order === 'AB' ? 'BA' : 'AB') : lesson.order;
        out.push({ id: 'order:' + lesson.pair + ':' + (reverse ? 'reverse' : 'forward'), mode: 'order', lesson, sticker: 'UFR', targets, answer: order,
          title: 'Make ' + ['UFR', ...targets, 'UFR'].map(id => letters[id]).join(' → '),
          context: 'Block A inserts: ' + pretty(lesson.A) + '. Block B interchanges: ' + pretty(lesson.B) + '.' + (lesson.S.length ? ' Setup ' + pretty(lesson.S) + ' is applied first and undone last.' : '') + ' Which block should go first?',
          choices: [{ value: 'AB', label: 'Insertion first · A B A′ B′' }, { value: 'BA', label: 'Interchange first · B A B′ A′' }],
          hint: 'Find the outside sticker’s required next destination. If the insertion takes it there, insert first. Otherwise interchange first. Swapping block order reverses the three-cycle. A and B here name move blocks, not Speffz stickers.' });
      }
    }
    return out;
  }
  const bank = buildBank(), byId = new Map(bank.map(q => [q.id, q]));
  function dailyIds(day = dayKey()) {
    const groups = Object.fromEntries(Object.keys(modes).map(mode => [mode, shuffled(bank.filter(q => q.mode === mode).map(q => q.id), day + '/' + mode)]));
    return [groups.hunt[0], groups.turn[0], groups.load[0], groups.order[0], groups.hunt[1]];
  }
  function otherLayerRestored(lesson, end) {
    const base = C.run(lesson.S), layer = C.info(lesson.B[0]), shared = base.find(s => pos(base, s.id) === lesson.shared);
    return base.filter(s => s.p[layer.axis] === layer.layer && !C.same(s.p, shared.p)).every(s => { const t = end.find(t => t.id === s.id); return C.same(s.p, t.p) && C.same(s.n, t.n); });
  }
  function plan(q, choice, fullInsertion = false) {
    if (q.mode === 'hunt') return { base: C.home, moves: [], caption: 'Starts solved. The ? marks one sticker; its two neighbors belong to the same corner.' };
    if (q.mode === 'turn') return { base: C.home, moves: choice ? [q.move] : [], caption: 'Starts solved. The colored letter stays on its physical sticker; its slot address changes as it moves.' };
    if (q.mode === 'load') {
      const l = q.lesson, core = C.run(l.S), opened = C.run([l.A[0]], core);
      return { base: fullInsertion ? core : opened, moves: choice ? fullInsertion ? [l.A[0], choice, l.A[2]] : [choice, l.A[2]] : [], caption: fullInsertion ? 'Starts after setup (if any). Watch Open, your Load, then Close.' : 'Starts after setup (if any) and Open. Watch your Load, then Close.' };
    }
    return { base: C.home, moves: choice ? expand(q.lesson, choice) : [], caption: 'Starts solved to demonstrate the cycle. Only these three corners should change; the result is intentionally not a solved cube.' };
  }
  function grade(q, choice) {
    if (!q.choices.some(c => c.value === choice)) throw Error('Choose one of the displayed answers.');
    const p = plan(q, choice), end = C.run(p.moves, p.base), checks = [];
    let ok, explanation;
    if (q.mode === 'hunt') {
      ok = choice === q.sticker;
      explanation = 'This is ' + label(q.sticker) + ': the ' + faceNames[q.sticker[0]] + '-facing sticker on the corner that also touches ' + faceNames[q.sticker[1]] + ' and ' + faceNames[q.sticker[2]] + '. The other two stickers on that corner have different letters.';
    } else if (q.mode === 'turn') {
      const actual = pos(end, q.sticker); ok = choice === actual;
      explanation = pretty([q.move]) + ' carries the sticker starting at ' + label(q.sticker) + ' into slot ' + label(actual) + '. It now faces ' + faceNames[actual[0]] + '. A sticker address includes orientation, not just the corner location.';
    } else if (q.mode === 'load') {
      const loaded = C.run([choice], p.base), atEntrance = pos(loaded, q.sticker) === q.entrance, atShared = pos(end, q.sticker) === q.lesson.shared, restored = otherLayerRestored(q.lesson, end);
      checks.push([atEntrance, 'After Load: ' + letters[q.sticker] + ' is at ' + label(pos(loaded, q.sticker)) + '; required entrance ' + label(q.entrance)], [atShared, 'After Close: it reaches shared slot ' + label(q.lesson.shared)], [restored, 'Every other ' + q.lesson.workingLayer + '-layer corner and edge returns']);
      ok = atEntrance && atShared && restored;
      explanation = ok ? 'Open, load, close works. Delivering the correct sticker and restoring the other working-layer pieces are separate checks; both pass.' : 'Follow the actual landing slots below. Closing the opening move does not guarantee that the correct sticker was loaded. Rewind and try another loading turn.';
    } else {
      const verification = C.verify(p.moves, ['UFR', ...q.targets]); ok = verification.ok;
      checks.push(...verification.mapping.map(m => [m.correct, letters[m.from] + ' → ' + letters[m.to] + '; required ' + letters[m.expected]]), [verification.extraPieces === 0, 'Other changed pieces: ' + verification.extraPieces]);
      explanation = ok ? 'That order creates the requested exact sticker cycle and restores every other corner and edge.' : 'The other pieces return, but the three-cycle runs in the opposite direction. Swap which block goes first; the target order matters.';
    }
    return { ok, explanation, checks, plan: p };
  }
  function emptyProgress() { return { version: 1, solved: {}, attempts: {}, daily: {}, dailyWin: false, xp: 0, mode: 'daily', current: dailyIds()[0], speed: .5 }; }
  function normalize(value) {
    const p = emptyProgress(); if (!value || typeof value !== 'object') return p;
    for (const [id, record] of Object.entries(value.solved || {})) if (byId.has(id) && record && Number.isFinite(record.at) && record.at >= 0) p.solved[id] = { at: record.at, mode: byId.get(id).mode };
    for (const [id, n] of Object.entries(value.attempts || {})) if (byId.has(id) && Number.isInteger(n) && n > 0) p.attempts[id] = Math.min(n, 1000000);
    for (const day of Object.keys(value.daily || {}).filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)).sort().slice(-60)) if (Array.isArray(value.daily[day])) p.daily[day] = [...new Set(value.daily[day].filter(id => byId.has(id)))];
    p.dailyWin = value.dailyWin === true;
    p.mode = value.mode === 'daily' || modes[value.mode] ? value.mode : 'daily';
    p.current = byId.has(value.current) ? value.current : p.current;
    p.speed = [.25, .5, 1, 2].includes(value.speed) ? value.speed : .5;
    p.xp = Object.keys(p.solved).length * 10;
    return p;
  }
  function recordAttempt(progress, q, choice, day = dayKey(), at = Date.now()) {
    const p = normalize(progress), result = grade(q, choice); let award = 0;
    p.attempts[q.id] = (p.attempts[q.id] || 0) + 1;
    if (result.ok) {
      if (!p.solved[q.id]) { p.solved[q.id] = { at, mode: q.mode }; award = 10; }
      p.daily[day] = [...new Set([...(p.daily[day] || []), q.id])];
      if (dailyIds(day).every(id => p.daily[day].includes(id))) p.dailyWin = true;
    }
    p.xp = Object.keys(p.solved).length * 10;
    return { progress: normalize(p), result, award };
  }
  function mergeProgress(local, remote) {
    const a = normalize(local), b = normalize(remote);
    a.solved = { ...b.solved, ...a.solved };
    for (const [id, n] of Object.entries(b.attempts)) a.attempts[id] = Math.max(a.attempts[id] || 0, n);
    for (const [day, ids] of Object.entries(b.daily)) a.daily[day] = [...new Set([...(a.daily[day] || []), ...ids])];
    a.dailyWin ||= b.dailyWin; return normalize(a);
  }
  function stats(progress, day = dayKey()) {
    const p = normalize(progress), counts = Object.fromEntries(Object.keys(modes).map(mode => [mode, Object.keys(p.solved).filter(id => byId.get(id).mode === mode).length]));
    const today = dailyIds(day).filter(id => p.daily[day]?.includes(id)).length;
    const badges = [
      { name: 'First discovery', detail: 'Clear your first challenge', earned: p.xp > 0 },
      { name: 'Map reader', detail: 'Name 8 different stickers', earned: counts.hunt >= 8 },
      { name: 'Motion tracker', detail: 'Predict 12 different turns', earned: counts.turn >= 12 },
      { name: 'Insertion detective', detail: 'Build all 5 insertions', earned: counts.load === 5 },
      { name: 'Direction sense', detail: 'Choose all 10 cycle orders', earned: counts.order === 10 },
      { name: 'Five discoveries', detail: 'Finish one daily mix', earned: p.dailyWin || today === 5 }
    ];
    const level = p.xp >= 900 ? 'Navigator' : p.xp >= 500 ? 'Constructor' : p.xp >= 150 ? 'Tracker' : 'Explorer';
    return { counts, today, badges, level, xp: p.xp, cleared: Object.keys(p.solved).length };
  }
  global.CubeChallengesCore = Object.freeze({ KEY, bank, byId, modes, dayKey, dailyIds, plan, grade, normalize, recordAttempt, mergeProgress, stats, expand, pos });
  const root = typeof document !== 'undefined' && document.getElementById('cube-challenges'); if (!root) return;
  const $ = id => document.getElementById(id), S = global.CubeStore, View = global.DiscoveryView;
  if (!View) { root.textContent = 'The practice cube could not load. Open the app online and complete its offline download.'; return; }
  const node = (tag, text, className) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (className) el.className = className; return el; };
  const view = new View($('quest-cube'));
  let progress; try { progress = normalize(S?.get().ui.legacy?.[KEY] || JSON.parse(localStorage.getItem(KEY))); } catch (_) { progress = emptyProgress(); }
  const requestedMode = global.URLSearchParams ? new global.URLSearchParams(global.location?.search || '').get('mode') : null;
  if (requestedMode === 'daily' || modes[requestedMode]) progress.mode = requestedMode;
  let q, answer = null, result = null, award = 0, chosenPlan, frames = [C.home], step = 0, playing = false, busy = false, epoch = 0, anim = null, pan = false;
  function queue() { return progress.mode === 'daily' ? dailyIds() : bank.filter(item => item.mode === progress.mode).map(item => item.id); }
  function stop() { epoch++; playing = false; busy = false; anim = null; }
  function save() {
    try {
      progress = mergeProgress(progress, S?.get().ui.legacy?.[KEY]);
      let localSaved = false; try { localStorage.setItem(KEY, JSON.stringify(progress)); localSaved = true; } catch (_) {}
      if (S) S.update(state => { state.ui.legacy = { ...state.ui.legacy, [KEY]: plain(progress) }; });
      const inBackup = !!S && S.status?.().saved !== false;
      $('quest-save-status').textContent = inBackup ? 'Saved here and included in your Cube Pocket backup. Use Save in Cube Pocket to move it to another device.' : localSaved ? 'Saved here. Cube Pocket could not include the latest progress in a backup; keep this tab open.' : 'Browser storage is unavailable. Keep this tab open and try exporting a Cube Pocket backup.';
    } catch (_) { $('quest-save-status').textContent = 'Progress could not be saved. Keep this tab open.'; }
  }
  function setPlan(p) { chosenPlan = p; frames = [p.base]; for (const move of p.moves) frames.push(C.apply(frames.at(-1), move)); step = 0; }
  function tracked() { return q.lesson ? ['UFR', ...q.lesson.targets] : [q.sticker]; }
  function viewOptions() {
    const ids = tracked(), load = q.mode === 'load';
    return { tracked: ids, labels: ids.map(id => q.mode === 'hunt' && !answer ? '?' : letters[id]), buffer: 'UFR', shared: load ? q.lesson.shared : null, destination: load ? step === chosenPlan.moves.length && answer ? q.lesson.shared : q.entrance : null, workingLayer: load ? q.lesson.workingLayer : null, showWorkingLayer: load };
  }
  function render() {
    const s = stats(progress), list = queue(), selected = list.indexOf(q.id);
    $('quest-xp').textContent = s.xp + ' quest XP'; $('quest-level').textContent = s.level; $('quest-today').textContent = 'Today’s five · ' + s.today + ' / 5'; $('quest-progress').value = s.today;
    $('quest-player').hidden = q.mode === 'hunt';
    $('quest-mode').value = progress.mode; $('quest-speed').value = String(progress.speed); $('quest-position').textContent = (selected + 1) + ' / ' + list.length;
    $('quest-kind').textContent = modes[q.mode]; $('quest-title').textContent = q.title; $('quest-context').textContent = q.context; $('quest-cleared').textContent = progress.solved[q.id] ? '✓ Cleared' : '';
    $('quest-caption').textContent = chosenPlan.caption + ' Buffer outline = fixed C / UFR position.';
    view.set(frames[step], viewOptions(), anim);
    $('quest-choices').replaceChildren();
    for (const choice of q.choices) { const button = node('button', choice.label); button.type = 'button'; button.setAttribute('aria-pressed', String(answer === choice.value)); button.disabled = busy || playing; button.addEventListener('click', () => submit(choice.value)); $('quest-choices').append(button); }
    const finished = !busy && step === chosenPlan.moves.length;
    $('quest-feedback').className = 'feedback' + (result?.ok ? ' correct' : '');
    $('quest-feedback').textContent = result ? (result.ok ? award ? 'Discovery made. +10 XP. ' : 'Correct again. Your first-clear XP is already saved. ' : 'Try again. ') + result.explanation : '';
    $('quest-checks').replaceChildren(); if (finished && result) for (const [ok, text] of result.checks) $('quest-checks').append(node('span', (ok ? '✓ ' : '✗ ') + text));
    $('quest-sequence').replaceChildren(); chosenPlan.moves.forEach((move, i) => $('quest-sequence').append(node('code', pretty([move]), (i < step ? 'done ' : '') + (busy && i === anim.index || !busy && i === step - 1 ? 'active' : ''))));
    $('quest-motion').textContent = busy ? 'Turning ' + pretty([anim.move]) + ' · move ' + (anim.index + 1) + ' / ' + chosenPlan.moves.length : chosenPlan.moves.length ? 'Move ' + step + ' / ' + chosenPlan.moves.length + (finished ? ' · effect complete' : '') : q.mode === 'hunt' ? 'Rotate the cube to inspect the marked sticker.' : 'Make a prediction to start the animation.';
    $('quest-back').disabled = busy || playing || step === 0; $('quest-forward').disabled = busy || playing || step === chosenPlan.moves.length; $('quest-play').disabled = !chosenPlan.moves.length || busy && !playing; $('quest-play').textContent = playing ? 'Pause' : step === chosenPlan.moves.length && chosenPlan.moves.length ? 'Replay' : 'Play';
    $('quest-full').hidden = q.mode !== 'load' || !answer; $('quest-full').disabled = busy || playing;
    $('quest-hint-text').textContent = q.hint;
    $('quest-session-message').textContent = progress.mode === 'daily' && s.today === 5 ? 'Today’s five are complete. Explore any practice mode, or come back whenever you like.' : 'You can retry or skip. Every discovery stays saved.';
    $('quest-badges').replaceChildren(); for (const badge of s.badges) { const card = node('div', undefined, 'badge' + (badge.earned ? ' earned' : '')); card.append(node('strong', (badge.earned ? '✓ ' : '') + badge.name), node('p', badge.detail)); $('quest-badges').append(card); }
    $('quest-skills').replaceChildren(); for (const [mode, name] of Object.entries(modes)) { const skill = node('div', undefined, 'skill'); skill.append(node('span', name), node('span', s.counts[mode] + ' / ' + bank.filter(q => q.mode === mode).length)); $('quest-skills').append(skill); }
  }
  function selectQuestion(id, persist = true) {
    stop(); q = byId.get(id) || byId.get(queue()[0]); progress.current = q.id; answer = null; result = null; award = 0; $('quest-hint-text').hidden = true; $('quest-hint').textContent = 'Give me a hint'; setPlan(plan(q, null)); render(); view.focus(q.sticker); if (persist) save();
  }
  function selectMode(mode) { progress.mode = mode === 'daily' || modes[mode] ? mode : 'daily'; selectQuestion(queue()[0]); }
  function showCube() { const cube = $('quest-cube'), rect = cube.getBoundingClientRect(); if (rect.top < 8 || rect.bottom > (global.innerHeight || 800) - 15) cube.scrollIntoView?.({ block: 'start', behavior: 'instant' }); }
  async function move(delta, token = epoch) {
    if (busy || step + delta < 0 || step + delta > chosenPlan.moves.length) return;
    if (!playing) showCube();
    const index = delta > 0 ? step : step - 1, symbol = delta > 0 ? chosenPlan.moves[index] : C.inverseMove(chosenPlan.moves[index]), info = C.info(symbol), duration = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 650 / progress.speed;
    busy = true; anim = { ...info, angle: 0, move: symbol, index }; render();
    await new Promise(resolve => { let start; function tick(time) { if (token !== epoch) { resolve(); return; } start ??= time; const fraction = duration ? Math.min(1, (time - start) / duration) : 1; anim.angle = info.angle * (.5 - Math.cos(fraction * Math.PI) / 2); view.set(frames[step], viewOptions(), anim); if (fraction < 1) requestAnimationFrame(tick); else resolve(); } requestAnimationFrame(tick); });
    if (token !== epoch) return; step += delta; busy = false; anim = null; render();
  }
  async function play() {
    if (playing) { stop(); render(); return; } if (busy || !chosenPlan.moves.length) return;
    if (step === chosenPlan.moves.length) step = 0; showCube(); playing = true; const token = ++epoch; render();
    while (playing && token === epoch && step < chosenPlan.moves.length) await move(1, token);
    if (token === epoch) { playing = false; render(); }
  }
  function submit(choice) {
    if (busy || playing) return;
    stop(); const attempt = recordAttempt(progress, q, choice); progress = attempt.progress; result = attempt.result; award = attempt.award; answer = choice; setPlan(result.plan); save(); render();
    if (chosenPlan.moves.length) return play();
  }
  function next() { const list = queue(), index = list.indexOf(q.id); selectQuestion(list[(index + 1) % list.length]); $('quest-title').scrollIntoView?.({ block: 'start', behavior: 'instant' }); }
  $('quest-mode').addEventListener('change', event => selectMode(event.target.value));
  $('quest-speed').addEventListener('change', event => { progress.speed = Number(event.target.value); save(); });
  $('quest-next').addEventListener('click', next); $('quest-play').addEventListener('click', play); $('quest-back').addEventListener('click', () => move(-1)); $('quest-forward').addEventListener('click', () => move(1));
  $('quest-front').addEventListener('click', () => view.camera('front')); $('quest-focus').addEventListener('click', () => view.focus(q.sticker));
  $('quest-pan').addEventListener('click', () => { pan = !pan; view.setDragMode(pan ? 'pan' : 'rotate'); $('quest-pan').textContent = pan ? 'Drag: pan' : 'Drag: rotate'; $('quest-pan').setAttribute('aria-pressed', String(pan)); });
  $('quest-hint').addEventListener('click', () => { const hidden = !$('quest-hint-text').hidden; $('quest-hint-text').hidden = hidden; $('quest-hint').textContent = hidden ? 'Give me a hint' : 'Hide hint'; });
  $('quest-full').addEventListener('click', () => { if (!answer || busy || playing) return; stop(); setPlan(plan(q, answer, true)); render(); play(); });
  const initialQueue = queue(); selectQuestion(initialQueue.includes(progress.current) ? progress.current : initialQueue[0], false);
  global.CubeChallengesDebug = { selectMode, selectQuestion, submit, next, play, move, stop, view, getState: () => ({ question: q.id, mode: progress.mode, answer, result, award, step, moves: chosenPlan.moves.slice(), state: frames[step], busy, playing, progress: plain(progress) }) };
})(window);
