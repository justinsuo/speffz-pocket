"""Build intuitive U/D-interchange routes and verified visual checkpoints.

The original cases.json corpus is not modified. These teaching routes prefer
fewer setup moves and R/U/D turns before move-count optimization. Every stage
is simulated from both solved and matching inverse-scramble starts.
"""
from collections import Counter, deque
import json
from pathlib import Path
from generate_cases import (HERE, MOVES, MOVE_DEFS, PERMS, STICKERS, BY_LABEL,
    IDENTITY, CORNERS, LETTER_TO_INDEX, INDEX_TO_LETTER, ALPHABET,
    algorithm, combine, expanded, inverse, inverse_move, is_corner_cycle,
    make_record, simplify)
from verify_cases import verify_record

FAMILIES=[
 ('ut-ds','U top + D side',48),('ut-db','U top + D bottom',24),
 ('db-db','Two D-bottom stickers',12),('ds-ds','Two D-side stickers',48),
 ('special-d','LUF or BUR + any D-layer sticker',48),
 ('us-d','Other U-side + any D-layer sticker',96),
 ('ds-db','D side + D bottom',48),('u-u','Two U-layer stickers',54)]

def piece(index):
    return ''.join(sorted(STICKERS[index]['label']))

ALL_PIECES={s['p'] for s in STICKERS}

def score(c):
    # Conceptual cost is deliberately ahead of HTM: hold U/D as the working
    # layer, minimize setup length, then prefer familiar R/U/D insertion moves.
    return (len(c['setup']),sum(m[0] not in 'RUD' for m in c['A']),
            sum(m[0] not in 'RUD' for m in c['setup']),
            sum(m.endswith('2') for m in c['A']),len(simplify(expanded(c))),tuple(expanded(c)))

def teaching_cycles():
    seeds={}
    for x in MOVES:
        for y in MOVES:
            if x[0]==y[0]:continue
            for b in ['U',"U'",'U2','D',"D'",'D2']:
                c={'setup':[],'A':[x,y,inverse_move(x)],'B':[b],'order':'AB'}
                p=algorithm(expanded(c))
                if not is_corner_cycle(p):continue
                for order,perm in [('AB',p),('BA',algorithm(inverse(expanded(c))))]:
                    candidate={**c,'order':order}
                    if perm not in seeds or score(candidate)<score(seeds[perm]):seeds[perm]=candidate
    found=dict(seeds);queue=deque(seeds)
    while queue:
        p=queue.popleft();c=found[p]
        for move in MOVES:
            mp,mi=PERMS[move],PERMS[inverse_move(move)]
            cp=tuple(mi[p[mp[i]]] for i in range(54))
            candidate={**c,'setup':[move]+c['setup']}
            if cp not in found:
                found[cp]=candidate;queue.append(cp)
            elif len(candidate['setup'])==len(found[cp]['setup']) and score(candidate)<score(found[cp]):
                found[cp]=candidate
    assert len(found)==1008
    return seeds,found

def family_for(pair,buffer):
    labels=[STICKERS[LETTER_TO_INDEX[x]]['label'] for x in pair]
    def group(label):
        if label[0]=='U':return 'ut'
        if label[0]=='D':return 'db'
        return 'us' if 'U' in label else 'ds'
    groups=[group(x) for x in labels];s=set(groups)
    if s=={'ut','ds'}:return 'ut-ds'
    if s=={'ut','db'}:return 'ut-db'
    if s=={'db'}:return 'db-db'
    if s=={'ds'}:return 'ds-ds'
    if s=={'ds','db'}:return 'ds-db'
    if all(x in ['ut','us'] for x in groups):return 'u-u'
    assert 'us' in groups and any(x in ['ds','db'] for x in groups), (pair,groups)
    upper=labels[groups.index('us')]
    return 'special-d' if buffer=='UFR' and upper in ['LUF','BUR'] else 'us-d'

def tracked_positions(permutation,indices):
    return [STICKERS[permutation[i]]['label'] for i in indices]

def extra_moved(permutation,indices):
    tracked_pieces={STICKERS[i]['p'] for i in indices}
    return {STICKERS[i]['p'] for i in range(54) if permutation[i]!=i and STICKERS[i]['p'] not in tracked_pieces}

def visual_metadata(route):
    indices=[LETTER_TO_INDEX[x] for x in route['bufferLetter']+route['pair']]
    S=algorithm(route['setup']);A=algorithm(route['A']);B=algorithm(route['B'])
    total=algorithm(route['expanded']);scramble=algorithm(inverse(route['expanded']))
    i,w,j=[BY_LABEL[route[k]] for k in ['insertionFrom','insertionTo','interchangeFrom']]
    role_indices={'outside':i,'shared':w,'other':j,'parking':A[w],'away':B[w]}
    roles={key:STICKERS[index]['label'] for key,index in role_indices.items()}
    assert A[i]==w and B[j]==w
    working_axis,working_value,_=MOVE_DEFS[route['B'][0][0]]
    assert STICKERS[i]['p'][working_axis]!=working_value
    assert all(STICKERS[x]['p'][working_axis]==working_value for x in [w,j])
    assert STICKERS[A[w]]['p'][working_axis]!=working_value
    affected={STICKERS[x]['p'] for x in range(54) if STICKERS[x]['p'][working_axis]==working_value and A[x]!=x}
    assert affected=={STICKERS[w]['p']}
    for original in indices:
        assert S[original] in {i,w,j}
    role_for=lambda destination:next(key for key in ['outside','shared','other'] if role_indices[key]==destination)
    identity_roles=[role_for(S[x]) for x in indices]
    solved_setup=combine(scramble,S)
    identity_roles_solve=[role_for(solved_setup[x]) for x in indices]
    core=algorithm(route['A']+route['B']+inverse(route['A'])+inverse(route['B']) if route['order']=='AB' else route['B']+route['A']+inverse(route['B'])+inverse(route['A']))
    expected={w:j,j:i,i:w} if route['order']=='AB' else {w:i,i:j,j:w}
    assert all(core[source]==destination for source,destination in expected.items())
    incoming=i if route['order']=='AB' else j

    checkpoints=[]
    def checkpoint(key,label,role,mode,moves):
        p=algorithm(moves);solve=combine(scramble,p)
        extras=extra_moved(p,indices)
        assert extra_moved(solve,indices)==extras
        locations=tracked_positions(p,indices);locations_solve=tracked_positions(solve,indices)
        checkpoints.append({'id':key,'label':label,'role':role,'mode':mode,'moves':moves,
            'locations':locations,'locationsSolve':locations_solve,
            'facing':[x[0] for x in locations],'facingSolve':[x[0] for x in locations_solve],
            'otherMovedPieces':len(extras),'restoredOtherPieces':len(ALL_PIECES)-3-len(extras)})
    checkpoint('targets','The three exact targets','targets','start',[])
    checkpoint('setup','Find the working shape','setup','setup',route['setup'])
    checkpoint('insertion-alone','Test A on its own','insertion','isolated',route['setup']+route['A'])
    checkpoint('interchange-alone','Test B on its own','interchange','isolated',route['setup']+route['B'])
    prefix=[]
    for n,phase in enumerate(route['phases']):
        prefix=prefix+phase['moves']
        checkpoint('phase-'+str(n),phase['label'],phase['role'],'full',prefix)
    assert checkpoints[-1]['locations']==[route['targets'][0],route['targets'][1],route['buffer']]
    assert checkpoints[-1]['locationsSolve']==[route['buffer'],*route['targets']]
    assert checkpoints[-1]['otherMovedPieces']==0
    return {'roles':roles,'identityRoles':identity_roles,'identityRolesSolve':identity_roles_solve,
            'setupMap':[{'from':STICKERS[x]['label'],'to':STICKERS[S[x]]['label']} for x in indices],
            'setupMapSolve':[{'from':STICKERS[scramble[x]]['label'],'to':STICKERS[solved_setup[x]]['label']} for x in indices],
            'orderReason':{'first':'A' if route['order']=='AB' else 'B','incoming':STICKERS[incoming]['label'],'shared':roles['shared'],
                           'cycle':[roles['shared'],roles['other'],roles['outside']] if route['order']=='AB' else [roles['shared'],roles['outside'],roles['other']]},
            'checkpoints':checkpoints}

def main():
    originals=json.loads((HERE/'cases.json').read_text());seeds,found=teaching_cycles()
    output={'version':1,'method':'U/D working-layer teaching routes. Few setup moves and familiar R/U/D turns take priority over shortest algorithms. The original corpus is unchanged.',
            'semantics':{'moves':'Execute each checkpoint.moves from solved; isolated A and B both begin after the same setup, not after one another.',
                         'identities':'Numbered stickers keep their original home identity. locations is an effect-from-solved view; locationsSolve starts from the inverse of the complete route.',
                         'restoredOtherPieces':'Count of the23 non-target surface cubies currently at home, including fixed centers; it is not the number newly restored by that phase.',
                         'insertionInvariant':'After the entire A block, every other piece of the U/D working layer is unchanged. Individual A moves may disturb them temporarily.'},
            'familiesReference':'https://www.youtube.com/watch?v=7FMU90zhhWs',
            'alphabet':ALPHABET,'stickers':originals['stickers'],'families':{},'buffers':{}}
    report={'ordinaryCases':{},'pureUDSeeds':len(seeds),'allOrientedCycles':len(found),'checkpoints':0,'families':{},'routeClassifications':{},'orderCounts':{},'maxSetupLength':{},'independentCubieVerification':'pass','roleAndCheckpointVerification':'pass'}
    for name,letter in [('UFR','C'),('UBL','A')]:
        bi=LETTER_TO_INDEX[letter];candidates={}
        for p,c in found.items():
            if p[bi]==bi:continue
            pair=INDEX_TO_LETTER[p[bi]]+INDEX_TO_LETTER[p[p[bi]]]
            if pair not in candidates or score(c)<score(candidates[pair]):candidates[pair]=c
        routes={}
        for pair in sorted(candidates):
            if pair in routes:continue
            c=candidates[pair];other=candidates[pair[::-1]]
            reverse={**other,'order':'BA' if other['order']=='AB' else 'AB'}
            if score(reverse)<score(c):c=reverse
            for target,order in [(pair,c['order']),(pair[::-1],'BA' if c['order']=='AB' else 'AB')]:
                routes[target]=make_record({**c,'order':order},target,name,letter)
        if name=='UFR':
            for pair,setup in [('BP',[]),('FB',['F'])]:
                c={'setup':setup,'A':["R'","D'",'R'],'B':['U'],'order':'AB'}
                for target,order in [(pair,'AB'),(pair[::-1],'BA')]:routes[target]=make_record({**c,'order':order},target,name,letter)
        assert len(routes)==378
        cases={}
        for pair,route in sorted(routes.items()):
            assert verify_record(route,letter)
            assert route['B'][0][0] in 'UD' and len(route['B'])==1
            assert route['expanded']==inverse(routes[pair[::-1]]['expanded'])
            data={'family':family_for(pair,name),'route':route,**visual_metadata(route)}
            report['checkpoints']+=len(data['checkpoints']);cases[pair]=data
        counts=Counter(c['family'] for c in cases.values())
        groups=[]
        for key,label,count in FAMILIES:
            if name=='UBL' and key=='special-d':continue
            if name=='UBL' and key=='us-d':label,count='U side + any D-layer sticker',144
            assert counts[key]==count,(name,key,counts[key],count)
            groups.append({'id':key,'label':label,'count':count})
        output['families'][name]=groups
        output['buffers'][name]={'letter':letter,'excluded':originals['buffers'][name]['excluded'],
            'familyNote':'Eight UFR position families from the referenced tutorial.' if name=='UFR' else 'Seven generic geometric groups. The tutorial’s UFR-specific LUF/BUR split is not applied to UBL.', 'cases':cases}
        report['ordinaryCases'][name]=len(cases);report['families'][name]=dict(counts)
        report['routeClassifications'][name]=dict(Counter(x['route']['classification'] for x in cases.values()))
        report['orderCounts'][name]=dict(Counter(x['route']['order'] for x in cases.values()))
        report['maxSetupLength'][name]=max(len(x['route']['setup']) for x in cases.values())
    full=json.dumps(output,ensure_ascii=False,separators=(',',':'))
    (HERE/'atlas-data.json').write_text(full+'\n');(HERE/'atlas-data.js').write_text('window.CORNER_ATLAS='+full+';\n')
    compact={key:output[key] for key in ['version','method','familiesReference','alphabet','stickers','families']};compact['buffers']={}
    for name,entry in output['buffers'].items():
        compact['buffers'][name]={key:entry[key] for key in ['letter','excluded','familyNote']}
        compact['buffers'][name]['cases']={pair:{'family':c['family'],'setup':c['route']['setup'],'A':c['route']['A'],'B':c['route']['B'],'order':c['route']['order'],
            'roles':c['roles'],'identityRoles':c['identityRoles'],'identityRolesSolve':c['identityRolesSolve'],'setupMap':c['setupMap'],'orderReason':c['orderReason']}
            for pair,c in entry['cases'].items()}
    small=json.dumps(compact,ensure_ascii=False,separators=(',',':'))
    (HERE/'atlas-compact.json').write_text(small+'\n');(HERE/'atlas-compact.js').write_text('window.CORNER_ATLAS_COMPACT='+small+';\n')
    report.update(totalCases=sum(report['ordinaryCases'].values()),fullBytes=len(full.encode()),compactBytes=len(small.encode()),originalCorpusUnmodified=True)
    (HERE/'atlas-verification.json').write_text(json.dumps(report,indent=2)+'\n')
    sample=output['buffers']['UFR']['cases']['BP']
    (HERE/'atlas-sample.json').write_text(json.dumps(sample,indent=2)+'\n')
    print(json.dumps(report,indent=2))

if __name__=='__main__':main()
