(function (global) {
  'use strict';

  const C = global.CubeLab;
  if (!C) throw new Error('Load cube-visual.js before scramble-view.js.');
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = Object.freeze({
    U: '#FFFFFF', D: '#FFD500', F: '#009B48',
    B: '#0046AD', R: '#B71234', L: '#FF5800'
  });
  const INK = Object.freeze({
    U: '#101820', D: '#101820', F: '#071B12',
    B: '#FFFFFF', R: '#FFFFFF', L: '#101820'
  });
  const LETTERS = Object.freeze({
    UBL: 'A', UBR: 'B', UFR: 'C', UFL: 'D',
    LUB: 'E', LUF: 'F', LDF: 'G', LDB: 'H',
    FUL: 'I', FUR: 'J', FDR: 'K', FDL: 'L',
    RUF: 'M', RUB: 'N', RDB: 'O', RDF: 'P',
    BUR: 'Q', BUL: 'R', BDL: 'S', BDR: 'T',
    DFL: 'U', DFR: 'V', DBR: 'W', DBL: 'X'
  });
  const CUBIES = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) CUBIES.push([x, y, z]);
    }
  }
  const NORMALS = Object.values(C.normals);
  const CAMERAS = [
    { yaw: 0.57, pitch: 0.48, name: 'Front, Right and Up faces' },
    { yaw: 0.57 + Math.PI, pitch: -0.48, name: 'Back, Left and Down faces' }
  ];
  const key = (p, n) => p.join(',') + '/' + n.join(',');
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const HOME = new Map(C.home.map(s => [s.id, s]));

  function element(tag, attributes, content) {
    const node = document.createElementNS(NS, tag);
    Object.entries(attributes || {}).forEach(([name, value]) => {
      node.setAttribute(name, String(value));
    });
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function alignedAddress(p, n) {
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

  class ScrambleView {
    constructor(frontSvg, backSvg) {
      if (!frontSvg || !backSvg) throw new Error('ScrambleView needs two SVG elements.');
      this.svgs = [frontSvg, backSvg];
      this.state = C.home;
      this.anim = null;
      this.highlightSlots = new Set();
      this.options = {};
      this.navigation = 'orbit';
      this.cameras = CAMERAS.map(camera => ({ ...camera, panX: 0, panY: 0 }));
      this.svgs.forEach((svg, index) => {
        svg.setAttribute('viewBox', '0 0 320 320');
        svg.setAttribute('width', '320');
        svg.setAttribute('height', '320');
        svg.setAttribute('role', 'img');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.setAttribute('tabindex', '0');
        svg.style.display = 'block';
        svg.style.width = '100%';
        svg.style.minWidth = '280px';
        svg.style.height = 'auto';
        svg.style.touchAction = 'none';
        svg.style.cursor = 'grab';
        let drag = null;
        svg.addEventListener('pointerdown', event => {
          if (event.button !== undefined && event.button !== 0) return;
          drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
          svg.style.cursor = 'grabbing';
          try { svg.setPointerCapture?.(event.pointerId); } catch (_) { /* Detached preview. */ }
          event.preventDefault();
        });
        svg.addEventListener('pointermove', event => {
          if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.id)) return;
          const width = svg.getBoundingClientRect?.().width || 320;
          const dx = (event.clientX - drag.x) * 320 / width;
          const dy = (event.clientY - drag.y) * 320 / width;
          drag.x = event.clientX;
          drag.y = event.clientY;
          if (this.navigation === 'pan' || event.shiftKey) this.pan(dx, dy, index);
          else this.orbit(-dx * 0.009, dy * 0.009, index);
        });
        const endDrag = () => { drag = null; svg.style.cursor = 'grab'; };
        svg.addEventListener('pointerup', endDrag);
        svg.addEventListener('pointercancel', endDrag);
        svg.addEventListener('lostpointercapture', endDrag);
        svg.addEventListener('keydown', event => {
          const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
          if (event.key === 'Home') { this.resetView(index); event.preventDefault(); }
          else if (direction) {
            if (this.navigation === 'pan' || event.shiftKey) this.pan(direction[0] * 14, direction[1] * 14, index);
            else this.orbit(-direction[0] * 0.14, direction[1] * 0.14, index);
            event.preventDefault();
          }
        });
      });
      this.draw();
    }

    set(state, anim = null, highlightSlots = [], options = {}) {
      this.state = state;
      this.anim = anim;
      this.highlightSlots = new Set(highlightSlots);
      this.options = options || {};
      this.draw();
    }

    setNavigation(mode) {
      this.navigation = mode === 'pan' ? 'pan' : 'orbit';
      return this;
    }

    setCamera(viewIndex, settings = {}) {
      const indices = viewIndex === null ? [0, 1] : [viewIndex];
      for (const index of indices) {
        const camera = this.cameras[index];
        if (!camera) continue;
        if (Number.isFinite(settings.yaw)) camera.yaw = settings.yaw;
        if (Number.isFinite(settings.pitch)) camera.pitch = clamp(settings.pitch, -1.32, 1.32);
        if (Number.isFinite(settings.panX)) camera.panX = clamp(settings.panX, -80, 80);
        if (Number.isFinite(settings.panY)) camera.panY = clamp(settings.panY, -80, 80);
      }
      this.draw();
      return this;
    }

    orbit(deltaYaw, deltaPitch, viewIndex = 0) {
      const indices = viewIndex === null ? [0, 1] : [viewIndex];
      for (const index of indices) {
        const camera = this.cameras[index];
        if (!camera) continue;
        if (Number.isFinite(deltaYaw)) camera.yaw += deltaYaw;
        if (Number.isFinite(deltaPitch)) camera.pitch = clamp(camera.pitch + deltaPitch, -1.32, 1.32);
      }
      this.draw();
      return this;
    }

    pan(dx, dy, viewIndex = 0) {
      const indices = viewIndex === null ? [0, 1] : [viewIndex];
      for (const index of indices) {
        const camera = this.cameras[index];
        if (!camera) continue;
        if (Number.isFinite(dx)) camera.panX = clamp(camera.panX + dx, -80, 80);
        if (Number.isFinite(dy)) camera.panY = clamp(camera.panY + dy, -80, 80);
      }
      this.draw();
      return this;
    }

    resetView(viewIndex = null) {
      for (const index of viewIndex === null ? [0, 1] : [viewIndex]) {
        if (CAMERAS[index]) this.cameras[index] = { ...CAMERAS[index], panX: 0, panY: 0 };
      }
      this.draw();
      return this;
    }

    draw() {
      const stickers = new Map(this.state.map(s => [key(s.p, s.n), s]));
      const activePieces = new Map();
      (this.options.activeStickerIdentities || []).forEach((id, index) => {
        const home = HOME.get(id);
        if (home && home.p.every(Boolean) && !activePieces.has(home.p.join(','))) {
          activePieces.set(home.p.join(','), { number: index + 1, identity: id });
        }
      });
      const fixedBuffer = HOME.get(this.options.buffer);
      this.svgs.forEach((svg, viewIndex) => {
        const camera = this.cameras[viewIndex];
        const sy = Math.sin(camera.yaw), cy = Math.cos(camera.yaw);
        const sp = Math.sin(camera.pitch), cp = Math.cos(camera.pitch);
        const eye = [sy * cp, sp, cy * cp];
        const scale = fixedBuffer ? 48 : 52;
        const centerY = fixedBuffer ? 177 : 160;
        const project = p => [
          160 + camera.panX + scale * (cy * p[0] - sy * p[2]),
          centerY + camera.panY + scale * (sp * (sy * p[0] + cy * p[2]) - cp * p[1]),
          cp * (sy * p[0] + cy * p[2]) + sp * p[1]
        ];
        const surfaces = [];
        const badges = new Map();
        for (const position of CUBIES) {
          const turning = this.anim && position[this.anim.axis] === this.anim.layer;
          const transform = v => turning ? C.rotate(v, this.anim.axis, this.anim.angle) : v;
          for (const normal of NORMALS) {
            const orientedNormal = transform(normal);
            const visibility = dot(orientedNormal, eye);
            if (visibility <= 0.025) continue;
            const axes = [0, 1, 2].filter(i => normal[i] === 0);
            const quad = (half, offset) => {
              const base = position.map((v, i) => v + normal[i] * offset);
              return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
                const point = base.slice();
                point[axes[0]] += u * half;
                point[axes[1]] += v * half;
                return project(transform(point));
              });
            };
            const s = stickers.get(key(position, normal));
            const active = s ? activePieces.get((s.home || HOME.get(s.id).p).join(',')) : null;
            const p = transform(position);
            const body = quad(0.49, 0.49);
            const center = project(p.map((v, i) => v + orientedNormal[i] * 0.502));
            surfaces.push({
              body, s, center, visibility, turning, active,
              sticker: s ? quad(0.435, 0.502) : null,
              slot: s ? alignedAddress(p, orientedNormal) : ''
            });
            if (active && visibility > 0.17) {
              badges.set(active.number, { ...active, point: project(transform(position.map(v => v * 1.53))) });
            }
          }
        }
        surfaces.sort((a, b) => a.center[2] - b.center[2]);
        const title = `Cube view ${viewIndex + 1}; starts with ${CAMERAS[viewIndex].name}. Drag to orbit; Shift-drag to pan. Arrow keys move the view; Home resets it. Letters stay attached to stickers; numbered badges follow active corner pieces. The buffer label marks a fixed position.`;
        svg.setAttribute('aria-label', title);
        const nodes = [element('title', {}, title)];
        const points = corners => corners.map(p => p.slice(0, 2).join(',')).join(' ');
        for (const surface of surfaces) {
          nodes.push(element('polygon', {
            points: points(surface.body),
            fill: surface.turning && this.options.showTurningLayer ? '#465364' : '#151A1F',
            stroke: surface.turning && this.options.showTurningLayer ? '#CAD5E2' : '#151A1F',
            'stroke-width': surface.turning && this.options.showTurningLayer ? 0.8 : 0.45,
            'stroke-linejoin': 'round'
          }));
          if (!surface.s) continue;
          const { s, center, slot } = surface;
          const group = element('g', {
            'data-sticker': s.id, 'data-slot': slot,
            'data-letter': LETTERS[s.id] || '',
            'data-highlighted': this.highlightSlots.has(slot) ? 'true' : 'false',
            'data-active-piece': surface.active ? surface.active.number : '',
            'data-turning': surface.turning ? 'true' : 'false'
          });
          group.append(element('polygon', {
            points: points(surface.sticker), fill: COLORS[s.face],
            stroke: '#111820', 'stroke-width': 0.6, 'stroke-linejoin': 'round'
          }));
          if (surface.active) {
            group.append(element('polygon', {
              points: points(surface.sticker), fill: 'none', stroke: '#FFFFFF',
              'stroke-width': 3.1, 'stroke-linejoin': 'round'
            }));
            group.append(element('polygon', {
              points: points(surface.sticker), fill: 'none', stroke: '#101820',
              'stroke-width': 1.3, 'stroke-linejoin': 'round'
            }));
          }
          if (this.highlightSlots.has(slot)) {
            group.append(element('polygon', {
              points: points(surface.sticker), fill: 'none', stroke: '#101820',
              'stroke-width': 5.2, 'stroke-linejoin': 'round'
            }));
            group.append(element('polygon', {
              points: points(surface.sticker), fill: 'none', stroke: '#FFFFFF',
              'stroke-width': 2.2, 'stroke-linejoin': 'round'
            }));
          }
          const centerSticker = s.p.filter(Boolean).length === 1;
          const label = LETTERS[s.id] || (centerSticker ? s.face : '');
          // Edge-on labels are omitted rather than floating beyond their sticker.
          const polygonArea = Math.abs(surface.sticker.reduce((sum, p, i, list) => {
            const q = list[(i + 1) % list.length];
            return sum + p[0] * q[1] - q[0] * p[1];
          }, 0)) / 2;
          if (label && surface.visibility > 0.17 && polygonArea > 240) {
            group.append(element('text', {
              x: center[0], y: center[1], fill: INK[s.face],
              'text-anchor': 'middle', 'dominant-baseline': 'central',
              'font-family': 'ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif',
              'font-size': centerSticker ? 16 : 15,
              'font-weight': centerSticker ? 600 : 750,
              'pointer-events': 'none'
            }, label));
          }
          nodes.push(group);
        }
        for (const badge of badges.values()) {
          const p = badge.point;
          if (p[0] < 10 || p[0] > 310 || p[1] < 10 || p[1] > 310) continue;
          if (surfaces.some(surface => {
            const depth = depthAt(p, surface.body);
            return depth !== null && depth > p[2] + 0.035;
          })) continue;
          const group = element('g', { 'data-piece-badge': badge.number, 'data-piece-identity': badge.identity });
          group.append(element('circle', { cx: p[0], cy: p[1], r: 8.5, fill: '#FFFFFF', stroke: '#101820', 'stroke-width': 1.6 }));
          group.append(element('text', {
            x: p[0], y: p[1], fill: '#101820', 'text-anchor': 'middle',
            'dominant-baseline': 'central', 'font-size': 11, 'font-weight': 750,
            'font-family': 'ui-sans-serif,system-ui,sans-serif', 'pointer-events': 'none'
          }, badge.number));
          nodes.push(group);
        }
        if (fixedBuffer) {
          const axes = [0, 1, 2].filter(i => fixedBuffer.n[i] === 0);
          const base = fixedBuffer.p.map((v, i) => v + fixedBuffer.n[i] * 0.512);
          const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
            const p = base.slice();
            p[axes[0]] += u * 0.44;
            p[axes[1]] += v * 0.44;
            return project(p);
          });
          const anchor = corners.reduce((a, p) => p[1] < a[1] ? p : a, corners[0]);
          const facing = dot(fixedBuffer.n, eye) > 0.12;
          const inView = anchor[0] >= 4 && anchor[0] <= 316 && anchor[1] >= 50 && anchor[1] <= 316;
          const visible = facing && inView;
          const callout = element('g', { 'data-buffer-slot': fixedBuffer.id, 'data-buffer-visible': visible ? 'true' : 'false' });
          if (visible) {
            for (const [stroke, width] of [['#FFFFFF', 4], ['#101820', 1.5]]) {
              callout.append(element('polygon', { points: points(corners), fill: 'none', stroke, 'stroke-width': width, 'stroke-dasharray': '4 3', 'stroke-linejoin': 'round' }));
            }
          }
          const boxX = visible && anchor[0] > 160 ? 136 : 8;
          if (visible) {
            const path = `M ${boxX + 88} 43 L ${boxX + 88} 49 L ${anchor[0]} ${anchor[1]}`;
            callout.append(element('path', { d: path, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 3.6, 'stroke-linejoin': 'round' }));
            callout.append(element('path', { d: path, fill: 'none', stroke: '#101820', 'stroke-width': 1.3, 'stroke-linejoin': 'round' }));
            callout.append(element('circle', { cx: anchor[0], cy: anchor[1], r: 2.3, fill: '#101820', stroke: '#FFFFFF', 'stroke-width': 1 }));
          }
          callout.append(element('rect', { x: boxX, y: 8, width: 176, height: 35, rx: 5, fill: '#FFFFFF', stroke: '#101820', 'stroke-width': 1 }));
          callout.append(element('text', {
            x: boxX + 9, y: 21, fill: '#101820', 'font-size': 9.5, 'font-weight': 800,
            'font-family': 'ui-sans-serif,system-ui,sans-serif'
          }, `BUFFER SLOT · ${LETTERS[fixedBuffer.id]} / ${fixedBuffer.id}`));
          callout.append(element('text', {
            x: boxX + 9, y: 35, fill: '#334155', 'font-size': 9.2,
            'font-family': 'ui-sans-serif,system-ui,sans-serif'
          }, visible ? 'Fixed slot; pieces move through it.' : facing ? 'Out of view · reset or pan the cube.' : 'Buffer hidden · rotate the cube.'));
          nodes.push(callout);
        }
        svg.replaceChildren(...nodes);
      });
    }
  }

  ScrambleView.letters = LETTERS;
  ScrambleView.colors = COLORS;
  global.ScrambleView = ScrambleView;
})(window);
