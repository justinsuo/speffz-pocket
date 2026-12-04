(function(){
  'use strict';
  const channel='desktop-corner-memo-v1',cards=new Map(),cache=new Map(),pending=new Map();
  let frame,ready=false,serial=0,dialog,dialogPair='',returnFocus,opening=0,photoData='',uploadSerial=0,uploadLoading=false;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(text,fn,cls='cm-button')=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
  const target=x=>typeof x==='string'?document.getElementById(x):x;
  function photo(desc,word,cls='cm-photo'){
    const box=el('div',undefined,cls);
    if(!desc){box.append(el('span','Add a picture','cm-photo-empty'));return box;}
    const img=el('img');img.alt=word;img.decoding='async';
    const cols=Math.max(1,Number(desc.columns)||1),rows=Math.max(1,Number(desc.rows)||1),index=Number(desc.index)||0;
    img.src=desc.src;
    if(cols>1||rows>1){img.style.width=cols*100+'%';img.style.height=rows*100+'%';img.style.left=-(index%cols)*100+'%';img.style.top=-Math.floor(index/cols)*100+'%';img.className='cm-sprite';}
    img.addEventListener('error',()=>{box.replaceChildren(el('span','Picture unavailable — choose another or upload one','cm-photo-empty'));});
    box.append(img);return box;
  }
  function request(action,pair,extra={}){
    return new Promise((resolve,reject)=>{
      const id=String(++serial),item={resolve,reject,message:{channel,id,action,pair,...extra},sent:false};
      item.timer=setTimeout(()=>{pending.delete(id);reject(Error('The memo grid is not responding. Open it once, then retry. Your saved choices have not been replaced.'));},12000);
      pending.set(id,item);flush();
    });
  }
  function flush(){if(!ready||!frame?.contentWindow)return;for(const item of pending.values())if(!item.sent){item.sent=true;frame.contentWindow.postMessage(item.message,'*');}}
  function read(pair,force=false){
    if(!force&&cache.has(pair))return Promise.resolve(cache.get(pair));
    return request('read',pair).then(data=>{cache.set(pair,data);return data;});
  }
  function paint(node,record,data,error){
    if(cards.get(node)!==record)return;
    const {pair,options}=record;node.className='cm-card'+(options.compact?' cm-compact':'');node.hidden=false;node.dataset.memoPair=pair;
    const suggestion=data&&!data.photo?data.options?.find(option=>option.photo):null;
    const displayedPhoto=data?.photo||suggestion?.photo,displayedWord=data?.photo?data.word:suggestion?.word||data?.word||'';
    node.dataset.memoImageState=data?.photo?'saved':suggestion?'suggested':'missing';
    const copy=el('div',undefined,'cm-copy');copy.append(el('span',options.context||'Your corner memo','cm-eyebrow'));
    copy.append(el('strong',`${pair} · ${pair[0]} → ${pair[1]}`,'cm-pair'));
    if(suggestion)copy.append(el('span',data.word?'Suggested alternative · not saved':'Suggested image · not saved','cm-suggestion-label'));
    copy.append(el('span',error?'Could not connect to your memo grid':data?(displayedWord||'Choose your image for this pair'):'Connecting to your saved memo…','cm-word'));
    const actions=el('div',undefined,'cm-actions');
    if(data){
      copy.append(el('small',data.word?(data.photo?'Your saved image · shared with the corner memo grid':`Your saved word: ${data.word} · still needs a picture.`):'Picture this as you follow the two target stickers. Save it if it works for you.'));
      if(suggestion&&data.word)copy.append(el('small','Add a photo for your saved word, or use this alternative.'));
      actions.append(button(data.word?(data.photo?'Change image':'Choose / add photo'):'Choose an image',()=>openPicker(pair)));
      if(suggestion)actions.append(button('Use '+suggestion.word+(data.word?' instead':''),()=>useSuggestion(node,record,suggestion.word),'cm-button cm-use-suggestion'));
    }else if(error){
      copy.append(el('small',error.message));actions.append(button('Retry',()=>update(node,record,true)));
      const a=el('a','Open memo grid');a.href='m2-edge-guide.html#memo-picker';a.target='_blank';a.rel='noopener';actions.append(a);
    }
    node.replaceChildren(photo(displayedPhoto,displayedWord),copy,actions);
  }
  async function useSuggestion(node,record,word){
    if(cards.get(node)!==record)return;
    const controls=[...node.querySelectorAll('button')];controls.forEach(n=>n.disabled=true);
    const status=el('small','Saving this image to your corner memo grid…','cm-inline-status');status.setAttribute('role','status');node.querySelector('.cm-copy').append(status);
    try{const data=await request('choose',record.pair,{word});if(!data.storageOK)throw Error('The browser could not save this choice. Try again or export a backup from your memo grid.');refreshPair(record.pair,data);}
    catch(error){if(cards.get(node)===record&&status.isConnected)status.textContent=error.message;}
    finally{controls.forEach(n=>n.disabled=false);}
  }
  async function update(node,record,force=false){try{const data=await read(record.pair,force);paint(node,record,data);}catch(error){paint(node,record,null,error);}}
  function show(container,pair,options={}){
    const node=target(container);if(!node)return;
    if(!/^[A-X]{2}$/.test(pair||'')){clear(node);return;}
    const previous=cards.get(node);
    if(previous?.pair===pair&&previous.options.context===options.context&&!!previous.options.compact===!!options.compact)return;
    const record={pair,options};cards.set(node,record);paint(node,record,cache.get(pair));update(node,record);
  }
  function clear(container,message=''){
    const node=target(container);if(!node)return;cards.delete(node);delete node.dataset.memoPair;delete node.dataset.memoImageState;node.replaceChildren();node.hidden=!message;
    if(message){node.className='cm-unrevealed';node.textContent=message;}
  }
  function refreshPair(pair,data){cache.set(pair,data);for(const[node,record]of cards)if(node.isConnected&&record.pair===pair)paint(node,record,data);}
  function closePicker(){opening++;uploadSerial++;uploadLoading=false;if(dialog?.open)dialog.close();dialogPair='';photoData='';returnFocus?.focus?.();}
  function makeDialog(){
    dialog=el('dialog',undefined,'cm-dialog');dialog.id='cm-picker';dialog.setAttribute('aria-labelledby','cm-picker-title');
    const top=el('div',undefined,'cm-dialog-top'),title=el('h2','Choose your corner image');title.id='cm-picker-title';top.append(title,button('Close',closePicker,'cm-button cm-quiet'));
    const lead=el('p','Choose the picture that comes to mind fastest. It will also be saved in your corner memo grid.','cm-lead');
    const current=el('div');current.id='cm-picker-current';
    const list=el('div',undefined,'cm-options');list.id='cm-picker-options';
    const form=el('form',undefined,'cm-custom');form.id='cm-custom-form';
    const h=el('h3','Or make your own');
    const label=el('label','Your word or name'),input=el('input');input.id='cm-custom-word';input.maxLength=100;input.placeholder='A memorable person, object, place…';input.autocomplete='off';label.append(input);
    const uploadLabel=el('label','Photo (optional)'),upload=el('input');upload.id='cm-custom-photo';upload.type='file';upload.accept='image/png,image/jpeg,image/webp';uploadLabel.append(upload);
    const hint=el('p','Save just the word now, or attach a PNG, JPEG, or WebP photo under 500 KB. You can add or replace the photo later.','cm-hint');
    const preview=el('div');preview.id='cm-upload-preview';preview.hidden=true;
    const submit=el('button','Save my memo image','cm-button');submit.type='submit';form.append(h,label,uploadLabel,hint,preview,submit);
    const status=el('p',undefined,'cm-picker-status');status.id='cm-picker-status';status.setAttribute('role','status');
    const footer=el('p','One image belongs to one pair. For example, DI owns dinosaur. Reversing the letters uses a different image.','cm-hint');
    dialog.append(top,lead,current,list,form,status,footer);document.body.append(dialog);
    dialog.addEventListener('cancel',e=>{e.preventDefault();closePicker();});
    upload.addEventListener('change',async()=>{
      const file=upload.files?.[0],token=opening,uploadToken=++uploadSerial;photoData='';uploadLoading=false;submit.disabled=false;preview.replaceChildren();preview.hidden=true;status.textContent='';
      if(!file)return;
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>500*1024){status.textContent='Choose a PNG, JPEG, or WebP photo under 500 KB.';upload.value='';return;}
      uploadLoading=true;submit.disabled=true;status.textContent='Reading your photo…';
      try{const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Could not read this photo.'));r.readAsDataURL(file);});if(token!==opening||uploadToken!==uploadSerial)return;photoData=data;preview.append(photo({src:data},input.value||'Your new picture'));preview.hidden=false;status.textContent='';}catch(e){if(token===opening&&uploadToken===uploadSerial)status.textContent=e.message;}finally{if(token===opening&&uploadToken===uploadSerial){uploadLoading=false;submit.disabled=false;}}
    });
    form.addEventListener('submit',e=>{e.preventDefault();saveChoice(dialogPair,input.value.trim(),photoData||undefined);});
  }
  async function openPicker(pair){
    if(!dialog)makeDialog();returnFocus=document.activeElement;dialogPair=pair;photoData='';uploadSerial++;uploadLoading=false;dialog.querySelector('button[type="submit"]').disabled=false;const token=++opening;
    document.getElementById('cm-picker-title').textContent=`${pair} · choose your corner image`;
    document.getElementById('cm-picker-options').replaceChildren();document.getElementById('cm-picker-current').replaceChildren();
    document.getElementById('cm-custom-word').value='';document.getElementById('cm-custom-photo').value='';document.getElementById('cm-upload-preview').hidden=true;
    document.getElementById('cm-picker-status').textContent='Loading your pictures…';
    if(!dialog.open)dialog.showModal();
    try{
      const data=await read(pair,true);if(token!==opening)return;refreshPair(pair,data);
      document.getElementById('cm-picker-status').textContent='';document.getElementById('cm-custom-word').value=data.word||'';
      if(data.word){const current=el('div',undefined,'cm-current');current.append(photo(data.photo,data.word),el('p','Currently saved: '+data.word));document.getElementById('cm-picker-current').append(current);}
      const options=document.getElementById('cm-picker-options');
      for(const option of data.options){const b=button('',()=>saveChoice(pair,option.word),'cm-option');b.setAttribute('aria-label','Choose '+option.word+' for '+pair);b.setAttribute('aria-pressed',String(option.word===data.word));b.append(photo(option.photo,option.word),el('strong',option.word));if(option.cue)b.append(el('small',option.cue));options.append(b);}
      if(!data.options.length)options.append(el('p','Add your own word and picture below.'));
    }catch(e){if(token===opening)document.getElementById('cm-picker-status').textContent=e.message;}
  }
  async function saveChoice(pair,word,image){
    const status=document.getElementById('cm-picker-status');if(uploadLoading){status.textContent='Wait for your photo to finish loading before saving.';return;}if(!word){status.textContent='Type a word or choose a pictured option first.';return;}
    const token=opening;const controls=[...dialog.querySelectorAll('button,input')];controls.forEach(n=>n.disabled=true);status.textContent='Saving to your corner memo grid…';
    try{
      const data=await request('choose',pair,{word,...(image?{image}:{})});refreshPair(pair,data);
      if(token!==opening)return;
      if(!data.storageOK){status.textContent='The browser could not save this choice. Keep the memo guide open and export a backup.';return;}
      closePicker();
    }catch(e){if(token===opening)status.textContent=e.message;}
    finally{controls.forEach(n=>n.disabled=false);}
  }
  function connect(){
    frame=el('iframe');frame.src='m2-edge-guide.html#memo-bridge';frame.hidden=true;frame.tabIndex=-1;frame.title='Shared corner memo storage';frame.setAttribute('aria-hidden','true');document.body.append(frame);
    frame.addEventListener('load',()=>{ready=true;flush();});
  }
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.data?.channel!==channel)return;
    const message=event.data;if(message.event==='ready'){ready=true;flush();return;}
    const item=pending.get(message.id);if(!item)return;clearTimeout(item.timer);pending.delete(message.id);
    if(message.ok&&message.data?.pair===item.message.pair)item.resolve(message.data);else item.reject(Error(message.error||'The memo choice could not be saved.'));
  });
  window.addEventListener('focus',()=>{
    const pairs=new Set();for(const[node,record]of cards){if(node.isConnected)pairs.add(record.pair);else cards.delete(node);}
    for(const pair of pairs)read(pair,true).then(data=>refreshPair(pair,data)).catch(()=>{});
  });
  window.CornerMemoUI={show,clear,open:openPicker};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',connect,{once:true});else connect();
})();
