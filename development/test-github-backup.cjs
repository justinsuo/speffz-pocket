/* Exercise manual public snapshots with the real store and isolated DOM/storage. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ROOT = path.resolve(__dirname, '..');
const plain = value => JSON.parse(JSON.stringify(value));
const RAW = 'https://raw.githubusercontent.com/justinsuo/speffz-pocket/main/progress/latest.json';

function harness(options = {}) {
  let clock = 1796234400000, failWrite = false, response = options.response, copyFails = false;
  const nodes = [], memory = {}, downloads = [], blobs = new Map(), timers = new Map(), requests = [], copied = [];
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.events = {}; this.hidden = false; this.disabled = false; this.attrs = {}; this._text = ''; nodes.push(this); }
    append(...children) { this.children.push(...children); for (const child of children) child.parent = this; }
    replaceChildren(...children) { this.children = []; this.append(...children); }
    addEventListener(name, handler) { (this.events[name] ||= []).push(handler); }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    getAttribute(name) { return this.attrs[name] ?? null; }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    click() {
      if (this.tagName === 'a' && this.download) downloads.push({ name: this.download, url: this.href, blob: blobs.get(this.href) });
      return Promise.all((this.events.click || []).map(fn => fn()));
    }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); }
    focus() { this.focused = true; }
    select() { this.selected = true; }
  }
  const panel = new Element('section'); panel.id = 'sync-panel';
  const body = new Element('body'); body.append(panel);
  const document = { body, getElementById: id => nodes.find(node => node.id === id), createElement: tag => new Element(tag), createTextNode: text => { const n = new Element('#text'); n.textContent = text; return n; } };
  class FakeDate extends Date { constructor(...args) { super(...(args.length ? args : [clock])); } static now() { return clock; } }
  const window = {
    CUBE_DATA: { seeds: { corner: {}, edge: {} }, photos: {} },
    localStorage: { getItem: key => memory[key] || null, setItem: (key, value) => { if (failWrite) throw Error('quota'); memory[key] = value; } },
    addEventListener() {}, navigator: { clipboard: { writeText: async text => { if (copyFails) throw Error('denied'); copied.push(text); } } }
  };
  const context = vm.createContext({ window, document, console, Blob, TextDecoder, AbortController, Date: FakeDate,
    URL: { createObjectURL: blob => { const key = 'blob:test-' + blobs.size; blobs.set(key, blob); return key; }, revokeObjectURL: key => blobs.delete(key) },
    setTimeout: (fn, ms) => { const id = timers.size + 1; timers.set(id, {fn, ms}); return id; }, clearTimeout: id => timers.delete(id),
    fetch: async (url, init) => { requests.push({ url, init }); if (response instanceof Error) throw response; if (typeof response === 'function') return response(url, init); return response; }
  });
  for (const file of ['state.js', 'sync.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
  return { $, S: window.CubeStore, panel, downloads, copied, requests, nodes, timers,
    setClock: value => { clock = value; }, setResponse: value => { response = value; }, failClipboard: () => { copyFails = true; }, failStorage: () => { failWrite = true; } };
  function $(id) { const node = document.getElementById(id); assert(node, id); return node; }
}
function snapshot(h) { return plain(h.S.exportObject()); }
function response(data, status = 200) { return new Response(typeof data === 'string' ? data : JSON.stringify(data), {status, headers: {'content-type':'application/json'}}); }
let groups = 0;
async function test(name, run) { await run(); console.log('PASS ' + name); groups++; }

async function main() {
  await test('Manual UI loads without network or credentials and links to the exact public upload folder', async () => {
    const h = harness(); assert.equal(h.requests.length, 0); assert.equal(h.$('github-backup-json-panel').hidden, true);
    const upload = h.nodes.find(n => n.href === 'https://github.com/justinsuo/speffz-pocket/upload/main/progress');
    assert(upload); assert.equal(upload.target, '_blank'); assert.equal(upload.rel, 'noopener noreferrer');
    assert.match(h.panel.textContent, /does not upload itself/);
  });
  await test('Download is exactly latest.json with current progress and an ISO export time', async () => {
    const h = harness(); h.S.choose('corner', 'BQ', 'barbecue');
    await h.$('github-backup-download').click(); assert.equal(h.downloads.length, 1);
    const download = h.downloads[0], data = JSON.parse(await download.blob.text());
    assert.equal(download.name, 'latest.json'); assert.equal(data.format, 'speffz-pocket'); assert.equal(data.vocab.corner.BQ, 'barbecue');
    assert.equal(data.exportedAt, '2026-12-02T18:00:00.000Z');
    assert.deepEqual(Object.keys(data).sort(), [...Object.keys(snapshot(h)), 'exportedAt'].sort());
    assert.equal(h.requests.length, 0); assert.match(h.$('github-backup-status').textContent, /upload it/);
  });
  await test('Visible readonly JSON and clipboard contain complete state; changes refresh it safely', async () => {
    const h = harness(); await h.$('github-backup-show').click();
    assert.equal(h.$('github-backup-json').readOnly, true); assert.equal(h.$('github-backup-show').getAttribute('aria-expanded'), 'true');
    h.S.choose('corner', 'AB', '<img src=x onerror=oops>');
    h.S.update(s => { s.ui.legacy = { 'three-style-discovery-lessons-v1': { pair:'BP', stage:'insertion', step:2 } }; });
    const shown = JSON.parse(h.$('github-backup-json').value); assert.equal(shown.vocab.corner.AB, '<img src=x onerror=oops>');
    assert.equal(shown.ui.legacy['three-style-discovery-lessons-v1'].step, 2);
    await h.$('github-backup-copy').click(); assert.deepEqual(JSON.parse(h.copied[0]), JSON.parse(h.$('github-backup-json').value));
    assert.equal(h.nodes.filter(n => n.tagName === 'img').length, 0);
    h.failClipboard(); await h.$('github-backup-copy').click(); assert.equal(h.$('github-backup-json').selected, true); assert.equal(h.$('github-backup-json').focused, true);
    assert.match(h.$('github-backup-status').textContent, /Copy command/);
  });
  await test('A valid GitHub snapshot merges independently and preserves newer local choices', async () => {
    const remote = harness(); remote.setClock(1000); remote.S.choose('corner', 'BQ', 'old barbecue'); remote.S.choose('edge', 'AB', 'ab');
    const incoming = {...snapshot(remote), exportedAt:'2026-12-01T12:00:00.000Z'};
    const h = harness(); h.setClock(2000); h.S.choose('corner', 'BQ', 'barbecue'); h.setResponse(response(incoming));
    await h.$('github-backup-merge').click();
    assert.equal(h.S.getWord('corner', 'BQ'), 'barbecue'); assert.equal(h.S.getWord('edge', 'AB'), 'ab');
    assert.equal(h.requests.length, 1); const request = h.requests[0]; assert.equal(request.url, RAW + '?updated=2000');
    assert.equal(request.init.method, 'GET'); assert.equal(request.init.credentials, 'omit'); assert.equal(request.init.cache, 'no-store'); assert.equal(request.init.body, undefined);
    assert.match(h.$('github-backup-status').textContent, /Merged the snapshot exported/); assert.match(h.$('github-backup-status').textContent, /Newer local records were kept/);
    assert.equal(h.$('github-backup-merge').disabled, false);
  });
  await test('Malformed JSON, invalid state and network errors cannot mutate local progress', async () => {
    const h = harness(); h.S.choose('corner', 'AB', 'airbag'); const before = snapshot(h);
    const invalid = {...before, vocab:{edge:{},corner:{AZ:'invalid'}}};
    for (const bad of [response('{bad json'), response(invalid), response('not found',404), new Error('Offline')]) {
      h.setResponse(bad); await h.$('github-backup-merge').click(); assert.deepEqual(snapshot(h), before);
      assert.match(h.$('github-backup-status').textContent, /current progress was kept/); assert.equal(h.$('github-backup-merge').disabled, false);
    }
  });
  await test('Declared and streamed oversized snapshots are rejected before merging', async () => {
    const h = harness(); const before = snapshot(h); let cancelled = false;
    h.setResponse({ok:true,headers:{get:()=>String(66*1024*1024)},text:()=>{throw Error('should not read');}});
    await h.$('github-backup-merge').click(); assert.deepEqual(snapshot(h),before); assert.match(h.$('github-backup-status').textContent,/65 MB/);
    h.setResponse({ok:true,headers:{get:()=>null},body:{getReader:()=>({read:async()=>({done:false,value:{byteLength:66*1024*1024}}),cancel:async()=>{cancelled=true;},releaseLock(){}})}});
    await h.$('github-backup-merge').click(); assert.equal(cancelled,true); assert.deepEqual(snapshot(h),before); assert.match(h.$('github-backup-status').textContent,/65 MB/);
  });
  await test('Storage failure retains the merged live snapshot and asks for a download', async () => {
    const remote = harness(); remote.S.choose('corner','CP','Chris Paul');
    const h = harness(); h.setResponse(response({...snapshot(remote),exportedAt:'2026-12-02T18:00:00.000Z'})); h.failStorage();
    await h.$('github-backup-merge').click(); assert.equal(h.S.getWord('corner','CP'),'Chris Paul'); assert.equal(h.S.status().saved,false);
    assert.match(h.$('github-backup-status').textContent,/Download a backup before closing/); assert.equal(h.$('github-backup-status').className,'feedback error');
  });
  await test('A pending merge is not duplicated and timeout leaves local progress intact', async () => {
    const h = harness(); const before = snapshot(h);
    h.setResponse((_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => { const error = Error('aborted'); error.name='AbortError'; reject(error); })));
    const pending = h.$('github-backup-merge').click(); await h.$('github-backup-merge').click(); assert.equal(h.requests.length,1);
    [...h.timers.values()].find(t=>t.ms===30000).fn(); await pending;
    assert.deepEqual(snapshot(h),before); assert.match(h.$('github-backup-status').textContent,/timed out/); assert.equal(h.$('github-backup-merge').disabled,false);
  });
  console.log('All ' + groups + ' manual GitHub backup checks passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
