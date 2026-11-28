/* A complete library is promoted only after every file has been verified. */
const CACHE='cube-pocket-shell-v6';
const RUNTIME='cube-pocket-runtime-v6';
const META='cube-pocket-offline-meta-v1';
const PACK_PREFIX='cube-pocket-pack-';
const SHELL=['./','./index.html','./styles.css','./data.js','./state.js','./app.js','./sync.js','./guide-bridge.js','./icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest','./offline.js','./offline.css','./offline-manifest.json','./commutator-examples.html','./lessons.css','./lessons.js','./lesson-data.js','./lesson-cube.js','./guides/corner-lab-assets/cube-visual.js'];
const BASE=self.registration.scope;
const manifestURL=new URL('offline-manifest.json',BASE).href;
const activeURL=new URL('__offline_active__',BASE).href;
const completeURL=new URL('__offline_complete__',BASE).href;
let job=null;
const json=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
const absolute=path=>new URL(path,BASE).href;
function canonical(request){const url=new URL(typeof request==='string'?request:request.url);url.hash='';url.search='';if(url.pathname.endsWith('/'))url.pathname+='index.html';return url.href;}
async function savedManifest(){const cache=await caches.open(META),response=await cache.match(manifestURL);return response?response.json():null;}
function validateManifest(value){
 if(!value||value.format!=='cube-pocket-offline'||value.version!==1||!/^[a-f0-9]{16,64}$/.test(value.revision)||!Array.isArray(value.resources)||!value.resources.length)throw Error('The library list could not be read. Reload online and retry.');
 const seen=new Set();let bytes=0;
 for(const r of value.resources){
  if(typeof r.path!=='string'||!/^[A-Za-z0-9_./-]+$/.test(r.path)||r.path.startsWith('/')||r.path.split('/').includes('..')||seen.has(r.path)||!Number.isInteger(r.size)||r.size<0||!/^[a-f0-9]{64}$/.test(r.sha256))throw Error('The library list has an invalid file entry.');
  const url=new URL(r.path,BASE);if(url.origin!==self.location.origin||!url.href.startsWith(BASE))throw Error('The library file is outside this app.');
  seen.add(r.path);bytes+=r.size;
 }
 if(!seen.has('index.html')||value.bytes!==bytes)throw Error('The library list is incomplete.');
 return value;
}
async function fetchTimed(url,options={},timeout=20000){
 const controller=new AbortController(),owner=job;if(owner)owner.controllers.add(controller);
 const timer=setTimeout(()=>controller.abort(),timeout);
 try{return await fetch(url,{...options,signal:controller.signal});}
 finally{clearTimeout(timer);if(owner)owner.controllers.delete(controller);}
}
async function freshManifest(){
 const response=await fetchTimed(manifestURL,{cache:'no-store'});
 if(!response.ok||response.redirected)throw Error('Could not fetch the library list. Connect to the internet and retry.');
 const manifest=validateManifest(await response.json());
 await (await caches.open(META)).put(manifestURL,json(manifest));return manifest;
}
async function verifyPack(cache,manifest){
 let completed=0,bytes=0;const missing=[];
 for(const resource of manifest.resources){const response=await cache.match(absolute(resource.path));if(response?.ok){completed++;bytes+=resource.size;}else missing.push(resource.path);}
 return{ready:missing.length===0,completed,total:manifest.resources.length,bytes,totalBytes:manifest.bytes,missing};
}
async function activePack(){
 const meta=await caches.open(META),pointer=await meta.match(activeURL);if(!pointer)return null;
 const saved=await pointer.json();if(!saved.cacheName?.startsWith(PACK_PREFIX))return null;
 const cache=await caches.open(saved.cacheName),marker=await cache.match(completeURL);if(!marker)return null;
 const record=await marker.json();try{validateManifest(record.manifest);}catch(e){return null;}
 return{cache,name:saved.cacheName,...record};
}
async function status(checkNetwork=false){
 const active=await activePack();let latest=await savedManifest(),checkError='';
 if(checkNetwork){try{latest=await freshManifest();}catch(e){checkError=e.message;}}
 const inspected=active?await verifyPack(active.cache,active.manifest):{ready:false,completed:0,total:latest?.resources.length||0,bytes:0,totalBytes:latest?.bytes||0,missing:[]};
 return{...inspected,status:inspected.ready?'ready':active?'repair':'not-downloaded',revision:active?.manifest.revision||'',latestRevision:latest?.revision||'',updateAvailable:!!(active&&latest&&active.manifest.revision!==latest.revision),checkedOnline:checkNetwork&&!checkError,checkError,verifiedAt:active?.verifiedAt||null};
}
function send(port,value){try{port?.postMessage({type:'OFFLINE_STATE',...value});}catch(e){/* A closed page cannot receive progress. */}}
function broadcast(value){if(job)for(const port of job.ports)send(port,value);}
async function digest(buffer){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function verifiedResponse(response,resource,diagnostic){
 const fail=reason=>{if(diagnostic)diagnostic.reason=reason;return false;};
 if(!response)return fail('No response was received.');
 const basic='HTTP '+response.status+'; response type '+response.type+'; content type '+(response.headers.get('Content-Type')||'unspecified');
 if(!response.ok)return fail(basic+'.');
 if(response.redirected){let final='another URL';try{const url=new URL(response.url);final=url.origin+url.pathname;}catch(e){}return fail(basic+'; redirected to '+final+'.');}
 if(response.type==='opaque')return fail(basic+'; its contents cannot be verified.');
 const bytes=await response.clone().arrayBuffer(),actual=await digest(bytes);
 if(bytes.byteLength!==resource.size||actual!==resource.sha256)return fail(basic+'; received '+bytes.byteLength+' bytes, expected '+resource.size+'; checksum '+actual.slice(0,16)+', expected '+resource.sha256.slice(0,16)+'.');
 return true;
}
async function documentBundle(cache,manifest){
 const resource=manifest.resources.find(item=>item.path==='offline-documents.json');
 if(!resource)throw Error('The document download is missing from this library version. Check for an update and retry.');
 const url=absolute(resource.path);let response=await cache.match(url);
 if(!await verifiedResponse(response,resource)){
  const requestURL=new URL(url);requestURL.searchParams.set('offlinev',resource.sha256.slice(0,12));
  response=await fetchTimed(requestURL.href,{cache:'reload'});
  const diagnostic={};if(!await verifiedResponse(response,resource,diagnostic))throw Error('The document download failed verification. '+diagnostic.reason);
  await cache.put(url,response.clone());
 }
 const payload=await response.json(),expected=manifest.resources.filter(item=>item.path.endsWith('.html')).map(item=>item.path);
 if(payload?.format!=='cube-pocket-offline-documents'||payload.version!==1||!payload.documents||Array.isArray(payload.documents)||typeof payload.documents!=='object'||Object.keys(payload.documents).length!==expected.length||expected.some(path=>typeof payload.documents[path]!=='string'))throw Error('The document download has an incomplete document list.');
 return payload.documents;
}
async function download(port){
 if(job){job.ports.add(port);send(port,{...job.snapshot,done:false});return job.promise;}
 const current={ports:new Set([port]),controllers:new Set(),cancelled:false,snapshot:{status:'preparing',completed:0,total:0,bytes:0,totalBytes:0,ready:false},promise:null};job=current;
 current.promise=(async()=>{
  let manifest,cache,completed=0,bytes=0;
  try{
   broadcast({...current.snapshot,done:false});
   manifest=await freshManifest();cache=await caches.open(PACK_PREFIX+manifest.revision);
   const previous=await status();let index=0,problem=null;
   const publish=phase=>{current.snapshot={status:phase,completed,total:manifest.resources.length,bytes,totalBytes:manifest.bytes,ready:previous.ready,revision:manifest.revision};broadcast({...current.snapshot,done:false});};
   publish('downloading');
   const documents=await documentBundle(cache,manifest);
   async function worker(){while(index<manifest.resources.length&&!problem&&!current.cancelled){
    const resource=manifest.resources[index++],url=absolute(resource.path);
    try{
     let response=await cache.match(url);
     if(!await verifiedResponse(response,resource)){
      if(resource.path.endsWith('.html'))response=new Response(documents[resource.path],{headers:{'Content-Type':'text/html; charset=utf-8'}});
      else {const downloadURL=new URL(url);downloadURL.searchParams.set('offlinev',resource.sha256.slice(0,12));response=await fetchTimed(downloadURL.href,{cache:'reload'});}
      const diagnostic={};if(!await verifiedResponse(response,resource,diagnostic))throw Error('A file was missing or changed during the download: '+resource.path+'. '+diagnostic.reason);
      await cache.put(url,response);
     }
     completed++;bytes+=resource.size;publish('downloading');
    }catch(e){problem=e;}
   }}
   await Promise.all([worker(),worker(),worker()]);
   if(current.cancelled)throw Error('Download paused. Retry while online to finish the remaining files.');
   if(problem)throw problem;
   publish('verifying');
   const inspection=await verifyPack(cache,manifest);
   if(!inspection.ready)throw Error('Some files could not be kept. Free space on this device and retry.');
   const record={manifest,verifiedAt:new Date().toISOString()};
   await cache.put(manifestURL,json(manifest));await cache.put(completeURL,json(record));
   await (await caches.open(META)).put(activeURL,json({cacheName:PACK_PREFIX+manifest.revision}));
   // Promotion has succeeded. Only now may the previous complete copy be removed.
   const names=await caches.keys();await Promise.allSettled(names.filter(name=>name.startsWith(PACK_PREFIX)&&name!==PACK_PREFIX+manifest.revision).map(name=>caches.delete(name)));
   broadcast({...inspection,status:'ready',revision:manifest.revision,latestRevision:manifest.revision,updateAvailable:false,verifiedAt:record.verifiedAt,done:true});
  }catch(error){
   const existing=await status().catch(()=>({ready:false}));
   broadcast({...existing,status:current.cancelled?'paused':'error',completed,total:manifest?.resources.length||0,bytes,totalBytes:manifest?.bytes||0,error:error.name==='QuotaExceededError'?'This browser ran out of space. Free device storage and retry; your existing progress is unchanged.':error.name==='AbortError'?'The connection timed out. Keep this page open and retry while online.':error.message,done:true});
  }finally{if(job===current)job=null;}
 })();return current.promise;
}
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new Request(absolute(path),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
 const port=event.ports?.[0],type=event.data?.type;if(!port)return;
 if(type==='OFFLINE_DOWNLOAD')event.waitUntil(download(port));
 else if(type==='OFFLINE_CANCEL'){if(job){job.cancelled=true;for(const controller of job.controllers)controller.abort();}send(port,{status:'pausing',done:true});}
 else if(type==='OFFLINE_STATUS'||type==='OFFLINE_CHECK')event.waitUntil((async()=>{
  if(job){job.ports.add(port);send(port,{...job.snapshot,done:false});await job.promise;return;}
  try{send(port,{...await status(type==='OFFLINE_CHECK'),done:true});}catch(e){send(port,{status:'error',ready:false,error:e.message,done:true});}
 })());
});
async function fallback(request){
 const key=canonical(request),pack=await activePack();
 if(pack){const response=await pack.cache.match(key);if(response)return response;}
 for(const name of [RUNTIME,CACHE,'cube-pocket-pages-v4']){const response=await (await caches.open(name)).match(key)||await (await caches.open(name)).match(request);if(response)return response;}
 return null;
}
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin||!url.href.startsWith(BASE)||/\/(api|auth|signin-with-chatgpt|signout-with-chatgpt|callback)(\/|$)/.test(url.pathname))return;
 event.respondWith((async()=>{
  const key=canonical(event.request);
  if(key===manifestURL){try{const response=await fetchTimed(manifestURL,{cache:'no-store'});if(response.ok)return response;}catch(e){}return await fallback(event.request)||new Response('Library list is unavailable.',{status:503});}
  const pack=await activePack(),packed=pack?await pack.cache.match(key):null;
  if(packed)return packed;
  const cached=await fallback(event.request);
  try{
   const response=await fetchTimed(event.request,{},cached?1800:20000);
   if(response.ok&&!response.redirected&&response.type==='basic')event.waitUntil(caches.open(RUNTIME).then(cache=>cache.put(key,response.clone())).catch(()=>{}));
   if(response.ok||!cached)return response;return cached;
  }catch(error){
   if(cached)return cached;
   if(event.request.mode==='navigate')return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Download the offline library</title><main style="font:18px system-ui;padding:32px"><h1>This page is not downloaded yet.</h1><p>Connect once, open Save, and choose Download full library. Wait for the verified Ready offline message before disconnecting.</p><a href="'+BASE+'index.html#save">Open offline downloads</a></main>',{headers:{'Content-Type':'text/html'},status:503});
   return new Response('This file is not downloaded yet.',{status:503});
  }
 })());
});
