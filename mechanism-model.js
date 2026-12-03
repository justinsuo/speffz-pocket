/* Physical sticker identities, fixed slots and actual trial motion for the visual coach. */
(function (global) {
  'use strict';
  const C = global.CubeLab, D = global.CUBE_LESSONS;
  const letter = address => D.letters[address] || address;
  const at = (state, identity) => {
    const sticker = state.find(s => s.id === identity);
    return sticker ? C.address(sticker.p, sticker.n) : null;
  };
  const occupant = (state, address) => state.find(s => C.address(s.p, s.n) === address)?.id || null;
  const sameState = (a, b) => a.length === b.length && a.every(s => {
    const other = b.find(t => t.id === s.id);
    return other && C.same(s.p, other.p) && C.same(s.n, other.n);
  });
  const marker = identity => ({identity, letter: letter(identity)});
  const slotLabel = address => letter(address) + ' (' + address + ')';
  const fixedSlot = (state, address) => ({address, letter: letter(address), occupant: occupant(state, address), occupantLetter: letter(occupant(state, address))});

  function storyFor(lesson, base) {
    const names = ['Start', 'Open', 'Load', 'Close'];
    return names.map((name, index) => {
      const state = C.run(lesson.A.slice(0, index), base);
      const outsideAddress = at(state, lesson.outsideIdentity), sharedMarkerAddress = at(state, lesson.sharedIdentity);
      const outside = letter(lesson.outsideIdentity), shared = letter(lesson.sharedIdentity);
      const narrative = index === 0
        ? 'Reference insertion: outside sticker ' + outside + ' starts at ' + slotLabel(outsideAddress) + '. The shared slot is ' + slotLabel(lesson.shared) + '.'
        : index === 1
          ? 'Open: sticker ' + shared + ' leaves the shared slot for entrance ' + slotLabel(sharedMarkerAddress) + '. Outside sticker ' + outside + ' is now at ' + slotLabel(outsideAddress) + '; track both.'
          : index === 2
            ? 'Load: outside sticker ' + outside + ' reaches entrance ' + slotLabel(outsideAddress) + '. Closing will carry the occupant of this entrance into the shared slot.'
            : 'Close: outside sticker ' + outside + ' reaches shared slot ' + slotLabel(outsideAddress) + '. All other eight pieces of the ' + lesson.workingLayer + ' layer return to their positions before insertion.';
      return {index, name, move: index ? lesson.A[index - 1] : null, state, outsideAddress, outsideSlotLetter: letter(outsideAddress), sharedMarkerAddress, sharedMarkerSlotLetter: letter(sharedMarkerAddress), narrative};
    });
  }

  function layerFor(lesson, state, baseline, active, restorationRelevant) {
    const isUp = lesson.workingLayer === 'U', y = isUp ? 1 : -1, normal = C.normals[lesson.workingLayer];
    const sharedPosition = C.home.find(s => s.id === lesson.shared).p;
    const identities = [lesson.outsideIdentity, lesson.sharedIdentity, lesson.otherIdentity];
    const roleNames = ['outside', 'shared', 'other'];
    const cells = [];
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
      const position = [col - 1, y, isUp ? row - 1 : 1 - row];
      const address = C.address(position, normal), contents = state.filter(s => C.same(s.p, position));
      const previous = baseline.filter(s => C.same(s.p, position));
      // Compare all stickers of a cubie, including side stickers. This detects twists
      // that a face-only color comparison would miss, especially on PH's D layer.
      const changed = previous.length !== contents.length || previous.some(s => {
        const current = state.find(t => t.id === s.id);
        return !current || !C.same(s.p, current.p) || !C.same(s.n, current.n);
      });
      const isShared = C.same(position, sharedPosition);
      const tracked = identities.flatMap((identity, i) => {
        const s = contents.find(t => t.id === identity);
        return s ? [{identity, letter: letter(identity), address: C.address(s.p, s.n), slotLetter: letter(C.address(s.p, s.n)), role: roleNames[i], onFace: C.same(s.n, normal)}] : [];
      });
      cells.push({index: row * 3 + col, row, col, address, slotLetter: letter(address), occupant: occupant(state, address), occupantLetter: letter(occupant(state, address)), isShared, protected: !isShared, changed, restored: !changed, tracked, contents: contents.map(s => ({address: C.address(s.p, s.n), identity: s.id, letter: letter(s.id)}))});
    }
    const restoredCount = cells.filter(c => c.protected && c.restored).length;
    const referenceLabel = restorationRelevant ? 'Before insertion' + (lesson.S.length ? ' (after setup)' : '') : 'Start of the core' + (lesson.S.length ? ', after setup' : '');
    return {name: lesson.workingLayer, active, available: active, viewpoint: isUp ? 'Looking down from above' : 'Looking up from below', frontEdge: isUp ? 'bottom' : 'top', cells, restoredCount, protectedCount: 8, sharedCell: cells.findIndex(c => c.isShared), restorationRelevant: active && restorationRelevant, referenceLabel, comparisonLabel: restorationRelevant ? 'Other layer pieces restored: ' + restoredCount + ' / 8' : 'Current layer occupants · fixed positions'};
  }

  function describe(input) {
    const {lesson} = input, stage = typeof input.stage === 'string' ? input.stage : input.stage.id;
    const state = input.state || C.home, baseState = input.baseState || C.home;
    const moves = input.moves || [], step = Math.max(0, Math.min(moves.length, input.step || 0)), anim = input.anim || null;
    const setup = lesson.S || [], core = C.run(setup), isFull = ['full', 'order', 'solve'].includes(stage);
    const restorationRelevant = ['open', 'load', 'close', 'insertion'].includes(stage);
    const baseline = isFull ? C.run(setup, baseState) : core;
    let offset = 0;
    const phases = (input.phases || []).map((p, index) => {
      const name = Array.isArray(p) ? p[0] : p.name, phaseMoves = Array.isArray(p) ? p[1] : p.moves;
      const phase = {name, index, start: offset, end: offset + phaseMoves.length, moves: moves.slice(offset, offset + phaseMoves.length)};
      offset = phase.end;
      return phase;
    });
    const activeIndex = anim ? anim.index : Math.max(0, step - 1);
    const phase = phases.find(p => activeIndex >= p.start && activeIndex < p.end);
    let layerActive = !['trace', 'scramble'].includes(stage);
    if (setup.length) {
      if (stage === 'geometry') layerActive = false;
      if (stage === 'setup') layerActive = step === moves.length && !anim;
      if (isFull) layerActive = moves.length > 0 && step >= setup.length && step <= moves.length - setup.length && !(anim && (anim.index < setup.length || anim.index >= moves.length - setup.length));
    }
    const roles = {
      outside: {identity: lesson.outsideIdentity, letter: letter(lesson.outsideIdentity), address: at(state, lesson.outsideIdentity), slotLetter: letter(at(state, lesson.outsideIdentity))},
      shared: fixedSlot(state, lesson.shared), entrance: fixedSlot(state, lesson.open.sharedTo), buffer: fixedSlot(state, lesson.buffer || 'UFR')
    };
    const geometry = {workingLayer: lesson.workingLayer, shared: lesson.shared, outside: lesson.outside, entrance: lesson.open.sharedTo, identities: {outside: lesson.outsideIdentity, shared: lesson.sharedIdentity, other: lesson.otherIdentity}};
    const layer = layerFor(lesson, state, baseline, layerActive, restorationRelevant);
    const story = storyFor(lesson, core);
    const matchingStory = story.find(frame => sameState(state, frame.state));
    const currentStoryIndex = restorationRelevant && matchingStory ? matchingStory.index : null;
    let block = null, trail = null, focus = null;
    let narrative = lesson.rules[stage] || lesson.rules.geometry;
    if (!layerActive && setup.length && !['trace', 'scramble'].includes(stage)) narrative = 'The working layer belongs to the setup position. First follow the three marked stickers through ' + setup.join(' ') + '; then inspect their new slots.';
    if (phase) {
      const beforeState = C.run(moves.slice(0, phase.start), baseState), afterState = C.run(phase.moves, beforeState);
      const kind = phase.name.toLowerCase();
      let identity;
      if (kind === 'open') identity = occupant(beforeState, lesson.shared);
      else if (kind === 'load') identity = occupant(beforeState, lesson.open.outsideTo);
      else if (kind === 'close') identity = occupant(beforeState, lesson.open.sharedTo);
      else if (kind.includes('undo a')) identity = occupant(beforeState, lesson.shared);
      else if (kind.includes('undo b')) identity = occupant(beforeState, lesson.shared);
      else if (kind.includes('insertion')) identity = occupant(beforeState, lesson.outside);
      else if (kind.includes('interchange')) identity = occupant(beforeState, lesson.interchangeFrom);
      else identity = lesson.buffer || 'UFR';
      focus = {identity, letter: letter(identity), from: at(beforeState, identity), to: at(afterState, identity), fromLetter: letter(at(beforeState, identity)), toLetter: letter(at(afterState, identity))};
      const sharedBefore = marker(occupant(beforeState, lesson.shared)), sharedAfter = marker(occupant(afterState, lesson.shared));
      let blockNarrative = phase.name + ': sticker ' + focus.letter + ' travels from ' + slotLabel(focus.from) + ' to ' + slotLabel(focus.to) + '.';
      if (kind.includes('undo a')) blockNarrative = 'Undo A carries the current shared-slot occupant, sticker ' + focus.letter + ', from ' + slotLabel(focus.from) + ' to ' + slotLabel(focus.to) + '. The route reverses; its passenger depends on the preceding blocks.';
      if (kind === 'open') blockNarrative += ' Also track the outside sticker: it is at ' + slotLabel(at(afterState, lesson.outsideIdentity)) + ' after this turn.';
      if (kind === 'load') blockNarrative += focus.to === lesson.open.sharedTo ? ' This reaches the entrance.' : ' This misses the entrance at ' + slotLabel(lesson.open.sharedTo) + '.';
      if (kind === 'close') blockNarrative += ' Check the outside sticker and the other eight layer pieces separately.';
      const progress = Math.max(0, Math.min(phase.moves.length, step - phase.start));
      const status = anim ? 'moving' : progress === phase.moves.length ? 'complete' : progress === 0 ? 'upcoming' : 'partial';
      block = {...phase, status, progress, total: phase.moves.length, beforeState, afterState, sharedBefore, sharedAfter, focus, narrative: blockNarrative};
      narrative = blockNarrative;
      let trailIdentity = identity;
      // On the opening turn of a full A block, show the shared occupant making
      // the entrance. Subsequent A turns follow the actual outside occupant.
      const localMove = activeIndex - phase.start;
      if (kind.includes('insertion') && localMove === 0) trailIdentity = occupant(beforeState, lesson.shared);
      const trailMoves = anim ? [anim.move] : moves.slice(phase.start, Math.min(step, phase.end));
      if (trailMoves.length && !kind.includes('setup') && !kind.includes('scramble')) {
        const trailState = anim ? state : beforeState;
        const trailEnd = C.run(trailMoves, trailState);
        const from = at(trailState, trailIdentity), to = at(trailEnd, trailIdentity);
        trail = {identity: trailIdentity, state: trailState, moves: trailMoves, label: letter(trailIdentity) + ': ' + slotLabel(from) + ' → ' + slotLabel(to), color: Math.max(0, ['UFR', ...lesson.targets].indexOf(trailIdentity))};
      }
    }
    const checks = {outsideReachesShared: at(state, lesson.outsideIdentity) === lesson.shared, otherLayerRestored: layer.restoredCount === layer.protectedCount, relevant: layer.restorationRelevant};
    return {pair: lesson.pair, stage, roles, geometry, layer, story, storyAvailable: layerActive, currentStoryIndex, block, narrative, trail, focus, checks};
  }

  global.MechanismModel = {describe};
})(window);
