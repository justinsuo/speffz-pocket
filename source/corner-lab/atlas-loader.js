(function(){
  'use strict';
  const compact=window.CORNER_ATLAS_COMPACT,C=window.CubeLab;
  if(!compact||!C)return;
  const out={version:compact.version,method:compact.method,families:compact.families,buffers:{}};
  for(const[b,data]of Object.entries(compact.buffers)){
    const cases={};
    for(const[pair,c]of Object.entries(data.cases)){
      const blocks=[{role:'insertion',moves:c.A},{role:'interchange',moves:c.B},{role:'undo-insertion',moves:C.inverse(c.A)},{role:'undo-interchange',moves:C.inverse(c.B)}];
      const phases=c.order==='AB'?blocks:[blocks[1],blocks[0],blocks[3],blocks[2]];
      if(c.setup.length){phases.unshift({role:'setup',moves:c.setup});phases.push({role:'undo-setup',moves:C.inverse(c.setup)});}
      cases[pair]={...c,route:{pair,buffer:b,bufferLetter:data.letter,targets:[...pair].map(l=>compact.stickers[l].label),setup:c.setup,A:c.A,B:c.B,order:c.order,phases,expanded:phases.flatMap(p=>p.moves),setupTargets:c.setupMap.map(x=>x.to),interchangeFace:c.B[0][0],insertionFrom:c.roles.outside,insertionTo:c.roles.shared,interchangeFrom:c.roles.other,interchangeTo:c.roles.shared}};
    }
    out.buffers[b]={letter:data.letter,excluded:data.excluded,familyNote:data.familyNote,cases};
  }
  window.CORNER_ATLAS=out;window.CORNER_CASES={alphabet:compact.alphabet,stickers:compact.stickers};
})();
