/* The learning path connects short explanations to the full offline reference. */
window.CUBE_COURSE = [
  {
    id:'stickers', group:'Find your way', title:'A sticker, a piece, a place', time:'5 minutes',
    idea:'A corner has three stickers. An address names one sticker location; the first letter tells you which face that sticker is on.',
    paragraphs:[
      'FDR means the Front-facing sticker of the corner where Front, Down and Right meet. RDF and DFR describe the other two stickers on that same corner. They are different targets even though they share one piece.',
      'Speffz gives the 24 corner sticker locations the letters A–X. With our C/UFR buffer, C is the Up-facing sticker of the front-right-top corner. J/FUR and M/RUF are the other two buffer stickers.',
      'Keep your cube orientation fixed while tracing and executing. Orbiting the picture only changes your viewing angle; it does not perform a cube rotation or rename its faces. UDB is not a corner address: Up and Down cannot meet at one corner.'
    ],
    drill:'In the 3D explorer below, choose K. Find FDR, then show all three stickers of that corner. Explain why K, P and V are three different targets.',
    links:[['Explore all 24 addresses','guides/3style-corner-guide.html#address-explorer'],['Play Sticker explorer','challenge.html?mode=hunt']],
    question:'In FDR, what does the first F tell you?', answers:['The sticker faces Front','Turn the Front face','The entire corner is called F'], correct:0,
    explanation:'The first letter selects the sticker face. D and R identify the other faces meeting at that corner. A spaced move sequence F D R would be three turns.'
  },
  {
    id:'notation', group:'Find your way', title:'Read turns and undo a block', time:'5 minutes',
    idea:'Face letters name moves only when used as move notation. Turn direction is read while looking directly at the face being turned.',
    paragraphs:[
      'R is a clockwise quarter-turn of the Right face, R′ is its counterclockwise quarter-turn, and R2 is a half-turn. U, D, F, B and L work the same way. “Clockwise” always uses that face’s own viewpoint, including the back and bottom.',
      'M turns the middle slice between L and R in the same direction as L. M′ reverses it; M2 is a half-turn. M2 is the central operation in your edge method. The notation lesson in the full reference shows slice and whole-cube moves separately.',
      'Undoing a block means reversing its order AND inverting each move. Undo R′ D′ R by doing R′ D R. Half-turns are their own inverses. In [A,B], A and B are names for move blocks, not Speffz targets.'
    ],
    drill:'Choose U in the explorer, watch one turn, then choose U′. The tracked sticker must return exactly. Try the same with F2 twice.',
    links:[['Visual notation primer','guides/3style-corner-guide.html#notation'],['Watch an M2 shot','guides/m2-edge-guide.html#mechanism']],
    question:'What undoes the block R′ D′ R?', answers:['R D R′','R′ D R','R D′ R′'], correct:1,
    explanation:'Reverse the list R, D′, R′, then invert each move: R′ D R. Inverting without reversing the order generally gives the wrong result.'
  },
  {
    id:'trace', group:'Plan the solve', title:'Trace from the buffer', time:'8 minutes',
    idea:'Read the sticker currently in the buffer, visit its home location, and repeat. Memo records destinations, not the moves you will turn.',
    paragraphs:[
      'For a simple corner practice case, imagine buffer C holds the sticker belonging at B, B holds P, and P holds C. Trace C → B → P → C and memo BP. Do not add the closing buffer C as another target.',
      'If the buffer cycle closes while other pieces remain unsolved, start a cycle break at an unsolved nonbuffer sticker. Record the opening target, follow that cycle, and record its closing target when required by the trace. Track pieces already handled so you do not enter them twice.',
      'A solved-looking buffer does not prove the cube is solved. Check every piece, including orientation. Corner twists and edge flips need their own treatment. The complete playbook explains how these fit into tracing.'
    ],
    drill:'Open BP, choose Make a practice case, then Trace from the buffer. Say the sticker found at each slot before pressing Next slot.',
    links:[['Scramble, trace and solve BP','commutator-examples.html'],['Full-solve playbook','guides/3style-corner-guide.html#solve-playbook']],
    question:'C holds B, B holds P, and P holds C. What is this corner memo?', answers:['CBPC','BPC','BP'], correct:2,
    explanation:'BP gives the two target slots. C is the buffer that starts and closes this cycle, so it is not another memo target.'
  },
  {
    id:'m2-setups', group:'Make M2 dependable', title:'Set up, M2, undo', time:'10 minutes',
    idea:'For an ordinary M2 target, a setup brings the target to the shooting position, M2 does the exchange, and the exact inverse setup returns the rest.',
    paragraphs:[
      'Our M2 edge buffer is DF, the Down sticker of the Down–Front edge (Speffz U). The ordinary shooting position is UB (Speffz A). These are edge letters: corner C/UFR is a different buffer and a different sticker set.',
      'Learn families of setups by watching the target travel. Do not learn an arbitrary target-to-UB move without checking its effect on the buffer and M-slice arrangement. The verified setup table gives compatible routes.',
      'A single M2 shot leaves an auxiliary offset; the method manages that across the next shot. This is why one shot on a solved cube changes more than just the two labels you are watching. Use the unfolded net to see all six faces.'
    ],
    drill:'Pick three ordinary targets in the M2 player. Predict the setup, pause before M2, and point to the target at UB. Finish and name the inverse setup.',
    links:[['All M2 setups and 3D player','guides/m2-edge-guide.html#mechanism'],['Setup families','guides/m2-edge-guide.html#setups'],['Q alternatives','guides/m2-edge-guide.html#q-target']],
    question:'How do you undo an ordinary target setup?', answers:['Repeat the setup','Reverse the order and invert every move','Perform an extra M2'], correct:1,
    explanation:'Undo the entire setup exactly. Only some special setups happen to be self-inverse; repeating an arbitrary setup is not the general rule.'
  },
  {
    id:'m2-exceptions', group:'Make M2 dependable', title:'C/W and I/S: separate memo from execution', time:'10 minutes',
    idea:'Keep the memo you traced. At execution time, the shot position tells you which special algorithm to use.',
    paragraphs:[
      'Count every target shot continuously from 1. On odd shots, C, W, I and S use their own base algorithm. On even shots, exchange C ↔ W and I ↔ S for the algorithm lookup. Ordinary targets keep their usual algorithms.',
      'For memo CI beginning on shot 1, execute the C algorithm then the S algorithm. The second memo letter is still I; S is the algorithm chosen for that even shot. Swapping the written memo itself makes tracing much harder to audit.',
      'Cycle breaks do not reset the shot count. Q is a separate target with equivalent setup and M/U rhythm options; it is not one of the four letters in this lookup swap. Learn one Q execution well before comparing alternatives.'
    ],
    drill:'Use the exception switchboard: choose a memo letter and odd/even position, predict the executed algorithm, then watch it in chunks.',
    links:[['Animated exception guide and switchboard','guides/m2-edge-guide.html#exceptions'],['Q target: two routes','guides/m2-edge-guide.html#q-target']],
    question:'Memo target I arrives on an even-numbered M2 shot. Which base algorithm do you execute?', answers:['I','C','S'], correct:2,
    explanation:'The even-shot lookup swaps I and S. Keep I in your memo and count the shot normally; only the algorithm lookup changes.'
  },
  {
    id:'memo', group:'Make recall easy', title:'Corner pictures, edge sounds', time:'10 minutes',
    idea:'Build one vocabulary you can recall in both directions, then keep the corner story and edge sound sequence distinct.',
    paragraphs:[
      'For corners, choose a vivid image for each pair, then connect images in a short scene or put them at familiar locations. Barbecue for BQ is useful if seeing the image reliably brings BQ back to you. Your personal choices are the point.',
      'For edges, practise the sound of each pair as a compact word or syllable. Rehearse a short sequence aloud, then mentally. Device speech is optional and may need an installed offline voice; you can always say the memo yourself.',
      'Both decks include all 576 A–X pairs, including repeated letters and A. That vocabulary is method-independent. The 3-Style algorithm atlas is a different set: a normal three-corner cycle needs two targets on distinct nonbuffer corners.',
      'Choose distinct corner images so reverse recall stays unambiguous. Rechoose at any time, or save a custom word and add its picture later. Use backup/export before moving to a different device or browser.'
    ],
    drill:'Choose five corner images and five edge sounds. Recall them pair → memo, then memo → pair. Try a short corner scene while keeping the edge sounds in a separate loop.',
    links:[['Choose or rechoose your memo','index.html#choose'],['Review your flashcards','index.html#study'],['Full memo guide and grids','guides/m2-edge-guide.html#memo']],
    question:'Why are 576 memo pairs available when not every pair is an ordinary corner 3-cycle?', answers:['Memo vocabulary and legal algorithm cases are different things','Every pair needs a new 3-Style algorithm','Repeated pairs must be deleted'], correct:0,
    explanation:'The vocabulary can serve any method. A particular algorithm case also has cubie constraints: two stickers on the same physical corner are not two distinct target pieces.'
  },
  {
    id:'commutators', group:'Understand 3-Style', title:'Why four blocks leave three corners', time:'8 minutes',
    idea:'A commutator uses two overlapping move blocks. You undo both, but the overlap now contains different pieces.',
    paragraphs:[
      '[A,B] expands to A B A′ B′. The prime on a block means its exact inverse, including reversed move order. If the blocks acted independently, everything would cancel. Their carefully chosen overlap produces the useful cycle.',
      'A beginner insertion/interchange commutator combines an insertion with a face turn. It restores the surrounding work while cycling three exact corner stickers. The example is only valid when the entire result has been checked.',
      'From a solved start, a valid commutator leaves three corners cycled: that is a demonstration of its effect, not a solved ending. Run it on the matching inverse scramble and it solves those corners. Ordinary 3-Style solves two memo targets with the buffer in one cycle.'
    ],
    drill:'Play BP’s complete commutator and watch the four labeled blocks. Then create its inverse scramble and solve it using the same algorithm.',
    links:[['See why it works','guides/3style-corner-guide.html#mechanism'],['Five guided constructions','commutator-examples.html']],
    question:'What is the expansion of [A,B]?', answers:['A B B′ A′','A B A′ B′','A A′ B B′'], correct:1,
    explanation:'A B A′ B′ preserves the overlap effect. A B B′ A′ instead cancels B immediately and then A, returning to the starting state.'
  },
  {
    id:'insertion', group:'Discover the moves', title:'Open, load, close', time:'12 minutes',
    idea:'Find two stickers connected by one face turn, then insert the outside sticker into their shared slot without leaving the rest of that layer disturbed.',
    paragraphs:[
      'In BP, C and B lie in the U layer while P is below it. U connects B to the shared slot C. For one useful insertion, R′ opens C down to K; it also moves the outside P sticker to O. You must track both movements.',
      'D′ then brings the outside sticker from O to entrance K, and R closes the slot, bringing it into C. Thus insertion A is R′ D′ R, while interchange B is U. The intended cycle is C → B → P → C.',
      'There are two insertion tests: the outside sticker reaches the correct shared sticker slot, AND every other piece in the working layer returns exactly. Matching the corner position with the sticker facing the wrong way is not enough.'
    ],
    drill:'Work through BP without immediately revealing the solution. Predict Open, Load and Close separately. Explain where the outside sticker is after each move.',
    links:[['Discover BP step by step','commutator-examples.html'],['Build and test your own blocks','guides/desktop/3style-corner-guide.html#build-your-commutator']],
    question:'An insertion puts the outside sticker in the shared slot but leaves another U-layer edge displaced. Is it a valid insertion for this construction?', answers:['Yes, the target is enough','Yes, because edges are solved separately','No, the rest of the working layer must return'], correct:2,
    explanation:'The insertion/interchange construction depends on restoring the other working-layer pieces. The final full commutator must also restore every unwanted corner and edge.'
  },
  {
    id:'direction', group:'Discover the moves', title:'Choose the loading turn and block order', time:'12 minutes',
    idea:'Judge a candidate by where the stickers actually go. A familiar-looking move sequence may make the wrong cycle.',
    paragraphs:[
      'DG looks close to BP but the outside sticker starts somewhere different. R′ D R is the useful insertion here. Reusing BP’s D′ load can restore the rest of U while loading the wrong sticker. That is why layer restoration alone does not prove success.',
      'Now choose the block order. If the insertion sends the outside sticker to its required next destination in the desired cycle, insertion-first is the useful order. Otherwise test interchange-first. [B,A] is the inverse of [A,B].',
      'AH demonstrates interchange-first. Learn to predict the cycle rather than relying on the visual shape alone. Your final check is the exact mapping buffer → first target → second target → buffer, with everything else restored.'
    ],
    drill:'Compare DG and AH in the walkthrough selector. Try a wrong loading turn or reverse the block order, then name the resulting destination before reading the feedback.',
    links:[['DG and AH visual walkthroughs','commutator-examples.html'],['Play Insertion detective','challenge.html?mode=load'],['Play Choose the direction','challenge.html?mode=order']],
    question:'What happens if you exchange A and B in a valid [A,B] commutator?', answers:['It makes the inverse cycle','It does nothing','It always twists all corners'], correct:0,
    explanation:'[B,A] = B A B′ A′ is the inverse of A B A′ B′. Other pieces can still return perfectly even though your target order is reversed.'
  },
  {
    id:'setups', group:'Extend your patterns', title:'Setups and commutator families', time:'15 minutes',
    idea:'When a case is awkward, move it into geometry you understand, use a verified core, then undo the setup.',
    paragraphs:[
      'A setup S around a core K is S K S′. In [S: [A,B]], the colon means conjugation: set up, do the commutator, undo the setup. A comma inside brackets means the four-block commutator instead.',
      'PH works on the D layer and places the buffer outside the interchange layer. AX uses setup B R before its core. Track all three target stickers through the setup; the buffer sticker can move too. Undo the setup only after finishing the core.',
      'Learn families by mechanism: direct insertion/interchange, cases made direct by a setup, and variants such as A-perm-style, cyclic-shift or other optimized forms. Names vary between solvers. The visual atlas groups its actual constructions; not every short algorithm exposes a simple three-move insertion.',
      'With C/UFR fixed as buffer, 21 nonbuffer stickers can be first targets and 18 stickers on other nonbuffer corners can be second targets: 378 ordinary oriented cases. Same-corner twists and odd final targets sit outside that count.'
    ],
    drill:'In AX, stop after the setup and locate all three original sticker markers. Only then build the core. Compare the complete result after undoing S.',
    links:[['PH and AX walkthroughs','commutator-examples.html'],['Explore 378 ordinary cases','guides/3style-visual-atlas.html'],['Family explanations','guides/3style-corner-guide.html#families']],
    question:'Where does undoing setup S go in S [A,B] S′?', answers:['Immediately after A','After the complete commutator','Before B'], correct:1,
    explanation:'The setup establishes the coordinates used by the whole core. Finish A B A′ B′ before undoing S in reverse order.'
  },
  {
    id:'special-cases', group:'Finish real solves', title:'Flips, twists and parity', time:'12 minutes',
    idea:'An ordinary three-piece cycle is not a complete solution for every possible leftover state. Diagnose the kind of leftover before choosing an algorithm.',
    paragraphs:[
      'An edge can be in its correct location but flipped; a corner can be in its correct location but twisted. Trace exact stickers, not just whether a piece occupies the right slot. In a legal cube, edge flips and corner twists obey global constraints; an isolated apparent leftover usually means another orientation error or tracing issue remains.',
      'M2’s even-shot special-target lookup is separate from end-of-solve parity. For standard edges-first M2 with Old Pochmann corners, the guide gives D′ L2 D M2 D′ L2 D when the total edge target count is odd. That recipe depends on the OP edge swap.',
      'When switching to 3-Style corners, an odd final corner target needs a compatible corner/edge parity plan. Do not apply the OP recipe unchanged and expect ordinary corner commutators to repair its edge swap. The full guide supplies one explicit DF-M2 + C/UFR plan: after the M2 correction and paired corner work, its Y-perm-based final-target recipe also repairs the waiting UB/UL edge swap.',
      'Two target stickers on one physical corner describe orientation work, not two separate target corners. For example, orientation pair AE can use helper B: execute ordinary AB, then BE. The helper returns and the two relevant corners twist in opposite directions. Explore this and the final-target cases in the finish lab.'
    ],
    drill:'Before executing any leftover algorithm, say whether you see a permutation cycle, orientation case, or parity state. Identify which method and buffer the algorithm expects.',
    links:[['Recognize and solve a corner twist','guides/3style-corner-guide.html#corner-twist-helper'],['M2 count, cycle breaks and OP parity','guides/m2-edge-guide.html#finish'],['Corner orientation and parity cases','guides/3style-corner-guide.html#orientation-cases']],
    question:'Can the standard M2/OP parity recipe automatically be reused unchanged after switching to pure 3-Style corners?', answers:['Yes, all corner methods leave the same edge swap','Only because the memo is odd','No, the edge swap and corner parity plan must match'], correct:2,
    explanation:'The familiar recipe is designed around OP’s side effect. A corner three-cycle preserves edge permutation, so it cannot automatically fix a remaining edge swap.'
  },
  {
    id:'full-solve', group:'Build fluency', title:'Put it together, then practise the weak link', time:'15 minutes',
    idea:'Separate understanding, recognition, execution and recall. Improve the part that failed instead of repeating an unexplained full solve.',
    paragraphs:[
      'First learn the construction with the cube visible. Next recognise the pair and explain its shared slot, insertion and order. Then execute smoothly without reading the moves. Finally practise from memo. Speed comes after reliable recall and correct turning.',
      'For your edges-first routine, one useful order is: memo corner images, memo edge sounds, execute M2 edges and the required M2 correction, execute paired corner work, then use the matching final-target finish if needed. Keep the memo spaces distinct and use a fixed tracing order for cycle breaks.',
      'Start with isolated inverse scrambles, then combine cases and use the full worked scramble examples. When a solve fails, classify it: wrong trace, forgotten memo, wrong case/order, turning error, or unhandled orientation/parity.',
      'Use the daily five-question quest as a warm-up, not as proof you can blindsolve. A useful session is a few minutes of address recall, one discovered commutator, memo review and one slow sighted execution. All chapters stay unlocked; revisit any weak skill.'
    ],
    drill:'Complete one written-memo sighted solve and annotate any mistake. Repeat only the failed step correctly before attempting another full solve.',
    links:[['Worked scramble examples','guides/3style-corner-guide.html#worked-examples'],['Full-solve playbook','guides/3style-corner-guide.html#solve-playbook'],['Today’s five visual challenges','challenge.html'],['Review your memo','index.html#study']],
    question:'You can turn an algorithm smoothly but keep choosing its inverse cycle. What should you practise next?', answers:['Turn it faster','Recognise target order and trace the resulting cycle','Replace your whole memo vocabulary'], correct:1,
    explanation:'This is a recognition/direction problem. Follow the buffer and two targets, predict the order, then verify the exact three-cycle before increasing speed.'
  }
];
