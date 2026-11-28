(function(global){
  'use strict';
  const C=global.CubeLab,D=global.CORNER_CASES;if(!C||!D)return;
  const stickers=D.stickers,bank=D.buffers.UFR.cases;
  const letters=Object.keys(stickers).filter(l=>!D.buffers.UFR.excluded.includes(l));
  const Y=C.parse("F R U' R' U' R U R' F' R U R' U' R' F R F'");
  const ordinary=p=>bank[p]?.simplified;
  function choices(kind){return kind==='parity'?letters.slice():letters.flatMap(a=>letters.filter(b=>a!==b&&stickers[a].piece===stickers[b].piece).map(b=>a+b));}
  function recipe(kind,pair){
    if(!['twist','parity'].includes(kind)||!choices(kind).includes(pair))throw Error('Choose a valid UFR finish case.');
    if(kind==='twist'){const h=stickers[pair[0]].piece==='BLU'?'B':'A';return[{name:'Ordinary pair '+pair[0]+h,moves:ordinary(pair[0]+h)},{name:'Ordinary pair '+h+pair[1],moves:ordinary(h+pair[1])}];}
    const out=[{name:'Y-perm · swap C/A and UB/UL',moves:Y}];
    if(pair==='A')return out;
    if(['E','R'].includes(pair))out.push({name:'Ordinary pair AB · move the helper to B',moves:ordinary('AB')},{name:'Ordinary pair B'+pair,moves:ordinary('B'+pair)});
    else out.push({name:'Ordinary pair A'+pair,moves:ordinary('A'+pair)});
    return out;
  }
  global.CornerFinishes={choices,recipe,Y};
})(window);
