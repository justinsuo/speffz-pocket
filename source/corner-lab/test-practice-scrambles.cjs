// Every alternative must start in the exact same pair case and solve all 54 stickers.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{}};vm.createContext(context);
for(const file of ['cases-data.js','alternatives-data.js','cube-visual.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),context,{filename:file});
const C=context.window.CubeLab,D=context.window.CORNER_CASES,A=context.window.CORNER_ALTERNATIVES;
const signature=state=>state.map(s=>s.id+':'+C.address(s.p,s.n)).join('|');
const home=signature(C.home);let count=0,pairs=0;
for(const buffer of ['UFR','UBL'])for(const [pair,routes]of Object.entries(A.buffers[buffer].cases)){
 assert(routes.length>=15&&routes.length<=30,`${buffer}/${pair}: all searched choices are available`);
 const first=D.stickers[pair[0]].label,second=D.stickers[pair[1]].label,tracked=[buffer,first,second];let reference;
 for(const route of routes){
  const scramble=C.inverse(route.expanded),frames=C.frames(route.expanded,true),start=frames[0];
  assert(C.verify(route.expanded,tracked).ok,`${buffer}/${pair}/${route.id}: clean cycle`);
  assert.equal(C.moved(start).length,9,`${buffer}/${pair}: exactly three misplaced corner pieces`);
  assert.equal(signature(C.run(scramble)),signature(start),'The displayed inverse creates the rendered starting state');
  const occupant=slot=>start.find(s=>C.address(s.p,s.n)===slot).id;
  assert.equal(occupant(buffer),first,'Read target one from the scrambled buffer');
  assert.equal(occupant(first),second,'Read target two from target one');
  assert.equal(occupant(second),buffer,'Tracing returns to the buffer');
  assert.equal(signature(frames.at(-1)),home,'Playing the selected algorithm restores every sticker');
  if(reference)assert.equal(signature(start),reference,'Alternative algorithms for a pair must depict the same scramble state');
  else reference=signature(start);
  count++;
 }
 pairs++;
}
assert.equal(pairs,756);assert(count>=pairs*15&&count<=pairs*30);
console.log(`PASS: ${count} alternative algorithms, ${pairs} ordered cases, both buffers: exact inverse state, memo trace, stable alternatives and all 54 stickers solved.`);
