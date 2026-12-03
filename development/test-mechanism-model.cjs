'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), assert = require('node:assert/strict');
const context = {window: {}}; vm.createContext(context);
for (const file of ['guides/corner-lab-assets/cube-visual.js', 'lesson-data.js', 'mechanism-model.js']) vm.runInContext(fs.readFileSync(path.join(require('node:path').resolve(__dirname,'..'), file), 'utf8'), context, {filename: file});
const {CubeLab: C, CUBE_LESSONS: D, MechanismModel: M} = context.window;
const at = (state, identity) => {const s = state.find(s => s.id === identity); return C.address(s.p, s.n);};
const occupant = (state, address) => state.find(s => C.address(s.p, s.n) === address).id;
const array = value => Array.from(value);
const sameState = (a, b) => a.every(s => {const t = b.find(t => t.id === s.id); return C.same(s.p, t.p) && C.same(s.n, t.n);});
const phasesFor = l => [
  ...(l.S.length ? [{name: 'Setup', moves: l.S}] : []),
  ...(l.order === 'AB' ? [{name: 'Insertion A', moves: l.A}, {name: 'Interchange B', moves: l.B}, {name: 'Undo A', moves: C.inverse(l.A)}, {name: 'Undo B', moves: C.inverse(l.B)}] : [{name: 'Interchange B', moves: l.B}, {name: 'Insertion A', moves: l.A}, {name: 'Undo B', moves: C.inverse(l.B)}, {name: 'Undo A', moves: C.inverse(l.A)}]),
  ...(l.S.length ? [{name: 'Undo setup', moves: C.inverse(l.S)}] : [])
];
const expectedStory = {
  BP: ['RDF', 'RDB', 'FDR', 'UFR'],
  DG: ['LDF', 'LDF', 'FDR', 'UFR'],
  AH: ['LDB', 'LDF', 'BDL', 'UBL'],
  PH: ['UFR', 'BUR', 'RUF', 'RDF'],
  AX: ['BUR', 'BUR', 'LUB', 'LDB']
};

for (const lesson of D.lessons) {
  const baseState = C.run(lesson.S), phases = ['Open', 'Load', 'Close'].map((name, i) => ({name, moves: [lesson.A[i]]}));
  let final;
  for (let step = 0; step <= 3; step++) {
    const state = C.run(lesson.A.slice(0, step), baseState);
    const model = M.describe({lesson, stage: 'insertion', state, baseState, moves: lesson.A, phases, step});
    assert.deepEqual(array(model.story).map(s => s.outsideAddress), expectedStory[lesson.pair], lesson.pair + ' actual insertion reference path');
    assert.equal(model.currentStoryIndex, step);
    assert.equal(model.roles.outside.address, expectedStory[lesson.pair][step]);
    assert.equal(model.roles.shared.address, lesson.shared, 'shared address remains fixed');
    assert.equal(model.roles.entrance.address, lesson.open.sharedTo);
    assert.equal(model.layer.cells.length, 9);
    assert.equal(model.layer.cells.filter(c => c.protected).length, 8);
    assert.equal(model.layer.cells.filter(c => c.isShared).length, 1);
    assert.equal(model.layer.cells[4].address, lesson.workingLayer);
    assert(model.layer.active && model.layer.restorationRelevant);
    if (!step) assert.equal(model.trail, null, 'never draw unplayed motion');
    assert.equal(model.block.status, step ? 'complete' : 'upcoming');
    if (step) {
      assert.deepEqual(array(model.trail.moves), [lesson.A[step - 1]]);
      assert.equal(model.block.sharedBefore.identity, occupant(model.block.beforeState, lesson.shared));
      assert.equal(model.block.sharedAfter.identity, occupant(model.block.afterState, lesson.shared));
    }
    final = model;
  }
  assert(final.checks.outsideReachesShared && final.checks.otherLayerRestored);
  assert.equal(final.layer.restoredCount, 8);
  assert.equal(final.roles.shared.occupant, lesson.outsideIdentity);
  console.log('PASS', lesson.pair, 'four insertion frames, exact addresses, fixed receiver, eight protected cubies');

  for (const stage of ['full', 'solve']) {
    const baseState = stage === 'solve' ? C.run(lesson.inverseScramble) : C.home;
    const phases = phasesFor(lesson), moves = phases.flatMap(p => array(p.moves));
    let start = 0;
    for (const phase of phases) {
      const end = start + phase.moves.length, before = C.run(moves.slice(0, start), baseState), after = C.run(moves.slice(0, end), baseState);
      const model = M.describe({lesson, stage, state: after, baseState, moves, phases, step: end});
      assert.equal(model.block.name, phase.name);
      assert.equal(model.block.status, 'complete');
      assert.equal(model.block.progress, phase.moves.length);
      assert.equal(model.block.sharedBefore.identity, occupant(before, lesson.shared));
      assert.equal(model.block.sharedAfter.identity, occupant(after, lesson.shared));
      assert.equal(model.focus.from, at(before, model.focus.identity));
      assert.equal(model.focus.to, at(after, model.focus.identity));
      assert(!model.layer.restorationRelevant, 'full cycles do not promise eight-piece insertion restoration');
      const coreBase = C.run(lesson.S, baseState);
      for (const cell of model.layer.cells) {
        const p = C.home.find(s => s.id === cell.address).p;
        const originals = coreBase.filter(s => C.same(s.p, p));
        const changed = originals.some(s => {const t = after.find(t => t.id === s.id); return !C.same(s.p, t.p) || !C.same(s.n, t.n);});
        assert.equal(cell.changed, changed, stage + ' comparison uses actual post-setup baseline');
      }
      if (phase.name === 'Undo A') {
        assert.equal(model.focus.identity, occupant(before, lesson.shared), 'Undo A carries actual shared-slot occupant');
        assert(model.narrative.includes('current shared-slot occupant'));
      }
      if (model.trail) {
        assert.equal(at(C.run(model.trail.moves, model.trail.state), model.trail.identity), at(after, model.trail.identity));
        assert.deepEqual(array(model.trail.moves), array(phase.moves));
      }
      // An in-flight turn follows its actual state and move, including backwards playback.
      for (const [step, index, move] of [[start, start, moves[start]], [end, end - 1, C.inverseMove(moves[end - 1])]]) {
        const state = C.run(moves.slice(0, step), baseState);
        const live = M.describe({lesson, stage, state, baseState, moves, phases, step, anim: {...C.info(move), move, index}});
        assert.equal(live.block.status, 'moving');
        assert.equal(live.block.progress, Math.max(0, Math.min(phase.moves.length, step - start)));
        if (live.trail) {
          assert.deepEqual(array(live.trail.moves), [move]);
          assert.equal(live.trail.state, state);
          assert.equal(at(C.run(live.trail.moves, live.trail.state), live.trail.identity), at(C.apply(state, move), live.trail.identity));
        }
      }
      start = end;
    }
    if (stage === 'solve') assert(sameState(C.run(moves, baseState), C.home));
  }
  console.log('PASS', lesson.pair, 'actual full/solve phase occupants, setup baseline, forward/backward routes');
}

const dg = D.lessons.find(l => l.pair === 'DG'), opened = C.run([dg.A[0]]);
const partial = M.describe({lesson: dg, stage: 'full', state: opened, baseState: C.home, moves: dg.expanded, phases: phasesFor(dg), step: 1});
assert.equal(partial.block.status, 'partial');
assert.equal(partial.block.progress, 1);
assert.equal(partial.block.total, 3);
const wrong = M.describe({lesson: dg, stage: 'load', state: C.apply(opened, "D'"), baseState: opened, moves: ["D'"], phases: [{name: 'Load', moves: ["D'"]}], step: 1});
assert.equal(wrong.roles.outside.address, 'BDL');
assert.equal(wrong.currentStoryIndex, null, 'wrong answer must not highlight correct reference frame');
assert.deepEqual(array(wrong.trail.moves), ["D'"]);
assert.equal(at(C.run(wrong.trail.moves, wrong.trail.state), wrong.trail.identity), 'BDL');
assert(wrong.narrative.includes('misses the entrance'));
const wrongAll = ["R'", "D'", 'R'];
const wrongInserted = M.describe({lesson: dg, stage: 'insertion', state: C.run(wrongAll), baseState: C.home, moves: wrongAll, phases: ['Open', 'Load', 'Close'].map((name, i) => ({name, moves: [wrongAll[i]]})), step: 3});
assert.equal(wrongInserted.layer.restoredCount, 8);
assert(!wrongInserted.checks.outsideReachesShared, 'restoration alone does not prove an insertion works');
console.log('PASS wrong DG loading: actual D-prime route misses entrance, eight restored pieces do not conceal wrong target');

const ph = D.lessons.find(l => l.pair === 'PH');
const phModel = M.describe({lesson: ph, stage: 'geometry', state: C.home});
const badges = phModel.layer.cells.flatMap(c => array(c.tracked));
for (const id of ['RDF', 'LDB']) {
  assert(badges.some(b => b.identity === id && b.onFace === false), 'D-layer map includes side-facing ' + id);
}
assert.equal(phModel.layer.frontEdge, 'top');
// Keep the downward sticker fixed but exchange two side sticker normals. The
// resulting synthetic state must be flagged: a face-only comparison misses it.
const altered = C.home.map(s => ({...s, p: array(s.p), n: array(s.n)}));
const sideA = altered.find(s => s.id === 'LDB'), sideB = altered.find(s => s.id === 'BDL');
[sideA.n, sideB.n] = [sideB.n, sideA.n];
const alteredModel = M.describe({lesson: ph, stage: 'insertion', state: altered, baseState: C.home});
assert(alteredModel.layer.cells.find(c => c.address === 'DBL').changed);
assert.equal(alteredModel.layer.restoredCount, 7);
console.log('PASS PH map includes side-facing P/H and compares all cubie stickers');

const ax = D.lessons.find(l => l.pair === 'AX'), axBase = C.run(ax.S);
assert(!M.describe({lesson: ax, stage: 'geometry', state: C.home}).layer.active);
const setupInput = {lesson: ax, stage: 'setup', baseState: C.home, moves: ax.S, phases: [{name: 'Setup', moves: ax.S}]};
assert(!M.describe({...setupInput, state: C.run(ax.S.slice(0, 1)), step: 1}).layer.active);
const setupDone = M.describe({...setupInput, state: axBase, step: 2});
assert(setupDone.layer.active);
assert.equal(setupDone.roles.outside.letter, 'C');
assert.equal(setupDone.roles.outside.slotLetter, 'Q');
assert.equal(setupDone.roles.shared.letter, 'H');
assert.equal(setupDone.roles.shared.occupantLetter, 'A');
assert.equal(setupDone.layer.cells.flatMap(c => array(c.tracked)).find(t => t.identity === 'DBL').slotLetter, 'P');
assert.equal(setupDone.layer.restoredCount, 8, 'AX uses post-BR baseline');
const axPhases = phasesFor(ax), axMoves = axPhases.flatMap(p => array(p.moves));
for (let step = 0; step <= axMoves.length; step++) {
  const model = M.describe({lesson: ax, stage: 'full', state: C.run(axMoves.slice(0, step)), baseState: C.home, moves: axMoves, phases: axPhases, step});
  assert.equal(model.layer.active, step >= ax.S.length && step <= axMoves.length - ax.S.length);
}
for (const stage of ['trace', 'scramble']) assert(!M.describe({lesson: ph, stage, state: C.home}).layer.active);
console.log('PASS AX setup and undo-setup hide the core layer; transformed C/A/X markers retain their identities');
console.log('Mechanism model: all visual geometry, routes, baselines and phase narratives verified.');
