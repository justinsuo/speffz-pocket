/* Original hand maps and face-relative motion cues. Exact cube turns use CubeLab. */
(function(global){
 'use strict';
 const root=document.getElementById('fingertricks'),C=global.CubeLab;if(!root||!C)return;
 const $=id=>root.querySelector('#'+id),key='three-style-fingertricks-v1',ns='http://www.w3.org/2000/svg';
 const pretty=m=>String(m).replace(/'/g,'′'),el=(tag,attrs={},text)=>{const e=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;};
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const basic={
  U:{hand:'right',finger:'index',name:'Right index',short:'R index',action:'Flick the back-right of the top layer toward the front.',contact:'Back-right → front-right, around the Up face.',start:-45},
  "U'":{hand:'left',finger:'index',name:'Left index',short:'L index',action:'Flick the back-left of the top layer toward the front.',contact:'Back-left → front-left, around the Up face.',start:-135},
  D:{hand:'left',finger:'ring',name:'Left ring',short:'L ring',action:'Flick the bottom layer from back-left toward the front.',contact:'Back-left → front-left. This view looks UP at the Down face.',start:135},
  "D'":{hand:'right',finger:'ring',name:'Right ring',short:'R ring',action:'Flick the bottom layer from back-right toward the front.',contact:'Back-right → front-right. This view looks UP at the Down face.',start:45},
  R:{hand:'right',finger:'wrist',name:'Right wrist',short:'R wrist',action:'Turn the right layer with the right hand; the left hand steadies the other two layers.',contact:'Right face: clockwise when viewed straight on.',start:-90},
  "R'":{hand:'right',finger:'wrist',name:'Right wrist',short:'R wrist',action:'Reverse the right-hand wrist turn; the left hand keeps the rest steady.',contact:'Right face: counterclockwise when viewed straight on.',start:-90},
  L:{hand:'left',finger:'wrist',name:'Left wrist',short:'L wrist',action:'Turn the left layer with the left hand; the right hand steadies the other two layers.',contact:'Left face: clockwise when viewed straight on.',start:-90},
  "L'":{hand:'left',finger:'wrist',name:'Left wrist',short:'L wrist',action:'Reverse the left-hand wrist turn; the right hand keeps the rest steady.',contact:'Left face: counterclockwise when viewed straight on.',start:-90},
  F:{hand:'right',finger:'index',name:'Right index',short:'R index',action:'Place the right index at the front top-right and push it downward.',contact:'Top-right → bottom-right, around the Front face.',start:-45},
  "F'":{hand:'left',finger:'index',name:'Left index',short:'L index',action:'Place the left index at the front top-left and push it downward.',contact:'Top-left → bottom-left, around the Front face.',start:-135},
  "M'":{hand:'right',finger:'ring',name:'Right ring',short:'R ring',action:'From the bottom-back middle edge, push the middle slice toward the front.',contact:'Bottom-back → bottom-front: one middle-slice quarter-turn.',start:45}
 };
 const tick=(move,phase='Single turn',override={})=>({move,phase,...basic[move],...override});
 const one=(id,title,move,description)=>({id,title,description,steps:[tick(move)],tracked:[]});
 const lessons=[
  one('u','U · right index flick','U','Let the left hand steady the cube. Use the right index to turn only the top layer.'),
  one('u-prime','U′ · left index flick',"U'",'Same layer, opposite direction. The left index gives you a simple starting option.'),
  {id:'u2',title:'U2 · index, then middle',description:'Two U quarter-turns make U2. Watch the right index, then the right middle finger take over. Begin with a pause between them.',steps:[tick('U','First quarter'),tick('U','Second quarter',{finger:'middle',name:'Right middle',short:'R middle',action:'Follow the index flick with the right middle finger from the same back-right area.'})],tracked:[]},
  one('d','D · left ring flick','D','Hold the top two layers steady. Free the left ring finger to turn the bottom layer.'),
  one('d-prime','D′ · right ring flick',"D'",'From a comfortable home grip, the right ring finger can flick the bottom layer the other way.'),
  {id:'d2',title:'D2 · ring, then pinky',description:'Two D quarter-turns make D2. Use the left ring and then left pinky. Small pauses are useful while learning the contacts.',steps:[tick('D','First quarter'),tick('D','Second quarter',{finger:'pinky',name:'Left pinky',short:'L pinky',action:'Follow the ring flick with the left pinky from the same back-left area.'})],tracked:[]},
  one('r','R · right wrist turn','R','The right hand turns the right layer as a unit. The left hand supports the rest; keep your grip light.'),
  one('r-prime','R′ · reverse right wrist',"R'",'Reverse the right face. The whole cube stays in the same orientation while that layer moves.'),
  one('l','L · left wrist turn','L','The left hand turns the left layer as a unit. The right hand supports the other two layers.'),
  one('l-prime','L′ · reverse left wrist',"L'",'Reverse the left face. Check the face arrow rather than copying a screen-left or screen-right motion.'),
  one('f','F · right index push','F','This option uses the right index on the front top-right. Move the finger into position first; keep the green center facing you.'),
  one('f-prime','F′ · left index push',"F'",'The left index pushes down from the front top-left. This is one beginner option, not the best choice in every algorithm.'),
  {id:'m2',title:'M2 · two middle-slice flicks',description:'For M2 edges, start with two separate M′ flicks using the same ring finger. Reposition it after the first flick. Later you can learn a continuous pinky–ring double flick.',steps:[tick("M'",'First quarter'),tick("M'",'Second quarter',{prep:'Reset the right ring finger at the bottom-back middle edge. Keep both outside layers steady.'})],tracked:[]},
  {id:'insertion',title:'R′ D′ R · connect the insertion',description:'Learn the insertion as open → load → close. This beginner demonstration includes an explicit grip reset before D′ and again before R; it is not a claim of optimal no-regrip execution.',steps:[tick("R'",'Open the slot'),tick("D'",'Load the sticker',{prep:'GRIP RESET: the right wrist moved with R′. Let the left hand hold the cube while you reposition the right hand for the ring-finger D′.'}),tick('R','Close the slot',{prep:'GRIP RESET: let the left hand hold the cube; adjust the right hand into a comfortable starting grip for R.'})],tracked:['UFR','UBR','RDF']},
  {id:'bp',title:'BP · make the four blocks flow',description:'Direct insertion/interchange commutator, UFR buffer. Practice this teaching route from its exact scramble: [R′ D′ R, U]. The grip-reset pauses are deliberate; learn the route first, then refine the joins.',scrambled:true,tracked:['UFR','UBR','RDF'],steps:[tick("R'",'Insert · A'),tick("D'",'Insert · A',{prep:'GRIP RESET: R′ moved your right wrist. Let the left hand support the cube and reposition the right hand for the ring-finger D′.'}),tick('R','Insert · A',{prep:'GRIP RESET: steady the cube with your left hand; prepare a comfortable right-hand grip for R.'}),tick('U','Interchange · B',{prep:'Relax and reposition the right index at the back-right of the top layer. Keep the cube orientation fixed.'}),tick("R'",'Undo insert · A′'),tick('D','Undo insert · A′'),tick('R','Undo insert · A′'),tick("U'",'Undo interchange · B′')]}
 ];
 const byID=Object.fromEntries(lessons.map(l=>[l.id,l])),view=new C.View($('ft-cube'),null);
 let lesson=lessons[0],step=0,frames=[],playing=false,busy=false,epoch=0,animation=null,prepActive=false,speed=.5,completed=new Set(),cancelFrame=null,storageWarning=false,lastSavedText=null;
 const info=move=>move[0]==='M'?{axis:0,layer:0,angle:Math.PI/2*(move.endsWith("'")?-1:move.endsWith('2')?2:1)}:C.info(move);
 const apply=(state,move)=>{const a=info(move);return state.map(s=>s.p[a.axis]===a.layer?{...s,p:C.rotate(s.p,a.axis,a.angle).map(Math.round),n:C.rotate(s.n,a.axis,a.angle).map(Math.round)}:s);};
 const moveList=()=>lesson.steps.map(s=>s.move);
 function loadSaved(){try{lastSavedText=localStorage.getItem(key);const v=JSON.parse(lastSavedText||'null');if(v?.version!==1)return;if(byID[v.lesson])lesson=byID[v.lesson];if([.25,.5,1,2].includes(v.speed))speed=v.speed;if(Array.isArray(v.completed))completed=new Set(v.completed.filter(id=>byID[id]));}catch(_){}}
 function save(){try{lastSavedText=JSON.stringify({version:1,lesson:lesson.id,speed,completed:[...completed]});localStorage.setItem(key,lastSavedText);storageWarning=false;}catch(_){storageWarning=true;}$('ft-save-status').textContent=storageWarning?'Could not save on this device. Your checkmarks remain here until the page closes.':'Your checkmarks save on this device. Playback never marks a drill as learned.';}
 function stop(){epoch++;playing=false;busy=false;animation=null;prepActive=false;if(cancelFrame){const cancel=cancelFrame;cancelFrame=null;cancel();}}
 function build(){const ms=moveList();let state=lesson.scrambled?C.run(C.inverse(ms)):C.home;frames=[state];for(const move of ms){state=apply(state,move);frames.push(state);}step=0;}
 function loadLesson(id){if(!byID[id])return false;stop();lesson=byID[id];build();$('ft-lesson').value=id;save();render();return true;}
 function selected(){return lesson.steps[Math.min(step,lesson.steps.length-1)];}
 function handMap(part,fraction=0){
  const svg=$('ft-hands');svg.setAttribute('viewBox','0 0 360 265');svg.replaceChildren(el('title',{},(prepActive?'Reset grip. ':'' )+part.name+' is highlighted; palm-side hand identification diagram.'));
  for(const side of ['left','right']){
   const origin=side==='left'?14:194,mirror=side==='left',g=el('g',{transform:`translate(${origin} 34)`}),inner=el('g',{transform:mirror?'translate(152 0) scale(-1 1)':''});
   g.append(el('text',{x:76,y:-13,'text-anchor':'middle',fill:'currentColor','font-family':'system-ui','font-size':11,'font-weight':750},side.toUpperCase()));
   const active=side===part.hand,fill='#3e526d',line='#9cb1cc',hot='#f5c568',dark='#47310d';
   const palm=el('path',{d:'M37 95 Q31 89 29 112 L26 148 Q25 167 45 177 L51 204 L111 204 L117 173 Q133 163 134 141 L132 89 L40 83Z',fill:active&&part.finger==='wrist'?hot:fill,stroke:line,'stroke-width':2});inner.append(palm);
   const specs=[['index',39,17,24,89],['middle',66,0,24,107],['ring',93,12,23,96],['pinky',119,39,19,72]];
   for(const [digit,x,y,w,h]of specs){const lit=active&&part.finger===digit,amount=lit&&busy&&!prepActive?Math.sin(fraction*Math.PI)*12:0;const finger=el('g',{'data-ft-hand':side,'data-ft-finger':digit,'data-active':String(lit),transform:`rotate(${amount} ${x+w/2} ${y+h})`});finger.append(el('rect',{x,y,width:w,height:h,rx:w/2,fill:lit?hot:fill,stroke:lit?'#fff0bb':line,'stroke-width':lit?3:2}));finger.append(el('path',{d:`M${x+5} ${y+h*.42} h${w-10} M${x+5} ${y+h*.67} h${w-10}`,stroke:lit?dark:'#7e95b2','stroke-width':1.5,opacity:.7}));if(lit)finger.append(el('circle',{cx:x+w/2,cy:y+12,r:5,fill:dark}));inner.append(finger);}
   inner.append(el('path',{d:'M37 121 L20 88 Q11 72 3 80 Q-6 86 2 101 L23 151 Q30 164 45 163',fill,stroke:line,'stroke-width':2}));
   inner.append(el('path',{d:'M46 143 Q79 126 111 144 M52 179 L109 179',fill:'none',stroke:'#8096b2','stroke-width':2}));
   if(active&&part.finger==='wrist')inner.append(el('rect',{x:51,y:183,width:60,height:16,rx:6,fill:'none',stroke:dark,'stroke-width':3}));
   g.append(inner);svg.append(g);
  }
  svg.append(el('text',{x:180,y:259,'text-anchor':'middle',fill:'currentColor','font-family':'system-ui','font-size':10},prepActive?'REPOSITION · cube stays still':'Palm-side map · gold marks the working finger / wrist'));
 }
 function faceMap(part,fraction=0){
  const svg=$('ft-face'),face=part.move[0],prime=part.move.endsWith("'"),sign=face==='M'?(prime?1:-1):(prime?-1:1),start=part.start*Math.PI/180,progress=busy&&!prepActive?fraction:0,at=start+sign*progress*Math.PI/2;
  svg.setAttribute('viewBox','0 0 240 240');svg.replaceChildren(el('title',{},face==='M'?'Middle slice, viewed from the right.':face+' face viewed straight on; '+(prime?'counterclockwise':'clockwise')+' turn.'));
  const palette={U:'#eaeade',D:'#efd262',R:'#dc6d62',L:'#edaa60',F:'#53b48c',M:'#87a2be'};
  const grid=el('g',{transform:`rotate(${sign*progress*90} 120 120)`});
  for(let y=0;y<3;y++)for(let x=0;x<3;x++)grid.append(el('rect',{x:53+x*45,y:53+y*45,width:42,height:42,rx:5,fill:palette[face],stroke:'#26364a','stroke-width':2}));
  if(face==='M')grid.append(el('path',{d:'M54 119 H185','stroke':'#314b6a','stroke-width':3,'stroke-dasharray':'5 5'}));svg.append(grid);
  const radius=101,end=start+sign*Math.PI/2,pt=a=>[120+radius*Math.cos(a),120+radius*Math.sin(a)],a=pt(start),b=pt(end),dir=end+sign*Math.PI/2;
  svg.append(el('path',{d:`M${a} A${radius} ${radius} 0 0 ${sign>0?1:0} ${b}`,fill:'none',stroke:'#b18125','stroke-width':6,'stroke-linecap':'round'}));
  const wing1=[b[0]-15*Math.cos(dir)+8*Math.sin(dir),b[1]-15*Math.sin(dir)-8*Math.cos(dir)],wing2=[b[0]-15*Math.cos(dir)-8*Math.sin(dir),b[1]-15*Math.sin(dir)+8*Math.cos(dir)];
  svg.append(el('polygon',{points:[b,wing1,wing2].map(x=>x.join(',')).join(' '),fill:'#b18125'}));
  svg.append(el('circle',{cx:120+radius*Math.cos(at),cy:120+radius*Math.sin(at),r:10,fill:'#ffda7b',stroke:'#503714','stroke-width':3,'data-ft-contact':part.hand+'-'+part.finger}));
  svg.append(el('circle',{cx:120,cy:120,r:25,fill:'#172639'}),el('text',{x:120,y:127,'text-anchor':'middle',fill:'#fff','font-family':'system-ui','font-size':22,'font-weight':750},pretty(part.move)));
  const top={U:'BACK',D:'FRONT',R:'UP',L:'UP',F:'UP',M:'TOP'}[face];svg.append(el('text',{x:120,y:17,'text-anchor':'middle',fill:'currentColor','font-family':'system-ui','font-size':10,'font-weight':700},top));
  const caption=face==='M'?'Middle slice from the RIGHT side. M′ looks clockwise here; M turns like L, so its usual reference is the left side.':face==='D'?'Down face, seen from BELOW. Green FRONT is at the top of this little diagram.':face==='U'?'Up face, seen from ABOVE. Green FRONT is at the bottom of this little diagram.':face+' face, seen straight on. The arrow is local to this face.';
  // M′ is clockwise from the right; other face symbols use their own outward view.
  $('ft-face-caption').textContent=caption;
 }
 function draw(fraction=0){const part=selected();view.set(frames[step],lesson.tracked,animation,info(part.move));handMap(part,fraction);faceMap(part,fraction);}
 function render(){
  const part=selected(),done=step===lesson.steps.length;
  $('ft-title').textContent=lesson.title;$('ft-description').textContent=lesson.description;$('ft-speed').value=String(speed);
  $('ft-active-finger').textContent=prepActive?'Prepare your grip':part.name;$('ft-action').textContent=prepActive?part.prep:part.action;
  $('ft-phase').textContent=done?'Drill complete':prepActive?'Grip reset':part.phase;$('ft-current-move').textContent=done?'✓':pretty(part.move);
  $('ft-transition').textContent=done?(lesson.scrambled?'BP is solved. All other corners and every edge are restored.':'Turn finished. Start again resets the virtual cube; reset your real cube too before repeating.'):(part.prep||part.contact);
  $('ft-position').textContent=step+' / '+lesson.steps.length+' quarter-turn'+(lesson.steps.length===1?'':'s');$('ft-play').textContent=playing?'Pause':'Play';
  $('ft-prev').disabled=busy||playing||step===0;$('ft-next').disabled=busy||playing||done;$('ft-lesson').disabled=false;
  $('ft-status').textContent=prepActive?'Grip-reset pause: the cube does not turn. Reposition the hand, then make the next move.':busy?'Turning '+pretty(part.move)+' · '+part.name:done?'Complete. Use Start again to rehearse the same starting position.':'Next: '+pretty(part.move)+' · '+part.name+(part.prep?' · prepare the grip first.':'.');
  $('ft-tracked').hidden=!lesson.tracked.length;$('ft-complete').checked=completed.has(lesson.id);$('ft-progress').textContent=completed.size+' / '+lessons.length+' drills marked smooth';
  $('ft-scramble-box').hidden=!lesson.scrambled;$('ft-scramble').textContent=lesson.scrambled?C.inverse(moveList()).map(pretty).join(' '):'';
  $('ft-step-rail').replaceChildren();lesson.steps.forEach((s,i)=>{const b=node('button',undefined,'ft-step');b.type='button';b.dataset.step=String(i);b.dataset.done=String(i<step);if(i===step)b.setAttribute('aria-current','step');b.setAttribute('aria-label','Go to '+s.phase+', '+pretty(s.move)+', '+s.name);b.append(node('small',s.phase),node('strong',pretty(s.move)),node('span',s.short));b.addEventListener('click',()=>{stop();step=i;render();});$('ft-step-rail').append(b);});
  draw();
 }
 async function span(duration,token,callback){await new Promise(resolve=>{let first,frame,settled=false;const done=()=>{if(settled)return;settled=true;cancelFrame=null;resolve();};cancelFrame=()=>{if(typeof cancelAnimationFrame==='function')cancelAnimationFrame(frame);done();};const raf=typeof requestAnimationFrame==='function'?requestAnimationFrame:f=>setTimeout(()=>f(Date.now()),16);function frameStep(now){if(token!==epoch){done();return;}first??=now;const f=duration?Math.min(1,(now-first)/duration):1;callback(f);if(f<1)frame=raf(frameStep);else done();}frame=raf(frameStep);});return token===epoch;}
 async function advance(delta=1){
  if(busy||![-1,1].includes(delta)||step+delta<0||step+delta>lesson.steps.length)return false;
  if(delta<0){stop();step--;render();return true;}
  busy=true;const token=epoch,part=selected(),motion=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(part.prep){prepActive=true;render();if(!await span(motion?0:760/speed,token,f=>handMap(part,f)))return false;prepActive=false;}
  render();const a=info(part.move);if(!await span(motion?0:700/speed,token,f=>{const eased=.5-Math.cos(f*Math.PI)/2;animation={...a,angle:a.angle*eased};draw(eased);}))return false;
  step++;animation=null;busy=false;render();return true;
 }
 async function play(){if(playing){pause();return false;}if(busy)return false;if(step===lesson.steps.length)step=0;playing=true;render();const token=epoch;while(playing&&step<lesson.steps.length&&token===epoch){if(!await advance(1))return false;if(step<lesson.steps.length&&!await span(global.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:180/speed,token,()=>{}))return false;}if(token===epoch){playing=false;render();return true;}return false;}
 function pause(){stop();render();}
 function reset(){stop();step=0;render();}
 function setSpeed(value){const next=Number(value);if(![.25,.5,1,2].includes(next))return false;stop();speed=next;save();render();return true;}
 lessons.forEach(l=>{const o=node('option',l.title);o.value=l.id;$('ft-lesson').append(o);});
 loadSaved();build();$('ft-lesson').value=lesson.id;C.appearance?.bindSelect($('ft-style'));view.setTrackingMode('labels');
 $('ft-lesson').addEventListener('change',()=>loadLesson($('ft-lesson').value));$('ft-speed').addEventListener('change',()=>setSpeed($('ft-speed').value));$('ft-tracking').addEventListener('change',()=>view.setTrackingMode($('ft-tracking').value));$('ft-front').addEventListener('click',()=>view.camera(.57,.48));
 $('ft-play').addEventListener('click',()=>play());$('ft-prev').addEventListener('click',()=>advance(-1));$('ft-next').addEventListener('click',()=>advance(1));$('ft-reset').addEventListener('click',reset);
 $('ft-complete').addEventListener('change',()=>{if($('ft-complete').checked)completed.add(lesson.id);else completed.delete(lesson.id);save();render();});
 root.querySelectorAll('[data-ft-lesson]').forEach(b=>b.addEventListener('click',()=>{loadLesson(b.dataset.ftLesson);$('ft-title').scrollIntoView?.({behavior:'smooth',block:'start'});}));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
 function refreshSaved(){try{if(localStorage.getItem(key)===lastSavedText)return;stop();loadSaved();build();$('ft-lesson').value=lesson.id;render();}catch(_){}}
 global.addEventListener?.('storage',event=>{if(event.key===key||event.key===null)refreshSaved();});global.addEventListener?.('cube:synced',refreshSaved);global.addEventListener?.('focus',refreshSaved);
 const freePlay=C.mountFreePlay?.({anchor:root.querySelector('.ft-play-controls'),getState:()=>frames[step],getTracked:()=>lesson.tracked,pause,speed:()=>speed,title:()=>lesson.title,sliceMoves:true});
 global.FingertricksDebug={freePlay,lessons,loadLesson,advance,play,pause,reset,setSpeed,view,snapshot:()=>({lesson:lesson.id,step,moves:moveList(),state:JSON.parse(JSON.stringify(frames[step])),playing,busy,phase:step===lesson.steps.length?'Drill complete':prepActive?'Grip reset':selected().phase,finger:selected().name,tracked:lesson.tracked.slice(),speed,prepActive,completed:[...completed]})};
 render();
})(window);
