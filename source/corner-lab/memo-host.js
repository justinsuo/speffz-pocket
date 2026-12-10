/* The desktop M2 document remains the owner of its existing memo storage.
 * A same-file iframe lets the corner guide ask that document for one pair,
 * without assuming that different file:// URLs share localStorage. */
(function(global){
  'use strict';
  const channel='desktop-corner-memo-v1';
  const active=global.parent!==global&&global.location.hash==='#memo-bridge';
  if(active)document.documentElement.classList.add('memo-bridge-frame');
  let noteWrite=()=>{},saveSnapshot;
  function install(config){
    const key=config.key,legacyKey=config.legacyKey;
    let lastRaw;
    const clone=value=>JSON.parse(JSON.stringify(value));
    const empty=()=>({version:2,vocab:{edge:{},corner:{}},pictures:{edge:{},corner:{}},ui:{}});
    let memory=empty();
    function latest(){
      let raw,legacy;
      try{raw=global.localStorage.getItem(key);legacy=raw?null:global.localStorage.getItem(legacyKey);}
      catch(error){return {snapshot:clone(memory),storageOK:false,raw:lastRaw};}
      if(!raw&&!legacy)return {snapshot:empty(),storageOK:true,raw:null};
      let saved,checked;
      try{saved=JSON.parse(raw||legacy);checked=config.decode(saved);}
      catch(error){throw Error('Your saved memo could not be read. It has not been changed. '+error.message);}
      const snapshot={...saved,version:2,vocab:checked.vocab,pictures:checked.pictures,ui:{...(saved.ui||{})}};
      delete snapshot.choices;
      memory=clone(snapshot);
      return {snapshot,storageOK:true,raw};
    }
    let baseline;
    try{baseline=clone(latest().snapshot);}catch(error){baseline=empty();}
    saveSnapshot=snapshot=>{
      const local=config.decode(snapshot),record=latest();
      if(!record.storageOK)throw Error('Browser storage is unavailable.');
      const next=clone(record.snapshot);
      // Normal M2 edits can race another tab's storage event. Apply only records
      // changed in this page, keeping every unrelated latest corner/edge choice.
      for(const type of ['edge','corner']){
        const pairs=new Set([...Object.keys(baseline.vocab[type]),...Object.keys(local.vocab[type])]);
        for(const pair of pairs){
          const prior={word:baseline.vocab[type][pair],picture:baseline.pictures[type][pair]};
          const current={word:local.vocab[type][pair],picture:local.pictures[type][pair]};
          if(JSON.stringify(prior)===JSON.stringify(current))continue;
          if(current.word===undefined){delete next.vocab[type][pair];delete next.pictures[type][pair];}
          else{
            next.vocab[type][pair]=current.word;
            if(current.picture)next.pictures[type][pair]=clone(current.picture);else delete next.pictures[type][pair];
          }
        }
      }
      next.ui={...next.ui,...snapshot.ui};
      next.ui.appliedRequests=[...new Set([...(record.snapshot.ui.appliedRequests||[]),...(snapshot.ui?.appliedRequests||[])])];
      const checked=config.decode(next);next.vocab=checked.vocab;next.pictures=checked.pictures;
      const serialized=JSON.stringify(next);global.localStorage.setItem(key,serialized);
      lastRaw=serialized;memory=clone(next);baseline=clone(next);config.onChange?.(next,false);
      return next;
    };
    function picture(word,pair,snapshot){
      if(!word)return null;
      const uploaded=snapshot.pictures.corner[pair];
      if(uploaded&&uploaded.word===word)return {src:uploaded.data,columns:1,rows:1,index:0};
      const normalized=config.normalize(word);
      const photo=Object.hasOwn(config.photos,normalized)?config.photos[normalized]:null;
      if(!photo)return null;
      return {src:new URL(photo.src,document.baseURI).href,columns:photo.columns,rows:photo.rows,index:photo.index};
    }
    function describe(pair,record){
      const snapshot=record.snapshot,word=snapshot.vocab.corner[pair]||'';
      return {pair,word,photo:picture(word,pair,snapshot),
        options:config.optionsFor(pair,'corner').map(option=>({word:option.word,cue:option.cue,kind:option.kind,photo:picture(option.word,pair,snapshot)})),
        count:Object.keys(snapshot.vocab.corner).length,storageOK:record.storageOK};
    }
    function allowed(event){
      if(!active||event.source!==global.parent)return false;
      const local=global.location.protocol==='file:';
      if(local?event.origin!=='null':event.origin!==global.location.origin)return false;
      const expected=new URL('3style-corner-guide.html',document.baseURI);
      // HTTP referrers are normally available; some browsers omit file referrers.
      // In that case the exact parent Window plus opaque file origin is required.
      if(document.referrer){
        try{const ref=new URL(document.referrer);if(ref.protocol!==expected.protocol||ref.host!==expected.host||ref.pathname!==expected.pathname)return false;}
        catch(error){return false;}
      }
      try{const parentURL=new URL(global.parent.location.href);if(parentURL.protocol!==expected.protocol||parentURL.host!==expected.host||parentURL.pathname!==expected.pathname)return false;}
      catch(error){/* Opaque file origins prohibit inspecting the parent's URL. */}
      return true;
    }
    function receive(event){
      if(!allowed(event))return;
      const request=event.data;
      if(!request||request.channel!==channel||!['string','number'].includes(typeof request.id))return;
      const reply={channel,id:request.id,ok:false};
      try{
        if(!['read','choose'].includes(request.action))throw Error('Unknown memo action.');
        const pair=request.pair;
        if(typeof pair!=='string'||!Object.hasOwn(config.bank,pair))throw Error('Choose a two-letter Speffz pair from A–X.');
        const record=latest();
        if(request.action==='choose'){
          if(typeof request.word!=='string')throw Error('Enter an image word of 1–100 characters.');
          const word=request.word.trim();
          if(!word||word.length>100||/[\u0000-\u001f]/.test(word))throw Error('Enter an image word of 1–100 characters.');
          const conflict=config.conflict(pair,word,record.snapshot.vocab.corner);
          if(conflict)throw Error(conflict);
          const next=clone(record.snapshot),prior=next.vocab.corner[pair];
          next.vocab.corner[pair]=word;
          const requestIds=(config.requestedChoices||[]).filter(item=>item.pair===pair).map(item=>item.id);
          if(requestIds.length){
            const applied=Array.isArray(next.ui.appliedRequests)?next.ui.appliedRequests:[];
            next.ui.appliedRequests=[...new Set([...applied,...requestIds])];
          }
          if(prior!==word)delete next.pictures.corner[pair];
          if(request.image!==undefined&&request.image!==null){
            next.pictures.corner[pair]=typeof request.image==='string'?{word,data:request.image}:request.image;
          }
          // The legacy decoder checks picture type, pair/word ownership, individual
          // image size and the total collection limit before any storage write.
          const checked=config.decode(next);next.vocab=checked.vocab;next.pictures=checked.pictures;
          if(!record.storageOK)throw Error('Browser storage is unavailable. Your existing choices have not been changed.');
          const serialized=JSON.stringify(next);
          try{global.localStorage.setItem(key,serialized);}
          catch(error){throw Error('The picture could not be saved because browser storage is unavailable or full. Your stored choices have not been changed.');}
          lastRaw=serialized;memory=clone(next);baseline=clone(next);record.snapshot=next;
          config.onChange?.(next,false);
        }
        reply.ok=true;reply.data=describe(pair,record);
      }catch(error){reply.error=error.message||'The memo request failed.';}
      event.source.postMessage(reply,event.origin==='null'?'*':event.origin);
    }
    function sync(){
      try{
        const record=latest();
        if(!record.storageOK||record.raw===lastRaw)return;
        lastRaw=record.raw;baseline=clone(record.snapshot);config.onChange?.(record.snapshot,true);
      }catch(error){/* Never replace current choices with malformed external data. */}
    }
    function applyRequestedChoices(){
      if(!active)return;
      try{
        const record=latest();
        if(!record.storageOK)return;
        const next=clone(record.snapshot),applied=Array.isArray(next.ui.appliedRequests)?next.ui.appliedRequests:[];
        let changed=false;
        for(const item of config.requestedChoices||[]){
          // Older defaults stay passive in this iframe. Only explicitly flagged
          // new requests may edit the original desktop memo automatically.
          if(!item||item.applyInBridge!==true||typeof item.id!=='string'||!item.id||applied.includes(item.id))continue;
          if(typeof item.pair!=='string'||!Object.hasOwn(config.bank,item.pair)||typeof item.word!=='string')continue;
          const word=item.word.trim();
          if(!word||word.length>100||/[\u0000-\u001f]/.test(word)||config.conflict(item.pair,word,next.vocab.corner))continue;
          if(next.vocab.corner[item.pair]!==word){next.vocab.corner[item.pair]=word;delete next.pictures.corner[item.pair];}
          applied.push(item.id);changed=true;
        }
        if(!changed)return;
        next.ui.appliedRequests=applied;
        const checked=config.decode(next);next.vocab=checked.vocab;next.pictures=checked.pictures;
        const serialized=JSON.stringify(next);global.localStorage.setItem(key,serialized);
        lastRaw=serialized;memory=clone(next);baseline=clone(next);config.onChange?.(next,false);
      }catch(error){/* Failed reads or writes leave the existing saved memo untouched. */}
    }
    applyRequestedChoices();
    noteWrite=()=>{try{lastRaw=global.localStorage.getItem(key);}catch(error){}};
    noteWrite();
    global.addEventListener('storage',event=>{if(event.key===key||event.key===legacyKey||event.key===null)sync();});
    global.addEventListener('focus',sync);
    if(active){
      global.addEventListener('message',receive);
      global.parent.postMessage({channel,event:'ready'},global.location.protocol==='file:'?'*':global.location.origin);
    }
  }
  global.DesktopCornerMemoHost=Object.freeze({active,install,noteWrite:()=>noteWrite(),save:snapshot=>saveSnapshot(snapshot)});
})(window);
