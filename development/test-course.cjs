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
 const document=documentFromHTML(fs.readFileSync(path.join(HERE,'learn.html'),'utf8').replace(/<script[\s\S]*?<\/script>/g,''));
 const window=new EventTarget(),raf=[],listeners=[];let clock=0,reduced=options.reduced!==false;
 const store=JSON.parse(JSON.stringify(options.store||{ui:{legacy:{}}}));
 window.matchMedia=()=>({matches:reduced});window.innerHeight=740;
 window.CubeStore={get:()=>JSON.parse(JSON.stringify(store)),update:fn=>{fn(store);listeners.forEach(fn=>fn());},status:()=>({saved:true}),onChange:fn=>{listeners.push(fn);}};
 const context=vm.createContext({window,document,console,Math,Date,Promise,Map,Set,requestAnimationFrame:fn=>{raf.push(fn);return raf.length;}});
 for(const name of ['curriculum.js','guides/corner-lab-assets/cube-visual.js','lesson-cube.js','learn.js'])vm.runInContext(fs.readFileSync(path.join(HERE,name),'utf8'),context,{filename:name});
 const debug=window.CourseDebug,C=window.CubeLab,D=window.CUBE_COURSE;assert(debug);
 const $=id=>document.getElementById(id);
 async function pump(){clock+=400;for(const fn of raf.splice(0))fn(clock);await Promise.resolve();await Promise.resolve();}
 async function settle(promise){let done=false,error;Promise.resolve(promise).then(()=>done=true,e=>{done=true;error=e;});for(let i=0;!done&&i<3000;i++)await pump();assert(done,'animation settles');if(error)throw error;}
 const fire=(id,event)=>{const target=$(id);for(const fn of target.events[event]||[])return fn({type:event,target});};
 return{window,document,debug,C,D,$,fire,pump,settle,store,setReduced:v=>reduced=v};
}
const plain=value=>JSON.parse(JSON.stringify(value));
function sameState(C,a,b){return a.every(s=>{const t=b.find(t=>t.id===s.id);return t&&C.same(s.p,t.p)&&C.same(s.n,t.n);});}
async function main(){
 const h=harness(),{D,C,debug}=h;
 assert.equal(D.length,12);assert.equal(new Set(D.map(c=>c.id)).size,D.length);
 assert.equal(h.$('course-chapter').options.length,12);assert.equal(h.$('explorer-sticker').options.length,24);assert.equal(h.$('explorer-move').options.length,18);
 for(const c of D){assert(c.answers.length>=2);assert(Number.isInteger(c.correct)&&c.correct>=0&&c.correct<c.answers.length);assert(c.paragraphs.length>=3);assert(c.explanation.length>=50);}
 assert.equal(h.$('total-xp').textContent,'0');
 for(const [i,c] of D.entries()){
  debug.selectChapter(i,false);assert.equal(debug.getState().chapter,c.id);assert.equal(h.$('chapter-title').textContent,c.title);
  assert.equal(h.$('chapter-prev').disabled,i===0);assert.equal(h.$('chapter-next').disabled,i===D.length-1);
  const before=Object.keys(debug.getState().solved).length;
  debug.answer((c.correct+1)%c.answers.length);assert.equal(Object.keys(debug.getState().solved).length,before);assert.match(h.$('checkpoint-feedback').textContent,/Try again/);
  debug.answer(c.correct);assert.equal(Object.keys(debug.getState().solved).length,before+1);assert.match(h.$('checkpoint-feedback').textContent,/\+10 XP/);
  const at=debug.getState().solved[c.id];debug.answer(c.correct);assert.equal(debug.getState().solved[c.id],at);assert.match(h.$('checkpoint-feedback').textContent,/useful review/);
  assert.equal(h.$('total-xp').textContent,String((i+1)*10));
 }
 assert.equal(h.$('course-count').textContent,'12 / 12');assert.equal(h.$('course-progress').value,'12');assert.match(h.$('course-badge').textContent,/all checkpoints/);
 assert.equal(h.store.ui.legacy['cube-course-v1'].chapter,D.at(-1).id);
 const reloaded=harness({store:h.store});assert.deepEqual(plain(reloaded.debug.snapshot()),plain(debug.snapshot()));assert.equal(reloaded.$('total-xp').textContent,'120');
 console.log('PASS all 12 chapters: navigation, wrong/correct checkpoints, first-clear XP deduplication, reload and backup-shaped snapshot');
 for(const letter of [...'ABCDEFGHIJKLMNOPQRSTUVWX']){
  h.$('explorer-sticker').value=letter;h.fire('explorer-sticker','change');h.$('explorer-corner').checked=false;h.fire('explorer-corner','change');
  const id=h.window.DiscoveryView.addresses[letter];assert.deepEqual(plain(debug.tracked()),[id]);assert.match(h.$('explorer-position').textContent,new RegExp(letter+'/'+id));
  h.$('explorer-corner').checked=true;h.fire('explorer-corner','change');const ids=debug.tracked();assert.equal(ids.length,3);assert.equal(new Set(ids).size,3);assert.equal(ids[0],id);
  const p=C.home.find(s=>s.id===id).p;for(const target of ids)assert(C.same(C.home.find(s=>s.id===target).p,p));
 }
 console.log('PASS all 24 selectable Speffz stickers and their three distinct stickers on the same physical corner');
 h.$('explorer-sticker').value='K';h.fire('explorer-sticker','change');
 for(const face of ['U','D','F','B','R','L'])for(const suffix of ['',"'",'2']){
  const move=face+suffix;h.$('explorer-move').value=move;await h.settle(h.fire('explorer-turn','click'));
  assert(sameState(C,debug.getState().state,C.run([move])),move+' exact 54-sticker move');assert.deepEqual(plain(debug.getState().history),[move]);
  const sticker=debug.getState().state.find(s=>s.id==='FDR'),at=C.address(sticker.p,sticker.n);assert(h.$('explorer-position').textContent.includes(h.window.DiscoveryView.letters[at]+'/'+at));
  assert.equal(h.$('explorer-undo').disabled,false);await h.settle(h.fire('explorer-undo','click'));assert(sameState(C,debug.getState().state,C.home),move+' undo restores all 54 stickers');assert.equal(debug.getState().history.length,0);assert.equal(h.$('explorer-undo').disabled,true);
 }
 console.log('PASS all 18 face turns and Undo: exact sticker math, positions, history and control state');
 h.setReduced(false);const pending=debug.turn('R');await h.pump();assert.equal(debug.getState().busy,true);h.$('explorer-sticker').value='A';h.fire('explorer-sticker','change');await h.settle(pending);
 assert.equal(debug.getState().busy,false);assert.equal(debug.getState().history.length,0);assert(sameState(C,debug.getState().state,C.home));assert.equal(debug.tracked()[0],'UBL');
 h.fire('explorer-pan','click');assert.equal(h.$('explorer-pan').getAttribute('aria-pressed'),'true');h.fire('explorer-pan','click');assert.equal(h.$('explorer-pan').getAttribute('aria-pressed'),'false');
 console.log('PASS animation cancellation when changing sticker, cube reset and Rotate/Pan toggle');
 const challengeProgress={solved:{'hunt:UBL':{at:1,mode:'hunt'},'hunt:UBR':{at:2,mode:'hunt'}}};
 const combined=harness({store:{ui:{legacy:{'cube-challenges-v1':challengeProgress}}}});
 assert.equal(combined.$('total-xp').textContent,'20');assert.equal(combined.$('challenge-count').textContent,'2');combined.debug.answer(combined.D[0].correct);assert.equal(combined.$('total-xp').textContent,'30');
 combined.window.CubeStore.update(s=>{s.ui.legacy['cube-challenges-v1'].solved['hunt:UFR']={at:3,mode:'hunt'};});assert.equal(combined.$('total-xp').textContent,'40');assert.equal(combined.$('challenge-count').textContent,'3');
 console.log('PASS combined checkpoint/challenge XP and live challenge-count updates');
 const remote=harness();remote.store.ui.legacy['cube-course-v1']={version:1,chapter:'trace',solved:{trace:100},attempts:{trace:1}};remote.debug.answer(remote.D[0].correct);
 assert.equal(remote.store.ui.legacy['cube-course-v1'].solved.trace,100,'Saving a checkpoint must preserve another checkpoint imported or completed while this page was open');
 const sameCheckpoint=harness();sameCheckpoint.store.ui.legacy['cube-course-v1']={version:1,chapter:'stickers',solved:{stickers:50},attempts:{stickers:4}};sameCheckpoint.debug.answer(sameCheckpoint.D[0].correct);
 assert.equal(sameCheckpoint.store.ui.legacy['cube-course-v1'].solved.stickers,50);assert.equal(sameCheckpoint.store.ui.legacy['cube-course-v1'].attempts.stickers,5);assert.match(sameCheckpoint.$('checkpoint-feedback').textContent,/useful review/);assert.equal(sameCheckpoint.$('total-xp').textContent,'10');
 console.log('PASS checkpoint saving preserves newer independent progress in CubeStore');
 const refs=[...D.flatMap(c=>c.links.map(row=>row[1])),...fs.readFileSync(path.join(HERE,'learn.html'),'utf8').matchAll(/href="([^"]+)"/g)].map(ref=>typeof ref==='string'?ref:ref[1]);
 for(const ref of refs){if(/^(https?:|#)/.test(ref))continue;const url=new URL(ref,'https://justinsuo.github.io/speffz-pocket/'),rel=url.pathname.slice('/speffz-pocket/'.length),target=path.join(HERE,rel);assert(fs.existsSync(target),'Missing course target: '+ref);if(url.hash){const html=fs.readFileSync(target,'utf8');let fragment=url.hash.slice(1);if(rel==='index.html'&&['study','choose','guide','save'].includes(fragment))fragment='panel-'+fragment;assert(new RegExp('id=["\']'+fragment+'["\']').test(html),'Missing course anchor: '+ref);}}
 console.log('PASS course links and reference anchors resolve within the published app');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
