'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const window={};for(const name of ['cube-visual','cases-data','finish-rules','twist-rules'])vm.runInNewContext(fs.readFileSync(path.join(require('node:path').resolve(__dirname,'..'),'guides/corner-lab-assets',name+'.js'),'utf8'),{window});
const C=window.CubeLab,D=window.CORNER_CASES,T=window.CornerTwists;
const equal=(a,b,message)=>assert(a.every((s,i)=>s.id===b[i].id&&C.same(s.p,b[i].p)&&C.same(s.n,b[i].n)),message);
// Independent physical oracle: rotate all three normals of a corner by 120°
// around its outward body diagonal, leaving the corner's position fixed.
function physicalTwist(state,letter,sign){
  const p=D.stickers[letter].p,k=p.map(n=>n/Math.sqrt(3)),angle=sign*2*Math.PI/3,c=Math.cos(angle),s=Math.sin(angle);
  return state.map(st=>{
    if(!C.same(st.home,p))return st;
    const v=st.n,dot=k.reduce((sum,x,i)=>sum+x*v[i],0),cross=[k[1]*v[2]-k[2]*v[1],k[2]*v[0]-k[0]*v[2],k[0]*v[1]-k[1]*v[0]];
    return{...st,n:v.map((x,i)=>Math.round(x*c+cross[i]*s+k[i]*dot*(1-c)))};
  });
}
assert.equal(T.corners.length,7);
assert.deepEqual(Array.from(T.corners,c=>c.letter),['A','B','D','U','V','W','X']);
let cases=0;const recipes={};
for(const corner of T.corners){
  assert.equal(corner.options.length,2);
  for(const o of corner.options){
    const r=T.create({corner:corner.letter,side:o.sideLetter}),sign=o.direction==='clockwise'?-1:1;
    assert.equal(r.pair,o.sideLetter+corner.letter);
    assert.equal(r.targets[0].sideLetter,o.sideLetter);
    assert.equal(r.targets[0].direction,o.direction);
    assert.equal(r.targets[1].direction,o.solveDirection);
    assert.equal(r.blocks.length,2);
    assert.equal(r.blocks[0].pair,o.sideLetter+r.helperLetter);
    assert.equal(r.blocks[1].pair,r.helperLetter+corner.letter);
    assert.notEqual(D.stickers[r.helperLetter].piece,corner.piece);
    let physical=physicalTwist(C.home,corner.letter,sign);physical=physicalTwist(physical,'C',-sign);
    equal(r.startState,physical,'Independent orientation mismatch for '+r.id);
    equal(C.run(r.solution,physical),C.home,'Full solution failed '+r.id);
    assert.equal(C.moved(physical).length,6);
    assert(physical.every(st=>C.same(st.p,st.home)),'A twist must not permute cubies');
    assert(physical.filter(st=>st.home.filter(Boolean).length<3).every(st=>C.same(st.n,st.normal)),'Only corners may change');
    recipes[corner.letter+':'+sign]=r;cases++;
  }
}
assert.equal(cases,14);
// Explicit examples anchor CW to an external corner view, not to U-face viewing.
assert.equal(T.create({corner:'A',side:'E'}).targets[0].direction,'clockwise');
assert.equal(T.create({corner:'V',side:'P'}).targets[0].direction,'counterclockwise');
assert.throws(()=>T.create({corner:'C',side:'J'}));assert.throws(()=>T.create({corner:'A',side:'A'}));assert.throws(()=>T.create({corner:'A',side:'K'}));
console.log('PASS 14 twist cases: exact independent corner orientations, pair ordering, helper restoration and all 54 stickers.');

// All 3^7 possible non-buffer orientations have exactly one compatible buffer
// orientation. This verifies that repeating the helper solves every legal
// corner-twist-only state, including two non-buffer twists and three alike.
const letters=T.corners.map(c=>c.letter);let solvedConfigurations=0;
for(let code=0;code<3**letters.length;code++){
  let value=code,state=C.home,sum=0;const moves=[];
  for(const letter of letters){const digit=value%3;value=Math.floor(value/3);const sign=digit===2?-1:digit;if(sign){state=physicalTwist(state,letter,sign);sum+=sign;moves.push(...recipes[letter+':'+sign].solution);}}
  const residue=((-sum%3)+3)%3,bufferSign=residue===2?-1:residue;if(bufferSign)state=physicalTwist(state,'C',bufferSign);
  equal(C.run(moves,state),C.home,'Sequential correction failed legal orientation '+code);solvedConfigurations++;
}
assert.equal(solvedConfigurations,2187);
console.log('PASS all 2,187 legal corner-orientation configurations solved by repeated target-plus-buffer corrections.');
