/* Hosted desktop companion: read the current public app vocabulary before the
 * desktop memo iframe answers. The local file:// guide keeps its own store. */
(function(global){
  'use strict';
  const S=global.CubeStore,KEY='m2-guide-memo-v2',CHANNEL='desktop-corner-memo-v1';
  if(!S||!/^https?:$/.test(global.location.protocol))return;
  let syncing=false;
  function refresh(){
    if(syncing)return;
    syncing=true;
    try{
      const raw=global.localStorage.getItem(S.key);
      if(raw){
        const incoming=JSON.parse(raw);
        // mergeRemote uses per-record timestamps and does not create new ones.
        if(incoming.version!==3)throw Error('The public progress format was not recognized.');
        S.mergeRemote(incoming);
      }
      const state=S.get(),savedRaw=global.localStorage.getItem(KEY);
      const saved=savedRaw?JSON.parse(savedRaw):{};
      if(saved.version===2&&JSON.stringify(saved.vocab)===JSON.stringify(state.vocab)&&JSON.stringify(saved.pictures)===JSON.stringify(state.pictures))return;
      const next={...saved,version:2,vocab:state.vocab,pictures:state.pictures,ui:{...(saved.ui||{})}};
      delete next.choices;
      // Keep guide-bridge's existing wrapper: explicit memo writes still update
      // CubeStore. Equal mirrored choices produce no new timestamps or events.
      global.localStorage.setItem(KEY,JSON.stringify(next));
    }catch(error){global.console?.warn?.('Desktop memo refresh:',error.message);}
    finally{syncing=false;}
  }
  function fromCornerGuide(event){
    if(global.parent===global||global.location.hash!=='#memo-bridge'||event.source!==global.parent||event.origin!==global.location.origin)return false;
    const message=event.data;
    if(!message||message.channel!==CHANNEL||!['read','choose'].includes(message.action)||!['string','number'].includes(typeof message.id)||!/^[A-X]{2}$/.test(message.pair||''))return false;
    try{
      const expected=new URL('3style-corner-guide.html',global.location.href),parentURL=new URL(global.parent.location.href);
      return parentURL.origin===expected.origin&&parentURL.pathname===expected.pathname;
    }catch(error){return false;}
  }
  // This listener is loaded before memo-host.js, so its authoritative refresh
  // finishes synchronously before the host reads or changes that pair.
  global.addEventListener('message',event=>{if(fromCornerGuide(event))refresh();});
  global.addEventListener('focus',refresh);
  global.addEventListener('storage',event=>{if(event.key===S.key||event.key===null)refresh();});
  S.onChange(refresh);
  refresh();
})(window);
