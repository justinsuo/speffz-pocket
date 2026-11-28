/* Cache the application itself, then keep only resources the user opens. */
const CACHE='cube-pocket-pages-v4';
const SHELL=['./','./index.html','./styles.css','./data.js','./state.js','./app.js','./sync.js','./guide-bridge.js','./icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest','./commutator-examples.html','./lessons.css','./lessons.js','./lesson-data.js','./lesson-cube.js','./guides/corner-lab-assets/cube-visual.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cube-pocket-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  if(/\/(api|signin-with-chatgpt|signout-with-chatgpt|callback)(\/|$)/.test(new URL(event.request.url).pathname))return;
  const url=new URL(event.request.url);if(url.origin!==self.location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname)||/\/(api|auth)\//.test(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE),cached=await cache.match(event.request);
    const update=fetch(event.request).then(response=>{if(response.ok&&!response.redirected&&response.type==='basic')cache.put(event.request,response.clone()).catch(()=>{});return response;});
    if(cached&&!/\.(?:html|js|css|webmanifest)$/.test(url.pathname)&&event.request.mode!=='navigate'){event.waitUntil(update.catch(()=>{}));return cached;}
    if(cached){try{return await update;}catch(e){return cached;}}
    try{return await update;}catch(error){if(event.request.mode==='navigate')return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><main style="font:18px system-ui;padding:32px"><h1>This lesson isn’t saved offline yet.</h1><p>Open it once while connected, then try again.</p><a href="'+self.registration.scope+'">Back to your flashcards</a></main>',{headers:{'Content-Type':'text/html'}});throw error;}
  })());
});
