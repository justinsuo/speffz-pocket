(function(){
 'use strict';
 const root=document.getElementById('worked-examples');if(!root)return;
 const $=id=>root.querySelector('#'+id),C=window.CubeLab,examples=window.CORNER_SCRAMBLE_EXAMPLES.examples,view=new window.ScrambleView($('we-front'),$('we-back'));
 const letters=window.ScrambleView.letters,colors=window.ScrambleView.colors;
 const faceNames={U:'Up',D:'Down',R:'Right',L:'Left',F:'Front',B:'Back'},colorNames={U:'white',D:'yellow',F:'green',B:'blue',R:'red',L:'orange'};
 const pretty=ms=>ms.map(m=>m.replace("'",'′')).join(' '),node=(t,text,cls)=>{const e=document.createElement(t);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const addressLabel=id=>(letters[id]||id)+' / '+id;
 const phaseNames={setup:'Setup',insertion:'Insert A',interchange:'Interchange B','undo-insertion':'Undo A','undo-interchange':'Undo B','undo-setup':'Undo setup'};
 let example=examples[0],stage=0,step=0,speed=.5,states=[],frames=[],moves=[],phases=[],busy=false,playing=false,anim=null,epoch=0,trial=null;
 const comparisonPanel=node('div',undefined,'we-algorithm-comparison'),comparisonButton=node('button','Compare other algorithms','button quiet');
 comparisonPanel.id='we-algorithm-comparison';comparisonPanel.hidden=true;comparisonButton.id='we-compare-algorithms';comparisonButton.type='button';
 comparisonPanel.append(comparisonButton,node('p','Opens the case explorer to compare algorithms. This walkthrough keeps its teaching route.','small'));
 const comparisonAnchor=$('we-memo-images')||$('we-memo');if(comparisonAnchor?.after)comparisonAnchor.after(comparisonPanel);else root.append(comparisonPanel);
 comparisonButton.addEventListener('click',()=>{const active=solution();if(!active)return;stop();render();save();window.dispatchEvent(new CustomEvent('corner:compare-algorithms',{detail:{buffer:'UFR',pair:active.pair}}));});
 function stop(){epoch++;busy=false;playing=false;anim=null;}
 function stageCount(){return example.solutions.length+3;}
 function finalStage(){return stageCount()-1;}
 function solution(){return stage>1&&stage<finalStage()?example.solutions[stage-2]:null;}
 function stageTitle(i=stage){return i===0?'1 · Scramble the cube':i===1?'2 · Trace the corner memo':i===finalStage()?'Solved · check every face':(i+1)+' · Solve '+example.memo[i-2];}
 function limit(){return stage===1?example.trace.length-1:moves.length;}
 function setupStates(){let s=C.run(example.scramble);states=[s];for(const sol of example.solutions){s=C.run(sol.expanded,s);states.push(s);}}
 function build(){
   let initial=C.home;
   if(stage===0)phases=[{role:'scramble',moves:example.scramble}];
   else if(stage===1){initial=states[0];phases=[];}
   else if(stage===finalStage()){initial=states.at(-1);phases=[];}
   else{const s=solution();initial=states[stage-2];phases=s.phases;if(trial){initial=C.run(s.setup,initial);phases=[{role:trial,moves:trial==='insertion'?s.A:s.B}];}}
   moves=phases.flatMap(p=>p.moves);frames=[initial];for(const m of moves)frames.push(C.apply(frames.at(-1),m));step=0;
   $('we-moves').replaceChildren();let at=0;for(const p of phases){const box=node('div',undefined,'we-block'),row=node('div',undefined,'we-token-row');box.append(node('span',phaseNames[p.role]||'Scramble','small'),row);for(const m of p.moves){const t=node('code',pretty([m]),'we-token');t.dataset.move=String(at++);row.append(t);}$('we-moves').append(box);}
   rules();
 }
 function save(){try{localStorage.setItem('three-style-worked-examples-v1',JSON.stringify({example:example.id,stage,step,speed,trial,trackingMode:view.trackingMode,xray:view.xray}));}catch(e){}}
 function slots(){if(stage===1)return[example.trace[step].slot];const s=solution();if(s)return trial?s.setupTargets:[example.buffer,...s.targets];return[];}
 function currentState(){return stage===1?frames[0]:frames[step];}
 function options(){return{buffer:example.buffer,activeStickerIdentities:solution()?.activeStickerIdentities||[],xrayTracked:[...new Set([example.buffer,...slots()].map(slot=>currentState().find(s=>C.address(s.p,s.n)===slot)?.id).filter(Boolean))],showTurningLayer:true};}
 function typeLabel(s){return s.setup.length?'Setup + insertion/interchange commutator':'Direct insertion/interchange commutator';}
 function orderLabel(s){return s.order==='AB'?'Insertion first':'Interchange first';}
 function caption(){
   if(busy)return 'Turn '+pretty([anim.move])+'. Numbered pieces in this layer travel with it; the buffer marker stays at its reference position.';
   if(stage===0)return step===moves.length?'Scramble complete. The complete scramble leaves the edges solved. Next, read the corner stickers from UFR.':'Start solved. Apply the scramble one move at a time, keeping white Up and green Front.';
   if(stage===1){const t=example.trace[step];return step===example.trace.length-1?'At '+t.slot+' you find the home-C sticker. The cycle closes. Your memo is '+example.memo.join(' · ')+'. Do not add C to the memo.':'Read slot '+addressLabel(t.slot)+': it contains the '+t.letter+' sticker. Its home is '+t.nextSlot+'. Remember '+t.letter+', then look at '+t.nextSlot+'.';}
   if(stage===finalStage())return 'Solved. All memo pairs are complete, and every edge is restored. Return to the scramble stage to try it without reading the moves.';
   const s=solution();
   if(trial==='interchange')return 'Interchange alone: '+pretty(s.B)+' moves the sticker that started at '+s.interchangeFrom+' into '+s.interchangeTo+'. The outside slot '+s.insertionFrom+' is off this layer. This trial is not a solve.';
   if(trial==='insertion')return step===moves.length?'Insertion complete: the contents that started at '+s.insertionFrom+' moved to '+s.insertionTo+'. Check the '+s.interchangeFace+' layer: every other piece in that layer is back where this trial began. The rest of the cube is not restored yet.':'Build the insertion '+pretty(s.A)+': move the shared slot out of the working layer, load the outside sticker, then restore that first turn. Only judge the layer-restoration rule after all three moves.';
   if(step===0)return 'Solve '+s.pair+' with '+(s.setup.length?'setup '+pretty(s.setup)+', then ':'')+orderLabel(s).toLowerCase()+'. Numbers identify the three actual corner pieces being cycled in this scrambled position.';
   if(step===moves.length)return s.pair+' is complete: both target corners are solved; every piece outside this three-corner cycle returns to its position before the pair. '+(stage===finalStage()-1?'The whole cube is now solved.':'The next unsolved sticker is in the buffer; continue with '+example.memo[stage-1]+'.');
   let n=0;const p=phases.find(p=>(n+=p.moves.length)>=step),messages={setup:'Create the familiar shape. The buffer remains our UFR reference; the setup can move its current contents elsewhere.',insertion:'Insertion '+pretty(s.A)+': '+s.insertionFrom+' → '+s.insertionTo+'. Other working-layer pieces return when all three insertion moves finish.',interchange:'Interchange '+pretty(s.B)+': '+s.interchangeFrom+' → '+s.interchangeTo+'. This changes which sticker will travel back along the insertion path.','undo-insertion':'Reverse the insertion in reverse move order. A different sticker now travels back along the same path.','undo-interchange':s.order==='AB'?'Reverse the interchange to finish the core three-cycle.':'Reverse the interchange. Undoing the insertion still needs to finish the core cycle.','undo-setup':'Undo the setup in reverse move order to return to the original frame.'};return messages[p.role];
 }
 function location(id){const s=currentState().find(x=>x.id===id);return C.address(s.p,s.n);}
 function pieceColors(id){const home=C.home.find(s=>s.id===id);return C.home.filter(s=>C.same(s.home,home.home)).map(s=>s.face);}
 function pieceName(id){return pieceColors(id).map(f=>colorNames[f]).join('–');}
 function context(){
   const s=solution(),occupant=currentState().find(x=>C.address(x.p,x.n)===example.buffer);
   $('we-buffer-occupant').textContent=busy?'A layer is turning; the buffer marker shows its fixed reference position.':'Currently in this slot: '+letters[occupant.id]+' sticker (home '+occupant.id+').';
   $('we-type').replaceChildren();$('we-pieces').replaceChildren();
   if(s){
     $('we-type').append(node('strong','Type: '+typeLabel(s)),node('span',orderLabel(s)+' · '+s.interchangeFace+'-layer interchange '+pretty(s.B)+(s.B[0].endsWith('2')?' (half turn)':' (quarter turn)')));
     $('we-type').append(node('span','Target slots: '+s.targets.map(addressLabel).join(' and ')+'.'+(s.classification==='cancellation'?' Adjacent turns can combine; the teaching playback keeps the blocks separate.':''),'small'));
     $('we-type').append(node('span','Shared insertion slot: '+addressLabel(s.insertionTo)+(s.setup.length?' (after setup)':'')+'. Outside slot: '+addressLabel(s.insertionFrom)+'.','small'));
     s.activeStickerIdentities.forEach((id,i)=>{
       const item=node('div',undefined,'we-piece');item.dataset.piece=id;
       const heading=node('div',undefined,'we-piece-heading'),swatches=node('span',undefined,'we-colors');swatches.setAttribute('aria-label',pieceName(id));
       for(const f of pieceColors(id)){const square=node('i');square.style.backgroundColor=colors[f];swatches.append(square);}
       heading.append(node('span',String(i+1),'we-piece-number'),node('strong',letters[id]+' sticker · home '+id),swatches);
       const transfer=s.transfers.find(t=>t.identity===id);
       const physical=currentState().find(x=>x.id===id),isTurning=busy&&physical.p[anim.axis]===anim.layer;
       item.append(heading,node('span',pieceName(id)+' corner'),node('span',isTurning?'Now: turning with the '+faceNames[anim.move[0]]+' layer':'Now: '+addressLabel(location(id)),'we-piece-location'),node('span','Whole pair: '+addressLabel(transfer.from)+' → '+addressLabel(transfer.to),'small'));
       $('we-pieces').append(item);
     });
   }
   const turn=busy?anim.move:moves[step];
   if(stage===1){$('we-turn').textContent='No turns during memo. Follow the outlined reading position; the pieces stay still.';}
   else if(turn){
     const a=C.info(turn),turning=currentState().filter(x=>x.home.filter(Boolean).length===3&&x.p[a.axis]===a.layer),groups=[];
     for(const x of turning){if(groups.some(g=>C.same(g.home,x.home)))continue;const active=s?.activeStickerIdentities.find(id=>C.same(C.home.find(h=>h.id===id).home,x.home)),identity=active||C.home.find(h=>C.same(h.home,x.home)&&(h.face==='U'||h.face==='D')).id;groups.push({home:x.home,id:identity});}
     $('we-turn').textContent=(busy?'Turning: ':'Next turn: ')+pretty([turn])+' · '+faceNames[turn[0]]+' layer. Corners in this turn: '+groups.map(g=>letters[g.id]+' ('+pieceName(g.id)+')').join('; ')+'. The layer’s four edges turn too.';
   }else $('we-turn').textContent=trial?'Trial complete. Replay it, step backward, or return to the full solve.':stage===finalStage()?'All 8 corners and all 12 edges are home.':'Stage complete. Continue when you are ready.';
 }
 function rules(){
   const s=solution();$('we-discovery').hidden=!s;$('we-rules').replaceChildren();if(!s)return;
   const shared=s.insertionTo,outside=s.insertionFrom,other=s.interchangeFrom,core=s.setupTargets,cycle=core.concat(core[0]).join(' → '),ab=[shared,other,outside,shared].join(' → '),ba=[shared,outside,other,shared].join(' → ');
   const entries=[
     ['Find two slots in one working layer. ',(s.setup.length?'First apply setup '+pretty(s.setup)+'. The three sticker slots become '+core.join(', ')+'. ':'No setup is needed. ')+'Use the '+s.interchangeFace+' layer: '+other+' and '+shared+' are on it; '+outside+' is outside it. A side-facing sticker can still belong to the Up or Down layer.'],
     ['Find a one-turn interchange. ',pretty(s.B)+' sends '+other+' → '+shared+'. The outside slot '+outside+' is untouched. '+shared+' is the shared slot where the two actions meet.'],
     ['Build a three-move insertion. ',pretty(s.A)+' sends '+outside+' → '+shared+'. After all three moves, every OTHER piece in the '+s.interchangeFace+' layer must be restored. Temporary movement during those three turns is fine. Test the insertion alone below.'],
     ['Choose the cycle direction. ','You need '+cycle+'. Insertion first gives '+ab+'; interchange first gives '+ba+'. A cycle can be written starting from any of its three slots. This case needs '+orderLabel(s).toLowerCase()+'.'],
     ['Undo and check. ',(s.order==='AB'?'Insert → interchange → undo insertion → undo interchange.':'Interchange → insert → undo interchange → undo insertion.')+(s.setup.length?' Then undo the setup with '+pretty(C.inverse(s.setup))+'.':'')+' The full algorithm must cycle just these three corners in the correct orientation, restoring every other corner and every edge.']
   ];
   for(const [i,[lead,text]] of entries.entries()){
     const li=node('li');li.append(node('strong',lead),document.createTextNode(text));
     if(i===2){
       const opening=C.run([s.A[0]]),entrance=opening.find(x=>x.id===shared),target=opening.find(x=>x.id===outside),entry=C.address(entrance.p,entrance.n),loaded=C.address(target.p,target.n),path=node('div',undefined,'we-insertion-path');
       for(const [label,move,route] of [['Open',s.A[0],shared+' → '+entry+'; outside '+outside+' → '+loaded],['Load',s.A[1],loaded+' → '+entry],['Close',s.A[2],entry+' → '+shared]]){
         const box=node('div');box.append(node('strong',label+' · '+pretty([move])),node('span',route));path.append(box);
       }
       li.append(path);
     }
     $('we-rules').append(li);
   }
 }
 const memoImageCards=new Map();
 let memoImageLayout='';
 function renderMemoImages(revealed){
   const container=$('we-memo-images'),ui=window.CornerMemoUI;if(!container||!ui)return;
   const active=solution(),shown=stage===0?[]:stage===1?example.memo.map((pair,index)=>({pair,index})).filter(({index})=>index*2+1<revealed):active?[{pair:active.pair,index:stage-2}]:example.memo.map((pair,index)=>({pair,index}));
   const keys=shown.map(({pair,index})=>example.id+':'+index+':'+pair),layout=keys.join('|');
   for(const [key,card] of memoImageCards)if(!keys.includes(key)){ui.clear(card);memoImageCards.delete(key);}
   if(!shown.length){ui.clear(container,stage===0?'Trace the scramble to reveal your memo images.':'Read both letters to reveal this pair’s memo image.');memoImageLayout='';return;}
   container.hidden=false;container.className='cm-example-images';
   const cards=shown.map(({pair,index},i)=>{
     let card=memoImageCards.get(keys[i]);if(!card){card=node('div',undefined,'we-memo-image');card.dataset.memoPair=pair;card.dataset.memoIndex=String(index);memoImageCards.set(keys[i],card);}
     ui.show(card,pair,{context:`${stage===1?'Traced':active?'Solving':'Completed'} pair ${index+1} · first target → second target`,compact:true});return card;
   });
   if(layout!==memoImageLayout){container.replaceChildren(...cards);memoImageLayout=layout;}
 }
 function render(){
   if($('we-tracking-mode'))$('we-tracking-mode').value=view.trackingMode;
   const activeComparison=solution();comparisonPanel.hidden=!activeComparison;comparisonButton.textContent=activeComparison?'Compare other algorithms for '+activeComparison.pair:'Compare other algorithms';
   view.set(currentState(),null,slots(),options());$('we-example').value=example.id;$('we-speed').value=String(speed);$('we-stage-title').textContent=trial?'Explore '+solution().pair+' · '+trial+' alone':stageTitle();$('we-position').textContent=stage===1?'Read '+(step+1)+' / '+example.trace.length:stage===finalStage()?'All pieces home':'Move '+step+' / '+moves.length;
   $('we-stage-start').textContent=trial?'Independent trial: start from this pair’s position, after its setup. Return to full solve to restart the pair.':stage===0?'This stage starts solved.':stage===1?'Read the fully scrambled cube; no turns are made during memo.':stage===finalStage()?'This is the actual result after all algorithms.':'This stage starts after '+(stage===2?'the entire scramble':'solving '+example.memo[stage-3])+'.';
   $('we-memo').replaceChildren();const revealed=stage===0?0:stage===1?Math.min(step+1,example.memoLetters.length):example.memoLetters.length;for(let i=0;i<example.memo.length;i++){let label='';for(let j=0;j<2;j++)label+=i*2+j<revealed?example.memo[i][j]:'·';const cell=node('span',label,i===stage-2?'we-active':'');$('we-memo').append(cell);}renderMemoImages(revealed);
   context();$('we-caption').textContent=caption();$('we-back-step').disabled=busy||playing||(stage===0&&step===0)||(trial&&step===0);$('we-next-step').disabled=busy||playing||stage===finalStage();$('we-next-step').textContent=step===limit()?(trial?'Return to solve':'Continue →'):'Next step →';$('we-play').disabled=stage===1||stage===finalStage()||(busy&&!playing);$('we-play').textContent=playing?'Pause':step===limit()?'Replay this stage':'Play this stage';
   $('we-return-solve').disabled=!trial;for(const kind of ['insertion','interchange'])$('we-try-'+kind).setAttribute('aria-pressed',String(trial===kind));
   for(const b of $('we-stages').querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.stage)===stage));for(const t of root.querySelectorAll('.we-token')){const i=Number(t.dataset.move);t.classList.toggle('we-done',i<step);t.classList.toggle('we-current',busy?i===anim.index:i===step-1);}
 }
 function written(){
  $('we-written').replaceChildren();$('we-written').append(node('p','Hold white Up / green Front. The fixed buffer position is C / UFR, the Up sticker of the top-front-right corner. Apply '+pretty(example.scramble)+'.'),node('p','Trace: '+example.trace.map(t=>t.slot+' holds '+t.letter).join(' → ')+'. Memo: '+example.memo.join(' · ')+'.'));
  example.solutions.forEach((s,i)=>{const box=node('div',undefined,'we-written-pair');box.append(node('h3','Pair '+(i+1)+': '+s.pair),node('p','Type: '+typeLabel(s)+'. '+orderLabel(s)+'.'),node('p',s.setup.length?'Setup: '+pretty(s.setup)+'.':'No setup needed.'),node('p','Insertion A: '+pretty(s.A)+'. Interchange B: '+pretty(s.B)+'.'),node('p',(s.order==='AB'?'A → B → Undo A → Undo B':'B → A → Undo B → Undo A')+(s.setup.length?', then undo the setup.':'.')),node('p','Actual pieces: '+s.transfers.map(t=>t.letter+' sticker: '+t.from+' → '+t.to).join('; ')+'.'),node('code',pretty(s.expanded)));$('we-written').append(box);});
 }
 function loadExample(id){const next=examples.find(e=>e.id===id);if(!next)return;stop();example=next;stage=0;trial=null;setupStates();build();$('we-scramble').textContent=pretty(example.scramble);$('we-stages').replaceChildren();for(let i=0;i<stageCount();i++){const b=node('button',stageTitle(i),'button');b.type='button';b.dataset.stage=String(i);b.addEventListener('click',()=>goStage(i));$('we-stages').append(b);}written();render();save();}
 function goStage(i){if(i<0||i>=stageCount())return;stop();stage=i;trial=null;build();render();save();}
 function explore(kind){if(!solution()||![null,'insertion','interchange'].includes(kind))return;stop();trial=kind;build();render();save();}
 async function advance(delta,token=epoch){
  if(busy)return;if(stage===1){step=Math.max(0,Math.min(limit(),step+delta));render();save();return;}
  if(step+delta<0||step+delta>moves.length)return;const move=delta>0?moves[step]:C.inverseMove(moves[step-1]),a=C.info(move),duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:700/speed;busy=true;anim={...a,angle:0,move,index:delta>0?step:step-1};render();await new Promise(resolve=>{let start;function tick(t){if(token!==epoch){resolve();return;}if(start===undefined)start=t;const f=duration?Math.min(1,(t-start)/duration):1;anim.angle=a.angle*(.5-Math.cos(f*Math.PI)/2);view.set(currentState(),anim,slots(),options());if(f<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});if(token!==epoch)return;step+=delta;busy=false;anim=null;render();save();
 }
 async function play(){if(playing){stop();render();save();return;}if(busy||!moves.length)return;if(step===moves.length)step=0;const token=++epoch;playing=true;render();while(playing&&token===epoch&&step<moves.length){await advance(1,token);if(token!==epoch||!playing)break;if(step<moves.length)await new Promise(resolve=>setTimeout(resolve,window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:250/speed));}if(token===epoch){playing=false;render();save();}}
 for(const e of examples){const o=node('option',e.title);o.value=e.id;$('we-example').append(o);}
 $('we-example').addEventListener('change',e=>loadExample(e.target.value));$('we-speed').addEventListener('change',e=>{speed=Number(e.target.value);save();});$('we-play').addEventListener('click',play);
 $('we-next-step').addEventListener('click',()=>{if(step===limit()){if(trial)explore(null);else goStage(stage+1);}else advance(1);});$('we-back-step').addEventListener('click',()=>{if(step>0)advance(-1);else if(!trial){goStage(stage-1);step=limit();render();save();}});
 $('we-try-insertion').addEventListener('click',()=>explore('insertion'));$('we-try-interchange').addEventListener('click',()=>explore('interchange'));$('we-return-solve').addEventListener('click',()=>explore(null));
 C.appearance?.bindSelect($('we-cube-style'));
 $('we-tracking-mode')?.addEventListener('change',e=>{view.setTrackingMode(e.target.value);render();save();});
 $('we-navigation').addEventListener('change',e=>view.setNavigation(e.target.value));$('we-camera-reset').addEventListener('click',()=>view.resetView());
 for(const [direction,dx,dy] of [['left',-1,0],['right',1,0],['up',0,1],['down',0,-1]])$('we-camera-'+direction).addEventListener('click',()=>{const target=Number($('we-camera-target').value);if($('we-navigation').value==='pan')view.pan(dx*16,-dy*16,target);else view.orbit(-dx*.2,-dy*.16,target);});
 let restored;try{restored=JSON.parse(localStorage.getItem('three-style-worked-examples-v1'));}catch(e){}
 loadExample(examples.some(e=>e.id===restored?.example)?restored.example:example.id);
 if(restored&&examples.some(e=>e.id===restored.example)){view.setTrackingMode(restored.trackingMode||(restored.xray===true?'transparent':'normal'));stage=Number.isInteger(restored.stage)?Math.max(0,Math.min(finalStage(),restored.stage)):0;speed=[.25,.5,1,2].includes(restored.speed)?restored.speed:.5;trial=solution()&&['insertion','interchange'].includes(restored.trial)?restored.trial:null;build();step=Number.isInteger(restored.step)?Math.max(0,Math.min(limit(),restored.step)):0;render();save();}
 new ResizeObserver(()=>view.draw()).observe(root);
 const freePlay=C.mountFreePlay?.({anchor:$('we-front'),getState:currentState,getTracked:()=>options().xrayTracked,pause:()=>{stop();render();},speed:()=>speed,title:'Play with this scramble'});
 window.CornerWorkedExamplesDebug={freePlay,loadExample,goStage,advance,play,explore,view,getState:()=>({example:example.id,stage,step,moves:moves.slice(),state:currentState(),busy,playing,trial,trace:example.trace,memo:example.memo}),render};
})();
