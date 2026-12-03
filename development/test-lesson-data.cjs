'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={window:{}};vm.createContext(context);
for(const file of [path.join(require('node:path').resolve(__dirname,'..'),'guides/corner-lab-assets/cube-visual.js'),path.join(require('node:path').resolve(__dirname,'..'),'lesson-data.js')])vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
const C=context.window.CubeLab,D=context.window.CUBE_LESSONS;
const pos=(state,id)=>{const s=state.find(s=>s.id===id);return C.address(s.p,s.n);};
const sameState=(a,b)=>a.every(s=>{const t=b.find(x=>x.id===s.id);return C.same(s.p,t.p)&&C.same(s.n,t.n);});
const flat=l=>[...l.S,...(l.order==='AB'?[...l.A,...l.B,...C.inverse(l.A),...C.inverse(l.B)]:[...l.B,...l.A,...C.inverse(l.B),...C.inverse(l.A)]),...C.inverse(l.S)];
function outsideCornerUntouched(before,after,id){const target=before.find(s=>s.id===id);return before.filter(s=>C.same(s.p,target.p)).every(s=>{const t=after.find(t=>t.id===s.id);return C.same(t.p,s.p)&&C.same(t.n,s.n);});}
function otherLayerRestored(before,after,l){const layer=C.info(l.B[0]),shared=before.find(s=>pos(before,s.id)===l.shared);return before.filter(s=>s.p[layer.axis]===layer.layer&&!C.same(s.p,shared.p)).every(s=>{const t=after.find(t=>t.id===s.id);return C.same(s.p,t.p)&&C.same(s.n,t.n);});}
assert.equal(D.buffer,'UFR');assert.equal(D.letters.UFR,'C');assert.equal(Object.keys(D.letters).length,24);assert.deepEqual(Array.from(D.lessons,x=>x.pair),['BP','DG','AH','PH','AX']);
for(const l of D.lessons){
 const full=flat(l),base=C.run(l.S),opened=C.run([l.open.move],base),loaded=C.run([l.open.move,l.load.move],base),inserted=C.run(l.A,base),interchanged=C.run(l.B,base);
 assert.deepEqual(Array.from(full),Array.from(l.expanded),l.pair+' expansion');
 assert(C.verify(full,['UFR',...l.targets]).ok,l.pair+' exact target cycle with every other piece restored');
 assert.equal(C.moved(C.run(full)).length,9,l.pair+' exactly three corners change');
 assert(C.moved(C.run(full)).every(s=>s.p.every(v=>Math.abs(v)===1)),l.pair+' edges and centers are unchanged');
 assert(sameState(C.run(full,C.run(l.inverseScramble)),C.home),l.pair+' inverse case fully solves');
 assert(sameState(C.run(l.inverseScramble,C.run(full)),C.home),l.pair+' inverse works both directions');
 assert.equal(pos(base,l.sharedIdentity),l.shared,l.pair+' shared physical identity');
 assert.equal(pos(base,l.outsideIdentity),l.outside,l.pair+' outside physical identity');
 assert.equal(pos(interchanged,l.otherIdentity),l.shared,l.pair+' interchange target');
 assert(outsideCornerUntouched(base,interchanged,l.outsideIdentity),l.pair+' interchange preserves outside cubie');
 assert.equal(pos(opened,l.sharedIdentity),l.open.sharedTo,l.pair+' entrance after open');
 assert.equal(pos(opened,l.outsideIdentity),l.open.outsideTo,l.pair+' outside after open');
 assert.equal(pos(loaded,l.outsideIdentity),l.open.sharedTo,l.pair+' loading reaches entrance');
 assert.equal(l.load.to,l.open.sharedTo,l.pair+' stored load path');
 assert.equal(pos(inserted,l.outsideIdentity),l.shared,l.pair+' insertion reaches shared slot');
 assert(otherLayerRestored(base,inserted,l),l.pair+' all other working layer stickers restored');
 assert.equal(C.inverseMove(l.open.move),l.close.move,l.pair+' close is inverse open');
 const reversed={...l,order:l.order==='AB'?'BA':'AB'};
 assert(C.verify(flat(reversed),['UFR',l.targets[1],l.targets[0]]).ok,l.pair+' reversing block order reverses cycle');
 const initial=C.run(l.inverseScramble);let slot='UFR',memo='';for(const row of l.trace){const sticker=initial.find(s=>C.address(s.p,s.n)===slot);assert.equal(row.slot,slot);assert.equal(row.occupant,sticker.id);if(!row.closesCycle)memo+=D.letters[sticker.id];slot=sticker.id;}
 assert.equal(memo,l.pair,l.pair+' actual single-case memo');assert.equal(slot,'UFR');
 for(const [stage,quiz] of Object.entries(l.quiz)){assert(quiz.choices.includes(quiz.answer),l.pair+' '+stage+' correct answer is selectable');assert.equal(new Set(quiz.choices).size,quiz.choices.length);}
 for(const choice of l.quiz.interchange.choices){const e=C.run([choice],base);assert.equal(pos(e,l.otherIdentity)===l.shared&&outsideCornerUntouched(base,e,l.outsideIdentity),choice===l.quiz.interchange.answer,l.pair+' unique offered interchange answer');}
 for(const choice of l.quiz.open.choices)assert.equal(pos(C.run([choice],base),l.sharedIdentity)===l.open.sharedTo,choice===l.open.move,l.pair+' unique offered opening answer');
 for(const choice of l.quiz.load.choices)assert.equal(pos(C.run([choice],opened),l.outsideIdentity)===l.load.to,choice===l.load.move,l.pair+' unique offered loading answer');
 console.log('PASS',l.pair,'cycle, inverse solve, insertion/interchange, identity paths, reversal, memo trace and quiz choices');
}
const dg=D.lessons.find(l=>l.pair==='DG'),wrong=C.run(dg.wrongLoad.A);
assert.equal(pos(wrong,dg.outsideIdentity),dg.wrongLoad.outsideEnd);assert.notEqual(pos(wrong,dg.outsideIdentity),dg.shared);assert(otherLayerRestored(C.home,wrong,dg));
assert(!C.verify([...dg.wrongLoad.A,...dg.B,...C.inverse(dg.wrongLoad.A),...C.inverse(dg.B)],['UFR',...dg.targets]).ok);
console.log('PASS DG wrong-load example: restoration passes, target fails');
console.log('All five lesson cases and their diagnostic example verified.');
