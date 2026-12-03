"""Build a mechanically verified corner commutator teaching corpus.

No downloaded algorithm list and no claim of finger-trick optimality: enumerate
pure insertion/interchange commutators, then conjugate them by face turns.
The model uses all54 stickers; permutations send each original sticker to its
destination. A source cycle buffer->target1->target2 is the solving algorithm
for a scramble whose memo, traced from the buffer, is target1,target2.
"""
from collections import Counter, deque
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
NORMALS = {'U': (0,1,0), 'D': (0,-1,0), 'F': (0,0,1), 'B': (0,0,-1), 'R': (1,0,0), 'L': (-1,0,0)}
MOVE_DEFS = {'R': (0,1,-1), 'L': (0,-1,1), 'U': (1,1,-1), 'D': (1,-1,1), 'F': (2,1,-1), 'B': (2,-1,1)}
MOVES = [f+s for f in 'UDRLFB' for s in ('', "'", '2')]

def label(p,n):
    face = next(f for f,v in NORMALS.items() if v == tuple(n))
    faces = [('U' if p[1]>0 else 'D') if p[1] else '', ('F' if p[2]>0 else 'B') if p[2] else '', ('R' if p[0]>0 else 'L') if p[0] else '']
    return face+''.join(f for f in faces if f and f!=face)

STICKERS=[]
for face,n in NORMALS.items():
    axes=[i for i in range(3) if n[i]==0]
    for a in (-1,0,1):
        for b in (-1,0,1):
            p=list(n);p[axes[0]]=a;p[axes[1]]=b
            STICKERS.append({'label':label(p,n),'p':tuple(p),'n':n,'face':face})
BY_GEOMETRY={(s['p'],s['n']):i for i,s in enumerate(STICKERS)}
BY_LABEL={s['label']:i for i,s in enumerate(STICKERS)}
IDENTITY=tuple(range(54))
CORNERS={i for i,s in enumerate(STICKERS) if all(s['p'])}

def rotate(v,axis,turns):
    x,y,z=v
    for _ in range(turns%4):
        if axis==0:y,z=-z,y
        elif axis==1:x,z=z,-x
        else:x,y=-y,x
    return x,y,z

def move_permutation(move):
    axis,layer,sign=MOVE_DEFS[move[0]]
    turns=sign*(2 if move.endswith('2') else -1 if move.endswith("'") else 1)
    return tuple(BY_GEOMETRY[(rotate(s['p'],axis,turns),rotate(s['n'],axis,turns))] if s['p'][axis]==layer else i for i,s in enumerate(STICKERS))

PERMS={m:move_permutation(m) for m in MOVES}
def inverse_move(m):return m if m.endswith('2') else m[:-1] if m.endswith("'") else m+"'"
def inverse(seq):return [inverse_move(m) for m in reversed(seq)]
def combine(a,b):return tuple(b[a[i]] for i in range(54))
def algorithm(seq):
    p=IDENTITY
    for m in seq:p=combine(p,PERMS[m])
    return p
def simplify(seq):
    out=[]
    for move in seq:
        if out and out[-1][0]==move[0]:
            a=out.pop();power=lambda m:2 if m.endswith('2') else 3 if m.endswith("'") else 1
            count=(power(a)+power(move))%4
            if count:out.append(move[0]+{1:'',2:'2',3:"'"}[count])
        else:out.append(move)
    return out
def is_corner_cycle(p):
    moved={i for i in range(54) if p[i]!=i}
    if len(moved)!=9 or not moved<=CORNERS:return False
    pieces={STICKERS[i]['p'] for i in moved}
    return len(pieces)==3 and all(p[p[p[i]]]==i and STICKERS[p[i]]['p']!=STICKERS[i]['p'] for i in moved)

SPEFFZ_LABELS=['UBL','UBR','UFR','UFL','LUB','LUF','LDF','LDB','FUL','FUR','FDR','FDL','RUF','RUB','RDB','RDF','BUR','BUL','BDL','BDR','DFL','DFR','DBR','DBL']
ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWX'
LETTER_TO_INDEX=dict(zip(ALPHABET,(BY_LABEL[s] for s in SPEFFZ_LABELS)))
INDEX_TO_LETTER={v:k for k,v in LETTER_TO_INDEX.items()}

def expanded(candidate):
    a,b=candidate['A'],candidate['B']
    core=a+b+inverse(a)+inverse(b) if candidate['order']=='AB' else b+a+inverse(b)+inverse(a)
    return candidate['setup']+core+inverse(candidate['setup'])

def score(candidate):
    seq=expanded(candidate)
    # Prefer short useful algorithms, then fewer conceptual setup moves.
    return len(simplify(seq)),len(candidate['setup']),len(seq),tuple(seq)

def enumerate_cases():
    seeds={}
    for x in MOVES:
        for y in MOVES:
            if x[0]==y[0]:continue
            a=[x,y,inverse_move(x)]
            for z in MOVES:
                candidate={'setup':[],'A':a,'B':[z],'order':'AB'}
                p=algorithm(expanded(candidate))
                if not is_corner_cycle(p):continue
                axis,layer,_=MOVE_DEFS[z[0]]
                ap=algorithm(a)
                affected_layer_pieces={STICKERS[i]['p'] for i in range(54) if STICKERS[i]['p'][axis]==layer and ap[i]!=i}
                assert len(affected_layer_pieces)==1, candidate
                for order,perm in [('AB',p),('BA',algorithm(inverse(expanded(candidate))))]:
                    c={**candidate,'order':order}
                    if perm not in seeds or score(c)<score(seeds[perm]):seeds[perm]=c
    # A conjugate of a pure corner3-cycle remains a pure corner3-cycle. Search
    # the finite conjugacy class, retaining shortest setup depth from all seeds.
    found=dict(seeds); queue=deque(seeds)
    while queue:
        perm=queue.popleft();c=found[perm]
        for move in MOVES:
            mp,mi=PERMS[move],PERMS[inverse_move(move)]
            cp=tuple(mi[perm[mp[i]]] for i in range(54))
            candidate={**c,'setup':[move]+c['setup']}
            if cp not in found:
                found[cp]=candidate;queue.append(cp)
            elif len(candidate['setup'])==len(found[cp]['setup']) and score(candidate)<score(found[cp]):
                found[cp]=candidate
    return seeds,found

def phase_data(c):
    out=[]
    if c['setup']:out.append({'label':'Setup S','role':'setup','moves':c['setup']})
    blocks=[('A · insert','insertion',c['A']),('B · interchange','interchange',c['B']),('Undo A','undo-insertion',inverse(c['A'])),('Undo B','undo-interchange',inverse(c['B']))]
    if c['order']=='BA':blocks=[blocks[1],blocks[0],blocks[3],blocks[2]]
    out.extend({'label':label,'role':role,'moves':moves} for label,role,moves in blocks)
    if c['setup']:out.append({'label':'Undo setup','role':'undo-setup','moves':inverse(c['setup'])})
    return out

def make_record(c,pair,buffer_name,buffer_letter):
    inds=[LETTER_TO_INDEX[x] for x in buffer_letter+pair]
    sp=algorithm(c['setup'])
    seq=expanded(c);simple=simplify(seq)
    targets=[STICKERS[i]['label'] for i in inds[1:]]
    core_cycle=[STICKERS[sp[i]]['label'] for i in inds]
    axis,layer,_=MOVE_DEFS[c['B'][0][0]]
    outside=[sp[i] for i in inds if STICKERS[sp[i]]['p'][axis]!=layer]
    assert len(outside)==1, (c,core_cycle)
    ap=algorithm(c['A']);bp=algorithm(c['B'])
    insertion_to=ap[outside[0]]
    interchange_from=next(i for i in range(54) if bp[i]==insertion_to)
    return {'pair':pair,'buffer':buffer_name,'bufferLetter':buffer_letter,'targets':targets,
            'setup':c['setup'],'A':c['A'],'B':c['B'],'order':c['order'],
            'phases':phase_data(c),'expanded':seq,'simplified':simple,
            'classification':'direct' if not c['setup'] else 'cancellation' if len(simple)<len(seq) else 'setup',
            'setupTargets':core_cycle,'coreCycle':core_cycle,'reversePair':pair[::-1],
            'interchangeFace':c['B'][0][0],
            'insertionFrom':STICKERS[outside[0]]['label'],'insertionTo':STICKERS[insertion_to]['label'],
            'interchangeFrom':STICKERS[interchange_from]['label'],'interchangeTo':STICKERS[insertion_to]['label'],
            'moveCount':len(simple),'teachingMoveCount':len(seq)}

def build():
    seeds,found=enumerate_cases()
    assert len(found)==1008, len(found)
    output={'version':1,'alphabet':ALPHABET,'method':'Derived teaching algorithms from verified insertion/interchange commutators and face-turn setups; not an optimized algorithm sheet.',
            'cycleConvention':'The expanded algorithm sends solved stickers buffer -> target1 -> target2 -> buffer. Its inverse scramble traces target1,target2 and is solved by the algorithm.',
            'stickers':{letter:{'label':STICKERS[i]['label'],'piece':''.join(sorted(STICKERS[i]['label'])),'p':list(STICKERS[i]['p']),'n':list(STICKERS[i]['n'])} for letter,i in LETTER_TO_INDEX.items()},'buffers':{}}
    report={'pureSeedPermutations':len(seeds),'allOrientedCorner3Cycles':len(found),'buffers':{}}
    for name,letter in [('UFR','C'),('UBL','A')]:
        bi=LETTER_TO_INDEX[letter];cases={}
        candidates={}
        for p,c in found.items():
            if p[bi]==bi:continue
            one,two=p[bi],p[p[bi]]
            pair=INDEX_TO_LETTER[one]+INDEX_TO_LETTER[two]
            if pair not in candidates or score(c)<score(candidates[pair]):candidates[pair]=c
        assert len(candidates)==378
        for pair in sorted(candidates):
            if pair in cases:continue
            c=candidates[pair]
            reverse={**candidates[pair[::-1]],'order':'BA' if candidates[pair[::-1]]['order']=='AB' else 'AB'}
            if score(reverse)<score(c):c=reverse
            cases[pair]=make_record(c,pair,name,letter)
            rc={**c,'order':'BA' if c['order']=='AB' else 'AB'}
            cases[pair[::-1]]=make_record(rc,pair[::-1],name,letter)
        if name=='UFR':
            # Keep the user's first visual lesson, setup lesson, and atlas on
            # exactly the same route, even where another route is shorter.
            for pair,setup in [('BP',[]),('FB',['F'])]:
                c={'setup':setup,'A':["R'","D'",'R'],'B':['U'],'order':'AB'}
                for target,order in [(pair,'AB'),(pair[::-1],'BA')]:
                    cases[target]=make_record({**c,'order':order},target,name,letter)
                    cases[target]['teachingRoute']='Matches the first insertion/interchange lesson.'
        output['buffers'][name]={'letter':letter,'excluded':''.join(l for l,i in LETTER_TO_INDEX.items() if STICKERS[i]['p']==STICKERS[bi]['p']),'cases':dict(sorted(cases.items()))}
        report['buffers'][name]={'cases':len(cases),'maxSetupLength':max(len(c['setup']) for c in cases.values()),'simplifiedMoveCounts':dict(sorted(Counter(c['moveCount'] for c in cases.values()).items())),'classifications':dict(Counter(c['classification'] for c in cases.values()))}
    (HERE/'cases.json').write_text(json.dumps(output,ensure_ascii=False,separators=(',',':'))+'\n')
    (HERE/'cases-data.js').write_text('window.CORNER_CASES='+json.dumps(output,ensure_ascii=False,separators=(',',':'))+';\n')
    (HERE/'generation-report.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))

if __name__=='__main__':build()
