"""Attach verified sticker cycles and honest phase boundaries to source examples."""
import json
from generate_cases import HERE, BY_LABEL, STICKERS, INDEX_TO_LETTER, MOVE_DEFS, algorithm, expanded, simplify, make_record, is_corner_cycle, enumerate_cases
from verify_cases import verify_record

def canonical(sticker):
    return next(label for label in BY_LABEL if label[0]==sticker[0] and set(label)==set(sticker))

def candidate(setup,A,B,order='AB'):
    return {'setup':setup,'A':A,'B':B,'order':order}

DECOMPOSITIONS={
 'Direct Insert':candidate([],['F',"R'","F'"],['L'],'BA'),
 'Drop and Catch':candidate([],['B',"D'","B'"],["U'"],'BA'),
 'Toss Up':candidate([],['F','U2',"F'"],["D'"],'BA'),
 'A9':candidate(["R'"],["R'",'B2','R'],['F']),
 'Orthogonals':candidate(['U'],["F'",'L2','F'],['R']),
 'Columns':candidate(['R','U'],['U',"R'","U'"],['L2']),
 'Per Special':candidate([],['U','F2',"U'",'F2',"U'"],['R2']),
}

def explain_phases(rec):
    """Descriptions are derived from verified sticker addresses, not family lore."""
    face=rec['interchangeFace']; show=lambda seq:' '.join(seq).replace("'",'′')
    words={
      'setup':f"SETUP: {show(rec['setup'])}. Move the three working addresses into {', '.join(rec['setupTargets'])}. This changes the frame; it is not the insertion. Undo this setup after the four core blocks.",
      'insertion':f"INSERTION A: {show(rec['A'])}. The path carries the sticker at {rec['insertionFrom']} into {rec['insertionTo']}. Only that corner position changes in the {face} working layer; other pieces outside the layer may move temporarily.",
      'interchange':f"INTERCHANGE B: {show(rec['B'])}. Turn the whole {face} layer, bringing {rec['interchangeFrom']} into {rec['interchangeTo']}. The insertion path now meets a different occupant.",
      'undo-insertion':"UNDO INSERTION: reverse A, including its turn order. The layer turn has changed which corner enters this path, so a different corner travels back. Keep watching the numbered physical stickers.",
      'undo-interchange':f"UNDO INTERCHANGE: turn {face} back. "+("The reverse insertion still has to run." if rec['order']=='BA' else "The four-block core is complete; undo the setup next." if rec['setup'] else "The core is complete. In solve mode all pieces are now home."),
      'undo-setup':"UNDO SETUP: reverse S in reverse order. This returns to the original cube frame and finishes the solve; this is separate from undoing the insertion."
    }
    for phase in rec['phases']:phase['description']=words[phase['role']]
    # Independently verify the teaching claim even for the five-move insertion.
    axis,layer,_=MOVE_DEFS[rec['B'][0][0]]; ap=algorithm(rec['A'])
    assert len({STICKERS[i]['p'] for i in range(54) if STICKERS[i]['p'][axis]==layer and ap[i]!=i})==1
    rec['setupNote']=f"Setup S = {show(rec['setup'])}. Undo setup = {show(rec['phases'][-1]['moves'])}." if rec['setup'] else 'No outer setup: start directly with the core blocks.'

def main():
    families=[]
    _,all_cycles=enumerate_cases()
    for source in json.loads((HERE/'family-source-examples.json').read_text()):
        tracked=[canonical(s) for s in source['publishedCycle']]
        letters=''.join(INDEX_TO_LETTER[BY_LABEL[s]] for s in tracked)
        perm=algorithm(source['expanded'])
        assert is_corner_cycle(perm)
        assert all(STICKERS[perm[BY_LABEL[s]]]['label']==tracked[(i+1)%3] for i,s in enumerate(tracked))
        if source['name'] in DECOMPOSITIONS:
            rec=make_record(DECOMPOSITIONS[source['name']],letters[1:],'UBR',letters[0])
            assert algorithm(rec['expanded'])==perm
            rec['decompositionAvailable']=True
            explain_phases(rec)
            if source['name']=='Columns':
                rec['derivationNote']='Teaching view separates R U (setup) from U R′ U′ (insertion). The adjacent U + U becomes U2 in the published 11-turn version. Both have exactly the same effect.'
            elif source['name']=='A9':
                rec['derivationNote']='Teaching view separates R′ (setup) from R′ B2 R (insertion). The adjacent R′ + R′ becomes R2 in the published 9-turn version.'
            elif source['name']=='Per Special':
                rec['derivationNote']='No setup is needed here. A is a five-move insertion, not the usual three-move insertion. It still changes exactly one corner of the R working layer. B is R2.'
        else:
            rec={'pair':letters[1:],'buffer':'UBR','bufferLetter':letters[0],'targets':tracked[1:],
                 'setup':[],'A':[],'B':[],'order':None,'expanded':source['expanded'],'simplified':simplify(source['expanded']),
                 'phases':[{'label':source['name']+' · published sequence','role':'published','moves':source['expanded']}],
                 'classification':'published-family','decompositionAvailable':False,
                 'moveCount':len(simplify(source['expanded'])),'teachingMoveCount':len(source['expanded']),
                 'derivationNote':'This is the creator’s published family example. The player tracks its exact effect; it does not label arbitrary sub-blocks as an insertion and interchange.'}
            assert source['name']=='Cyclic Shift'
            rec['phases']=[
                {'label':'Setup 1 · B′ D','role':'setup-1','moves':["B'",'D'],'description':'FIRST SETUP: B′ D brings the first group into position for R2. Track where the three numbered stickers move before the half-turn.'},
                {'label':'Half-turn 1 · R2','role':'turn-1','moves':['R2'],'description':'FIRST HALF-TURN: R2 acts on the whole right layer. This is not yet a finished three-cycle; edges and other corners are temporarily moved.'},
                {'label':'Undo setup 1 · D′ B','role':'undo-setup-1','moves':["D'",'B'],'description':'UNDO FIRST SETUP: D′ B reverses B′ D. You have completed one conjugated half-turn. Keep the resulting state; the second half restores the extra disturbance.'},
                {'label':'Setup 2 · D B′','role':'setup-2','moves':['D',"B'"],'description':'SECOND SETUP: D B′ chooses a different route into the right layer. Notice its order is different from the first setup.'},
                {'label':'Half-turn 2 · R2','role':'turn-2','moves':['R2'],'description':'SECOND HALF-TURN: another R2 now acts on different corner occupants. Together, the two conjugated half-turns leave only the intended three-corner cycle.'},
                {'label':'Undo setup 2 · B D′','role':'undo-setup-2','moves':['B',"D'"],'description':'UNDO SECOND SETUP: B D′ reverses D B′. All temporary edge and corner disturbance is restored. In solve mode the whole cube is solved.'},
            ]
            rec['setupNote']='Two local setups: B′ D, then D B′. Each has its own R2 and reverse setup.'
            rec['derivationNote']='This published sequence is shown as two conjugated half-turns: (B′ D) R2 (D′ B), then (D B′) R2 (B D′). These are not a single three-move insertion / one-move interchange. Use the basic-comm alternative to compare that construction.'
        rec.update(id=source['name'].lower().replace(' ','-'),name=source['name'],sourceClassification=source['name'],sourceURL=source['sourceURL'],tracked=tracked,cycleLetters=list(letters),
                   publishedCycle=source['publishedCycle'],publishedAlgorithm=source['algorithm'],publishedExpanded=source['expanded'],publishedHTM=source['publishedHTM'],description=source['description'],freeBuffer=True)
        alternative=make_record(all_cycles[perm],letters[1:],'UBR',letters[0])
        alternative.update(name='Derived insertion/interchange route',tracked=tracked,cycleLetters=list(letters),decompositionAvailable=True,freeBuffer=True,
                           description='A mechanically derived teaching route with the same exact sticker cycle. This is not the source’s named family algorithm.')
        verify_record(alternative,letters[0])
        assert algorithm(alternative['expanded'])==perm
        rec['derivedAlternative']=alternative
        verify_record(rec,letters[0]);families.append(rec)
    tutorials=[]
    for key,title,c,buffer,letter,pair in [
        ('first','First insertion and interchange',candidate([],["R'","D'",'R'],['U']),'UFR','C','BP'),
        ('tutorial-u2','Tutorial: half-turn interchange',candidate([],["R'","D'",'R'],['U2']),'UBL','A','PC'),
        ('tutorial-d','Tutorial: interchange first',candidate([],['R','U2',"R'"],["D'"],'BA'),'UBL','A','OK'),
        ('setup','Move into the familiar case',candidate(['F'],["R'","D'",'R'],['U']),'UFR','C','FB'),
        ('reverse','Reverse the first cycle',candidate([],["R'","D'",'R'],['U'],'BA'),'UFR','C','PB'),
    ]:
        rec=make_record(c,pair,buffer,letter);verify_record(rec,letter)
        rec.update(id=key,name=title,tracked=[STICKERS[BY_LABEL['UFR' if letter=='C' else 'UBL']]['label']]+rec['targets'],cycleLetters=list(letter+pair),decompositionAvailable=True,sourceURL='https://www.youtube.com/watch?v=Bq9oz1k5wP4' if key.startswith('tutorial-') else 'https://jperm.net/bld/faster')
        tutorials.append(rec)
    data={'version':1,'tutorial':tutorials,'families':families,'verification':'All13 examples and8 derived alternatives checked by geometric54-sticker and independent cubie-coordinate models; all target cycles and edge restoration pass.'}
    (HERE/'examples.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    (HERE/'examples-data.js').write_text('window.CORNER_EXAMPLES='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
    print('Verified5 tutorial examples and8 source-family examples; wrote examples.json and examples-data.js.')

if __name__=='__main__':main()
