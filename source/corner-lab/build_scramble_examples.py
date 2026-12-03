"""Create small, verified corner-only practice scrambles and solve traces."""
import json
from generate_cases import (HERE, STICKERS, BY_LABEL, LETTER_TO_INDEX, INDEX_TO_LETTER,
    CORNERS, IDENTITY, algorithm, combine, inverse)
from verify_cases import cubie_execute, verify_record

ATLAS=json.loads((HERE/'atlas-data.json').read_text())
CORNER_POSITIONS={s['p']:s['label'] for s in STICKERS if all(s['p']) and s['face'] in 'UD'}
FAMILY_LABELS={family['id']:family['label'] for family in ATLAS['families']['UFR']}

def inverse_permutation(p):
    out=[None]*54
    for source,destination in enumerate(p):out[destination]=source
    return out

def memo_trace(p,buffer_letter='C'):
    occupants=inverse_permutation(p);slot=LETTER_TO_INDEX[buffer_letter];seen=set();out=[]
    if occupants[slot]==slot:return out
    while True:
        assert slot not in seen,'Unexpected cycle break needed'
        seen.add(slot);source=occupants[slot];letter=INDEX_TO_LETTER[source]
        out.append({'slot':STICKERS[slot]['label'],'slotLetter':INDEX_TO_LETTER[slot],
                    'sticker':STICKERS[source]['label'],'letter':letter,
                    'nextSlot':STICKERS[source]['label'],'closesCycle':letter==buffer_letter})
        if letter==buffer_letter:break
        slot=source
    return out

def snapshot(p,watched):
    occupants=inverse_permutation(p)
    unsolved=[]
    for position,name in CORNER_POSITIONS.items():
        if any(p[i]!=i for i in CORNERS if STICKERS[i]['p']==position):unsolved.append(name)
    edge_indices=[i for i,s in enumerate(STICKERS) if sum(bool(v) for v in s['p'])==2]
    return {'locations':{letter:STICKERS[p[LETTER_TO_INDEX[letter]]]['label'] for letter in watched},
            'bufferSticker':STICKERS[occupants[LETTER_TO_INDEX['C']]]['label'],
            'bufferLetter':INDEX_TO_LETTER[occupants[LETTER_TO_INDEX['C']]],
            'unsolvedCornerPieces':unsolved,'solvedCornerCount':8-len(unsolved),
            'edgesSolved':all(p[i]==i for i in edge_indices),'allSolved':p==IDENTITY}

def teaching_metadata(route):
    """Keep construction, move order, and target geometry as distinct ideas."""
    record=ATLAS['buffers']['UFR']['cases'][route['pair']]
    a,b=' '.join(route['A']),' '.join(route['B'])
    core='['+(a+', '+b if route['order']=='AB' else b+', '+a)+']'
    notation='['+' '.join(route['setup'])+': '+core+']' if route['setup'] else core
    return {'constructionKind':'setup' if route['setup'] else 'direct',
            'constructionLabel':'Setup + commutator' if route['setup'] else 'Direct commutator',
            'order':route['order'],'orderLabel':'Insertion first' if route['order']=='AB' else 'Interchange first',
            'notation':notation,'interchangeFace':route['interchangeFace'],
            'interchangeMove':route['B'][0],'interchangeDegrees':180 if route['B'][0].endswith('2') else 90,
            'targetFamily':{'id':record['family'],'label':FAMILY_LABELS[record['family']]},
            'bufferRoleAfterSetup':record['identityRoles'][0],
            'outsideSlot':record['roles']['outside'],'sharedSlot':record['roles']['shared'],
            'otherLayerSlot':record['roles']['other'],
            'hasCancellation':len(route['simplified'])<len(route['expanded']),
            'teachingMoveCount':len(route['expanded']),'simplifiedMoveCount':len(route['simplified'])}

def build_example(key,title,pairs):
    routes=[ATLAS['buffers']['UFR']['cases'][pair]['route'] for pair in pairs]
    for route in routes:assert verify_record(route,'C')
    watched=list('C'+''.join(pairs))
    assert len({STICKERS[LETTER_TO_INDEX[l]]['p'] for l in watched})==5
    solve_moves=[move for r in routes for move in r['expanded']]
    scramble=inverse(solve_moves);start=algorithm(scramble)
    trace=memo_trace(start);letters=''.join(s['letter'] for s in trace if not s['closesCycle'])
    assert letters==''.join(pairs),(pairs,letters)
    destinations,cp,co,ep,eo=cubie_execute(scramble)
    assert ep==list(range(12)) and eo==[0]*12
    assert all(start[BY_LABEL[src]]==BY_LABEL[dst] for src,dst in destinations.items())
    assert all(not(cp[i]==i and co[i]!=0) for i in range(8)),'Separate in-place twist exists'
    assert sum(cp[i]>cp[j] for i in range(8) for j in range(i+1,8))%2==0,'Odd corner permutation'
    initial=snapshot(start,watched)
    assert initial['edgesSolved'] and initial['solvedCornerCount']==3
    state=start;solutions=[];checkpoints=[{'step':0,'move':None,'pair':None,'phaseRole':'scramble','phaseComplete':True,'pairComplete':False,'remainingMemo':letters,**initial}]
    step=0
    for pair_index,route in enumerate(routes):
        before=snapshot(state,watched);occupants=inverse_permutation(state)
        slots=[LETTER_TO_INDEX[x] for x in 'C'+route['pair']]
        identities=[occupants[x] for x in slots]
        active=[STICKERS[x]['label'] for x in identities]
        assert [INDEX_TO_LETTER[x] for x in identities]==list(route['pair'])+[pairs[pair_index+1][0] if pair_index+1<len(pairs) else 'C']
        transfers=[]
        end=combine(state,algorithm(route['expanded']))
        active_pieces={STICKERS[x]['p'] for x in identities}
        assert all(end[x]==state[x] for x in range(54) if STICKERS[x]['p'] not in active_pieces), 'An unrelated piece changed across a complete pair'
        for i,source in enumerate(identities):
            target=slots[(i+1)%3]
            assert end[source]==target
            transfers.append({'identity':STICKERS[source]['label'],'letter':INDEX_TO_LETTER[source],
                              'from':STICKERS[slots[i]]['label'],'to':STICKERS[target]['label'],
                              'fromLetter':INDEX_TO_LETTER[slots[i]],'toLetter':INDEX_TO_LETTER[target],
                              'goesHome':source==target})
        first=step
        for phase_index,phase in enumerate(route['phases']):
            for move_index,move in enumerate(phase['moves']):
                state=combine(state,algorithm([move]));step+=1
                phase_complete=move_index==len(phase['moves'])-1
                pair_complete=phase_complete and phase_index==len(route['phases'])-1
                checkpoint={'step':step,'move':move,'pair':route['pair'],'pairIndex':pair_index,
                            'phaseRole':phase['role'],'phaseLabel':phase['label'],'phaseComplete':phase_complete,
                            'pairComplete':pair_complete,**snapshot(state,watched)}
                if pair_complete:
                    remain=memo_trace(state)
                    checkpoint['remainingMemo']=''.join(x['letter'] for x in remain if not x['closesCycle'])
                checkpoints.append(checkpoint)
        assert state==end
        after=snapshot(state,watched);remaining=memo_trace(state)
        remaining_letters=''.join(x['letter'] for x in remaining if not x['closesCycle'])
        assert remaining_letters==''.join(pairs[pair_index+1:])
        assert after['edgesSolved']
        assert after['solvedCornerCount']==(5 if pair_index==0 else 8)
        for target in route['pair']:
            position=STICKERS[LETTER_TO_INDEX[target]]['p']
            assert all(state[x]==x for x in CORNERS if STICKERS[x]['p']==position), 'A target corner is not fully solved'
        assert after['bufferLetter']==(remaining_letters[0] if remaining_letters else 'C')
        independent,cp,co,ep,eo=cubie_execute(scramble+solve_moves[:step])
        assert ep==list(range(12)) and eo==[0]*12
        assert all(state[BY_LABEL[src]]==BY_LABEL[dst] for src,dst in independent.items())
        assert all(not(cp[i]==i and co[i]!=0) for i in range(8)), 'A separate twist case remains'
        solutions.append({**route,'startStep':first,'endStep':step,'before':before,'after':after,
                          'activeStickerIdentities':active,'activeStickerLetters':[INDEX_TO_LETTER[x] for x in identities],
                          'slots':[STICKERS[x]['label'] for x in slots],'transfers':transfers,
                          'remainingMemo':remaining_letters,'remainingTrace':remaining,
                          'teaching':teaching_metadata(route)})
    assert state==IDENTITY
    # The two even3-cycles make an even5-cycle; no corner-only parity correction.
    assert len(letters)==4 and len(solutions)==2
    return {'id':key,'title':title,'buffer':'UFR','bufferLetter':'C',
            'hold':'White on Up, green on Front. Keep this hold throughout; do not rotate the cube.',
            'orientation':{'U':'white','F':'green','R':'red','B':'blue','L':'orange','D':'yellow'},
            'kind':'Constructed corner-only practice scramble; apply from a solved cube.',
            'scramble':scramble,'scrambleText':' '.join(scramble),'memo':pairs,'memoLetters':letters,
            'trace':trace,'stickertrace':trace,'watchedStickerLetters':watched,
            'watchedStickers':[STICKERS[LETTER_TO_INDEX[x]]['label'] for x in watched],
            'solutions':solutions,'solveMoves':solve_moves,'checkpoints':checkpoints,'initial':initial,
            'verified':{'exactMemo':True,'singleCycle':True,'cycleBreaks':0,'separateTwistCases':0,
                        'parityCorrectionRequired':False,'edgesSolvedAfterScrambleAndEachPair':True,
                        'bothTargetCornersFullySolvedAfterEachPair':True,
                        'unrelatedPiecesPreservedAcrossEachPair':True,
                        'all54StickersSolvedAtEnd':True,'independentCubieModel':True},
            'teachingNotes':['Memo reads the home identity of the sticker currently occupying each traced slot.',
                             'Each algorithm moves the occupants of the buffer and its two target slots. These are not necessarily the stickers whose homes have those slot names.',
                             'The first pair solves two target corners and brings the next target into the buffer; the second pair solves the remaining cycle.',
                             'Edges may move temporarily during an algorithm, but return after each complete pair.',
                             'No separate twist case is required; moved corners can still have different orientations during the scramble and solution.']}

def main():
    examples=[build_example('first-two-pairs','First solve · two direct commutators',['BP','DG']),
              build_example('add-a-setup','Next solve · add a setup',['BP','AX']),
              build_example('interchange-first','Interchange first · a U2 half-turn',['AH','DG']),
              build_example('down-layer-interchange','Work on the Down layer · a D2 interchange',['PH','BG'])]
    data={'version':1,'examples':examples}
    text=json.dumps(data,ensure_ascii=False,separators=(',',':'))
    (HERE/'scramble-example-data.json').write_text(text+'\n')
    (HERE/'scramble-example-data.js').write_text('window.CORNER_SCRAMBLE_EXAMPLES='+text+';\n')
    report={'examples':len(examples),'checks':'Geometric54-sticker model and independent cubie tables',
            'results':[{'id':e['id'],'memo':e['memo'],'solveMoves':len(e['solveMoves']),
                        'solvedCornerCounts':[e['initial']['solvedCornerCount']]+[s['after']['solvedCornerCount'] for s in e['solutions']],
                        'activeStickerLetters':[s['activeStickerLetters'] for s in e['solutions']],
                        **e['verified']} for e in examples]}
    (HERE/'scramble-example-verification.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps([{'id':e['id'],'scramble':e['scrambleText'],'memo':e['memo'],'moves':len(e['solveMoves']),
                       'activeStickers':[s['activeStickerLetters'] for s in e['solutions']],
                       'solvedCornerCounts':[e['initial']['solvedCornerCount']]+[s['after']['solvedCornerCount'] for s in e['solutions']]} for e in examples],indent=2))

if __name__=='__main__':main()
