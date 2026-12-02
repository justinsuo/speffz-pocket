(function(global){
  'use strict';
  const C=global.CubeLab,D=global.CORNER_CASES,F=global.CornerFinishes;if(!C||!D||!F)return;
  const stickers=D.stickers,letters=Object.fromEntries(Object.entries(stickers).map(([letter,s])=>[s.label,letter]));
  const faceNames={U:'Up',D:'Down',F:'Front',B:'Back',R:'Right',L:'Left'};
  const opposite=direction=>direction==='clockwise'?'counterclockwise':direction==='counterclockwise'?'clockwise':'solved';
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // Right-hand positive rotation about the OUTWARD body diagonal is
  // counterclockwise when looking inward directly at the corner.
  function directionAt(home,normal){
    if(C.same(home.n,normal))return 'solved';
    const turn=cross(home.n,normal).reduce((sum,x,i)=>sum+x*home.p[i],0);
    return turn<0?'clockwise':'counterclockwise';
  }
  function option(letter,side){
    const h=stickers[letter],s=stickers[side],direction=directionAt(h,s.n),homeFace=h.label[0];
    return{sideLetter:side,address:s.label,face:s.label[0],faceName:faceNames[s.label[0]],direction,solveDirection:opposite(direction),label:homeFace+' sticker on '+faceNames[s.label[0]]+' · '+side+' / '+s.label};
  }
  const corners=Object.entries(stickers).filter(([letter,s])=>letter!=='C'&&/^[UD]/.test(s.label)).map(([letter,s])=>{
    const sideLetters=Object.entries(stickers).filter(([l,t])=>l!==letter&&t.piece===s.piece).map(([l])=>l);
    return{letter,address:s.label,piece:s.piece,homeFace:s.label[0],homeColor:s.label[0]==='U'?'white':'yellow',sideLetters,options:sideLetters.map(side=>option(letter,side))};
  });
  function describe(state,letter){
    const h=stickers[letter];if(!h||!(/^[UD]/.test(h.label)))throw Error('Choose a corner by its U or D sticker letter.');
    const marker=state.find(s=>s.id===h.label);if(!marker||!C.same(marker.p,h.p))throw Error('This helper is for corners already in their own locations.');
    const sideAddress=C.address(marker.p,marker.n),direction=directionAt(h,marker.n),homeFace=h.label[0];
    return{letter,address:h.label,piece:h.piece,homeFace,homeColor:homeFace==='U'?'white':'yellow',sideLetter:letters[sideAddress],sideAddress,face:sideAddress[0],faceName:faceNames[sideAddress[0]],direction,solveDirection:opposite(direction)};
  }
  function create({corner='A',side}={}){
    const target=corners.find(c=>c.letter===corner);if(!target)throw Error('Choose one of the seven non-buffer corners.');
    if(side===undefined)side=target.sideLetters[0];if(!target.sideLetters.includes(side))throw Error('Choose one of this corner’s two side stickers.');
    // The correction sends the location holding the U/D sticker back to its
    // U/D home. Pair order describes the SOLUTION, not the starting twist.
    const pair=side+corner,helperLetter=target.piece==='BLU'?'B':'A';
    const blocks=F.recipe('twist',pair).map((block,index)=>({...block,moves:block.moves.slice(),pair:index===0?side+helperLetter:helperLetter+corner}));
    const solution=blocks.flatMap(block=>block.moves),scramble=C.inverse(solution),startState=C.run(scramble);
    const targets=[describe(startState,corner),describe(startState,'C')];
    return{id:corner+'-'+side,pair,solution,scramble,startState,blocks,targets,bufferBefore:targets[1],helperLetter,helperLetters:[helperLetter],helperAddress:stickers[helperLetter].label,viewpoint:'Look straight inward at that corner along its body diagonal; do not judge the direction from the Up face.'};
  }
  global.CornerTwists={corners,create,describe,directionAt,opposite};
})(window);
