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
    this.style = {}; this.dataset = {}; this.parentElement = null; this._text = ''; this._value = undefined;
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
  get classList() { const self=this; return {toggle(name, force){const vals=new Set(self.className.split(/\s+/).filter(Boolean));if(force)vals.add(name);else vals.delete(name);self.className=[...vals].join(' ');}}; }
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



function harness(options={}) {
 const document=documentFromHTML('<div id="twist-helper"></div>');
 const window=new EventTarget(),raf=[];let clock=0,reduced=options.reduced!==false;
 const store=JSON.parse(JSON.stringify(options.store||{ui:{legacy:{}}}));
 window.matchMedia=()=>({matches:reduced});window.innerHeight=740;
 window.CubeStore={get:()=>JSON.parse(JSON.stringify(store)),update:fn=>fn(store)};
 const context=vm.createContext({window,document,console,Math,Date,Promise,Map,Set,requestAnimationFrame:fn=>raf.push(fn)});
 for(const name of ['guides/corner-lab-assets/cube-visual.js','guides/corner-lab-assets/cases-data.js','guides/corner-lab-assets/finish-rules.js','guides/corner-lab-assets/twist-rules.js','lesson-cube.js','guides/corner-lab-assets/twist-helper.js'])vm.runInContext(fs.readFileSync(path.join(HERE,name),'utf8'),context,{filename:name});
 const debug=window.TwistHelperDebug,C=window.CubeLab;assert(debug);
 const $=id=>document.getElementById(id);
 async function pump(){clock+=400;for(const fn of raf.splice(0))fn(clock);await Promise.resolve();await Promise.resolve();}
 async function settle(promise){let done=false,error;Promise.resolve(promise).then(()=>done=true,e=>{done=true;error=e;});for(let i=0;!done&&i<3000;i++)await pump();assert(done,'animation settles');if(error)throw error;}
 const fire=(id,event)=>{const target=$(id);for(const fn of target.events[event]||[])return fn({type:event,target});};
 return{window,document,debug,C,$,fire,pump,settle,store,setReduced:v=>reduced=v};
}
async function main(){
 const h=harness();
 assert.equal(h.$('th-corner').options.length,7);
 for(const c of h.window.CornerTwists.corners){
  h.$('th-corner').value=c.letter;h.fire('th-corner','change');assert.equal(h.$('th-side').options.length,2);
  for(const side of c.sideLetters){h.$('th-side').value=side;h.fire('th-side','change');let state=h.debug.getState();assert.equal(state.current.pair,side+c.letter);assert.equal(state.step,0);assert(h.$('th-match').textContent.includes(c.letter));assert(h.$('th-pair').textContent===side+c.letter);h.fire('th-end','click');state=h.debug.getState();assert.equal(h.C.moved(state.frames[state.step]).length,0);assert(h.$('th-status').textContent.includes('all 54'));}
 }
 h.fire('th-reset','click');await h.settle(h.debug.move(1));assert.equal(h.debug.getState().step,1);await h.settle(h.debug.move(-1));assert.equal(h.debug.getState().step,0);
 await h.settle(h.debug.play());assert(h.$('th-status').textContent.includes('all 54'));
 h.fire('th-halfway','click');assert(h.$('th-phase').textContent.includes('deliberately unfinished'));
 h.setReduced(false);const pending=h.debug.play();await h.pump();h.$('th-corner').value='A';h.fire('th-corner','change');await h.settle(pending);assert.equal(h.debug.getState().corner,'A');assert.equal(h.debug.getState().step,0);assert(!h.debug.getState().busy);
 await h.settle(h.debug.move(1));h.$('th-speed').value='2';h.fire('th-speed','change');const restored=harness({store:h.store});assert.equal(restored.debug.getState().corner,'A');assert.equal(restored.debug.getState().step,1);assert.equal(restored.debug.getState().speed,2);
 console.log('PASS 14 widget cases, diagrams/pair matches, all54 solved, forward/back/full animation, first-block checkpoint, change-during-play cancellation, and saved restoration.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
