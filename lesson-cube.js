(function (global) {
  'use strict';
  const C = global.CubeLab;
  if (!C) throw new Error('Load cube-visual.js before discovery-view.js.');
  const NS = 'http://www.w3.org/2000/svg';
  const BG = 'var(--background)', FG = 'var(--foreground)', BORDER = 'var(--border)';
  const SERIES = [1, 2, 3].map(n => `var(--viz-series-${n})`);
  const NORMALS = Object.values(C.normals);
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
    back: { yaw: 0.57 + Math.PI, pitch: -0.48, panX: 0, panY: 0 }
  };
  const CUBIES = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) CUBIES.push([x, y, z]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const key = (p, n) => p.join(',') + '/' + n.join(',');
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
    for (const indexes of [[0, 1, 2], [0, 2, 3]]) {
      const [a, b, c] = indexes.map(i => polygon[i]);
      const denominator = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(denominator) < 1e-8) continue;
      const u = ((b[1] - c[1]) * (point[0] - c[0]) + (c[0] - b[0]) * (point[1] - c[1])) / denominator;
      const v = ((c[1] - a[1]) * (point[0] - c[0]) + (a[0] - c[0]) * (point[1] - c[1])) / denominator;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001) return u * a[2] + v * b[2] + (1 - u - v) * c[2];
    }
    return null;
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
      this.visibleLabels = new Set();
      this.width = 0;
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
          this.cam.yaw += dx * 0.009;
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
    setDragMode(mode) { this.dragMode = mode === 'pan' ? 'pan' : 'rotate'; this.draw(); return this; }
    getCamera() { return { ...this.cam }; }
    visible(id) { return this.visibleLabels.has(id); }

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
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      const scale = Math.min(Math.max(1, w - 60) / 4.8, (h - 112) / 4.8);
      const baseFont = this.themeFontBase();
      const fontSize = Math.max(11, Math.max(12, Math.min(18, scale * 0.22)) * baseFont / 16);
      const roleFont = Math.max(11, baseFont * 0.6875);
      const sy = Math.sin(this.cam.yaw), cy = Math.cos(this.cam.yaw), sp = Math.sin(this.cam.pitch), cp = Math.cos(this.cam.pitch);
      const eye = [sy * cp, sp, cy * cp];
      const project = p => [
        w / 2 + this.cam.panX + scale * (cy * p[0] - sy * p[2]),
        h / 2 + 15 + this.cam.panY + scale * (sp * (sy * p[0] + cy * p[2]) - cp * p[1]),
        cp * (sy * p[0] + cy * p[2]) + sp * p[1]
      ];
      const tracked = (options.tracked || []).slice(0, 3);
      const physicalGroups = new Map();
      tracked.forEach((id, i) => { const home = HOME.get(id); if (home) physicalGroups.set(home.p.join(','), i); });
      const stickers = new Map(this.state.map(s => [key(s.p, s.n), s]));
      const workingY = options.showWorkingLayer && /^[UD]$/.test(options.workingLayer) ? (options.workingLayer === 'U' ? 1 : -1) : null;
      const surfaces = [];
      for (const position of CUBIES) {
        const turning = this.anim && position[this.anim.axis] === this.anim.layer;
        const transform = v => turning ? C.rotate(v, this.anim.axis, this.anim.angle) : v;
        const working = workingY !== null && position[1] === workingY;
        for (const normal of NORMALS) {
          const n = transform(normal), visibility = dot(n, eye);
          if (visibility <= 0.025) continue;
          const axes = [0, 1, 2].filter(i => normal[i] === 0);
          const quad = (half, offset) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
            const p = position.map((value, i) => value + normal[i] * offset);
            p[axes[0]] += u * half;
            p[axes[1]] += v * half;
            return project(transform(p));
          });
          const s = stickers.get(key(position, normal)), p = transform(position);
          surfaces.push({ s, working, turning, visibility,
            body: quad(0.49, 0.49), sticker: s ? quad(0.435, 0.502) : null,
            center: project(p.map((v, i) => v + n[i] * 0.502)),
            slot: s ? slotAddress(p, n) : ''
          });
        }
      }
      surfaces.sort((a, b) => a.center[2] - b.center[2]);
      const occluded = p => surfaces.some(surface => {
        const depth = depthAt(p, surface.body);
        return depth !== null && depth > p[2] + 0.016;
      });
      const description = 'Interactive discovery cube. Drag to '+(this.dragMode === 'pan' ? 'pan' : 'rotate')+'; choose Rotate or Pan to change gestures. Shift-drag also pans. Colored letters stay on their original stickers. Buffer and shared-slot outlines mark fixed positions.';
      svg.setAttribute('aria-label', description);
      const nodes = [el('title', {}, description)];
      const protectedLabels = [];
      this.visibleLabels = new Set();
      for (const surface of surfaces) {
        nodes.push(el('polygon', { points: points(surface.body), fill: mix(FG, surface.turning ? 28 : 18), stroke: BORDER, 'stroke-width': 0.45, 'stroke-linejoin': 'round' }));
        const s = surface.s;
        if (!s) continue;
        const index = tracked.indexOf(s.id), home = HOME.get(s.id);
        const piece = home ? physicalGroups.get(home.p.join(',')) : undefined;
        const fill = index >= 0 ? SERIES[index] : piece !== undefined ? mix(SERIES[piece], 22) : surface.working ? mix(SERIES[1], 8) : mix(FG, 3);
        const group = el('g', { 'data-dv-sticker': s.id, 'data-dv-slot': surface.slot, 'data-dv-tracked': index, 'data-dv-working': surface.working ? 'true' : 'false' });
        group.append(el('polygon', { points: points(surface.sticker), fill,
          stroke: surface.working ? mix(SERIES[1], 58) : BORDER,
          'stroke-width': surface.working ? 1.35 : 0.8, 'stroke-linejoin': 'round'
        }));
        const minEdge = Math.min(...surface.sticker.map((p, i, list) => Math.hypot(p[0] - list[(i + 1) % 4][0], p[1] - list[(i + 1) % 4][1])));
        const area = Math.abs(surface.sticker.reduce((sum, p, i, list) => { const q = list[(i + 1) % 4]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
        const center = surface.center, radius = fontSize * 0.72;
        const inView = center[0] >= radius && center[0] <= w - radius && center[1] >= 43 + radius && center[1] <= h - radius;
        const canLabel = surface.visibility > 0.17 && minEdge > fontSize * 1.1 && area > fontSize * fontSize * 2.1 && inView && !occluded(center);
        if (index >= 0 && canLabel) {
          group.append(el('circle', { cx: center[0], cy: center[1], r: radius, fill: BG, stroke: FG, 'stroke-width': 0.7 }));
          group.append(el('text', { x: center[0], y: center[1], fill: FG, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': fontSize, 'font-weight': 500, 'font-family': 'ui-sans-serif,system-ui,sans-serif', 'pointer-events': 'none' }, (options.labels || [])[index] || LETTERS[s.id] || s.id));
          this.visibleLabels.add(s.id);
          protectedLabels.push({ point: center, radius: radius + 3 });
        } else if (index < 0 && s.p.filter(Boolean).length === 1 && canLabel) {
          group.append(el('text', { x: center[0], y: center[1], fill: mix(FG, 65), 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': Math.max(11, fontSize - 1), 'font-weight': 500, 'font-family': 'ui-sans-serif,system-ui,sans-serif', 'pointer-events': 'none' }, s.face));
          protectedLabels.push({ point: center, radius: fontSize * 0.65 });
        }
        nodes.push(group);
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
        const visible = dot(home.n, eye) > 0.12 && anchor[0] > 3 && anchor[0] < w - 3 && anchor[1] > 43 && anchor[1] < h - 3 && !occluded(center);
        const color = roles.includes('shared') ? SERIES[1] : roles.includes('destination') ? SERIES[2] : FG;
        const dash = roles.includes('shared') ? '' : roles.includes('destination') ? '2 3' : '5 3';
        const words = roles.map(role => ({ buffer: 'BUFFER', shared: 'SHARED', destination: 'DEST' })[role]).join(' + ');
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
      svg.replaceChildren(...nodes);
    }
  }

  DiscoveryView.letters = LETTERS;
  DiscoveryView.addresses = Object.freeze(Object.fromEntries(Object.entries(LETTERS).map(([address, letter]) => [letter, address])));
  global.DiscoveryView = DiscoveryView;
})(window);
