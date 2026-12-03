const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const root = __dirname;
const context = vm.createContext({window:{}});
vm.runInContext(fs.readFileSync(path.join(root,'cube-visual.js'),'utf8'),context);
const C = context.window.CubeLab;
const data = JSON.parse(fs.readFileSync(path.join(root,'cases.json'),'utf8'));
const examples = JSON.parse(fs.readFileSync(path.join(root,'examples.json'),'utf8'));
let cases = 0, examplesChecked = 0;
const tracking = record => record.tracked || [record.buffer,...record.targets];
function check(record){
  const tracked=tracking(record), result=C.verify(record.expanded,tracked);
  assert(result.ok,`${record.buffer} ${record.pair}: ${JSON.stringify(result)}`);
  assert.equal(result.movedStickers,9);
  assert.equal(result.extraPieces,0);
  assert.equal(C.moved(C.run(record.expanded,C.run(C.inverse(record.expanded)))).length,0);
  const source=C.run(record.expanded), simple=C.run(record.simplified);
  for(let i=0;i<source.length;i++){
    assert(C.same(source[i].p,simple[i].p));
    assert(C.same(source[i].n,simple[i].n));
  }
}
for(const [buffer,entry] of Object.entries(data.buffers)){
  assert.equal(Object.keys(entry.cases).length,378);
  for(const record of Object.values(entry.cases)){
    check(record);cases++;
    assert.deepEqual(Array.from(C.inverse(record.expanded)),entry.cases[record.reversePair].expanded);
  }
}
for(const record of [...examples.tutorial,...examples.families]){
  check(record);examplesChecked++;
  if(record.derivedAlternative){check(record.derivedAlternative);examplesChecked++;}
}
const bp=data.buffers.UFR.cases.BP,tracked=tracking(bp);
assert.equal(C.verify([],tracked).ok,false,'Identity is not the requested cycle');
assert.equal(C.verify(data.buffers.UFR.cases.PB.expanded,tracked).ok,false,'Wrong direction must fail');
assert.equal(C.verify(['R','U',"R'","U'"],tracked).ok,false,'A general commutator need not be a pure corner cycle');
const wrongOrientation=data.buffers.UFR.cases.NV;
assert.equal(C.verify(wrongOrientation.expanded,tracked).ok,false,'Correct three corner pieces with wrong sticker orientations must fail');
const ua=['R',"U'",'R','U','R','U','R',"U'","R'","U'",'R2'];
const extras=C.verify([...bp.expanded,...ua],tracked);
assert(extras.mapping.every(x=>x.correct),'The negative test preserves all three requested sticker destinations');
assert(extras.extraPieces>0,'The negative test leaves extra edge movement');
assert.equal(extras.ok,false,'Correct targets with unrestored edges must fail');
assert.deepEqual(Array.from(C.parse(' R′  D’ R ')),["R'","D'",'R']);
for(const bad of ['R3','x','r','R2\'','[R,U]','R; U','constructor'])assert.throws(()=>C.parse(bad));
const report={ordinaryCases:cases,sourceExamplesAndDerivedAlternatives:examplesChecked,
  exactStickerCycles:'pass',inverseScrambles:'pass',simplifiedAlgorithms:'pass',
  negativeIdentity:'pass',negativeWrongDirection:'pass',negativeWrongOrientation:'pass',negativeExtraEdges:'pass',parser:'pass'};
fs.writeFileSync(path.join(root,'javascript-verification.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
