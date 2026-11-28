(function(){
  'use strict';
  const $=id=>document.getElementById(id),D=window.CUBE_DATA,S=window.CubeStore;
  if(!D||!S){document.querySelector('main').textContent='The flashcard library could not load. Please reload while online.';return;}
  const letters=[...D.alphabet],pairs=letters.flatMap(a=>letters.map(b=>a+b));
  const initial=S.get().ui||{};
  let type=['edge','corner'].includes(initial.deck)?initial.deck:'corner';
  const hashTab=()=>location.hash?.replace('#','');
  let tab=['study','choose','guide','save'].includes(hashTab())?hashTab():['study','choose','guide','save'].includes(initial.tab)?initial.tab:'study';
  let pair=pairs.includes(initial.pair)?initial.pair:'AB';
  let row=letters.includes(initial.row)?initial.row:pair[0];
  let queue=[],at=0,reviewed=0,revealed=false,draftImage=null,busyImage=false,ambiguous=0;
  let filter=initial.studyFilter==='all'?'all':'due',direction=initial.direction==='reverse'?'reverse':'forward',starters=initial.starters===true;
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const button=(text,fn,cls)=>{const b=node('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
  const selected=(p,t=type)=>S.getWord(t,p)||'';
  const current=()=>queue[at]||null;
  const wordFor=card=>selected(card.pair,card.type)||card.word;
  const normalize=S.normalize;

  function persistUI(){S.update(state=>{state.ui={...state.ui,deck:type,tab,pair,row,studyFilter:filter,direction,starters};});}
  function showTab(next){tab=next;if(next==='study'&&!current())newSession();renderTabs();persistUI();window.scrollTo?.({top:0,behavior:'instant'});}
  function renderTabs(){
    for(const name of ['study','choose','guide','save'])$('panel-'+name).hidden=tab!==name;
    for(const b of document.querySelectorAll('[data-tab]')){if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
    for(const deck of ['corner','edge'])$('deck-'+deck).setAttribute('aria-pressed',String(type===deck));
  }
  function picture(word,p,t=type){
    const box=node('div','picture');box.setAttribute('role','img');box.setAttribute('aria-label',word);
    const image=S.image(word,p,t);
    if(!image){box.classList.add('pending');box.append(node('span','', 'Picture to add'));return box;}
    const img=node('img');img.alt='';img.loading='lazy';img.decoding='async';
    if(image.data){img.src=image.data;img.style.cssText='inset:0;width:100%;height:100%;object-fit:contain';}
    else{img.src=image.src;const cols=image.columns||1,rows=image.rows||1,index=image.index||0;img.style.cssText=`width:${cols*100}%;height:${rows*100}%;left:${-(index%cols)*100}%;top:${-Math.floor(index/cols)*100}%;object-fit:${cols===1&&rows===1?'contain':'fill'}`;}
    img.addEventListener('error',()=>{box.replaceChildren(node('span','', 'Picture unavailable offline'));box.classList.add('pending');});
    box.append(img);return box;
  }
  function speak(word){
    const unavailable=()=>{const message='Spoken audio is unavailable here. Use the memo text and practise saying it aloud; offline speech needs an installed device voice.';if(tab==='study')$('study-note').textContent=message;else feedback(message,true);};
    if(!('speechSynthesis'in window)){unavailable();return;}
    speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(word);utterance.rate=.9;
    const voices=speechSynthesis.getVoices?.()||[],local=voices.find(v=>v.localService&&/^en/i.test(v.lang))||voices.find(v=>v.localService);
    if(local)utterance.voice=local;utterance.onerror=unavailable;
    speechSynthesis.speak(utterance);
  }
  function sound(word,label='Listen'){const b=button(label,()=>speak(word),'sound-button');b.setAttribute('aria-label',label==='Play sound'?'Play this memo sound':'Listen to '+word);return b;}
  function newSession(){
    const state=S.get(),now=Date.now();
    queue=pairs.map(p=>({type,pair:p,word:selected(p)||D[type][p]?.[0]?.word||'',starter:!selected(p)})).filter(c=>c.word&&(!c.starter||starters));
    ambiguous=0;
    if(direction==='reverse'){const owners=new Map();for(const c of queue){const word=normalize(c.word);owners.set(word,(owners.get(word)||0)+1);}const before=queue.length;queue=queue.filter(c=>owners.get(normalize(c.word))===1);ambiguous=before-queue.length;}
    queue=queue.filter(c=>filter==='all'||!state.reviews[type+':'+c.pair]||state.reviews[type+':'+c.pair].due<=now);
    queue.sort((a,b)=>(state.reviews[type+':'+a.pair]?.due||0)-(state.reviews[type+':'+b.pair]?.due||0)||a.pair.localeCompare(b.pair));
    queue=queue.slice(0,20);at=0;reviewed=0;revealed=false;renderStudy();
  }
  function reveal(){if(!current())return;revealed=true;renderStudy();if(window.matchMedia?.('(max-width: 520px)').matches)$('flashcard').scrollIntoView?.({block:'start',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
  function grade(rating){
    const card=current();if(!card||!revealed)return;
    S.setReview(card.type,card.pair,rating);
    if(rating==='again')queue.push({...card});else reviewed++;
    at++;revealed=false;renderStudy();
  }
  function renderStudy(){
    const state=S.get(),count=Object.keys(state.vocab[type]||{}).length,card=current();
    $('study-tally').textContent=count+' chosen pairs';
    $('study-filter').value=filter;$('study-direction').value=direction;$('include-starters').checked=starters;
    $('flashcard').hidden=!card;$('flashcard').classList.toggle('is-revealed',!!card&&revealed);$('study-empty').hidden=!!card;
    $('session-status').textContent=queue.length?reviewed+' recalled · '+Math.max(0,queue.length-at)+' to go':count+' pairs ready to learn';
    if(!card){
      const empty=$('study-empty');empty.querySelector('h2').textContent=at>0?'Session complete.':count?'You’re caught up.':'Start with your own memo.';
      empty.querySelector('p').textContent=at>0?'Your review schedule is saved. Come back when these cards are due, or start another session.':count?'No new or due cards in this deck. Switch to “All my choices” to practise anyway, or add another pair.':'Choose an image or a sound for a pair. Then come back and practise recalling it.';
      $('study-note').textContent=ambiguous?ambiguous+' pairs share memo words and are excluded from reverse practice. Give them distinct words or switch direction.':'';return;
    }
    const word=wordFor(card),isStarter=!selected(card.pair,card.type);
    $('flash-kind').textContent=isStarter?'Suggested '+(type==='corner'?'image':'sound'):'Your '+(type==='corner'?'corner image':'edge sound');
    $('flash-prompt').replaceChildren();$('flash-answer').replaceChildren();
    if(direction==='forward'){
      $('flash-prompt').append(node('span','pair-big',card.pair));
      if(revealed){if(type==='corner')$('flash-answer').append(picture(word,card.pair,card.type));$('flash-answer').append(node('div','answer-word',word));if(type==='edge')$('flash-answer').append(sound(word));}
    }else{
      if(type==='corner'){
        $('flash-prompt').append(picture(word,card.pair,card.type));
        if(!S.image(word,card.pair,card.type))$('flash-prompt').append(node('div','answer-word',word));
      }else {$('flash-prompt').append(sound(word,'Play sound'));const fallback=node('div');const showText=button('Use memo text instead',()=>{fallback.replaceChildren(node('div','answer-word',word));},'text-button');fallback.append(showText);$('flash-prompt').append(fallback);}
      if(revealed){$('flash-answer').append(node('span','pair-big',card.pair));$('flash-answer').append(node('div','answer-word',word));}
    }
    if(isStarter)$('flash-prompt').append(node('span','starter-label','Suggestion · not yet your choice'));
    $('flash-answer').hidden=!revealed;$('reveal-card').hidden=revealed;$('rating-controls').hidden=!revealed;
    $('study-note').textContent=(isStarter?'This is a starter suggestion. Use Rechoose to save it or pick another memo.':'Reveal when you have recalled the memo. Choose Again, Good or Easy to schedule the next review.')+(ambiguous?' '+ambiguous+' ambiguous pairs are excluded from reverse practice.':'');
  }
  function feedback(message,error=false){$('choice-feedback').textContent=message;$('choice-feedback').classList.toggle('error',error);}
  function chooseWord(word,pic){
    if(type==='corner'){
      const clash=Object.entries(S.get().vocab.corner).find(([p,w])=>p!==pair&&normalize(w)===normalize(word));
      if(clash){feedback('That image is already assigned to '+clash[0]+'. Pick a distinct image so each pair has one meaning.',true);return false;}
    }
    try{S.choose(type,pair,word,pic);feedback(pair+' saved as '+word+'. You can rechoose it anytime.');renderChoose();return true;}
    catch(error){feedback(error.message,true);return false;}
  }
  function setPair(next){if(!pairs.includes(next))return;pair=next;row=next[0];draftImage=null;$('custom-word').value='';$('custom-picture').value='';$('custom-preview').replaceChildren();feedback('');renderChoose();persistUI();}
  function renderChoose(){
    const state=S.get(),chosen=state.vocab[type]||{},word=chosen[pair]||'';
    $('chosen-count').textContent=Object.keys(chosen).length+' / 576 chosen';
    $('pair-row').value=row;$('pair-search').value=pair;
    $('pair-grid').replaceChildren();
    for(const second of letters){const p=row+second,b=button(p,()=>setPair(p));b.setAttribute('aria-pressed',String(p===pair));b.dataset.chosen=String(!!chosen[p]);b.setAttribute('aria-label',p+(chosen[p]?' · '+chosen[p]:' · not chosen'));$('pair-grid').append(b);}
    $('current-pair').textContent=pair;$('pair-position').textContent=type==='corner'?'Corner image':'Edge sound';$('current-word').textContent=word||'Choose a memo below';
    $('selected-picture').replaceChildren();if(type==='corner'&&word)$('selected-picture').append(picture(word,pair));else if(type==='edge'&&word)$('selected-picture').append(sound(word));
    $('option-title').textContent=type==='corner'?'Pick a picture':'Pick a sound';$('upload-label').hidden=type!=='corner';
    $('choice-options').replaceChildren();
    const options=D[type][pair]||[];
    for(const option of options){
      const article=node('article','option'+(normalize(word)===normalize(option.word)?' selected':''));
      if(type==='corner')article.append(picture(option.word,pair));
      article.append(node('div','option-word',option.word));
      if(option.cue)article.append(node('div','option-cue',option.cue));
      if(type==='edge')article.append(sound(option.word));
      const b=button(normalize(word)===normalize(option.word)?'Chosen':'Choose',()=>chooseWord(option.word));b.setAttribute('aria-label','Choose '+option.word+' for '+pair);b.setAttribute('aria-pressed',String(normalize(word)===normalize(option.word)));article.append(b);$('choice-options').append(article);
    }
  }
  function renderSave(){
    const state=S.get(),status=S.status();
    $('save-status').textContent=status.saved?'Saved here':'Save a backup';$('save-status').setAttribute('aria-label','Progress: '+status.message);
    $('save-summary-count').textContent=Object.keys(state.vocab.corner).length+' corner images · '+Object.keys(state.vocab.edge).length+' edge sounds';
    $('storage-message').textContent=status.message;
  }
  function renderAll(){renderTabs();renderStudy();renderChoose();renderSave();}
  function switchDeck(next){if(next===type)return;type=next;draftImage=null;$('custom-word').value='';$('custom-picture').value='';$('custom-preview').replaceChildren();feedback('');newSession();renderAll();persistUI();}
  async function loadPicture(file){
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Choose a PNG, JPEG or WebP image under 20 MB.');
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      const ratio=Math.min(1,700/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',.82);
    }finally{URL.revokeObjectURL(url);}
  }
  function download(name,text,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type}));const a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}

  for(const l of letters){const o=node('option','',l);o.value=l;$('pair-row').append(o);}
  document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();showTab('study');});
  for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>showTab(b.dataset.tab));
  for(const b of document.querySelectorAll('[data-deck]'))b.addEventListener('click',()=>switchDeck(b.dataset.deck));
  $('pair-row').addEventListener('change',e=>setPair(e.target.value+pair[1]));
  function jump(){const p=$('pair-search').value.trim().toUpperCase();if(pairs.includes(p))setPair(p);else feedback('Use two Speffz letters from A to X, such as BQ.',true);}
  $('pair-jump').addEventListener('click',jump);$('pair-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();jump();}});
  $('previous-pair').addEventListener('click',()=>setPair(pairs[(pairs.indexOf(pair)+pairs.length-1)%pairs.length]));
  $('next-pair').addEventListener('click',()=>setPair(pairs[(pairs.indexOf(pair)+1)%pairs.length]));
  $('next-open-pair').addEventListener('click',()=>{const start=pairs.indexOf(pair);for(let i=1;i<=pairs.length;i++){const p=pairs[(start+i)%pairs.length];if(!selected(p)){setPair(p);return;}}feedback('You have chosen a memo for all 576 pairs.');});
  $('reveal-card').addEventListener('click',reveal);$('flash-prompt').addEventListener('click',e=>{if(!e.target.closest('button'))reveal();});
  for(const b of document.querySelectorAll('[data-rating]'))b.addEventListener('click',()=>grade(b.dataset.rating));
  $('skip-card').addEventListener('click',()=>{at++;revealed=false;renderStudy();});
  $('edit-card').addEventListener('click',()=>{if(current()){setPair(current().pair);showTab('choose');}});
  $('start-session').addEventListener('click',newSession);
  $('study-filter').addEventListener('change',e=>{filter=e.target.value;newSession();persistUI();});
  $('study-direction').addEventListener('change',e=>{direction=e.target.value;newSession();persistUI();});
  $('include-starters').addEventListener('change',e=>{starters=e.target.checked;newSession();persistUI();});
  $('custom-picture').addEventListener('change',async e=>{const chosenPair=pair,chosenType=type;busyImage=true;feedback('Preparing your picture…');try{const data=await loadPicture(e.target.files[0]);if(pair!==chosenPair||type!==chosenType)return;draftImage=data;$('custom-preview').replaceChildren();if(data){const box=node('div','picture'),img=node('img');img.src=data;img.alt='Your uploaded picture';img.style.cssText='width:100%;height:100%;object-fit:contain';box.append(img);$('custom-preview').append(box);}feedback('Picture ready. Save your choice to keep it.');}catch(error){feedback(error.message,true);}finally{busyImage=false;}});
  $('custom-form').addEventListener('submit',e=>{e.preventDefault();const word=$('custom-word').value.trim();if(busyImage){feedback('Wait until the picture finishes loading.',true);return;}if(!word){feedback('Type your memo word first.',true);return;}const pic=type==='corner'&&draftImage?{word,data:draftImage}:undefined;if(chooseWord(word,pic)){draftImage=null;$('custom-preview').replaceChildren();$('custom-picture').value='';}});
  $('export-backup').addEventListener('click',()=>{download('cube-pocket-backup-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(S.exportObject(),null,2));$('backup-feedback').textContent='Backup downloaded. Keep a copy somewhere you can reach on your phone.';});
  $('import-backup').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>65*1024*1024)throw Error('This backup is too large.');const incoming=JSON.parse(await file.text());S.importObject(incoming);newSession();renderAll();$('backup-feedback').textContent='Backup imported. Your existing choices were merged with it.';}catch(error){$('backup-feedback').textContent='Import failed: '+error.message;}finally{e.target.value='';}});
  window.addEventListener('hashchange',()=>{const name=hashTab();if(['study','choose','guide','save'].includes(name))showTab(name);});
  S.onChange(()=>renderAll());
  newSession();renderAll();
  window.CubePocketDebug={newSession,grade,reveal,setPair,showTab,switchDeck,picture,chooseWord,getSession:()=>({type,tab,pair,row,queue:queue.map(c=>({...c})),at,reviewed,revealed,filter,direction,starters})};
})();
