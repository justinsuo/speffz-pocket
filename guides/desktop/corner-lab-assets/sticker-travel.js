(() => {
  'use strict';
  const root=document.getElementById('sticker-travel');
  if(!root)return;
  const C=window.CubeLab,D=window.CORNER_CASES,$=id=>root.querySelector('#'+id);
  if(!C||!D){$('st-explanation').textContent='The cube model could not load. Reload the guide to restore this lesson.';return;}
  const names={U:'Up',D:'Down',F:'Front',B:'Back',R:'Right',L:'Left'};
  const pretty=m=>m.replace("'",'′');
  const view=new C.View($('st-cube'),$('st-net'));
  let origin='FDR',state=C.home,history=[],path=[{address:'FDR',move:null}],busy=false,epoch=0,lastInfo=null,before='FDR',lastMove='';
  const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const address=()=>{const s=state.find(x=>x.id===origin);return C.address(s.p,s.n);};
  function cameraHome(){const s=C.home.find(x=>x.id===origin);view.camera(Math.atan2(s.p[0],s.p[2]),origin[0]==='D'?-.48:.48);}
  function describeLocation(label){return names[label[0]]+'-facing position at the '+label.slice(1).split('').map(x=>names[x]).join('–')+' corner';}
  function explain(){const now=address();if(!lastMove)return 'The number 1 marks the physical sticker that started at '+origin+'. Its current address is '+now+'. Choose a face turn below and follow the mark; all three stickers on this corner travel together.';const turnName=names[lastMove[0]],amount=lastMove.endsWith('2')?'180°':lastMove.endsWith("'")?'90° counterclockwise':'90° clockwise';if(now===before)return pretty(lastMove)+' turns the '+turnName+' layer '+amount+', viewed straight at that face. The marked sticker stays at '+now+': its corner is outside this turning layer.';return pretty(lastMove)+' turns the '+turnName+' layer '+amount+', viewed straight at that face. Before: '+describeLocation(before)+'. After: '+describeLocation(now)+'. '+(now[0]===before[0]?'The sticker still faces '+names[now[0]]+'; the other two letters locate its new corner.':'The sticker now faces '+names[now[0]]+', so the first letter changes from '+before[0]+' to '+now[0]+'.')+' It is still the same marked sticker.';}
  function render(){
    const now=address(),entry=Object.entries(D.stickers).find(([,s])=>s.label===origin);
    $('st-origin').value=origin;
    $('st-origin-note').textContent='Follow 1: the sticker whose home address is '+origin+' (Speffz '+entry[0]+'). Its home identity stays fixed; its current address is shown below.';
    $('st-before').textContent=before;$('st-now').textContent=busy?'turning…':now;$('st-last-move').textContent=lastMove?pretty(lastMove):'—';
    $('st-explanation').textContent=busy?'Watch the marked sticker ride with its corner as the selected layer turns. The camera is staying still; the new address appears when the turn finishes.':explain();$('st-busy').textContent=busy?'Turning '+pretty(lastMove)+'…':'Orange outlines show the layer used by the last turn.';
    $('st-origin').disabled=busy;$('st-suffix').disabled=busy;$('st-undo').disabled=busy||history.length===0;
    for(const b of $('st-turns').querySelectorAll('button'))b.disabled=busy;
    for(const id of ['st-example-r','st-example-f','st-example-u'])$(id).disabled=busy;
    view.set(state,[origin],null,lastInfo);
    $('st-trail').replaceChildren();
    const visible=path.slice(-13);
    if(path.length>13)$('st-trail').append(node('span','Earlier turns …'));
    visible.forEach((entry,i)=>{if(entry.move){const move=node('span','— '+pretty(entry.move)+' →');move.className='st-trail-move';$('st-trail').append(move);}const a=node('code',entry.address);$('st-trail').append(a);});
    $('st-cube').setAttribute('aria-label','Marked sticker from '+origin+' is currently at '+now+'. Drag to inspect the cube.');
  }
  function reset(nextOrigin=origin){epoch++;busy=false;origin=nextOrigin;state=C.home;history=[];path=[{address:origin,move:null}];before=origin;lastMove='';lastInfo=null;render();cameraHome();}
  async function turn(move,undo=false){
    if(busy)return;
    const token=++epoch;busy=true;before=address();lastMove=move;lastInfo=C.info(move);render();
    const duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:850/Number($('st-speed').value);
    await new Promise(resolve=>{let start;function tick(time){if(token!==epoch){resolve();return;}if(start===undefined)start=time;const fraction=duration===0?1:Math.min(1,(time-start)/duration);view.anim={...lastInfo,angle:lastInfo.angle*(.5-Math.cos(fraction*Math.PI)/2)};view.drawCube();if(fraction<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
    if(token!==epoch)return;
    state=C.apply(state,move);busy=false;
    if(undo)history.pop();else history.push(move);
    path.push({move,address:address()});render();
  }
  Object.entries(D.stickers).forEach(([letter,s])=>{const o=node('option',s.label+' · '+letter+' · '+names[s.label[0]]+' sticker');o.value=s.label;$('st-origin').append(o);});
  function turnButtons(){const suffix=$('st-suffix').value;$('st-turns').replaceChildren();for(const face of ['R','F','U','D','L','B']){const b=node('button',pretty(face+suffix));b.type='button';b.className='button';b.setAttribute('aria-label','Turn '+names[face]+' '+(suffix==='2'?'180 degrees':suffix?"counterclockwise":"clockwise"));b.addEventListener('click',()=>turn(face+suffix));$('st-turns').append(b);}}
  $('st-suffix').addEventListener('change',turnButtons);$('st-origin').addEventListener('change',e=>reset(e.target.value));
  $('st-reset').addEventListener('click',()=>reset());$('st-undo').addEventListener('click',()=>{if(history.length)turn(C.inverseMove(history.at(-1)),true);});
  $('st-view-front').addEventListener('click',()=>view.camera(.57,.48));$('st-view-back').addEventListener('click',()=>view.camera(Math.PI+.57,-.48));
  for(const[buttonId,move]of[['st-example-r','R'],['st-example-f','F'],['st-example-u','U']])$(buttonId).addEventListener('click',()=>{reset('FDR');turn(move);});
  turnButtons();render();cameraHome();
  window.StickerTravelDebug={getState:()=>({origin,current:address(),busy,history:history.slice(),trail:path.map(x=>({...x}))}),turn,reset};
})();
