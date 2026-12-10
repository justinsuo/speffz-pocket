(function () {
  'use strict';
  const root = document.getElementById('twist-helper');
  if (!root) return;
  const C = window.CubeLab, D = window.CORNER_CASES, V = window.DiscoveryView;
  const T = window.CornerTwists, S = window.CubeStore;
  if (!C || !D || !V || !T) {
    root.textContent = 'The twist helper could not load. Connect once, refresh your offline library in Save, and reopen this guide.';
    return;
  }
  const KEY = 'three-style-twist-helper-v1', NS = 'http://www.w3.org/2000/svg';
  const faceNames = { U: 'Up', D: 'Down', F: 'Front', B: 'Back', L: 'Left', R: 'Right' };
  const labels = Object.fromEntries(Object.entries(D.stickers).map(([letter, s]) => [s.label, letter]));
  const pretty = moves => moves.map(move => move.replace("'", '′')).join(' ');
  const el = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, id, action, className = '') => {
    const node = el('button', text, 'button ' + className);
    node.type = 'button'; node.id = 'th-' + id; node.addEventListener('click', action); return node;
  };
  const field = (text, id) => {
    const label = el('label', text), input = el('select');
    input.id = 'th-' + id; label.append(input); return { label, input };
  };
  const position = (state, id) => {
    const sticker = state.find(s => s.id === id);
    return C.address(sticker.p, sticker.n);
  };
  const home = id => C.home.find(s => s.id === id);
  const atHome = sticker => C.same(sticker.p, sticker.home) && C.same(sticker.n, sticker.normal);
  const cornerHome = (state, id) => state.filter(s => C.same(s.home, home(id).home)).every(atHome);
  const slotName = address => (labels[address] || address) + ' / ' + address;

  let corner = 'A', side = 'E', speed = 0.5, step = 0;
  let current, frames = [], playing = false, busy = false, animation = null, epoch = 0, pan = false;
  let blockNodes = [], tokenNodes = [], boundaries = [];

  root.append(el('h3', 'Match the twist on your cube.'));
  root.append(el('p', 'Choose the corner that is in its correct place but rotated. Then find its U- or D-face sticker: which side face is it on now?', 'th-intro'));
  const controls = el('div', undefined, 'th-selectors');
  const cornerField = field('Twisted corner', 'corner');
  for (const c of T.corners) {
    const option = el('option', c.address + ' · ' + [c.letter, ...c.sideLetters].join(' / '));
    option.value = c.letter; cornerField.input.append(option);
  }
  controls.append(cornerField.label);
  const sideField = field('Its U/D sticker is currently at…', 'side');
  controls.append(sideField.label); root.append(controls);

  const matchNote = el('p', undefined, 'th-match'); matchNote.id = 'th-match'; root.append(matchNote);
  const compare = el('div', undefined, 'th-compare'); compare.id = 'th-compare'; root.append(compare);
  root.append(el('p', 'These strips lay out the three stickers of the same corner. Face headings mark fixed slots; large letters identify the physical stickers.', 'th-small'));

  const recipeHeader = el('div', undefined, 'th-recipe-header');
  const pairTag = el('strong', undefined, 'th-pair'); pairTag.id = 'th-pair';
  const recipeText = el('p'); recipeText.id = 'th-recipe-summary';
  recipeHeader.append(pairTag, recipeText); root.append(recipeHeader);
  const practiceNote = el('p', undefined, 'th-practice-note'); practiceNote.id = 'th-practice-note'; root.append(practiceNote);

  const cameraControls = el('div', undefined, 'th-actions');
  cameraControls.append(button('Front / top', 'front', () => view.camera('front')),
    button('Back / bottom', 'back-camera', () => view.camera('back')));
  const panButton = button('Drag: rotate', 'pan', () => {
    pan = !pan; view.setDragMode(pan ? 'pan' : 'rotate');
    panButton.textContent = pan ? 'Drag: pan' : 'Drag: rotate'; panButton.setAttribute('aria-pressed', String(pan));
  });
  panButton.setAttribute('aria-pressed', 'false'); cameraControls.append(panButton); root.append(cameraControls);
  const svg = document.createElementNS(NS, 'svg'); svg.id = 'th-cube';
  svg.setAttribute('aria-label', 'Corner twist helper: target, buffer and temporary helper'); root.append(svg);
  const view = new V(svg);
  const focusControls = el('div', undefined, 'th-actions th-focus');
  const targetFocus = button('Find target sticker', 'target', () => view.focus(current.targets[0].address));
  const bufferFocus = button('Find buffer sticker', 'buffer', () => view.focus('UFR'));
  const helperFocus = button('Find helper sticker', 'helper', () => view.focus(D.stickers[current.helperLetter].label));
  focusControls.append(targetFocus, bufferFocus, helperFocus); root.append(focusControls);

  const playback = el('div', undefined, 'th-actions th-playback');
  const previous = button('Previous move', 'previous', () => move(-1));
  const playButton = button('Play solution', 'play', play, 'primary');
  const next = button('Next move', 'next', () => move(1));
  const styleField = field('Cube style', 'cube-style');
  C.appearance?.bindSelect(styleField.input); cameraControls.append(styleField.label);
  const speedField = field('Speed', 'speed');
  for (const value of [0.25, 0.5, 1, 2]) {
    const option = el('option', value + '×'); option.value = String(value); speedField.input.append(option);
  }
  playback.append(previous, playButton, next, speedField.label); root.append(playback);
  const status = el('p', undefined, 'th-status'); status.id = 'th-status'; status.setAttribute('role', 'status'); root.append(status);
  const phase = el('p', undefined, 'th-phase'); phase.id = 'th-phase'; root.append(phase);
  const jumps = el('div', undefined, 'th-actions th-jumps');
  jumps.append(button('Reset twist', 'reset', () => jump(0)));
  const halfway = button('After first commutator', 'halfway', () => jump(boundaries[1]));
  jumps.append(halfway, button('See solved result', 'end', () => jump(current.solution.length))); root.append(jumps);
  const checks = el('div', undefined, 'th-checks'); checks.id = 'th-checks'; root.append(checks);
  const blocks = el('div', undefined, 'th-blocks'); blocks.id = 'th-blocks'; root.append(blocks);

  const explanation = el('details'), summary = el('summary', 'Why two commutators fix a twist');
  explanation.append(summary);
  const why = el('p'); explanation.append(why);
  explanation.append(el('p', 'The first block deliberately moves pieces out of place. Complete the second block: the helper and every edge return. Stop at the end of the full recipe, not when just one sticker looks solved.'));
  root.append(explanation);
  const directions = el('details'); directions.append(el('summary', 'Clockwise from which viewpoint?'));
  const directionText = el('p'); directionText.id = 'th-direction'; directions.append(directionText);
  directions.append(el('p', 'Look straight at the corner from outside the cube, along the line from that corner toward the cube’s center. A corner twist is a 120° turn about that line; it is not a face turn. Use the sticker address above to match the case even after orbiting the 3D picture.'));
  root.append(directions);
  const practice = el('details'); practice.append(el('summary', 'Make this practice case on a real cube'));
  practice.append(el('p', 'Start solved in the same fixed hold. Execute this inverse recipe to create the displayed target twist and the compensating buffer twist. Then execute the solution above.'));
  const scramble = el('code', undefined, 'th-scramble'); scramble.id = 'th-scramble'; practice.append(scramble); root.append(practice);
  root.append(el('p', 'Your case, speed and move position are saved on this device and included in your Cube Pocket backup.', 'th-small'));

  function tracked() { return [current.targets[0].address, 'UFR', D.stickers[current.helperLetter].label]; }
  function viewOptions() {
    return { tracked: tracked(), labels: [corner, 'C', current.helperLetter], buffer: 'UFR', destination: current.targets[0].address };
  }
  function save() {
    S?.update(s => { s.ui.legacy = { ...s.ui.legacy, [KEY]: { version: 1, corner, side, speed, step } }; });
  }
  function stop() { epoch++; playing = false; busy = false; animation = null; }
  function fillSides() {
    const descriptor = T.corners.find(c => c.letter === corner);
    sideField.input.replaceChildren();
    for (const option of descriptor.options) {
      const node = el('option', option.faceName + ' face · ' + option.sideLetter + ' / ' + option.address);
      node.value = option.sideLetter; sideField.input.append(node);
    }
    if (!descriptor.sideLetters.includes(side)) side = descriptor.sideLetters[0];
    sideField.input.value = side;
  }
  function diagram(title, state) {
    const card = el('div', undefined, 'th-diagram'); card.append(el('h4', title));
    const row = el('div', undefined, 'th-sticker-row');
    const target = current.targets[0], targetHome = home(target.address);
    const addresses = [target.address, ...C.home.filter(s => C.same(s.home, targetHome.home) && s.id !== target.address).map(s => s.id)];
    for (const address of addresses) {
      const sticker = state.find(s => C.address(s.p, s.n) === address);
      const tile = el('div', undefined, 'th-sticker' + (sticker.id === target.address ? ' th-marker' : ''));
      tile.append(el('span', faceNames[address[0]] + ' slot', 'th-slot-face'));
      tile.append(el('strong', labels[sticker.id]));
      tile.append(el('span', slotName(address), 'th-slot-address'));
      if (sticker.id === target.address) tile.append(el('span', 'U/D sticker', 'th-sticker-note'));
      row.append(tile);
    }
    card.append(row); return card;
  }
  function prepare(restoredStep = 0) {
    stop(); current = T.create({ corner, side });
    let state = current.startState; frames = [state];
    for (const m of current.solution) { state = C.apply(state, m); frames.push(state); }
    step = Math.max(0, Math.min(current.solution.length, restoredStep));
    cornerField.input.value = corner; sideField.input.value = side; speedField.input.value = String(speed);
    const target = current.targets[0], helper = current.helperLetter;
    matchNote.textContent = 'Find sticker ' + corner + ' (the ' + faceNames[target.address[0]] + '-face sticker). It is on the ' + target.faceName + ' face at ' + slotName(target.sideAddress) + '. Bring it back to ' + slotName(target.address) + '.';
    compare.replaceChildren(diagram('Starting twist · match this', frames[0]), diagram('Goal · all three stickers home', C.home));
    pairTag.textContent = current.pair;
    recipeText.textContent = 'Correction pair ' + current.pair + ': execute ' + current.blocks.map(b => b.pair).join(', then ') + '. Helper ' + helper + ' is borrowed and restored. This is the correction for the displayed starting twist, not an extra pair to add to an existing memo.';
    practiceNote.textContent = 'This isolated practice cube starts with ' + target.address + ' twisted and C / UFR twisted the opposite way. Blue tracks your target’s U/D sticker; orange tracks the buffer’s U sticker; purple tracks the helper.';
    why.textContent = 'The two letters ' + current.pair.split('').join(' and ') + ' are on the same corner, so they cannot be the two targets of an ordinary three-corner cycle. Split the pair using helper ' + helper + ': ' + current.blocks.map(b => b.pair).join(' + ') + '. The helper cancels out; the target and buffer turn in opposite directions.';
    directionText.textContent = 'In the starting case, the selected corner is twisted ' + target.direction + ' from solved. To correct it, its net twist must be ' + target.solveDirection + '. These directions use the outside-to-center viewpoint below, not the screen camera.';
    scramble.textContent = pretty(current.scramble);
    boundaries = [0]; blockNodes = []; tokenNodes = []; blocks.replaceChildren();
    current.blocks.forEach((block, index) => {
      const item = el('article', undefined, 'th-block');
      item.append(el('h4', (index + 1) + ' · Ordinary pair ' + block.pair));
      const code = el('code');
      for (const m of block.moves) { const token = el('span', pretty([m])); tokenNodes.push(token); code.append(token); }
      item.append(code); blocks.append(item); blockNodes.push(item);
      boundaries.push(boundaries.at(-1) + block.moves.length);
    });
    render(); view.focus(target.address); save();
  }
  function render() {
    const state = frames[step], complete = step === current.solution.length && !busy;
    view.set(state, viewOptions(), animation);
    status.textContent = busy ? 'Turning ' + pretty([animation.move]) + ' · move ' + (animation.index + 1) + ' / ' + current.solution.length :
      complete ? (C.moved(state).length === 0 ? 'Solved: all 54 stickers are home.' : 'Check the case: some stickers are not home.') : 'Move ' + step + ' / ' + current.solution.length;
    phase.textContent = step === 0 && !busy ? 'Start: match the target twist, then play both blocks.' : complete ? 'Target restored. Buffer restored. Helper restored. Every edge restored.' :
      step === boundaries[1] && !busy ? 'First commutator complete. The cube is deliberately unfinished; the second commutator restores the helper and finishes the twist.' :
      'Block ' + ((busy ? animation.index : step) < boundaries[1] ? '1: borrow the helper.' : '2: return the helper and finish the twist.');
    const target = current.targets[0], targetAddress = position(state, target.address), helperAddress = position(state, D.stickers[current.helperLetter].label);
    targetFocus.textContent = 'Find ' + corner + ' · at ' + (labels[targetAddress] || targetAddress);
    bufferFocus.textContent = 'Find C · at ' + (labels[position(state, 'UFR')] || position(state, 'UFR'));
    helperFocus.textContent = 'Find helper ' + current.helperLetter + ' · at ' + (labels[helperAddress] || helperAddress);
    checks.replaceChildren();
    const facts = [
      ['Target corner', cornerHome(state, target.address) ? 'All three stickers home' : 'U/D sticker at ' + slotName(targetAddress)],
      ['Buffer C / UFR', cornerHome(state, 'UFR') ? 'All three stickers home' : 'Still carries orientation work'],
      ['Helper + edges', cornerHome(state, D.stickers[current.helperLetter].label) && state.filter(s => s.home.filter(Boolean).length === 2).every(atHome) ? 'Home' : 'Temporarily displaced; complete both blocks']
    ];
    for (const [heading, message] of facts) { const card = el('div'); card.append(el('strong', heading), el('span', message)); checks.append(card); }
    const active = busy ? animation.index : Math.max(0, step - 1);
    tokenNodes.forEach((token, index) => { token.className = (index < step ? 'played ' : '') + (busy && index === animation.index ? 'turning' : ''); });
    blockNodes.forEach((node, index) => node.classList.toggle('active', active >= boundaries[index] && active < boundaries[index + 1]));
    previous.disabled = busy || playing || step === 0;
    next.disabled = busy || playing || step === current.solution.length;
    playButton.disabled = busy && !playing;
    playButton.textContent = playing ? 'Pause' : complete ? 'Replay solution' : 'Play solution';
  }
  function jump(destination) {
    stop(); step = Math.max(0, Math.min(current.solution.length, destination)); render(); save();
  }
  function revealCube() {
    const rect = svg.getBoundingClientRect();
    if (rect.top < 4 || rect.bottom > (window.innerHeight || 800) - 12) svg.scrollIntoView?.({ block: 'start', behavior: 'instant' });
  }
  async function move(delta, token = epoch) {
    if (busy || step + delta < 0 || step + delta > current.solution.length) return;
    if (!playing) revealCube();
    const index = delta > 0 ? step : step - 1;
    const moveText = delta > 0 ? current.solution[index] : C.inverseMove(current.solution[index]);
    const info = C.info(moveText);
    const duration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 500 / speed;
    animation = { ...info, angle: 0, move: moveText, index }; busy = true; render();
    await new Promise(resolve => {
      let start;
      function tick(time) {
        if (token !== epoch) { resolve(); return; }
        start ??= time;
        const fraction = duration ? Math.min(1, (time - start) / duration) : 1;
        animation.angle = info.angle * (0.5 - Math.cos(Math.PI * fraction) / 2);
        view.set(frames[step], viewOptions(), animation);
        if (fraction < 1) requestAnimationFrame(tick); else resolve();
      }
      requestAnimationFrame(tick);
    });
    if (token !== epoch) return;
    step += delta; busy = false; animation = null; render(); save();
  }
  async function play() {
    if (playing) { stop(); render(); save(); return; }
    if (busy) return;
    if (step === current.solution.length) step = 0;
    revealCube(); playing = true; const token = ++epoch; render();
    while (playing && token === epoch && step < current.solution.length) await move(1, token);
    if (token === epoch) { playing = false; render(); save(); }
  }
  cornerField.input.addEventListener('change', event => { corner = event.target.value; fillSides(); prepare(); });
  sideField.input.addEventListener('change', event => { side = event.target.value; prepare(); });
  speedField.input.addEventListener('change', event => { speed = Number(event.target.value); save(); });
  const saved = S?.get().ui.legacy?.[KEY];
  if (saved) {
    if (T.corners.some(c => c.letter === saved.corner)) corner = saved.corner;
    if (typeof saved.side === 'string') side = saved.side;
    if ([0.25, 0.5, 1, 2].includes(saved.speed)) speed = saved.speed;
  }
  fillSides(); prepare(saved && Number.isInteger(saved.step) ? saved.step : 0);
  const freePlay = C.mountFreePlay?.({anchor:svg,getState:()=>frames[step],getTracked:tracked,pause:()=>{stop();render();},speed:()=>speed,title:'Play with this corner twist'});
  window.TwistHelperDebug = { freePlay, getState: () => ({ corner, side, speed, step, current, frames, playing, busy }), move, play, jump };
})();
