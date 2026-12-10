(function (global) {
  'use strict';
  const C = global.CubeLab;
  if (!C) throw new Error('Load cube-visual.js before discovery-view.js.');
  const NS = 'http://www.w3.org/2000/svg';
  const BG = 'var(--background)', FG = 'var(--foreground)', BORDER = 'var(--border)';
  const SERIES = [1, 2, 3].map(n => `var(--viz-series-${n})`);
  const HOME = new Map(C.home.map(s => [s.id, s]));
  const LETTERS = Object.freeze({
    UBL: 'A', UBR: 'B', UFR: 'C', UFL: 'D',
    LUB: 'E', LUF: 'F', LDF: 'G', LDB: 'H',
    FUL: 'I', FUR: 'J', FDR: 'K', FDL: 'L',
    RUF: 'M', RUB: 'N', RDB: 'O', RDF: 'P',
    BUR: 'Q', BUL: 'R', BDL: 'S', BDR: 'T',
    DFL: 'U', DFR: 'V', DBR: 'W', DBL: 'X'
  });
  const PRESETS = {
    front: { yaw: 0.57, pitch: 0.48, panX: 0, panY: 0 },
    back: { yaw: 0.57 + Math.PI, pitch: -0.48, panX: 0, panY: 0 },
    U: { yaw: 0.57, pitch: 0.78, panX: 0, panY: 0 },
    D: { yaw: 0.57, pitch: -0.78, panX: 0, panY: 0 }
  };
  let nextViewId = 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const mix = (color, percent) => `color-mix(in srgb,${color} ${percent}%,${BG})`;
  const points = vertices => vertices.map(p => p.slice(0, 2).join(',')).join(' ');

  function el(tag, attributes = {}, content) {
    const node = document.createElementNS(NS, tag);
    node.setAttribute('class', 'dv-' + tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function slotAddress(p, n) {
    if ([...p, ...n].some(v => Math.abs(v - Math.round(v)) > 1e-6)) return '';
    return C.address(p.map(Math.round), n.map(Math.round));
  }

  function depthAt(point, polygon) {
    for (let i = 1; i + 1 < polygon.length; i++) {
      const [a, b, c] = [polygon[0], polygon[i], polygon[i + 1]];
      const denominator = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(denominator) < 1e-8) continue;
      const u = ((b[1] - c[1]) * (point[0] - c[0]) + (c[0] - b[0]) * (point[1] - c[1])) / denominator;
      const v = ((c[1] - a[1]) * (point[0] - c[0]) + (a[0] - c[0]) * (point[1] - c[1])) / denominator;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001) return u * a[2] + v * b[2] + (1 - u - v) * c[2];
    }
    return null;
  }

  // Track one physical sticker, never a fixed slot. In particular the sticker
  // carried by A′ need not be the sticker that A inserted before B happened.
  function traceMotion(trail) {
    if (!trail || !Array.isArray(trail.state) || !Array.isArray(trail.moves)) return null;
    let sticker = trail.state.find(s => s.id === trail.identity);
    if (!sticker || trail.moves.some(move => typeof move !== 'string' || !/^[UDRLFB]('|2)?$/.test(move))) return null;
    const sample = (p, n) => ({ p: p.slice(), n: n.slice(), point: p.map((v, i) => v + n[i] * 0.54) });
    const snapshot = s => ({ ...sample(s.p, s.n), slot: C.address(s.p, s.n) });
    const start = snapshot(sticker), segments = [];
    trail.moves.forEach((move, moveIndex) => {
      const turn = C.info(move), from = snapshot(sticker);
      if (sticker.p[turn.axis] === turn.layer) {
        const count = Math.max(12, Math.ceil(Math.abs(turn.angle) / (Math.PI / 24)));
        const samples = Array.from({ length: count + 1 }, (_, i) => {
          const angle = turn.angle * i / count;
          return sample(C.rotate(sticker.p, turn.axis, angle), C.rotate(sticker.n, turn.axis, angle));
        });
        sticker = C.apply([sticker], move)[0];
        // A center sticker spinning in place has no positional path to draw.
        if (samples.some(s => Math.hypot(...s.point.map((v, i) => v - from.point[i])) > 1e-6)) {
          segments.push({ move, moveIndex, from, to: snapshot(sticker), samples });
        }
      }
    });
    return { identity: trail.identity, start, end: snapshot(sticker), segments };
  }

  class DiscoveryView {
    constructor(svg) {
      if (!svg) throw new Error('DiscoveryView needs an SVG element.');
      this.svg = svg;
      this.state = C.home;
      this.options = {};
      this.anim = null;
      this.cam = { ...PRESETS.front };
      this.dragMode = 'rotate';
      this.trackingMode = 'normal';
      this.xray = false;
      this.transparent = false;
      this.visibleLabels = new Set();
      this.width = 0;
      this.viewId = ++nextViewId;
      this.trailCache = null;
      svg.setAttribute('role', 'img');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      Object.assign(svg.style, { display: 'block', width: '100%', minWidth: '0', height: 'auto', touchAction: 'none', cursor: 'grab' });
      let drag = null;
      svg.addEventListener('pointerdown', event => {
        if (event.button !== undefined && event.button !== 0) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        try { svg.setPointerCapture?.(event.pointerId); } catch (_) { /* Detached preview. */ }
        svg.style.cursor = 'grabbing';
        event.preventDefault();
      });
      svg.addEventListener('pointermove', event => {
        if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.id)) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        drag.x = event.clientX;
        drag.y = event.clientY;
        if (event.shiftKey || this.dragMode === 'pan') {
          this.cam.panX = clamp(this.cam.panX + dx, -this.width * 0.24, this.width * 0.24);
          this.cam.panY = clamp(this.cam.panY + dy, -this.height * 0.24, this.height * 0.24);
        } else {
          this.cam.yaw -= dx * 0.009;
          this.cam.pitch = clamp(this.cam.pitch + dy * 0.009, -1.43, 1.43);
        }
        this.draw();
      });
      const stop = () => { drag = null; svg.style.cursor = 'grab'; };
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(name, stop);
      if (global.ResizeObserver) {
        this.resizeObserver = new global.ResizeObserver(() => {
          if (Math.abs(this.measureWidth() - this.width) > 0.5) this.draw();
        });
        this.resizeObserver.observe(svg.parentElement || svg);
      }
      this.unsubscribeAppearance = C.appearance?.subscribe(() => this.draw());
      this.draw();
    }

    measureWidth() {
      return Math.max(1, this.svg.getBoundingClientRect?.().width || this.svg.parentElement?.getBoundingClientRect?.().width || this.svg.clientWidth || 600);
    }

    themeFontBase() {
      const style = global.getComputedStyle?.(this.svg);
      const token = style?.getPropertyValue('--font-size-base')?.trim() || '';
      const inherited = parseFloat(style?.fontSize) || 16;
      let base = parseFloat(token);
      if (!Number.isFinite(base)) return inherited;
      if (/rem$/.test(token)) base *= document.documentElement ? parseFloat(global.getComputedStyle?.(document.documentElement)?.fontSize) || 16 : 16;
      else if (/em$/.test(token)) base *= inherited;
      else if (/%$/.test(token)) base *= inherited / 100;
      return base > 0 ? base : inherited;
    }

    set(state, options = {}, anim = null) {
      this.state = state;
      this.options = options || {};
      this.anim = anim;
      this.draw();
      return this;
    }

    camera(preset = 'front') {
      this.cam = { ...(PRESETS[preset] || PRESETS.front) };
      this.draw();
      return this;
    }

    reset() { return this.camera('front'); }
    layer(face) { return this.camera(face === 'D' ? 'D' : 'U'); }
    setDragMode(mode) { this.dragMode = mode === 'pan' ? 'pan' : 'rotate'; this.draw(); return this; }
    setTrackingMode(mode) {
      this.trackingMode = ['normal', 'labels', 'transparent'].includes(mode) ? mode : 'normal';
      this.xray = this.trackingMode !== 'normal';
      this.transparent = this.trackingMode === 'transparent';
      this.draw();
      return this;
    }
    setXray(value) { return this.setTrackingMode(value ? 'transparent' : 'normal'); }
    getCamera() { return { ...this.cam }; }
    visible(id) { return this.visibleLabels.has(id); }

    motionGeometry(trail) {
      if (!trail) return null;
      const moves = Array.isArray(trail.moves) ? trail.moves.join(' ') : '';
      const cached = this.trailCache;
      if (cached && cached.state === trail.state && cached.identity === trail.identity && cached.moves === moves) return cached.geometry;
      const geometry = traceMotion(trail);
      this.trailCache = { state: trail.state, identity: trail.identity, moves, geometry };
      return geometry;
    }

    focus(id) {
      const s = this.state.find(item => item.id === id);
      if (!s) return this;
      const turning = this.anim && s.p[this.anim.axis] === this.anim.layer;
      const rotate = v => turning ? C.rotate(v, this.anim.axis, this.anim.angle) : v;
      const p = rotate(s.p), n = rotate(s.n);
      const eye = n.map((v, i) => v * 3 + p[i] * 0.4);
      const length = Math.hypot(...eye);
      this.cam = { yaw: Math.atan2(eye[0], eye[2]), pitch: clamp(Math.asin(eye[1] / length), -1.43, 1.43), panX: 0, panY: 0 };
      this.draw();
      return this;
    }

    draw() {
      const svg = this.svg, options = this.options;
      const w = this.measureWidth(), h = clamp(w * 0.62 + 140, 350, 500);
      this.width = w;
      this.height = h;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('data-cube-style', C.appearance?.get() || 'classic');
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      const teaching = !!(options.layerEmphasis || options.motionTrail);
      const scale = Math.min(Math.max(1, w - 60) / 4.8, (h - (teaching ? 144 : 112)) / 4.8);
      const baseFont = this.themeFontBase();
      const fontSize = Math.max(11, Math.max(12, Math.min(18, scale * 0.22)) * baseFont / 16);
      const roleFont = Math.max(11, baseFont * 0.6875);
      const sy = Math.sin(this.cam.yaw), cy = Math.cos(this.cam.yaw), sp = Math.sin(this.cam.pitch), cp = Math.cos(this.cam.pitch);
      const eye = [sy * cp, sp, cy * cp];
      const project = p => [
        w / 2 + this.cam.panX + scale * (cy * p[0] - sy * p[2]),
        h / 2 + (teaching ? 3 : 15) + this.cam.panY + scale * (sp * (sy * p[0] + cy * p[2]) - cp * p[1]),
        cp * (sy * p[0] + cy * p[2]) + sp * p[1]
      ];
      const tracked = (options.tracked || []).slice(0, 3);
      const physicalGroups = new Map();
      tracked.forEach((id, i) => { const home = HOME.get(id); if (home) physicalGroups.set(home.p.join(','), i); });
      const workingY = options.showWorkingLayer && /^[UD]$/.test(options.workingLayer) ? (options.workingLayer === 'U' ? 1 : -1) : null;
      const surfaces = C.render3D.surfaces(this.state, this.anim, project, eye, { xray: this.xray }).map(surface => {
        const position = surface.turning ? C.rotate(surface.position, this.anim.axis, this.anim.angle) : surface.position;
        return { ...surface,
          working: workingY !== null && (options.layerEmphasis ? position[1] * workingY > 0.5 : surface.position[1] === workingY),
          slot: surface.s ? slotAddress(position, surface.normal) : ''
        };
      });
      const occluded = p => surfaces.some(surface => {
        const depth = depthAt(p, surface.body);
        return depth !== null && depth > p[2] + 0.016;
      });
      const description = 'Interactive discovery cube. Drag to '+(this.dragMode === 'pan' ? 'pan' : 'rotate')+'; choose Rotate or Pan to change gestures. Shift-drag also pans. Labels stay on their original stickers. Buffer and shared-slot outlines mark fixed positions.' +
        (options.layerEmphasis && workingY !== null ? ` The outlined ${options.workingLayer} interchange layer contains all nine cubies, including their side-facing stickers.` : '') +
        (this.xray ? (this.transparent ? ' Transparent cube: ' : ' Solid cube with hidden-number tracking: ') + 'numbers 1, 2, 3 track the listed physical stickers. Square badges marked BACK are behind the cube shell; circular badges are visible.' : '') +
        (options.motionTrail ? ' The arrow follows a physical sticker through the actual moves; dashed portions pass behind the cube.' : '');
      svg.setAttribute('aria-label', description);
      svg.setAttribute('data-tracking-mode', this.trackingMode);
      const nodes = [el('title', {}, description), ...C.render3D.stage(el, w, h, { cx: w / 2 + this.cam.panX, cy: h / 2 + (teaching ? 3 : 15) + this.cam.panY, scale })];
      const context = el('g', { 'data-dv-context': 'true', opacity: this.transparent ? .15 : 1 });
      const focus = el('g', { 'data-dv-focus': 'true' });
      nodes.push(context, focus);
      const protectedLabels = [];
      const stickerLabels = [], trackingLabels = [];
      this.visibleLabels = new Set();
      for (const surface of surfaces) {
        if (!surface.backFacing) context.append(el('polygon', { points: points(surface.body), fill: C.render3D.bodyFill(surface.normal, eye, surface.kind, surface), 'stroke-linejoin': 'round', 'data-cube-body': surface.kind, opacity: this.transparent ? .28 : 1 }));
        const s = surface.s;
        if (!s) continue;
        const index = tracked.indexOf(s.id), home = HOME.get(s.id);
        if (this.xray && surface.backFacing && index < 0) continue;
        const piece = home ? physicalGroups.get(home.p.join(',')) : undefined;
        const fill = C.render3D.stickerFill(s.face, surface.normal, eye);
        const accent = index >= 0 ? SERIES[index] : piece !== undefined ? SERIES[piece] : null;
        const group = el('g', { 'data-dv-sticker': s.id, 'data-dv-slot': surface.slot, 'data-dv-tracked': index, 'data-dv-working': surface.working ? 'true' : 'false', 'data-dv-rear': String(surface.backFacing) });
        // Rear stickers contribute tracking badges in solid mode, never a face
        // painted over the foreground cube. Visible faces retain painter order.
        if (!surface.backFacing || this.transparent) group.append(...C.render3D.stickerNodes(el, surface, fill, { accent, working: surface.working }));
        const minEdge = Math.min(...surface.sticker.map((p, i, list) => Math.hypot(p[0] - list[(i + 1) % 4][0], p[1] - list[(i + 1) % 4][1])));
        const area = Math.abs(surface.sticker.reduce((sum, p, i, list) => { const q = list[(i + 1) % 4]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
        const center = surface.center, radius = fontSize * 0.72;
        const inView = center[0] >= radius && center[0] <= w - radius && center[1] >= 43 + radius && center[1] <= h - (teaching ? 46 : 0) - radius;
        const hidden = surface.backFacing || occluded(center);
        const canLabel = this.xray && index >= 0 || surface.visibility > 0.17 && minEdge > fontSize * 1.1 && area > fontSize * fontSize * 2.1 && inView && !hidden;
        if (this.transparent && index >= 0 && hidden) group.append(el('path', { d: C.render3D.roundedPath(surface.sticker), fill: 'none', stroke: '#ffffff', 'stroke-width': 1.6, 'stroke-dasharray': '4 3' }));
        const labelGroup = teaching || this.xray ? el('g', { 'data-dv-label': s.id }) : group;
        if (index >= 0 && canLabel) {
          const at = center.slice();
          if (this.xray) {
            for (let i = 0; i < 12 && protectedLabels.some(label => Math.hypot(at[0] - label.point[0], at[1] - label.point[1]) < radius * 2 + 12); i++) {
              at[0] = clamp(center[0] + (i % 2 ? 1 : -1) * (radius * 2 + 12), radius + 8, w - radius - 8);
              at[1] = clamp(center[1] + (Math.floor(i / 2) + 1) * 18, 54 + radius, h - (teaching ? 64 : 20) - radius);
            }
            if (at[0] !== center[0] || at[1] !== center[1]) labelGroup.append(el('path', { d: `M ${center[0]} ${center[1]} L ${at[0]} ${at[1]}`, fill: 'none', stroke: SERIES[index], 'stroke-width': 1.6 }));
          }
          const back = this.xray && hidden, badgeRadius = radius + 1;
          const badgeShape = back ? { x: at[0] - badgeRadius, y: at[1] - badgeRadius, width: badgeRadius * 2, height: badgeRadius * 2, rx: 2.5 } : { cx: at[0], cy: at[1], r: badgeRadius };
          labelGroup.append(el(back ? 'rect' : 'circle', { ...badgeShape, fill: SERIES[index], stroke: '#ffffff', 'stroke-width': 1.6, 'stroke-dasharray': back ? '3 2' : '', 'data-xray-back': String(back) }));
          labelGroup.append(el('text', { x: at[0], y: at[1], fill: '#ffffff', 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': fontSize, 'font-weight': 750, 'font-family': 'ui-sans-serif,system-ui,sans-serif', 'pointer-events': 'none', 'data-dv-target-label': s.id }, this.xray ? String(index + 1) : (options.labels || [])[index] || LETTERS[s.id] || s.id));
          if (this.xray && hidden) labelGroup.append(el('rect', { x: at[0] - 18, y: at[1] + radius + 3, width: 36, height: 14, rx: 3, fill: '#172333' }), el('text', { x: at[0], y: at[1] + radius + 10, fill: '#ffe0a3', 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 8.5, 'font-weight': 750, 'data-xray-back-label': s.id }, 'BACK'));
          this.visibleLabels.add(s.id);
          protectedLabels.push({ point: at, radius: radius + 3 });
        } else if (index < 0 && s.p.filter(Boolean).length === 1 && canLabel) {
          if (teaching) labelGroup.append(el('circle', { cx: center[0], cy: center[1], r: fontSize * 0.65, fill, 'fill-opacity': 0.96 }));
          labelGroup.append(el('text', { x: center[0], y: center[1], fill: C.render3D.labelColor?.(s.face, surface.normal, eye) || (/^[UD]$/.test(s.face) ? '#172330' : '#ffffff'), 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': Math.max(11, fontSize - 1), 'font-weight': 500, 'font-family': 'ui-sans-serif,system-ui,sans-serif', 'pointer-events': 'none' }, s.face));
          protectedLabels.push({ point: center, radius: fontSize * 0.65 });
        }
        if ((teaching || this.xray) && (labelGroup.childNodes?.length || labelGroup.children?.length)) (this.xray && index >= 0 ? trackingLabels : stickerLabels).push(labelGroup);
        if (!surface.backFacing || this.transparent) (this.transparent && index >= 0 ? focus : context).append(group);
      }
      if (teaching) {
        const clipId = `dv-teaching-clip-${this.viewId}`;
        const clip = el('clipPath', { id: clipId });
        clip.append(el('rect', { x: 0, y: 43, width: w, height: Math.max(1, h - 89) }));
        const defs = el('defs'); defs.append(clip); nodes.push(defs);
        const overlay = el('g', { 'clip-path': `url(#${clipId})`, 'pointer-events': 'none' });
        const strokeRun = (parent, samples, color, width, attributes = {}) => {
          // Split at visibility changes so a route stays truthful after orbiting.
          let run = [];
          const flush = () => {
            if (run.length < 2) return;
            const d = run.map((p, i) => `${i ? 'L' : 'M'} ${p.point[0]} ${p.point[1]}`).join(' ');
            const hidden = run[0].hidden;
            if (!hidden) parent.append(el('path', { d, fill: 'none', stroke: BG, 'stroke-width': width + 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.92 }));
            parent.append(el('path', { d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': hidden ? '3 4' : '', opacity: hidden ? 0.5 : 0.96, 'data-dv-hidden': hidden ? 'true' : 'false', ...attributes }));
          };
          for (const sample of samples) {
            if (run.length && sample.hidden !== run[0].hidden) { run.push(sample); flush(); run = [sample]; }
            else run.push(sample);
          }
          flush();
        };
        if (options.layerEmphasis && workingY !== null) {
          const slab = el('g', { 'data-dv-layer': options.workingLayer, 'data-dv-cubies': 9 });
          const corners = [];
          for (const y of [workingY * 0.5, workingY * 1.53]) for (const x of [-1.53, 1.53]) for (const z of [-1.53, 1.53]) corners.push([x, y, z]);
          for (let i = 0; i < corners.length; i++) for (let j = i + 1; j < corners.length; j++) {
            const a = corners[i], b = corners[j];
            if (a.filter((v, axis) => v !== b[axis]).length !== 1) continue;
            const samples = Array.from({ length: 17 }, (_, n) => {
              const point = project(a.map((v, axis) => v + (b[axis] - v) * n / 16));
              return { point, hidden: occluded(point) };
            });
            strokeRun(slab, samples, SERIES[1], 1.9, { 'data-dv-layer-edge': 'true' });
          }
          overlay.append(slab);
        }
        const geometry = this.motionGeometry(options.motionTrail);
        if (geometry && geometry.segments.length) {
          const trail = options.motionTrail;
          const color = SERIES[Number.isInteger(trail.color) && trail.color >= 0 && trail.color < 3 ? trail.color : Math.max(0, tracked.indexOf(trail.identity))];
          const group = el('g', { 'data-dv-trail': geometry.identity, 'data-dv-from': geometry.start.slot, 'data-dv-to': geometry.end.slot });
          group.append(el('title', {}, trail.label || `Physical sticker ${LETTERS[geometry.identity] || geometry.identity}: ${geometry.start.slot} to ${geometry.end.slot}.`));
          for (const segment of geometry.segments) {
            const samples = segment.samples.map(sample => {
              const point = project(sample.point);
              return { point, hidden: dot(sample.n, eye) < 0.02 || occluded(point) };
            });
            strokeRun(group, samples, color, 3.1, { 'data-dv-move': segment.move, 'data-dv-move-index': segment.moveIndex });
            const index = Math.round((samples.length - 1) * 0.68), tip = samples[index];
            const before = samples[Math.max(0, index - 1)].point, after = samples[Math.min(samples.length - 1, index + 1)].point;
            const length = Math.hypot(after[0] - before[0], after[1] - before[1]);
            if (length > 0.4) {
              const dx = (after[0] - before[0]) / length, dy = (after[1] - before[1]) / length;
              const arrow = [[tip.point[0] + dx * 4, tip.point[1] + dy * 4], [tip.point[0] - dx * 5 - dy * 4, tip.point[1] - dy * 5 + dx * 4], [tip.point[0] - dx * 5 + dy * 4, tip.point[1] - dy * 5 - dx * 4]];
              group.append(el('polygon', { points: points(arrow), fill: tip.hidden ? BG : color, stroke: color, 'stroke-width': 1.1, opacity: tip.hidden ? 0.6 : 1, 'data-dv-direction': segment.moveIndex }));
            }
          }
          for (const [name, sample, radius] of [['start', geometry.start, 7], ['end', geometry.end, fontSize * 0.72 + 4]]) {
            const point = project(sample.point), hidden = dot(sample.n, eye) < 0.02 || occluded(point);
            group.append(el('circle', { cx: point[0], cy: point[1], r: radius, fill: name === 'start' ? BG : 'none', 'fill-opacity': 0.55, stroke: color, 'stroke-width': name === 'end' ? 2 : 1.8, 'stroke-dasharray': hidden || name === 'start' ? '3 3' : '', opacity: hidden ? 0.5 : 1, 'data-dv-trail-marker': name, 'data-dv-hidden': hidden ? 'true' : 'false' }));
          }
          overlay.append(group);
        }
        nodes.push(overlay);
      }
      const slots = new Map();
      for (const [role, address] of [['buffer', options.buffer], ['shared', options.shared], ['destination', options.destination]]) {
        if (!HOME.has(address)) continue;
        if (!slots.has(address)) slots.set(address, []);
        slots.get(address).push(role);
      }
      let labelX = 12, labelY = 8, rowHeight = 0;
      for (const [address, roles] of slots) {
        const home = HOME.get(address), axes = [0, 1, 2].filter(i => home.n[i] === 0);
        const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
          const p = home.p.map((value, i) => value + home.n[i] * 0.515);
          p[axes[0]] += u * 0.442;
          p[axes[1]] += v * 0.442;
          return project(p);
        });
        const anchor = quad.reduce((best, p) => p[1] < best[1] ? p : best, quad[0]);
        const center = project(home.p.map((v, i) => v + home.n[i] * 0.515));
        const visible = (this.transparent || dot(home.n, eye) > 0.12) && anchor[0] > 3 && anchor[0] < w - 3 && anchor[1] > 43 && anchor[1] < h - 3 && (this.transparent || !occluded(center));
        const color = roles.includes('shared') ? SERIES[1] : roles.includes('destination') ? SERIES[2] : FG;
        const dash = roles.includes('shared') ? '' : roles.includes('destination') ? '2 3' : '5 3';
        const words = roles.map(role => ({ buffer: 'BUFFER', shared: 'SHARED', destination: options.destinationLabel || 'DEST' })[role]).join(' + ');
        const text = `${words} ${LETTERS[address] || address}${w >= 420 ? ' · ' + address : ''}${visible ? '' : ' ↻'}`;
        const labelFont = Math.max(11, Math.min(roleFont, (w - 40) / (text.length * 0.655)));
        const labelWidth = Math.min(w - 24, 16 + text.length * labelFont * 0.655);
        const labelHeight = Math.max(24, labelFont * 1.35 + 10);
        if (labelX + labelWidth > w - 12) { labelX = 12; labelY += rowHeight + 5; rowHeight = 0; }
        rowHeight = Math.max(rowHeight, labelHeight);
        const group = el('g', { 'data-dv-fixed-slot': address, 'data-dv-roles': roles.join(' '), 'data-dv-slot-visible': visible ? 'true' : 'false' });
        group.append(el('title', {}, `${roles.join(' and ')}: fixed Speffz ${LETTERS[address] || address} location (${address}), not the moving home-${LETTERS[address] || address} sticker${visible ? '' : '; hidden or out of view—rotate the cube'}.`));
        if (visible) {
          group.append(el('polygon', { points: points(quad), fill: 'none', stroke: BG, 'stroke-width': 5, 'stroke-linejoin': 'round' }));
          group.append(el('polygon', { points: points(quad), fill: 'none', stroke: color, 'stroke-width': roles.length > 1 ? 2.8 : 2, 'stroke-dasharray': dash, 'stroke-linejoin': 'round' }));
          const routes = [];
          for (const startX of [labelX + 8, labelX + labelWidth / 2, labelX + labelWidth - 8]) {
            const start = [startX, labelY + labelHeight];
            for (const end of quad) {
              const dx = end[0] - start[0], dy = end[1] - start[1], length2 = dx * dx + dy * dy;
              let penalty = Math.sqrt(length2);
              for (const label of protectedLabels) {
                const t = clamp(((label.point[0] - start[0]) * dx + (label.point[1] - start[1]) * dy) / Math.max(1, length2), 0, 1);
                if (Math.hypot(start[0] + t * dx - label.point[0], start[1] + t * dy - label.point[1]) < label.radius) penalty += 100000;
              }
              routes.push({ start, end, penalty });
            }
          }
          const route = routes.sort((a, b) => a.penalty - b.penalty)[0];
          const path = `M ${route.start[0]} ${route.start[1]} L ${route.end[0]} ${route.end[1]}`;
          group.append(el('path', { d: path, fill: 'none', stroke: BG, 'stroke-width': 3.8 }));
          group.append(el('path', { d: path, fill: 'none', stroke: color, 'stroke-width': 1.1, 'stroke-dasharray': '3 3' }));
        }
        group.append(el('rect', { x: labelX, y: labelY, width: labelWidth, height: labelHeight, rx: 4, fill: BG, stroke: color, 'stroke-width': 1.2 }));
        group.append(el('text', { x: labelX + 8, y: labelY + labelHeight / 2, 'dominant-baseline': 'central', fill: FG, 'font-size': labelFont, 'font-weight': 500, 'font-family': 'ui-sans-serif,system-ui,sans-serif' }, text));
        nodes.push(group);
        labelX += labelWidth + 8;
      }
      nodes.push(...stickerLabels);
      if (teaching) {
        const footer = el('g', { 'data-dv-teaching-legend': 'true', 'pointer-events': 'none' });
        footer.append(el('rect', { x: 0, y: h - 44, width: w, height: 44, fill: BG }));
        const layerText = options.layerEmphasis && workingY !== null ? `INTERCHANGE LAYER ${options.workingLayer} · all 9 cubies` : 'PHYSICAL STICKER PATH';
        footer.append(el('text', { x: w / 2, y: h - 28, 'text-anchor': 'middle', fill: options.layerEmphasis ? SERIES[1] : FG, 'font-size': Math.min(13, Math.max(11, w / 29)), 'font-weight': 650, 'font-family': 'ui-sans-serif,system-ui,sans-serif' }, layerText));
        const trailLetter = options.motionTrail ? LETTERS[options.motionTrail.identity] || options.motionTrail.identity : '';
        footer.append(el('text', { x: w / 2, y: h - 10, 'text-anchor': 'middle', fill: mix(FG, 68), 'font-size': Math.min(12, Math.max(10.5, w / 30)), 'font-family': 'ui-sans-serif,system-ui,sans-serif' }, options.motionTrail ? `Trail ${trailLetter} · solid = visible · dashed = hidden` : 'The layer includes side-facing stickers.'));
        nodes.push(footer);
      }
      if (trackingLabels.length) {
        const overlay = el('g', { 'data-dv-tracking-overlay': this.trackingMode, 'pointer-events': 'none' });
        overlay.append(...trackingLabels); nodes.push(overlay);
      }
      svg.replaceChildren(...nodes);
    }
  }

  DiscoveryView.letters = LETTERS;
  DiscoveryView.traceMotion = traceMotion;
  DiscoveryView.addresses = Object.freeze(Object.fromEntries(Object.entries(LETTERS).map(([address, letter]) => [letter, address])));
  global.DiscoveryView = DiscoveryView;
})(window);
