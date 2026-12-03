/* A compact, model-driven companion to the three-dimensional lesson cube. */
(function (global) {
  'use strict';
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const clean = value => value === undefined || value === null ? '' : String(value);
  const slot = (letter, address) => letter && letter !== address ? letter + ' · ' + address : clean(address || letter);
  const isInsertion = stage => ['open', 'load', 'close', 'insertion'].includes(stage);

  class MechanismCoach {
    constructor(root, callbacks = {}) {
      if (!root) throw new Error('MechanismCoach needs a container.');
      this.root = root;
      this.callbacks = callbacks;
      this.model = null;
      this.signature = '';
      root.classList.add('mechanism-coach');
      root.setAttribute('aria-label', 'See the insertion and interchange mechanism');
      this.heading = element('div', undefined, 'mc-heading');
      this.heading.append(element('span', 'Follow the idea', 'mc-eyebrow'));
      this.narrative = element('p', undefined, 'mc-narrative');
      this.narrative.id = 'mechanism-narrative';
      this.heading.append(this.narrative);
      root.append(this.heading);

      this.roles = element('div', undefined, 'mc-roles');
      this.roles.setAttribute('aria-label', 'The three places to keep track of');
      root.append(this.roles);
      this.body = element('div', undefined, 'mc-body');
      this.layerCard = element('section', undefined, 'mc-layer-card');
      this.layerTitle = element('h3');
      this.layerTitle.id = 'mechanism-layer-title';
      this.layerCard.setAttribute('aria-labelledby', this.layerTitle.id);
      this.layerCard.append(this.layerTitle);
      this.orientation = element('p', undefined, 'mc-orientation');
      this.layerCard.append(this.orientation);
      this.grid = element('div', undefined, 'mc-layer-grid');
      this.grid.id = 'mechanism-layer-grid';
      this.grid.setAttribute('role', 'list');
      this.layerCard.append(this.grid);
      this.comparison = element('p', undefined, 'mc-comparison');
      this.comparison.id = 'mechanism-layer-check';
      this.layerCard.append(this.comparison);
      this.mapNote = element('p', 'Badges locate corner pieces. A marked sticker can face a side of this layer.', 'mc-small');
      this.layerCard.append(this.mapNote);
      this.body.append(this.layerCard);

      this.storyCard = element('section', undefined, 'mc-story-card');
      const storyHead = element('div', undefined, 'mc-story-heading');
      const storyTitle = element('h3', 'A working insertion');
      storyTitle.id = 'mechanism-story-title';
      this.storyCard.setAttribute('aria-labelledby', storyTitle.id);
      storyHead.append(storyTitle);
      this.storyCard.append(storyHead);
      this.storyHint = element('p', 'Tap a reference frame. Filled badge = the sticker. Outlined box = its slot.', 'mc-small');
      this.storyCard.append(this.storyHint);
      this.storyGrid = element('div', undefined, 'mc-story-grid');
      this.storyGrid.id = 'mechanism-story';
      this.storyCard.append(this.storyGrid);
      this.storyCaption = element('p', undefined, 'mc-story-caption');
      this.storyCaption.id = 'mechanism-story-caption';
      this.storyCard.append(this.storyCaption);
      this.body.append(this.storyCard);
      root.append(this.body);

      this.transfer = element('div', undefined, 'mc-transfer');
      this.transfer.id = 'mechanism-transfer';
      root.append(this.transfer);
    }

    marker(letter, identity, className = '') {
      const node = element('span', clean(letter), 'mc-marker ' + className);
      const lesson = global.CUBE_LESSONS?.lessons?.find(item => item.pair === this.model?.pair);
      const index = lesson ? ['UFR', ...lesson.targets].indexOf(identity) : -1;
      if (index >= 0) node.style.setProperty('--mc-marker', 'var(--viz-series-' + (index + 1) + ')');
      return node;
    }

    role(label, letter, address, identity) {
      const item = element('div', undefined, 'mc-role');
      item.append(element('span', label, 'mc-role-label'));
      const value = element('span', undefined, 'mc-role-value');
      if (identity) value.append(this.marker(letter, identity));
      value.append(element('span', identity ? 'at ' + slot(this.model.roles.outside.slotLetter, address) : slot(letter, address)));
      item.append(value);
      return item;
    }

    render(model) {
      if (!model) return;
      this.model = model;
      // The parent updates at turn boundaries. Do not rebuild a panel for every
      // camera redraw or in-flight animation frame.
      const signature = JSON.stringify({
        pair: model.pair, stage: model.stage, narrative: model.narrative,
        roles: model.roles, layer: model.layer, story: model.story?.map(frame => ({
          index: frame.index, name: frame.name, outsideAddress: frame.outsideAddress,
          outsideSlotLetter: frame.outsideSlotLetter, narrative: frame.narrative
        })), currentStoryIndex: model.currentStoryIndex, storyAvailable: model.storyAvailable,
        block: model.block ? {
          name: model.block.name, start: model.block.start, end: model.block.end, status: model.block.status,
          sharedBefore: model.block.sharedBefore, sharedAfter: model.block.sharedAfter,
          narrative: model.block.narrative
        } : null
      });
      if (signature === this.signature) return;
      this.signature = signature;
      const roles = model.roles || {}, layer = model.layer || {};
      const cues = {
        geometry: 'Two actions meet at one shared slot.',
        interchange: 'One layer turn connects two targets.',
        open: 'Open a route. Track both marked stickers.',
        load: 'Load the entrance from the sticker’s current location.',
        close: 'Close the route with a new passenger.',
        insertion: 'Open a route → load → close.',
        order: 'The order decides which passenger takes each route.',
        full: 'The route reverses. Its passenger changes.',
        solve: 'The same routes carry the scrambled occupants home.',
        trace: 'Follow the memo cycle before choosing your moves.',
        scramble: 'Build the practice position, then trace its cycle.'
      };
      this.narrative.textContent = layer.available === false && !['trace', 'scramble'].includes(model.stage)
        ? 'Follow the setup to reveal the working layer.'
        : cues[model.stage] || 'Open a route → load → close.';
      this.roles.replaceChildren();
      if (roles.outside) this.roles.append(this.role(layer.available === false ? 'Tracked sticker' : ['full','order','solve'].includes(model.stage) ? 'Reference outside sticker' : 'Outside sticker', roles.outside.letter, roles.outside.address, roles.outside.identity));
      if (layer.available !== false && roles.shared) this.roles.append(this.role('Shared slot', roles.shared.letter, roles.shared.address));
      if (layer.available !== false && roles.entrance) this.roles.append(this.role('Entrance after Open', roles.entrance.letter, roles.entrance.address));
      this.layerCard.hidden = layer.available === false;
      this.layerTitle.textContent = (layer.name || model.geometry?.workingLayer || '') + ' interchange layer';
      this.orientation.textContent = layer.name === 'D' ? 'Looking up from below · Front at top' : 'Looking down from above · Front at bottom';
      this.grid.replaceChildren();
      const cells = layer.cells || [];
      for (const cell of cells) {
        const tile = element('div', undefined, 'mc-layer-cell' + (cell.isShared ? ' mc-shared' : '') + (cell.changed ? ' mc-changed' : ' mc-restored'));
        tile.dataset.index = clean(cell.index);
        tile.dataset.shared = String(!!cell.isShared);
        tile.dataset.changed = String(!!cell.changed);
        tile.setAttribute('role', 'listitem');
        const face = element('span', undefined, 'mc-cell-main');
        if (cell.tracked?.length) {
          for (const tracked of cell.tracked) {
            const badge = this.marker(tracked.letter, tracked.identity);
            badge.setAttribute('title', tracked.letter + ' sticker is at ' + slot(tracked.slotLetter, tracked.address));
            face.append(badge);
          }
        } else {
          face.append(element('span', cell.index === 4 ? (layer.name || '') : (cell.row % 2 === 0 && cell.col % 2 === 0 ? 'corner' : 'edge'), 'mc-piece-kind'));
        }
        tile.append(face);
        const stateText = cell.isShared ? 'shared slot' : cell.changed ? 'moved' : 'same';
        tile.append(element('span', stateText, 'mc-cell-status'));
        const badges = (cell.tracked || []).map(t => t.letter + ' sticker at ' + t.address).join('; ');
        tile.setAttribute('aria-label', 'Layer location ' + cell.address + ': ' + (badges || 'unmarked piece') + '; ' + stateText + '.');
        this.grid.append(tile);
      }
      const restorationRelevant = layer.restorationRelevant ?? isInsertion(model.stage);
      this.comparison.classList.toggle('mc-all-restored', restorationRelevant && layer.restoredCount === layer.protectedCount);
      this.comparison.textContent = restorationRelevant ? (layer.comparisonLabel || 'Other layer pieces restored: ' + layer.restoredCount + ' / ' + layer.protectedCount) + '. Compare with the start of the insertion.' : 'Fixed positions; badges travel with their pieces.';
      this.body.classList.toggle('mc-no-layer', layer.available === false);

      this.storyHint.textContent=['full','order','solve'].includes(model.stage)?'Reference insertion from the setup position. Tap a frame to return to that demo. The current block may carry a different sticker.':'Tap a reference frame. Filled badge = the sticker. Outlined box = its slot.';
      const hasStory = model.storyAvailable !== false && Array.isArray(model.story) && model.story.length;
      this.storyGrid.replaceChildren();
      this.storyHint.hidden = !hasStory;
      if (hasStory) {
        for (const frame of model.story) {
          const active = model.currentStoryIndex === frame.index;
          const card = element('button', undefined, 'mc-frame' + (active ? ' mc-frame-active' : ''));
          card.type = 'button';
          card.dataset.frame = clean(frame.index);
          card.setAttribute('aria-pressed', String(active));
          card.setAttribute('aria-label', 'Show insertion ' + frame.name + ': sticker ' + roles.outside?.letter + ' at ' + slot(frame.outsideSlotLetter, frame.outsideAddress));
          card.append(element('span', frame.name, 'mc-frame-name'));
          const picture = element('span', undefined, 'mc-frame-picture');
          picture.append(this.marker(roles.outside?.letter || '', roles.outside?.identity));
          picture.append(element('span', 'at', 'mc-at'));
          picture.append(element('span', clean(frame.outsideSlotLetter || frame.outsideAddress), 'mc-slot'));
          card.append(picture, element('span', frame.outsideAddress, 'mc-frame-address'));
          card.append(element('span', ['Locate', 'Expose entrance', 'Load entrance', 'Return to layer'][frame.index], 'mc-frame-action'));
          card.addEventListener('click', () => this.callbacks.jumpInsertion?.(frame.index));
          this.storyGrid.append(card);
        }
        const activeFrame = model.story.find(frame => frame.index === model.currentStoryIndex);
        this.storyCaption.textContent = activeFrame?.narrative || 'One sticker enters the shared slot. The other eight pieces of the interchange layer must return after Close.';
      } else {
        this.storyCaption.textContent = model.stage === 'trace' || model.stage === 'scramble' ? 'Tracing follows the scrambled occupants. Return to the insertion demo to study how the mechanism is built.' : 'First apply the setup. Then inspect the insertion in its new working positions.';
        const action = element('button', model.stage === 'geometry' || model.stage === 'setup' ? 'See the setup' : 'See the insertion', 'mc-revisit');
        action.type = 'button';
        action.addEventListener('click', () => this.callbacks.showStage?.(model.stage === 'geometry' || model.stage === 'setup' ? 'setup' : 'insertion'));
        this.storyGrid.append(action);
      }

      this.transfer.replaceChildren();
      const block = model.block;
      this.transfer.hidden = !block?.sharedBefore || layer.available === false;
      if (block?.sharedBefore) {
        this.transfer.append(element('span', 'Shared-slot occupants · ' + block.name, 'mc-transfer-title'));
        const line = element('div', undefined, 'mc-transfer-line');
        const before = element('span', undefined, 'mc-occupant');
        before.append(element('span', 'At block start'), this.marker(block.sharedBefore.letter, block.sharedBefore.identity));
        const separator = element('span', 'then', 'mc-at');
        const after = element('span', undefined, 'mc-occupant');
        after.append(element('span', block.status === 'complete' ? 'At block end' : 'At block end (preview)'), this.marker(block.sharedAfter?.letter || '', block.sharedAfter?.identity));
        line.append(before, separator, after);
        this.transfer.append(line);
      }
    }
  }

  global.MechanismCoach = MechanismCoach;
})(window);
