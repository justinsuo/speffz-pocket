(function(){
'use strict';
const root=document.getElementById('discovery-lessons');if(!root)return;
const C=window.CubeLab,V=window.DiscoveryView,D=window.CUBE_LESSONS,S=window.CubeStore,M=window.MechanismModel,K=window.MechanismCoach;
if(!C||!V||!M||!K||!D?.lessons?.length){root.textContent='The lesson could not load. Reload while connected.';return;}
const $=id=>document.getElementById(id),view=new V($('lesson-cube')),letters=V.letters,KEY='three-style-discovery-lessons-v1';
const label=id=>letters[id]||id,pretty=ms=>ms.map(m=>m.replace("'",'′')).join(' '),node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const position=(state,id)=>{const s=state.find(s=>s.id===id);return C.address(s.p,s.n);};
const occupant=(state,slot)=>state.find(s=>C.address(s.p,s.n)===slot).id;
const defs=[
 {id:'geometry',title:'See the three target stickers'},
 {id:'setup',title:'Create a familiar pattern'},
 {id:'interchange',title:'Find the interchange'},
 {id:'open',title:'Open the receiving slot'},
 {id:'load',title:'Load the outside sticker'},
 {id:'close',title:'Close, then check the insertion'},
 {id:'insertion',title:'See Open, Load, Close as one insertion'},
 {id:'order',title:'Choose which block goes first'},
 {id:'full',title:'Watch the complete three-cycle'},
 {id:'scramble',title:'Make a practice case'},
 {id:'trace',title:'Trace from the buffer'},
 {id:'solve',title:'Solve the case you traced'}
];
const principles={
 geometry:'Find two target stickers that one face turn can connect. The third corner must sit outside that turning layer.',
 setup:'A setup moves all three target stickers into a pattern you understand. At the end, you must undo every setup move in reverse order.',
 interchange:'An interchange is one face turn. It carries one target sticker into the shared slot while leaving the outside corner untouched.',
 open:'Temporarily move the receiving slot out of the working layer. Track where the outside sticker goes too; it may also move.',
 load:'Put the outside sticker into the entrance created by the opening turn. Check the sticker face, not just the corner piece.',
 close:'Undo the opening turn. The outside sticker should arrive in the shared slot, and every other piece of the working layer must return.',
 insertion:'Open a route, put the outside sticker into it, then close the route. Only the receiving corner changes in the interchange layer; every other piece there must return.',
 order:'Follow the outside sticker’s required next destination. If the insertion takes it there, insert first. Otherwise try interchange first.',
 full:'Do one block, do the other, then undo both in the same block order. The undo moves meet different occupants; only the intended three-cycle survives.',
 scramble:'Start from a solved cube and play the inverse of the complete commutator. This creates a small case you can solve sighted.',
 trace:'Read the sticker occupying the buffer slot. Its letter tells you the next slot to inspect. Stop when you return to C.',
 solve:'Execute the same commutator on this inverse scramble. This time the three displaced corners come home.'
};
let lesson=D.lessons[0],stageIndex=0,speed=.5,answers={},completed=[],step=0,frames=[C.home],moves=[],phases=[],verdict=null,attempted=false,feedback='',traceIndex=0,playing=false,busy=false,anim=null,epoch=0;
let visualModel=null,showLayer=true,showTrail=true,showMoves=false,pauseBlocks=true;
const coach=new K($('mechanism-coach'),{jumpInsertion,showStage:id=>selectStage(stages().findIndex(s=>s.id===id))});
function stages(){return defs.filter(s=>s.id!=='setup'||lesson.S?.length);}
function stage(){return stages()[stageIndex];}
function core(){return C.run(lesson.S||[]);}
function ids(){return ['UFR',...lesson.targets];}
function outsideId(){return lesson.outsideIdentity||occupant(core(),lesson.outside);}
function sharedId(){return lesson.sharedIdentity||occupant(core(),lesson.shared);}
function otherId(){return lesson.otherIdentity||occupant(core(),lesson.interchangeFrom);}
function answerKey(){return lesson.pair+'/'+stage().id;}
function optionValues(){const id=stage().id;if(id==='order')return['AB','BA'];const move=id==='interchange'?lesson.B[0]:id==='open'?lesson.A[0]:id==='load'?lesson.A[1]:id==='close'?lesson.A[2]:null;return move?[move[0],move[0]+"'",move[0]+'2']:[];}
function expectedAnswer(){return{interchange:lesson.B[0],open:lesson.A[0],load:lesson.A[1],close:lesson.A[2],order:lesson.order}[stage().id]||'';}
function expansion(order=lesson.order){const A=lesson.A,B=lesson.B,setup=lesson.S||[];return[...setup,...(order==='AB'?[...A,...B,...C.inverse(A),...C.inverse(B)]:[...B,...A,...C.inverse(B),...C.inverse(A)]),...C.inverse(setup)];}
function fullPhases(order=lesson.order){const A=lesson.A,B=lesson.B,setup=lesson.S||[];const middle=order==='AB'?[['Insertion A',A],['Interchange B',B],['Undo A',C.inverse(A)],['Undo B',C.inverse(B)]]:[['Interchange B',B],['Insertion A',A],['Undo B',C.inverse(B)],['Undo A',C.inverse(A)]];return[...(setup.length?[['Setup',setup]]:[]),...middle,...(setup.length?[['Undo setup',C.inverse(setup)]]:[])];}
function stop(){epoch++;playing=false;busy=false;anim=null;}
function setTrial(base,blocks,result=null){phases=blocks.map(([name,moves])=>({name,moves}));moves=phases.flatMap(p=>p.moves);frames=[base];for(const m of moves)frames.push(C.apply(frames.at(-1),m));step=0;verdict=result;}
function insertionCheck(){const base=core(),end=C.run(lesson.A,base),shared=base.find(s=>C.address(s.p,s.n)===lesson.shared),info=C.info(lesson.B[0]);const others=base.filter(s=>s.p[info.axis]===info.layer&&!C.same(s.p,shared.p));return[[position(end,outsideId())===lesson.shared,'Outside sticker '+label(outsideId())+' reaches shared slot '+label(lesson.shared)],[others.every(h=>{const e=end.find(s=>s.id===h.id);return C.same(h.p,e.p)&&C.same(h.n,e.n);}), 'Every other '+lesson.workingLayer+'-layer corner and edge is restored']];}
function fullCheck(order){const v=C.verify(expansion(order),ids());return{ok:v.ok,checks:[...v.mapping.map(m=>[m.correct,label(m.from)+' → '+label(m.to)+'; wanted '+label(m.expected)]),[v.extraPieces===0,'Other changed pieces: '+v.extraPieces]],text:v.ok?'Correct cycle. The cube is deliberately cycled here; this was a solved-start demonstration.':'The cycle goes the other way. All other pieces can return even when the target order is wrong.'};}
function prepare(choice=''){
 const id=stage().id,base=core(),openBase=C.run(lesson.A.slice(0,1),base),loadBase=C.run(lesson.A.slice(0,2),base);
 attempted=!!choice;feedback='';traceIndex=0;
 if(id==='geometry'){setTrial(C.home,[]);return;}
 if(id==='setup'){setTrial(C.home,[['Setup',lesson.S]],{ok:true,text:'Now inspect the transformed targets. Their physical letter labels have travelled with them.',checks:[]});return;}
 if(id==='interchange'){
  if(!choice){setTrial(base,[]);return;}
  const end=C.run([choice],base),hit=position(end,otherId())===lesson.shared,oid=base.find(s=>s.id===outsideId()),clear=end.filter(s=>C.same(s.home,oid.home)).every(s=>{const old=base.find(x=>x.id===s.id);return C.same(s.p,old.p)&&C.same(s.n,old.n);});
  setTrial(base,[['Interchange B',[choice]]],{ok:hit&&clear,text:label(otherId())+' travels to slot '+label(position(end,otherId()))+'. The shared slot is '+label(lesson.shared)+'.',checks:[[hit,'The interchange reaches the shared slot'],[clear,'The outside corner stays untouched']]});return;
 }
 if(id==='open'){
  if(!choice){setTrial(base,[]);return;}
  const entry=position(openBase,sharedId()),end=C.run([choice],base),hit=position(end,sharedId())===entry;
  setTrial(base,[['Open',[choice]]],{ok:hit,text:'Shared-slot occupant '+label(sharedId())+' is now at '+label(position(end,sharedId()))+'; outside sticker '+label(outsideId())+' is now at '+label(position(end,outsideId()))+'.',checks:[[hit,'This route opens the entrance at '+label(entry)]]});return;
 }
 if(id==='load'){
  if(!choice){setTrial(openBase,[]);return;}
  const entry=position(openBase,sharedId()),end=C.run([choice],openBase),hit=position(end,outsideId())===entry;
  setTrial(openBase,[['Load',[choice]]],{ok:hit,text:'Outside sticker '+label(outsideId())+' lands at '+label(position(end,outsideId()))+'; its required entrance is '+label(entry)+'.',checks:[[hit,'Outside sticker reaches the entrance']]});return;
 }
 if(id==='close'){
  if(!choice){setTrial(loadBase,[]);return;}
  const end=C.run([choice],loadBase),hit=position(end,outsideId())===lesson.shared,undo=choice===C.inverseMove(lesson.A[0]);
  const checks=undo?insertionCheck():[[hit,'Outside sticker reaches shared slot '+label(lesson.shared)],[undo,'Closing exactly undoes the opening turn']];
  setTrial(loadBase,[['Close',[choice]]],{ok:checks.every(x=>x[0]),text:'Insertion: '+pretty([...lesson.A.slice(0,2),choice])+'. Both checks must pass.',checks});return;
 }
 if(id==='insertion'){const checks=insertionCheck();setTrial(base,[['Open',[lesson.A[0]]],['Load',[lesson.A[1]]],['Close',[lesson.A[2]]]],{ok:checks.every(x=>x[0]),text:lesson.rules.insertion,checks});return;}
 if(id==='order'){if(!choice){setTrial(C.home,[]);return;}setTrial(C.home,fullPhases(choice),fullCheck(choice));return;}
 if(id==='full'){setTrial(C.home,fullPhases(),fullCheck(lesson.order));return;}
 if(id==='scramble'){setTrial(C.home,[['Inverse scramble',lesson.inverseScramble]],{ok:true,text:'Practice case ready. Its corner memo is '+lesson.pair+'.',checks:[]});return;}
 if(id==='trace'){setTrial(C.run(lesson.inverseScramble),[]);return;}
 const initial=C.run(lesson.inverseScramble),end=C.run(expansion(),initial),ok=C.moved(end).length===0;
 setTrial(initial,fullPhases(),{ok,text:ok?'Solved. Every corner and edge has returned home.':'This construction did not solve the practice case.',checks:[[ok,'All 54 stickers are restored']]});
}
function initialCaption(){const id=stage().id;if(id==='trace'||id==='solve')return 'Starts from the complete practice scramble.';if(id==='load')return 'Separate mini-trial: starts after Setup (if any) and Open.';if(id==='close')return 'Separate mini-trial: starts after Setup (if any), Open and Load.';if(['interchange','open','insertion'].includes(id)&&lesson.S?.length)return 'Separate mini-trial: starts after the setup.';return 'Separate mini-trial: starts solved.';}
function traceSteps(){return lesson.trace||[];}
function options(){
 const id=stage().id,active=visualModel?.layer?.active;
 return{tracked:ids(),labels:ids().map(label),buffer:'UFR',shared:active?lesson.shared:null,
 destination:id==='trace'?traceSteps()[traceIndex]?.slot:id==='insertion'&&step<3?lesson.open.sharedTo:['open','load'].includes(id)?position(C.run(lesson.A.slice(0,1),core()),sharedId()):id==='close'?lesson.shared:null,
 destinationLabel:['open','load','insertion'].includes(id)?'ENTRANCE':'DEST',
 workingLayer:active?lesson.workingLayer:null,showWorkingLayer:!!active&&showLayer,layerEmphasis:!!active&&showLayer,
 motionTrail:showTrail?visualModel?.trail:null};
}
function blockEnds(){let n=0;return phases.map(p=>n+=p.moves.length);}
function jumpInsertion(index){
 stop();stageIndex=stages().findIndex(s=>s.id==='insertion');populate();prepare();
 step=Math.max(0,Math.min(moves.length,index));render();save();showCube();
}

function question(){const id=stage().id,base=core(),openBase=C.run(lesson.A.slice(0,1),base);return{
 interchange:'Which '+lesson.B[0][0]+' turn takes the sticker at '+label(lesson.interchangeFrom)+' into shared slot '+label(lesson.shared)+'?',
 open:'For this route, which '+lesson.A[0][0]+' turn moves shared-slot occupant '+label(sharedId())+' to entrance '+label(position(openBase,sharedId()))+'?',
 load:'Which '+lesson.A[1][0]+' turn carries outside sticker '+label(outsideId())+' from '+label(position(openBase,outsideId()))+' to entrance '+label(position(openBase,sharedId()))+'?',
 close:'Which turn exactly undoes Open = '+pretty([lesson.A[0]])+'?',
 order:'The required cycle is '+ids().concat(ids()[0]).map(label).join(' → ')+'. Should insertion or interchange go first?'
 }[id]||'';}
function render(){
 const st=stage(),id=st.id,qs=optionValues();$('lesson-case').value=lesson.pair;$('lesson-stage').value=id;$('lesson-speed').value=String(speed);
 $('lesson-cycle').textContent=ids().concat(ids()[0]).map(label).join(' → ');$('lesson-family').textContent=lesson.S?.length?'Setup + insertion / interchange':'Direct insertion / interchange';
 $('step-count').textContent='Step '+(stageIndex+1)+' of '+stages().length;$('step-title').textContent=st.title;$('step-rule').textContent=principles[id];
 $('question-area').hidden=!qs.length;$('step-question').textContent=question();$('step-answer').value=answers[answerKey()]||'';
 $('try-answer').disabled=busy||playing;$('show-answer').disabled=busy||playing;
 const atEnd=step===moves.length&&!busy;
 $('answer-feedback').textContent=attempted&&atEnd&&verdict?(verdict.ok?'That works. '+(lesson.rules?.[id]||''):verdict.text+' Try another prediction.'):feedback||(qs.length?'Predict first, then watch the result. This is one useful route; other constructions may also work.':lesson.rules?.[id]||(['scramble','trace','solve'].includes(id)?lesson.rules?.practice:'')||lesson.focus||'');
 visualModel=M.describe({lesson,stage:id,state:frames[step],baseState:frames[0],moves,step,phases,anim});
 coach.render(visualModel);
 const focus=visualModel.focus;
 $('visual-focus').textContent=visualModel.block?((visualModel.block.status==='upcoming'?'Next · ':visualModel.block.status==='moving'?'Turning · ':'')+visualModel.block.narrative):(focus?.identity?'Follow '+label(focus.identity)+' from '+label(focus.from)+' to '+label(focus.to)+'.':principles[id]);
 $('show-layer').checked=showLayer;$('show-trail').checked=showTrail;$('show-moves').checked=showMoves;$('pause-blocks').checked=pauseBlocks;
 $('move-blocks').hidden=!showMoves;
 $('camera-layer').disabled=!visualModel.layer.active;
 $('tracking-mode').value=view.trackingMode;
 $('watch-insertion').setAttribute('aria-pressed',String(id==='insertion'));$('watch-interchange').setAttribute('aria-pressed',String(id==='interchange'));$('watch-full').setAttribute('aria-pressed',String(id==='full'));
 const boundary=blockEnds().indexOf(step),nextPhase=phases[boundary+1];
 $('block-pause').textContent=pauseBlocks&&!playing&&!busy&&boundary>=0&&step>0&&nextPhase?'Before continuing: predict which sticker '+nextPhase.name+' will carry. Then play the next block.':'';
 view.set(frames[step],options(),anim);
 $('tracked-stickers').replaceChildren();ids().forEach((identity,i)=>{const b=node('button',undefined),dot=node('span',undefined,'sticker-dot');b.type='button';dot.style.background='var(--viz-series-'+(i+1)+')';b.append(dot,document.createTextNode((view.xray?(i+1)+' · ':'')+label(identity)+' sticker at '+label(position(frames[step],identity))+(view.visible(identity)?'':' · hidden')));b.setAttribute('aria-label','Find '+label(identity)+' sticker');b.addEventListener('click',()=>{view.focus(identity);render();});$('tracked-stickers').append(b);});
 $('cube-caption').textContent=initialCaption()+(view.xray?' Numbers 1, 2, 3 follow the physical stickers listed above. Square badges marked BACK are behind the shell; circles mark visible stickers.'+(view.transparent?' The cube is transparent.':' The cube stays solid; only the hidden numbers are overlaid.'):' Letters follow physical stickers.')+' Outlines mark fixed positions. C stays the buffer position.';
 if(id==='trace'){
  const t=traceSteps()[traceIndex];$('move-status').textContent=t?'At slot '+label(t.slot)+', you find '+label(t.occupant)+'. '+(t.occupant==='UFR'?'The cycle closes: memo '+lesson.pair+'. Do not memo the closing C.':'That sticker belongs at '+label(t.occupant)+', so inspect that slot next.'):'Memo '+lesson.pair;
 }else $('move-status').textContent=busy?'Turning '+pretty([anim.move])+' · move '+(anim.index+1)+' / '+moves.length:atEnd&&verdict?verdict.text:moves.length?'Move '+step+' / '+moves.length:qs.length?'Choose a prediction to animate.':'Inspect the target stickers, then continue.';
 $('effect-checks').replaceChildren();if(atEnd&&verdict)for(const [ok,text] of verdict.checks)$('effect-checks').append(node('span',(ok?'✓ ':'✗ ')+text));
 $('move-blocks').replaceChildren();let count=0;for(const p of phases){const group=node('div',undefined,'move-block'),row=node('div',undefined,'move-tokens');group.append(node('span',p.name),row);for(const move of p.moves){const at=count++;row.append(node('code',pretty([move]),(at<step?'done ':'')+(busy&&at===anim.index||!busy&&at===step-1?'active':'')));}$('move-blocks').append(group);}
 $('move-back').disabled=busy||playing||(id==='trace'?traceIndex===0:step===0);$('move-next').disabled=busy||playing||(id==='trace'?traceIndex===traceSteps().length-1:step===moves.length);
 $('move-back').textContent=id==='trace'?'Previous slot':'Previous move';$('move-next').textContent=id==='trace'?'Next slot':'Next move';
 $('play').disabled=id==='trace'||(!moves.length)||(busy&&!playing);$('play').textContent=playing?'Pause':step===moves.length&&moves.length?'Replay':pauseBlocks&&phases.length>1?'Play next block':'Play';
 $('step-back').disabled=stageIndex===0;$('step-next').disabled=stageIndex===stages().length-1;
 if(id==='solve'&&atEnd&&verdict?.ok&&!completed.includes(lesson.pair)){completed.push(lesson.pair);save();}
}
function populate(){
 $('lesson-stage').replaceChildren();for(const [i,s] of stages().entries()){const o=node('option',(i+1)+' · '+s.title);o.value=s.id;$('lesson-stage').append(o);}
 $('step-answer').replaceChildren();const blank=node('option','Choose your prediction');blank.value='';$('step-answer').append(blank);for(const v of optionValues()){const o=node('option',v==='AB'?'Insertion first':v==='BA'?'Interchange first':pretty([v]));o.value=v;$('step-answer').append(o);}
}
function save(){const snapshot={pair:lesson.pair,stage:stage().id,step,traceIndex,speed,answers,completed,visual:{showLayer,showTrail,showMoves,pauseBlocks,xray:view.xray,trackingMode:view.trackingMode}};let directSaved=false;try{localStorage.setItem(KEY,JSON.stringify(snapshot));directSaved=true;}catch(e){}try{S?.update(s=>{s.ui.legacy={...s.ui.legacy,[KEY]:snapshot};});const backupSaved=S?.status?.().saved!==false;$('lesson-save-status').textContent=backupSaved&&directSaved?'Saved on this device. Export a backup from Cube Pocket to move this progress to another device.':directSaved?'Lesson saved here. Cube Pocket storage is full; export a backup before closing this tab.':'Browser storage is unavailable. Keep this tab open and export a backup from Cube Pocket.';}catch(e){$('lesson-save-status').textContent=directSaved?'Lesson saved here; Cube Pocket could not include it in your backup.':'This browser could not save progress. Keep this tab open.';}}
function selectStage(index,saveNow=true){stop();stageIndex=Math.max(0,Math.min(stages().length-1,index));populate();const previous=answers[answerKey()]||'';prepare(optionValues().includes(previous)?previous:'');render();if(saveNow)save();}
function selectLesson(pair,saveNow=true){stop();lesson=D.lessons.find(l=>l.pair===pair)||D.lessons[0];selectStage(0,saveNow);view.camera('front');render();}
async function move(delta,token=epoch){if(!playing)showCube();if(stage().id==='trace'){traceIndex=Math.max(0,Math.min(traceSteps().length-1,traceIndex+delta));view.focus(traceSteps()[traceIndex].occupant);render();save();return;}
 if(busy||step+delta<0||step+delta>moves.length)return;
 const m=delta>0?moves[step]:C.inverseMove(moves[step-1]),a=C.info(m),duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:650/speed;busy=true;anim={...a,move:m,index:delta>0?step:step-1,angle:0};render();
 await new Promise(resolve=>{let started;function tick(t){if(token!==epoch){resolve();return;}if(started===undefined)started=t;const f=duration?Math.min(1,(t-started)/duration):1;anim.angle=a.angle*(.5-Math.cos(f*Math.PI)/2);view.set(frames[step],options(),anim);if(f<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
 if(token!==epoch)return;step+=delta;busy=false;anim=null;render();save();
}
function showCube(){const cube=$('visual-stage'),rect=cube.getBoundingClientRect();if(rect.top<8||rect.bottom>(window.innerHeight||800)-20)cube.scrollIntoView?.({block:'start',behavior:'instant'});}
async function play(){if(playing){stop();render();save();return;}if(busy||!moves.length)return;if(step===moves.length)step=0;showCube();playing=true;const token=++epoch;render();while(playing&&token===epoch&&step<moves.length){await move(1,token);if(token!==epoch||!playing)break;if(pauseBlocks&&step<moves.length&&blockEnds().includes(step)){playing=false;break;}if(step<moves.length)await new Promise(r=>setTimeout(r,window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:120/speed));}if(token===epoch){playing=false;render();save();}}
function attempt(choice,reveal=false){if(!optionValues().includes(choice)){feedback='Choose a prediction first.';render();return;}stop();answers[answerKey()]=choice;prepare(choice);if(reveal)feedback='One working choice is filled in. Watch the sticker motion, then explain why it works.';render();save();return play();}
$('watch-insertion').addEventListener('click',()=>jumpInsertion(0));
$('watch-interchange').addEventListener('click',()=>{selectStage(stages().findIndex(s=>s.id==='interchange'));attempt(lesson.B[0],true);});
$('watch-full').addEventListener('click',()=>selectStage(stages().findIndex(s=>s.id==='full')));
for(const id of ['show-layer','show-trail','show-moves','pause-blocks'])$(id).addEventListener('change',()=>{showLayer=$('show-layer').checked;showTrail=$('show-trail').checked;showMoves=$('show-moves').checked;pauseBlocks=$('pause-blocks').checked;render();save();});
for(const l of D.lessons){const o=node('option',l.title);o.value=l.pair;$('lesson-case').append(o);}
$('lesson-case').addEventListener('change',e=>selectLesson(e.target.value));$('lesson-stage').addEventListener('change',e=>selectStage(stages().findIndex(s=>s.id===e.target.value)));
$('try-answer').addEventListener('click',()=>attempt($('step-answer').value));$('show-answer').addEventListener('click',()=>attempt(expectedAnswer(),true));
$('step-back').addEventListener('click',()=>selectStage(stageIndex-1));$('step-next').addEventListener('click',()=>selectStage(stageIndex+1));$('move-back').addEventListener('click',()=>move(-1));$('move-next').addEventListener('click',()=>move(1));$('play').addEventListener('click',play);
C.appearance?.bindSelect($('cube-style'));
$('tracking-mode').addEventListener('change',()=>{view.setTrackingMode($('tracking-mode').value);render();save();});
$('camera-layer').addEventListener('click',()=>{view.layer(lesson.workingLayer);render();showCube();});
$('lesson-speed').addEventListener('change',e=>{speed=Number(e.target.value);save();});$('camera-front').addEventListener('click',()=>{view.camera('front');render();});$('camera-back').addEventListener('click',()=>{view.camera('back');render();});$('lesson-cube').addEventListener('pointerup',render);
let panMode=false;$('drag-mode').addEventListener('click',()=>{panMode=!panMode;view.setDragMode(panMode?'pan':'rotate');$('drag-mode').textContent=panMode?'Drag: pan':'Drag: rotate';$('drag-mode').setAttribute('aria-pressed',String(panMode));});
let saved;try{saved=S?.get().ui.legacy?.[KEY]||JSON.parse(localStorage.getItem(KEY));}catch(e){}
if(saved){
 const v=saved.visual||{};view.setTrackingMode(['normal','labels','transparent'].includes(v.trackingMode)?v.trackingMode:v.xray===true?'transparent':'normal');showLayer=v.showLayer!==false;showTrail=v.showTrail!==false;showMoves=v.showMoves===true;pauseBlocks=v.pauseBlocks!==false;
 for(const [k,v] of Object.entries(saved.answers||{}))if(typeof v==='string'&&/^(?:[UDRLFB](?:'|2)?|AB|BA)$/.test(v)&&k.length<30)answers[k]=v;
 completed=Array.isArray(saved.completed)?saved.completed.filter(p=>D.lessons.some(l=>l.pair===p)):[];speed=[.25,.5,1,2].includes(saved.speed)?saved.speed:.5;
 selectLesson(saved.pair,false);selectStage(stages().findIndex(s=>s.id===saved.stage),false);step=Number.isInteger(saved.step)?Math.max(0,Math.min(moves.length,saved.step)):0;traceIndex=Number.isInteger(saved.traceIndex)?Math.max(0,Math.min(traceSteps().length-1,saved.traceIndex)):0;render();
}else selectStage(0,false);
const freePlay=C.mountFreePlay?.({anchor:$('lesson-cube'),getState:()=>frames[step],getTracked:ids,pause:()=>{stop();render();},speed:()=>speed,title:'Play with this lesson'});
window.DiscoveryLessonsDebug={freePlay,C,view,jumpInsertion,selectLesson,selectStage,attempt,play,move,expansion,insertionCheck,fullCheck,stages,getState:()=>({pair:lesson.pair,stage:stage().id,step,moves:[...moves],state:frames[step],busy,playing,traceIndex,verdict,visualModel,visual:{showLayer,showTrail,showMoves,pauseBlocks,xray:view.xray,trackingMode:view.trackingMode},completed:[...completed]})};
})();
