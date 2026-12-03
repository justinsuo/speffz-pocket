'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const SW=fs.readFileSync(require('node:path').resolve(__dirname,'..')+'/sw.js','utf8'),BASE='https://justinsuo.github.io/speffz-pocket/';
const absolute=p=>new URL(p,BASE).href,key=r=>typeof r==='string'?r:r.url;
class Cache{
 constructor(owner,name){this.owner=owner;this.name=name;this.entries=new Map();}
 async match(request){const value=this.entries.get(key(request));return value?.clone();}
 async put(request,response){if(this.owner.failPut?.(this.name,key(request)))throw Object.assign(Error('quota'),{name:'QuotaExceededError'});this.entries.set(key(request),response.clone());}
 async delete(request){return this.entries.delete(key(request));}
 async keys(){return [...this.entries.keys()].map(url=>new Request(url));}
 async addAll(requests){const responses=await Promise.all(requests.map(request=>this.owner.fetch(request)));if(responses.some(r=>!r.ok))throw Error('Cache add failed');for(let i=0;i<requests.length;i++)await this.put(requests[i],responses[i]);}
}
class Storage{
 constructor(){this.items=new Map();this.failPut=null;}
 async open(name){if(!this.items.has(name))this.items.set(name,new Cache(this,name));return this.items.get(name);}
 async keys(){return [...this.items.keys()];}
 async delete(name){return this.items.delete(name);}
}
function fixture(version=1){
 const files=new Map(Object.entries({'index.html':'<h1>Cube app '+version+'</h1>','lessons.js':'window.lessonVersion='+version+';','guides/unvisited.html':'A complete visual guide '+version,'assets/unopened.webp':'A downloaded picture '+version}));
 if(version>1)files.set('challenge.html','New challenge '+version);
 files.set('offline-documents.json',JSON.stringify({format:'cube-pocket-offline-documents',version:1,documents:Object.fromEntries([...files].filter(([path])=>path.endsWith('.html')))}));
 const resources=[...files].map(([path,body])=>({path,size:Buffer.byteLength(body),sha256:crypto.createHash('sha256').update(body).digest('hex')}));
 const manifest={format:'cube-pocket-offline',version:1,revision:crypto.createHash('sha256').update(JSON.stringify(resources)).digest('hex').slice(0,20),bytes:resources.reduce((n,r)=>n+r.size,0),resources};
 return{files,manifest};
}
function host(storage=new Storage(),data=fixture()){
 const listeners={},requests=[],requestURLs=[],config={online:true,data,fail:new Set(),corrupt:new Set(),blocked:null,transformHTML:false};
 const fetch=async(request,options={})=>{
  const url=key(request),pathname=decodeURIComponent(new URL(url).pathname.slice(new URL(BASE).pathname.length))||'index.html';requests.push(pathname);requestURLs.push(url);
  if(!config.online||config.fail.has(pathname))throw TypeError('Offline');
  if(config.blocked===pathname)await new Promise((resolve,reject)=>{if(options.signal?.aborted)return reject(Object.assign(Error('aborted'),{name:'AbortError'}));options.signal?.addEventListener('abort',()=>reject(Object.assign(Error('aborted'),{name:'AbortError'})),{once:true});});
  let body=pathname==='offline-manifest.json'?JSON.stringify(config.data.manifest):config.corrupt.has(pathname)?'Unexpected content':config.data.files.get(pathname)||'Shell '+pathname;
  if(config.transformHTML&&pathname.endsWith('.html'))body+='<!-- injected by embedded browser -->'+'.'.repeat(610);
  const response=new Response(body,{status:200});Object.defineProperty(response,'type',{value:'basic'});return response;
 };
 storage.fetch=fetch;
 const self={registration:{scope:BASE},location:new URL(BASE+'sw.js'),clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(type,handler)=>listeners[type]=handler};
 const context=vm.createContext({self,caches:storage,fetch,Response,Request,URL,AbortController,setTimeout,clearTimeout,crypto:crypto.webcrypto,console});vm.runInContext(SW,context,{filename:'sw.js'});
 async function lifecycle(type){const waits=[];listeners[type]({waitUntil:p=>waits.push(p)});await Promise.all(waits);}
 function begin(type){const messages=[],waits=[];listeners.message({data:{type},ports:[{postMessage:m=>messages.push(m)}],waitUntil:p=>waits.push(p)});return{messages,done:Promise.all(waits).then(()=>messages.at(-1))};}
 async function message(type){return begin(type).done;}
 async function get(path,mode='same-origin'){
  let result;const waits=[],request={url:absolute(path),method:'GET',mode};listeners.fetch({request,respondWith:p=>result=p,waitUntil:p=>waits.push(p)});if(!result)return undefined;const response=await result;await Promise.all(waits);return response;
 }
 return{storage,config,requests,requestURLs,lifecycle,begin,message,get};
}
let count=0;
async function test(name,fn){await fn();count++;console.log('PASS',name);}
(async()=>{
 const h=host();
 await test('Installing and activating preserves the earlier offline cache',async()=>{
  await (await h.storage.open('cube-pocket-pages-v4')).put(absolute('legacy.html'),new Response('Earlier guide'));
  await h.lifecycle('install');await h.lifecycle('activate');
  assert(await (await h.storage.open('cube-pocket-pages-v4')).match(absolute('legacy.html')));
  const state=await h.message('OFFLINE_CHECK');assert.equal(state.ready,false);assert.equal(state.total,5);
 });
 await test('Full download verifies every file, then serves unopened pages and images with network stopped',async()=>{
  h.config.transformHTML=true;const downloadStart=h.requestURLs.length;
  const state=await h.message('OFFLINE_DOWNLOAD');assert.equal(state.ready,true);assert.equal(state.completed,5);assert.equal(state.status,'ready');
  assert(!h.requestURLs.slice(downloadStart).some(url=>new URL(url).pathname.endsWith('.html')),'Download exact HTML from verified JSON instead of transformed HTML network responses');
  for(const resource of h.config.data.manifest.resources.filter(r=>!r.path.endsWith('.html'))){const fetched=h.requestURLs.find(url=>new URL(url).pathname===new URL(resource.path,BASE).pathname&&new URL(url).searchParams.has('offlinev'));assert(fetched,'Download must request a versioned URL for '+resource.path);assert.equal(new URL(fetched).searchParams.get('offlinev'),resource.sha256.slice(0,12));}
  h.config.online=false;const before=h.requests.length;
  for(const [path,body] of h.config.data.files)assert.equal(await(await h.get(path,path.endsWith('html')?'navigate':'same-origin')).text(),body);
  assert.equal(await(await h.get('','navigate')).text(),h.config.data.files.get('index.html'));
  assert.equal(await(await h.get('#save','navigate')).text(),h.config.data.files.get('index.html'));
  assert.equal(await(await h.get('index.html#guide','navigate')).text(),h.config.data.files.get('index.html'));
  assert.equal(await(await h.get('guides/unvisited.html?source=offline','navigate')).text(),h.config.data.files.get('guides/unvisited.html'));
  assert.equal(h.requests.length,before,'Complete pack must not wait for network');
  assert.equal((await h.message('OFFLINE_STATUS')).ready,true);
  assert.equal((await(await h.get('offline-manifest.json')).json()).revision,h.config.data.manifest.revision);
 });
 await test('A new worker instance restores the verified download after app/browser restart',async()=>{
  const restarted=host(h.storage,h.config.data);restarted.config.online=false;
  assert.equal((await restarted.message('OFFLINE_STATUS')).ready,true);
  assert.equal(await(await restarted.get('guides/unvisited.html','navigate')).text(),h.config.data.files.get('guides/unvisited.html'));
 });
 await test('Evicting one cached file removes Ready status and the next download repairs it',async()=>{
  h.config.online=true;h.storage.fetch=async request=>new Response('unused');
  const pack=await h.storage.open('cube-pocket-pack-'+h.config.data.manifest.revision);await pack.delete(absolute('assets/unopened.webp'));
  const incomplete=await h.message('OFFLINE_STATUS');assert.equal(incomplete.ready,false);assert.equal(incomplete.status,'repair');assert.equal(incomplete.completed,4);
  const repaired=await h.message('OFFLINE_DOWNLOAD');assert.equal(repaired.ready,true);assert.equal(repaired.completed,5);
 });
 await test('A failed update keeps the older complete library active; retry reuses completed files',async()=>{
  const old=h.config.data;h.config.data=fixture(2);h.config.fail.add('assets/unopened.webp');
  assert.equal((await h.message('OFFLINE_CHECK')).updateAvailable,true);
  const broken=await h.message('OFFLINE_DOWNLOAD');assert.equal(broken.status,'error');assert.equal(broken.ready,true);
  assert.equal(await(await h.get('index.html','navigate')).text(),old.files.get('index.html'));
  assert((await h.storage.keys()).includes('cube-pocket-pack-'+old.manifest.revision));
  h.config.fail.clear();const before=h.requests.length;
  const repaired=await h.message('OFFLINE_DOWNLOAD');assert.equal(repaired.ready,true);assert.equal(repaired.revision,h.config.data.manifest.revision);
  assert(h.requests.length-before<6,'Retry should reuse verified files already in staging');
  assert.equal(await(await h.get('index.html','navigate')).text(),h.config.data.files.get('index.html'));
  assert(!(await h.storage.keys()).includes('cube-pocket-pack-'+old.manifest.revision));
 });
 await test('An HTTP-200 content mismatch cannot be promoted as a complete offline update',async()=>{
  const old=h.config.data;h.config.data=fixture(3);h.config.corrupt.add('lessons.js');
  const result=await h.message('OFFLINE_DOWNLOAD');assert.equal(result.status,'error');assert.equal(result.ready,true);assert.match(result.error,/changed/);assert.match(result.error,/HTTP 200/);assert.match(result.error,/received \d+ bytes, expected \d+/);assert.match(result.error,/checksum [a-f0-9]{16}, expected [a-f0-9]{16}/);
  assert.equal(await(await h.get('lessons.js')).text(),old.files.get('lessons.js'));h.config.corrupt.clear();
 });
 await test('A modified document bundle cannot be parsed or promoted without passing its own hash',async()=>{
  const old=(await h.message('OFFLINE_STATUS')).revision;h.config.data=fixture(7);h.config.corrupt.add('offline-documents.json');
  const result=await h.message('OFFLINE_DOWNLOAD');assert.equal(result.status,'error');assert.equal(result.ready,true);assert.match(result.error,/document download failed verification/);
  assert.equal((await h.message('OFFLINE_STATUS')).revision,old);h.config.corrupt.clear();
 });
 await test('Every reconstructed HTML document must also match its individual manifest hash',async()=>{
  const old=(await h.message('OFFLINE_STATUS')).revision;h.config.data=fixture(8);
  const payload=JSON.parse(h.config.data.files.get('offline-documents.json'));payload.documents['index.html']='Changed document after expected hashes';
  const body=JSON.stringify(payload);h.config.data.files.set('offline-documents.json',body);
  const entry=h.config.data.manifest.resources.find(r=>r.path==='offline-documents.json');h.config.data.manifest.bytes+=Buffer.byteLength(body)-entry.size;entry.size=Buffer.byteLength(body);entry.sha256=crypto.createHash('sha256').update(body).digest('hex');
  const result=await h.message('OFFLINE_DOWNLOAD');assert.equal(result.status,'error');assert.equal(result.ready,true);assert.match(result.error,/index.html/);
  assert.equal((await h.message('OFFLINE_STATUS')).revision,old);
 });
 await test('Storage quota failures leave the previous verified library available',async()=>{
  h.config.data=fixture(4);h.storage.failPut=(name,path)=>name==='cube-pocket-pack-'+h.config.data.manifest.revision&&path.endsWith('lessons.js');
  const result=await h.message('OFFLINE_DOWNLOAD');assert.equal(result.status,'error');assert.equal(result.ready,true);assert.match(result.error,/space/);h.storage.failPut=null;
 });
 await test('Pausing stops pending fetches without promoting a partial library',async()=>{
  h.config.data=fixture(5);h.config.blocked='lessons.js';
  const download=h.begin('OFFLINE_DOWNLOAD');
  for(let i=0;i<30&&!h.requests.includes('lessons.js');i++)await new Promise(r=>setImmediate(r));
  // Let the new download reach its fetch; the old requests list also contains the path.
  for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));
  await h.message('OFFLINE_CANCEL');const result=await download.done;
  assert.equal(result.status,'paused');assert.equal(result.ready,true);h.config.blocked=null;
 });
 await test('Invalid manifest paths are rejected and API routes are never intercepted',async()=>{
  h.config.data=fixture(6);h.config.data.manifest.resources[0].path='../outside.html';
  const result=await h.message('OFFLINE_DOWNLOAD');assert.equal(result.status,'error');assert.equal(result.ready,true);
  assert.equal(await h.get('api/progress'),undefined);
 });
 const actual=JSON.parse(fs.readFileSync(require('node:path').resolve(__dirname,'..')+'/offline-manifest.json','utf8'));
 if(actual.resources.length)await test('Generated manifest exactly matches published runtime files and content hashes',async()=>{
  const {publishFiles}=require('./test-pages-package.cjs');
  const expected=publishFiles().filter(name=>!['offline-manifest.json','.nojekyll'].includes(name)).sort();
  assert.deepEqual(actual.resources.map(r=>r.path).sort(),expected);
  let total=0;for(const resource of actual.resources){const bytes=fs.readFileSync(require('node:path').resolve(__dirname,'..')+'/'+resource.path);assert.equal(bytes.length,resource.size,resource.path);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),resource.sha256,resource.path);total+=bytes.length;}
  assert.equal(actual.bytes,total);
  const envelope=JSON.parse(fs.readFileSync(require('node:path').resolve(__dirname,'..')+'/offline-documents.json','utf8'));assert.equal(envelope.format,'cube-pocket-offline-documents');
  const htmlResources=actual.resources.filter(r=>r.path.endsWith('.html'));assert.equal(Object.keys(envelope.documents).length,htmlResources.length);
  for(const resource of htmlResources){const bytes=Buffer.from(envelope.documents[resource.path],'utf8');assert.equal(bytes.length,resource.size,resource.path+' envelope bytes');assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),resource.sha256,resource.path+' envelope hash');}
 });
 else console.log('NOTE: Generate the final offline manifest before publication.');
 if(actual.resources.length)await test('HTML dependencies use content revisions; rebuilding preserves URLs and the manifest',async()=>{
  const {spawnSync}=require('node:child_process'),path=require('node:path');
  const htmlFiles=actual.resources.filter(r=>r.path.endsWith('.html')).map(r=>r.path);
  let checked=0;
  for(const name of htmlFiles){
   const source=fs.readFileSync(require('node:path').resolve(__dirname,'..')+'/'+name,'utf8');
   for(const tag of source.matchAll(/<(?:script|link)\b[^>]*>/gi)){
    if(/^<link/i.test(tag[0])&&!/\brel=["']stylesheet["']/i.test(tag[0]))continue;
    const reference=tag[0].match(/\b(?:src|href)=["']([^"']+)["']/i);if(!reference)continue;
    const url=new URL(reference[1].replace(/&amp;/g,'&'),new URL(name,BASE));if(!url.href.startsWith(BASE))continue;
    const target=decodeURIComponent(url.pathname.slice(new URL(BASE).pathname.length));if(!/\.(?:css|js)$/.test(target))continue;
    const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(require('node:path').resolve(__dirname,'..'),target))).digest('hex').slice(0,12);
    assert.equal(url.searchParams.get('v'),hash,name+' -> '+target);checked++;
   }
  }
  assert(checked>50,'All guide and app dependencies should be versioned');
  const before=new Map([...htmlFiles,'offline-manifest.json','offline-documents.json'].map(name=>[name,fs.readFileSync(require('node:path').resolve(__dirname,'..')+'/'+name,'utf8')]));
  const rebuild=spawnSync('python3',[__dirname+'/build-offline-manifest.py'],{encoding:'utf8'});assert.equal(rebuild.status,0,rebuild.stderr);
  for(const [name,content]of before)assert.equal(fs.readFileSync(require('node:path').resolve(__dirname,'..')+'/'+name,'utf8'),content,name+' must be stable on rerun');
  const behavior=spawnSync('python3',['-c',`import runpy
from pathlib import Path
ns=runpy.run_path('development/build-offline-manifest.py',run_name='test')
original='<script src="./offline.js?lang=en&amp;v=old#section"></script><script src="https://example.com/external.js"></script>'
updated=ns['version_html'](original,Path('index.html').resolve())
assert 'lang=en&amp;v=' in updated and '#section' in updated
assert 'https://example.com/external.js' in updated
assert ns['version_html'](updated,Path('index.html').resolve())==updated
`],{cwd:require('node:path').resolve(__dirname,'..'),encoding:'utf8'});
  assert.equal(behavior.status,0,behavior.stderr);
 });

 console.log('All '+count+' offline lifecycle checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
