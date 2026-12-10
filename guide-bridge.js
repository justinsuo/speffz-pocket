/* Compatibility bridge: keep the original teaching pages connected to the new store. */
(function(){
  'use strict';
  const S=window.CubeStore,KEY='m2-guide-memo-v2';
  if(!S)return;
  const guideKeys=['three-style-cube-appearance-v1','three-style-corner-learning-v1','speffz-commutator-workshop-v1','three-style-visual-atlas-v1','three-style-worked-examples-v1','three-style-fingertricks-v1','three-style-discovery-lessons-v1'];
  const rawGet=Storage.prototype.getItem, rawSet=Storage.prototype.setItem;
  let ownWrite=false;
  function read(key){try{return JSON.parse(rawGet.call(localStorage,key));}catch(e){return null;}}
  const before=S.get(),legacy=read(KEY)||{};
  try{
    const ids=window.CUBE_REQUEST_IDS||[];
    rawSet.call(localStorage,KEY,JSON.stringify({version:2,vocab:before.vocab,pictures:before.pictures,ui:{...legacy.ui,appliedRequests:[...new Set([...(Array.isArray(legacy.ui?.appliedRequests)?legacy.ui.appliedRequests:[]),...ids])],pairScopeVersion:1,edgeBuffer:legacy.ui?.edgeBuffer||'all',cornerBuffer:legacy.ui?.cornerBuffer||'all'}}));
    for(const key of guideKeys){
      if(before.ui.legacy?.[key])rawSet.call(localStorage,key,JSON.stringify(before.ui.legacy[key]));
      else {const existing=read(key);if(existing)S.update(state=>{state.ui.legacy={...state.ui.legacy,[key]:existing};});}
    }
  }catch(e){}
  // Some expanded guides load the cube model before this bridge hydrates its
  // preference. Raw storage writes do not emit a same-window storage event.
  window.CubeLab?.appearance?.refresh();
  function capture(key,value){
    if(ownWrite)return;
    let parsed;try{parsed=JSON.parse(value);}catch(e){return;}
    ownWrite=true;
    try{
      if(key===KEY&&parsed?.version===2)S.importObject({version:2,vocab:parsed.vocab,pictures:parsed.pictures});
      else if(guideKeys.includes(key))S.update(state=>{state.ui.legacy={...state.ui.legacy,[key]:parsed};});
    }catch(e){console.warn('Progress bridge:',e.message);}
    finally{ownWrite=false;}
  }
  Storage.prototype.setItem=function(key,value){
    rawSet.call(this,key,value);
    if(this===localStorage&&(key===KEY||guideKeys.includes(key)))capture(key,value);
  };
  window.addEventListener('cube:synced',()=>{
    const latest=S.get(),saved=read(KEY);
    const memoMatches=JSON.stringify(saved?.vocab)===JSON.stringify(latest.vocab)&&JSON.stringify(saved?.pictures)===JSON.stringify(latest.pictures);
    const guidesMatch=guideKeys.every(key=>JSON.stringify(read(key))===JSON.stringify(latest.ui.legacy?.[key]??null));
    if(memoMatches&&guidesMatch)return;
    if(document.getElementById('cloud-progress-refresh'))return;
    const button=document.createElement('button');button.id='cloud-progress-refresh';button.textContent='New synced choices or lesson progress are available. Reload this guide';button.type='button';button.style.cssText='display:block;margin:16px auto;padding:12px;font:inherit';
    button.addEventListener('click',()=>location.reload());document.body.prepend(button);
  });
})();
