(() => {
  'use strict';
  const root = document.getElementById('notation');
  if (!root) return;
  const $ = id => root.querySelector('#' + id);
  const data = window.CORNER_CASES && window.CORNER_CASES.stickers;
  if (!data) {
    $('nt-explanation').textContent = 'The sticker map could not load. Reload the guide to restore this lesson.';
    return;
  }
  const names = { U:'up', D:'down', F:'front', B:'back', R:'right', L:'left' };
  const colors = { U:'#f2f3f1', D:'#f1cd3a', F:'#46ab77', B:'#68a4de', R:'#ed7277', L:'#f5a752' };
  const faces = [
    { axis:'UD', points:'220,54 347,119 220,185 93,119', x:220, y:116 },
    { axis:'FB', points:'93,119 220,185 220,337 93,270', x:156, y:225 },
    { axis:'RL', points:'220,185 347,119 347,270 220,337', x:284, y:225 }
  ];
  const records = Object.entries(data).map(([letter, sticker]) => ({ letter, ...sticker }));
  const cube = window.CubeLab;
  const contextView = cube ? new cube.View($('nt-whole-cube'), null) : null;
  if (!contextView) $('nt-context').hidden = true;
  const pieceKey = letters => [...letters].sort().join('');
  let piece = 'DFR', selected = 'F';
  const ns = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, text) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function sticker(face) {
    return records.find(item => item.piece === pieceKey(piece) && item.label[0] === face);
  }
  function select(face, clearMessage = true) {
    selected = face;
    if (clearMessage) {
      $('nt-address-message').textContent = 'The first letter selects the face. The other two locate the corner.';
      $('nt-address-message').dataset.error = 'false';
      $('nt-address-input').removeAttribute('aria-invalid');
    }
    render();
  }
  function render() {
    const chosen = sticker(selected);
    const order = faces.map(face => [...piece].find(letter => face.axis.includes(letter)));
    const current = order.map(sticker);
    $('nt-piece').value = piece;
    $('nt-first').textContent = chosen.label[0];
    $('nt-rest').textContent = chosen.label.slice(1);
    $('nt-letter').textContent = chosen.letter;
    $('nt-address-input').value = chosen.label;
    $('nt-explanation').textContent = chosen.label[0] + ' = the ' + names[chosen.label[0]] + ' sticker. ' + chosen.label.slice(1).split('').join(' + ') + ' locate this corner beside the ' + chosen.label.slice(1).split('').map(face => names[face]).join(' and ') + ' faces.';
    $('nt-same-piece').textContent = current.map(item => item.label).join(', ') + ' are three different stickers on the same corner piece.';
    if (contextView) {
      contextView.set(cube.home, [chosen.label]);
      contextView.camera(Math.atan2(chosen.p[0], chosen.p[2]), chosen.p[1] > 0 ? .48 : -.48);
      $('nt-whole-cube').setAttribute('aria-label', 'Whole 3×3 cube with sticker ' + chosen.label + ', Speffz ' + chosen.letter + ', marked 1');
      $('nt-context-caption').textContent = '1 marks ' + chosen.label + ' on the whole cube. The view turns to show its corner; you can drag to inspect it.';
    }
    const diagram = $('nt-corner');
    diagram.replaceChildren(svg('title', {}, 'One ' + piece + ' corner; ' + chosen.label + ' selected'), svg('desc', {}, 'Three colored faces meet on this corner. The first letter of an address identifies a sticker; all three letters together identify its corner.'));
    $('nt-face-buttons').replaceChildren();
    faces.forEach((geometry, index) => {
      const item = current[index], face = item.label[0], pressed = face === selected;
      const shape = svg('polygon', { points:geometry.points, fill:colors[face], class:'nt-corner-face', role:'button', tabindex:'0', 'data-face':face, 'aria-label':item.label + ', ' + names[face] + ' sticker, Speffz ' + item.letter, 'aria-pressed':String(pressed) });
      const chooseShape = () => { select(face); diagram.querySelector('[data-face="' + face + '"]').focus(); };
      shape.addEventListener('click', chooseShape);
      shape.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); chooseShape(); }
      });
      diagram.append(shape, svg('text', { x:geometry.x, y:geometry.y, class:'nt-svg-label', 'font-size':'27' }, item.label), svg('text', { x:geometry.x, y:geometry.y + 28, class:'nt-svg-label', 'font-size':'17' }, 'Speffz ' + item.letter));
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'nt-face-button';
      button.setAttribute('data-face', face);
      button.setAttribute('aria-pressed', String(pressed));
      const strong = document.createElement('strong'); strong.textContent = item.label;
      const small = document.createElement('small'); small.textContent = names[face] + ' · ' + item.letter;
      button.append(strong, small);
      button.addEventListener('click', () => { select(face); $('nt-face-buttons').querySelector('[data-face="' + face + '"]').focus(); });
      $('nt-face-buttons').append(button);
    });
  }
  $('nt-piece').addEventListener('change', event => {
    piece = event.target.value;
    if (!piece.includes(selected)) selected = piece[0];
    select(selected);
  });
  $('nt-address-form').addEventListener('submit', event => {
    event.preventDefault();
    const value = $('nt-address-input').value.trim().toUpperCase();
    let error = '';
    if (/\s/.test(value)) error = 'Spaces make this look like a move list. For a sticker address, type three touching faces together, such as FDR.';
    else if (!/^[UDFBRL]{3}$/.test(value)) error = 'Use exactly three face letters: U, D, F, B, R, or L. Example: FDR.';
    else if (new Set(value).size !== 3) error = 'A corner meets three different faces. A repeated face cannot locate a corner.';
    else {
      const opposite = ['UD','FB','RL'].find(pair => [...pair].every(face => value.includes(face)));
      if (opposite) error = opposite[0] + ' and ' + opposite[1] + ' are opposite faces. No corner touches both, so ' + value + ' cannot name a corner sticker.';
    }
    if (error) {
      $('nt-address-message').textContent = error;
      $('nt-address-message').dataset.error = 'true';
      $('nt-address-input').setAttribute('aria-invalid', 'true');
      return;
    }
    piece = [...$('nt-piece').options].map(option => option.value).find(candidate => pieceKey(candidate) === pieceKey(value));
    selected = value[0];
    render();
    const canonical = sticker(selected).label;
    $('nt-address-message').textContent = value === canonical ? canonical + ' selects the ' + names[selected] + ' sticker on this corner.' : value + ' and ' + canonical + ' name the same sticker. The first letter stays ' + selected + '; the last two letters identify the same corner in either order.';
    $('nt-address-message').dataset.error = 'false';
    $('nt-address-input').removeAttribute('aria-invalid');
  });
  render();
})();
