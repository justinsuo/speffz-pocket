(function(){
 'use strict';
 if(window.__CUBE_DESKTOP__){
  const nativePanel=document.getElementById('offline-panel');
  if(nativePanel)nativePanel.textContent='Ready offline. All lessons, cubes and memo pictures are included in Cube Studio.';
  return;
 }
 const scriptURL=document.currentScript?.src||new URL('offline.js',location.href).href,base=new URL('./',scriptURL),panel=document.getElementById('offline-panel');
 let registration=null,latest=null,busy=false;
 const $=id=>document.getElementById(id),format=bytes=>(bytes/1024/1024).toFixed(1)+' MB';
 if(panel)panel.innerHTML='<div class="offline-heading"><span class="offline-symbol" aria-hidden="true">◉</span><div><h2>Your cube, anywhere.</h2><p id="offline-state" role="status">Checking this device…</p></div></div><p>Download every guide, practice cube, flashcard picture and challenge once. Then learn without a connection.</p><progress id="offline-progress" max="1" value="0" hidden></progress><p id="offline-detail" class="offline-detail"></p><div class="offline-actions"><button id="offline-download" type="button" class="primary" disabled>Download full library</button><button id="offline-check" type="button" disabled>Check download</button><button id="offline-cancel" type="button" hidden>Pause download</button></div><p id="offline-error" class="offline-error" role="alert"></p><details><summary>What works offline?</summary><p>All included lessons, 3D cube animations, memo images, saved choices and challenges. YouTube and external reference links still need the internet. Spoken edge words depend on a voice installed on your device; the text is always available.</p><p>Keep this page open until it says <strong>Ready offline</strong>. Downloads belong to this browser. Use Add to Home Screen for quick access, and export a progress backup before clearing browser data.</p></details>';
 function render(state){
  latest=state;busy=['preparing','downloading','verifying'].includes(state.status);
  if(panel){
   const ready=state.ready,remaining=state.total?Math.max(0,state.total-state.completed):0;
   panel.dataset.ready=String(ready);$('offline-state').textContent=busy?state.status==='verifying'?'Checking every downloaded file…':state.status==='preparing'?'Preparing your library…':'Downloading your library…':state.status==='error'||state.status==='paused'?(ready?'Previous library is still ready offline':'Download needs to finish'):state.status==='repair'?'Offline library needs repair':ready?(state.updateAvailable?'Ready offline · update available':'Ready offline'):'Full library is not downloaded yet';
   $('offline-progress').hidden=!busy;$('offline-progress').max=state.total||1;$('offline-progress').value=state.completed||0;
   $('offline-detail').textContent=['error','paused'].includes(state.status)&&ready?'Your earlier complete copy is still available. The new download saved '+(state.completed||0)+' / '+(state.total||'?')+' files; retry to finish.':state.total?busy?(state.completed||0)+' / '+state.total+' files · '+format(state.bytes||0)+' / '+format(state.totalBytes||0):ready?state.total+' files checked · '+format(state.totalBytes||0)+(state.updateAvailable?' · Get the latest lessons below.':' · All included material is on this device.'):format(state.totalBytes||0)+' for the full library'+(state.completed?' · '+remaining+' files remaining.':'.'):'Open this page online once to load the download size.';
   $('offline-download').disabled=busy;$('offline-download').textContent=busy?'Downloading…':state.updateAvailable?'Download update':ready?'Refresh offline library':state.status==='error'||state.status==='paused'||state.status==='repair'?'Retry download':'Download full library';
   $('offline-check').disabled=busy;$('offline-cancel').hidden=!busy;$('offline-error').textContent=state.error||(!ready?state.checkError||'':'');
  }
  window.dispatchEvent(new CustomEvent('cube:offline-status',{detail:state}));
 }
 function activated(reg){return new Promise((resolve,reject)=>{
  const worker=reg.installing||reg.waiting;if(!worker){if(reg.active){resolve(reg.active);return;}reject(Error('Offline storage is not ready. Reload while online.'));return;}
  const timer=setTimeout(()=>reject(Error('Offline setup took too long. Reload while online and retry.')),45000);
  const check=()=>{if(worker.state==='activated'){clearTimeout(timer);resolve(worker);}else if(worker.state==='redundant'){clearTimeout(timer);reject(Error('The offline update could not finish. Keep your existing download and retry while online.'));}};
  worker.addEventListener('statechange',check);check();
 });}
 async function ensureWorker(){
  if(!('serviceWorker'in navigator)||!('caches'in window)||!window.isSecureContext)throw Error('Offline downloads need HTTPS and a browser with service-worker storage. Open the GitHub Pages link in Safari, Chrome or another supported browser.');
  registration=await navigator.serviceWorker.register(new URL('sw.js',base),{scope:base.pathname,updateViaCache:'none'});
  try{return await activated(registration);}catch(error){registration=null;throw error;}
 }
 async function request(type){
  const worker=registration?.active||await ensureWorker();
  return new Promise((resolve,reject)=>{const channel=new MessageChannel();let timer;
   const resetTimer=()=>{clearTimeout(timer);timer=setTimeout(()=>{channel.port1.close();reject(Error('The download stopped responding. Reopen this page online and retry; finished files will be reused.'));},65000);};
   channel.port1.onmessage=event=>{const state=event.data;if(state?.type!=='OFFLINE_STATE')return;if(type!=='OFFLINE_CANCEL')render(state);resetTimer();if(state.done){clearTimeout(timer);channel.port1.close();resolve(state);}};
   resetTimer();worker.postMessage({type},[channel.port2]);
  });
 }
 function failed(error){render({...latest,status:'error',error:error.message,ready:latest?.ready||false});}
 if(panel){
  $('offline-download').addEventListener('click',()=>{if(busy)return;render({...latest,status:'preparing'});navigator.storage?.persist?.().catch(()=>{});request('OFFLINE_DOWNLOAD').catch(failed);});
  $('offline-check').addEventListener('click',()=>request('OFFLINE_CHECK').catch(failed));
  $('offline-cancel').addEventListener('click',()=>request('OFFLINE_CANCEL').catch(failed));
 }
 window.addEventListener('online',()=>{if(!busy)request('OFFLINE_CHECK').catch(()=>{});});
 ensureWorker().then(()=>request(navigator.onLine?'OFFLINE_CHECK':'OFFLINE_STATUS')).catch(failed);
 window.CubeOffline={check:()=>request('OFFLINE_CHECK'),status:()=>request('OFFLINE_STATUS'),getState:()=>latest};
})();
