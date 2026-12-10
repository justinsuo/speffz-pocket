"""Independent regression checks for the generated selectable constructions."""
import json
import os
from pathlib import Path
import generate_cases as g
from verify_cases import verify_record
from build_alternatives import verify_insertion, route_pool, reverse, sequence_key

HERE = Path(__file__).resolve().parent
base = json.loads((HERE / 'cases.json').read_text())
alternatives = json.loads((HERE / 'alternatives.json').read_text())
assert alternatives['version'] == 2
assert alternatives['ranking']['metric'] == 'HTM'
assert 'R/U/D beginner heuristic' in alternatives['ranking']['criteria'][-2]
assert 'rather than a measured speed claim' in alternatives['ranking']['description']
assert 'not an exhaustive' in alternatives['method']
pool = route_pool()
previous_path = os.environ.get('CORNER_PREVIOUS_ALTERNATIVES')
previous = json.loads(Path(previous_path).read_text()) if previous_path else {'buffers': {}}
preserved = 0
total = 0


def rank_key(record):
    return (record['moveCount'], len(record['setup']), record['teachingMoveCount'],
            len({move[0] for move in record['simplified']}),
            sum(move[0] in 'FBL' for move in record['simplified']),
            tuple(record['simplified']), tuple(record['expanded']))


for name, buffer in base['buffers'].items():
    cases = alternatives['buffers'][name]['cases']
    assert set(cases) == set(buffer['cases'])
    for pair, records in cases.items():
        assert 15 <= len(records) <= 30
        by_id = {record['id']: record for record in records}
        assert by_id['original']['expanded'] == buffer['cases'][pair]['expanded']
        assert [rank_key(record) for record in records] == sorted(rank_key(record) for record in records)
        assert len({record['id'] for record in records}) == len(records)
        assert len({tuple(record['simplified']) for record in records}) == len(records)
        permutation = g.algorithm(buffer['cases'][pair]['expanded'])
        inverse_permutation = g.algorithm(g.inverse(buffer['cases'][pair]['expanded']))
        found = set(pool[permutation]) | {sequence_key(reverse(route)) for route in pool[inverse_permutation].values()}
        assert found <= {tuple(record['simplified']) for record in records}, (name, pair, 'missing searched route')
        assert records[0]['moveCount'] == min(map(len, found)), (name, pair, 'shortest found must rank first')
        for index, record in enumerate(records):
            assert record['pair'] == pair and record['buffer'] == name
            assert record['name'] and record['description']
            assert record['rank'] == index + 1
            assert record['recommended'] is (index == 0)
            assert record['originalRoute'] is (record['id'] == 'original')
            assert record['quality'] == ('recommended' if index == 0 else 'shortlist' if record['moveCount'] <= records[0]['moveCount'] + 2 else 'extended')
            assert record['metrics'] == {'moves': len(record['simplified']), 'setupMoves': len(record['setup']),
                                         'faces': sorted({move[0] for move in record['simplified']}), 'rotations': 0}
            assert all(move in g.MOVES for move in record['expanded'])
            verify_record(record, buffer['letter'])
            verify_insertion(record)
            backward = next(r for r in cases[pair[::-1]] if r['id'] == record['id'])
            assert backward['expanded'] == g.inverse(record['expanded'])
            total += 1
        for old in previous['buffers'].get(name, {}).get('cases', {}).get(pair, []):
            assert old['id'] in by_id
            assert by_id[old['id']]['expanded'] == old['expanded'], (name, pair, old['id'])
            for field in ('setup', 'A', 'B', 'order'):
                assert by_id[old['id']][field] == old[field]
            preserved += 1
en = alternatives['buffers']['UFR']['cases']['EN']
assert len(en) >= 3
assert len({tuple(record['A']) for record in en}) >= 3
assert len({tuple(record['setup']) for record in en}) >= 3
assert 'EN' not in alternatives['buffers']['UBL']['cases'], 'E is part of the UBL buffer'
for name, pairs in [('UFR', ['BF', 'FB', 'UV', 'VU']), ('UBL', ['WX', 'XW'])]:
    for pair in pairs:
        routes = alternatives['buffers'][name]['cases'][pair]
        assert routes[0]['moveCount'] < next(route['moveCount'] for route in routes if route['id'] == 'original')
print(f'PASS: {total} ranked routes across both 378-case buffers; complete searched sequence pool, monotonic ranking, exact sticker cycles, all edges restored, independent cubie checks, valid insertion layers, stable inverse IDs, original lessons preserved, and {preserved} prior IDs/executions checked.')
