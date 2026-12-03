"""Attach verified sticker cycles and honest phase boundaries to source examples."""
import json
from generate_cases import HERE, BY_LABEL, STICKERS, INDEX_TO_LETTER, algorithm, expanded, simplify, make_record, is_corner_cycle, enumerate_cases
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
}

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
        else:
            rec={'pair':letters[1:],'buffer':'UBR','bufferLetter':letters[0],'targets':tracked[1:],
                 'setup':[],'A':[],'B':[],'order':None,'expanded':source['expanded'],'simplified':simplify(source['expanded']),
                 'phases':[{'label':source['name']+' · published sequence','role':'published','moves':source['expanded']}],
                 'classification':'published-family','decompositionAvailable':False,
                 'moveCount':len(simplify(source['expanded'])),'teachingMoveCount':len(source['expanded']),
                 'derivationNote':'This is the creator’s published family example. The player tracks its exact effect; it does not label arbitrary sub-blocks as an insertion and interchange.'}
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
