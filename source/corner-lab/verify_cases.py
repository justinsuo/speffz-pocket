"""Verify every teaching algorithm with independent cubie-coordinate tables.

The generator rotates54 geometric stickers. This verifier additionally uses
separate fixed8-corner/12-edge quarter-turn tables with orientation arithmetic.
"""
import json
from pathlib import Path
from generate_cases import algorithm, inverse, is_corner_cycle, STICKERS, BY_LABEL, LETTER_TO_INDEX, IDENTITY, combine

HERE=Path(__file__).resolve().parent
# Positions URF,UFL,ULB,UBR,DFR,DLF,DBL,DRB. Each corner's three stickers
# are listed in its cyclic orientation order, beginning with U/D.
CORNER_LABELS=[['UFR','RUF','FUR'],['UFL','FUL','LUF'],['UBL','LUB','BUL'],['UBR','BUR','RUB'],['DFR','FDR','RDF'],['DFL','LDF','FDL'],['DBL','BDL','LDB'],['DBR','RDB','BDR']]
# Edge positions UR,UF,UL,UB,DR,DF,DL,DB,FR,FL,BL,BR.
TABLES={
 'U':([3,0,1,2,4,5,6,7],[0]*8,[3,0,1,2,4,5,6,7,8,9,10,11],[0]*12),
 'R':([4,1,2,0,7,5,6,3],[2,0,0,1,1,0,0,2],[8,1,2,3,11,5,6,7,4,9,10,0],[0]*12),
 'F':([1,5,2,3,0,4,6,7],[1,2,0,0,2,1,0,0],[0,9,2,3,4,8,6,7,1,5,10,11],[0,1,0,0,0,1,0,0,1,1,0,0]),
 'D':([0,1,2,3,5,6,7,4],[0]*8,[0,1,2,3,5,6,7,4,8,9,10,11],[0]*12),
 'L':([0,2,6,3,4,1,5,7],[0,1,2,0,0,2,1,0],[0,1,10,3,4,5,9,7,8,2,6,11],[0]*12),
 'B':([0,1,3,7,4,5,2,6],[0,0,1,2,0,0,2,1],[0,1,2,11,4,5,6,10,8,9,3,7],[0,0,0,1,0,0,0,1,0,0,1,1])
}

def cubie_execute(moves):
    cp,co,ep,eo=list(range(8)),[0]*8,list(range(12)),[0]*12
    for move in moves:
        mp,mo,me,mf=TABLES[move[0]]
        for _ in range(2 if move.endswith('2') else 3 if move.endswith("'") else 1):
            cp,co,ep,eo=[cp[i] for i in mp],[(co[mp[i]]+mo[i])%3 for i in range(8)],[ep[i] for i in me],[(eo[me[i]]+mf[i])%2 for i in range(12)]
    destinations={}
    for position,original in enumerate(cp):
        for k,source in enumerate(CORNER_LABELS[original]):
            destinations[source]=CORNER_LABELS[position][(k+co[position])%3]
    return destinations,cp,co,ep,eo

def verify_record(record,buffer_letter):
    moves=record['expanded'];p=algorithm(moves)
    assert is_corner_cycle(p),record['pair']
    assert algorithm(record['simplified'])==p,record['pair']
    assert [m for phase in record['phases'] for m in phase['moves']]==moves
    b,t1,t2=[LETTER_TO_INDEX[x] for x in buffer_letter+record['pair']]
    assert [p[b],p[t1],p[t2]]==[t1,t2,b],record['pair']
    assert combine(algorithm(inverse(moves)),p)==IDENTITY
    destinations,cp,co,ep,eo=cubie_execute(moves)
    assert ep==list(range(12)) and eo==[0]*12,record['pair']
    for source,destination in destinations.items():
        assert p[BY_LABEL[source]]==BY_LABEL[destination],(record['pair'],source,destination)
    return True

def main():
    data=json.loads((HERE/'cases.json').read_text());counts={}
    for name,buffer in data['buffers'].items():
        cases=buffer['cases'];assert len(cases)==378
        for pair,record in cases.items():
            assert verify_record(record,buffer['letter'])
            assert cases[pair[::-1]]['expanded']==inverse(record['expanded']),pair
            assert len({data['stickers'][x]['piece'] for x in buffer['letter']+pair})==3
        counts[name]=len(cases)
    report={'verifiedOrdinaryCases':counts,'total':sum(counts.values()),'geometric54StickerModel':'pass','independentCubieTables':'pass','exactTargetStickerCycles':'pass','allEdgesRestored':'pass','inverseScrambleSolved':'pass','reversePairsExactAlgorithmInverses':'pass','simplificationPreservesPermutation':'pass','samePieceCasesExcluded':'pass'}
    (HERE/'verification.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))

if __name__=='__main__':main()
