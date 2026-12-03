(() => {
  'use strict';
  const root=document.getElementById('front-face-primer');
  if(!root)return;
  const $=id=>root.querySelector('#'+id),ns='http://www.w3.org/2000/svg';
  let turned=false,busy=false;
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    const rect=document.createElementNS(ns,'rect');
    rect.setAttribute('x',String(90+col*60));rect.setAttribute('y',String(110+row*60));
    rect.setAttribute('width','60');rect.setAttribute('height','60');rect.setAttribute('rx','3');
    rect.setAttribute('class','ff-sticker'+(row===2&&col===2?' ff-marked':''));
    $('ff-squares').append(rect);
  }
  function draw(angle){
    $('ff-squares').setAttribute('transform','rotate('+angle+' 180 200)');
    const t=angle*Math.PI/180,x=180+60*Math.cos(t)-60*Math.sin(t),y=200+60*Math.sin(t)+60*Math.cos(t);
    $('ff-mark').setAttribute('x',String(x));$('ff-mark').setAttribute('y',String(y));
  }
  function labels(){
    $('ff-address-rest').textContent=turned?'DL':'DR';
    $('ff-side-letter').textContent=turned?'L':'R';
    $('ff-side-word').textContent=turned?'Left · left column':'Right · right column';
    $('ff-turn').textContent=turned?'Undo F':'Turn F clockwise';
    $('ff-turn').disabled=busy;
    $('ff-face').setAttribute('aria-label','Front face of a cube. Sticker 1 is at the bottom-'+(turned?'left position, FDL.':'right position, FDR.'));
    $('ff-arc').setAttribute('visibility',turned?'hidden':'visible');$('ff-arrowhead').setAttribute('visibility',turned?'hidden':'visible');
  }
  async function toggle(){
    if(busy)return;
    busy=true;labels();
    const from=turned?90:0,to=turned?0:90,duration=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:1500;
    $('ff-explanation').textContent=turned?'Undoing F: the same sticker is travelling back to the bottom-right.':'Turning the Front face clockwise: follow 1 from bottom-right to bottom-left.';
    await new Promise(resolve=>{let start;function tick(time){if(start===undefined)start=time;const f=duration===0?1:Math.min(1,(time-start)/duration);draw(from+(to-from)*(.5-Math.cos(f*Math.PI)/2));if(f<1)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
    turned=!turned;busy=false;draw(turned?90:0);labels();
    $('ff-explanation').textContent=turned?'Now it is FDL: Front, Down, Left. It is still the same sticker, and it still faces Front. Only its location on the front face changed.':'Back at FDR: Front, Down, Right. Undoing the turn returned the same sticker to its original location.';
  }
  $('ff-turn').addEventListener('click',toggle);draw(0);labels();
  window.FrontFacePrimerDebug={getState:()=>({turned,busy,address:turned?'FDL':'FDR'}),toggle};
})();
