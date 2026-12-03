/* No browser or external dependency required. Uses the real model, controller,
 * and SVG renderer, with minimal DOM/select behavior and a controlled RAF clock. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const HERE = require('node:path').resolve(__dirname,'..');

class EventTarget {
  constructor() { this.events = {}; }
  addEventListener(name, fn) { (this.events[name] ||= []).push(fn); }
  dispatchEvent(event) {
    event.target ||= this;
    event.preventDefault ||= () => { event.defaultPrevented = true; };
    for (const fn of this.events[event.type] || []) fn(event);
  }
}
class Element extends EventTarget {
  constructor(tag) {
    super(); this.tagName = tag.toLowerCase(); this.attrs = {}; this.children = [];
    this.style = {}; this.parentElement = null; this._text = ''; this._value = undefined;
    this.hidden = false; this.disabled = false; this.clientWidth = 600;
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === 'value') this._value = String(value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
  }
  getAttribute(name) { return this.attrs[name] ?? null; }
  hasAttribute(name) { return Object.hasOwn(this.attrs, name); }
  get id() { return this.attrs.id || ''; }
  set id(value) { this.setAttribute('id', value); }
  set className(value) { this.setAttribute('class', value); }
  get className() { return this.attrs.class || ''; }
  get options() { return this.children.filter(child => child.tagName === 'option'); }
  get value() {
    if (this.tagName === 'select') {
      if (this._value !== undefined) return this.options.some(o => o.value === this._value) ? this._value : '';
      return (this.options.find(o => o.hasAttribute('selected')) || this.options[0])?.value || '';
    }
    return this._value ?? (this.tagName === 'option' ? this.textContent : '');
  }
  set value(value) { this._value = String(value); }
  append(...children) { for (const child of children) { child.parentElement = this; this.children.push(child); } }
  replaceChildren(...children) { this.children = []; this._text = ''; this._value = this.tagName === 'select' ? undefined : this._value; this.append(...children); }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  matches(selector) {
    if (selector[0] === '#') return this.id === selector.slice(1);
    if (selector[0] === '.') return this.className.split(/\s+/).includes(selector.slice(1));
    const attr = selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
    if (attr) return this.hasAttribute(attr[1]) && (attr[2] === undefined || this.getAttribute(attr[1]) === attr[2]);
    return this.tagName === selector.toLowerCase();
  }
  querySelectorAll(selector) {
    let nodes = [this];
    for (const part of selector.trim().split(/\s+/)) {
      const found = [];
      const walk = node => { for (const child of node.children) { if (child.matches(part)) found.push(child); walk(child); } };
      nodes.forEach(walk); nodes = [...new Set(found)];
    }
    return nodes;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  getBoundingClientRect() { return { width: this.clientWidth, height: 500, top: 0, left: 0 }; }
  setPointerCapture() {}
}
function documentFromHTML(html) {
  const body = new Element('body'), stack = [body];
  const voids = new Set(['input', 'br', 'hr', 'img', 'meta', 'link']);
  for (const token of html.replace(/<style[\s\S]*?<\/style>/g, '').match(/<[^>]+>|[^<]+/g) || []) {
    if (token.startsWith('</')) { stack.pop(); continue; }
    if (token.startsWith('<')) {
      const match = token.match(/^<([\w-]+)([\s\S]*?)\/?\s*>$/); if (!match) continue;
      const node = new Element(match[1]);
      for (const attr of match[2].matchAll(/([\w:-]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)) node.setAttribute(attr[1], attr[2] ?? attr[3] ?? attr[4] ?? '');
      stack.at(-1).append(node); if (!voids.has(node.tagName) && !token.endsWith('/>')) stack.push(node);
    } else {
      const node = new Element('#text'); node.textContent = token; stack.at(-1).append(node);
    }
  }
  return { body, createElement: tag => new Element(tag), createElementNS: (_, tag) => new Element(tag),
    createTextNode: text => { const n = new Element('#text'); n.textContent = text; return n; },
    getElementById: id => body.querySelector('#' + id) };
}


function harness(options = {}) {
 const document = documentFromHTML(fs.readFileSync(path.join(HERE,'challenge.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,''));
 const window = new EventTarget(), raf = [], memory = new Map(); let clock = 0, reduced = options.reduced !== false;
 const store = {ui:{legacy:options.saved?{'cube-challenges-v1':options.saved}:{}}};
 window.matchMedia = () => ({matches:reduced}); window.innerHeight = 740;
 window.CubeStore = {get:()=>store,update:fn=>fn(store),status:()=>({saved:true})};
 const context = vm.createContext({window,document,console,Math,Date,Promise,Map,Set,localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},requestAnimationFrame:fn=>{raf.push(fn);return raf.length;}});
 for(const name of ['guides/corner-lab-assets/cube-visual.js','lesson-cube.js','lesson-data.js','challenges.js']) vm.runInContext(fs.readFileSync(path.join(HERE,name),'utf8'),context,{filename:name});
 const debug=window.CubeChallengesDebug,core=window.CubeChallengesCore,C=window.CubeLab; assert(debug);
 async function pump(){clock+=400;for(const fn of raf.splice(0))fn(clock);await Promise.resolve();await Promise.resolve();}
 async function settle(promise){let done=false,error;Promise.resolve(promise).then(()=>done=true,e=>{done=true;error=e;});for(let i=0;!done&&i<3000;i++)await pump();assert(done,'animation settles');if(error)throw error;}
 return {debug,core,C,window,document,$:id=>document.getElementById(id),pump,settle,store,setReduced:v=>reduced=v};
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function main(){
 const h=harness(),{core,C,debug}=h;
 assert.equal(core.bank.length,111);assert.equal(new Set(core.bank.map(q=>q.id)).size,111);
 assert.equal(core.bank.filter(q=>q.mode==='hunt').length,24);assert.equal(core.bank.filter(q=>q.mode==='turn').length,72);assert.equal(core.bank.filter(q=>q.mode==='load').length,5);assert.equal(core.bank.filter(q=>q.mode==='order').length,10);
 for(const q of core.bank){
  assert.equal(new Set(q.choices.map(c=>c.value)).size,q.choices.length,q.id+' distinct options');
  const valid=q.choices.filter(choice=>core.grade(q,choice.value).ok);assert.equal(valid.length,1,q.id+' one correct offered answer');assert.equal(valid[0].value,q.answer,q.id+' model-computed answer');
  const result=core.grade(q,q.answer);assert(result.checks.every(c=>c[0]),q.id+' all invariants');
  if(q.mode==='turn'){const end=C.run([q.move]);assert.equal(core.pos(end,q.sticker),q.answer);assert.notEqual(q.sticker,q.answer);}
  if(q.mode==='order'){const end=C.run(result.plan.moves);assert.equal(C.moved(end).length,9);assert(C.moved(end).every(s=>s.p.every(v=>Math.abs(v)===1)));assert(C.verify(result.plan.moves,['UFR',...q.targets]).ok);}
  if(q.mode==='load'){
   const full=core.plan(q,q.answer,true),short=result.plan;
   assert(same(C.run(full.moves,full.base),C.run(short.moves,short.base)),q.id+' full insertion has same final state as opened trial');
  }
 }
 console.log('PASS all 111 model-derived challenges: one correct option, exact sticker destinations, both commutator directions');
 const one=core.bank[0],wrong=one.choices.find(c=>c.value!==one.answer).value;
 let p=core.normalize({xp:999999});assert.equal(p.xp,0);
 p=core.recordAttempt(p,one,wrong,'2026-11-28',1).progress;assert.equal(p.xp,0);assert.equal(p.attempts[one.id],1);
 const first=core.recordAttempt(p,one,one.answer,'2026-11-28',2);assert.equal(first.award,10);p=first.progress;
 const repeat=core.recordAttempt(p,one,one.answer,'2026-11-29',3);assert.equal(repeat.award,0);assert.equal(repeat.progress.xp,10);assert.equal(repeat.progress.solved[one.id].at,2);
 assert.equal(repeat.progress.daily['2026-11-29'][0],one.id);
 assert.equal(core.dailyIds('2026-11-28').join(),core.dailyIds('2026-11-28').join());assert.notEqual(core.dailyIds('2026-11-28').join(),core.dailyIds('2026-11-29').join());
 let daily=core.normalize();for(const id of core.dailyIds('2026-11-28')){const q=core.byId.get(id);daily=core.recordAttempt(daily,q,q.answer,'2026-11-28',9).progress;}
 assert.equal(core.stats(daily,'2026-11-28').today,5);assert.equal(daily.dailyWin,true);assert.equal(daily.xp,50);
 assert.equal(core.stats(daily,'2026-11-29').today,0);assert(core.stats(daily,'2026-11-29').badges.find(b=>b.name==='Five discoveries').earned);
 const merged=core.mergeProgress(first.progress,daily);assert(Object.keys(merged.solved).includes(one.id));for(const id of core.dailyIds('2026-11-28'))assert(merged.solved[id]);
 console.log('PASS no XP for wrong answers, no duplicate XP on replay, deterministic daily mix, progress merging and permanent badges');
 for(const mode of ['hunt','turn','load','order']){
  debug.selectMode(mode);const q=core.byId.get(debug.getState().question),wrong=q.choices.find(c=>c.value!==q.answer).value;
  await h.settle(debug.submit(wrong));assert.equal(debug.getState().result.ok,false);assert.match(h.$('quest-feedback').textContent,/Try again/);
  await h.settle(debug.submit(q.answer));assert.equal(debug.getState().result.ok,true);assert.equal(debug.getState().step,debug.getState().moves.length);assert.match(h.$('quest-feedback').textContent,/Discovery made/);
  const xp=debug.getState().progress.xp;await h.settle(debug.submit(q.answer));assert.equal(debug.getState().progress.xp,xp);assert.match(h.$('quest-feedback').textContent,/first-clear XP/);
  if(debug.getState().moves.length){await h.settle(debug.move(-1));assert.equal(debug.getState().step,debug.getState().moves.length-1);await h.settle(debug.move(1));assert.equal(debug.getState().step,debug.getState().moves.length);}
 }
 console.log('PASS real controller and 3D renderer: wrong/right predictions, animated turn/insertion/cycle, reverse and forward stepping');
 debug.selectMode('order');const q=core.byId.get(debug.getState().question);h.setReduced(false);const pending=debug.submit(q.answer);await h.pump();debug.selectMode('hunt');await h.settle(pending);assert.equal(debug.getState().mode,'hunt');assert.equal(debug.getState().step,0);assert.equal(debug.getState().busy,false);
 const saved=h.store.ui.legacy['cube-challenges-v1'],restored=harness({saved});assert.equal(restored.debug.getState().progress.xp,saved.xp);assert.equal(restored.debug.getState().question,saved.current);
 const pan=h.$('quest-pan');pan.dispatchEvent({type:'click'});assert.equal(debug.view.dragMode,'pan');assert.equal(pan.getAttribute('aria-pressed'),'true');pan.dispatchEvent({type:'click'});assert.equal(debug.view.dragMode,'rotate');
 console.log('PASS animation cancellation, CubeStore backup restoration, and touch Rotate/Pan controls');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
