"""Rank all distinct routes in the searched insertion/interchange family.

Enumerate pure three-move-insertion commutators, then add one-face-turn
conjugates of those routes and of the generator's shortest-setup corpus.
Preserve previously published IDs and constructions while ranking each target
direction independently. These are not globally optimal finger-trick results.
"""
from collections import Counter, defaultdict
from copy import deepcopy
import hashlib
import json
from pathlib import Path

import generate_cases as g
from verify_cases import verify_record

HERE = Path(__file__).resolve().parent


def candidate(record):
    return {key: deepcopy(record[key]) for key in ('setup', 'A', 'B', 'order')}


def sequence_key(route):
    return tuple(g.simplify(g.expanded(route)))


def reverse(route):
    return {**deepcopy(route), 'order': 'BA' if route['order'] == 'AB' else 'AB'}


def all_pure_routes():
    for x in g.MOVES:
        for y in g.MOVES:
            if x[0] == y[0]:
                continue
            for z in g.MOVES:
                route = {'setup': [], 'A': [x, y, g.inverse_move(x)], 'B': [z], 'order': 'AB'}
                perm = g.algorithm(g.expanded(route))
                if g.is_corner_cycle(perm):
                    yield perm, route
                    inverse_route = reverse(route)
                    yield g.algorithm(g.expanded(inverse_route)), inverse_route


def route_pool():
    _, found = g.enumerate_cases()
    starting = list(all_pure_routes()) + list(found.items())
    pool = defaultdict(dict)

    def add(perm, route):
        key = sequence_key(route)
        previous = pool[perm].get(key)
        if previous is None or g.score(route) < g.score(previous):
            pool[perm][key] = route

    for perm, route in starting:
        add(perm, route)
        for move in g.MOVES:
            mp, mi = g.PERMS[move], g.PERMS[g.inverse_move(move)]
            transformed = tuple(mi[perm[mp[i]]] for i in range(54))
            add(transformed, {**route, 'setup': g.simplify([move] + route['setup'])})
    return pool


def ranking_key(route):
    """Prefer fewer turns, simple teaching blocks, then an R/U/D heuristic."""
    expanded = g.expanded(route)
    simple = g.simplify(expanded)
    return (len(simple), len(route['setup']), len(expanded),
            len({move[0] for move in simple}), sum(move[0] in 'FBL' for move in simple),
            tuple(simple), tuple(expanded))


def all_routes(original, choices, previous):
    """Deduplicate execution sequences without changing an old construction."""
    unique = {}
    for route in choices:
        key = sequence_key(route)
        if key not in unique or ranking_key(route) < ranking_key(unique[key]):
            unique[key] = candidate(route)
    ids = {}
    for record in previous:
        key = sequence_key(record)
        assert key not in ids, ('Duplicate saved execution sequence', record['pair'])
        ids[key] = record['id']
        unique[key] = candidate(record)
    key = sequence_key(original)
    assert key not in ids or ids[key] == 'original'
    unique[key] = candidate(original)
    ids[key] = 'original'
    return [(route, ids.get(key) or 'route-' + hashlib.sha256(
        ' '.join(key).encode()).hexdigest()[:12])
        for key, route in sorted(unique.items())]


def pretty(moves):
    return ' '.join(move.replace("'", '′') for move in moves)


def describe(record, route_id):
    record['id'] = route_id
    record['name'] = ('Original lesson route' if route_id == 'original' else
                      f"{record['interchangeFace']}-layer · {'insert' if record['order'] == 'AB' else 'interchange'} first")
    setup = f"{pretty(record['setup'])} setup" if record['setup'] else 'No setup'
    record['description'] = f"{setup} · {pretty(record['A'])} insertion · {pretty(record['B'])} interchange"
    record['originalRoute'] = route_id == 'original'
    record['metrics'] = {'moves': record['moveCount'], 'setupMoves': len(record['setup']),
                         'faces': sorted({move[0] for move in record['simplified']}), 'rotations': 0}
    return record


def rank(records):
    records.sort(key=ranking_key)
    shortest = records[0]['moveCount']
    for index, record in enumerate(records):
        record['rank'] = index + 1
        record['recommended'] = index == 0
        record['quality'] = ('recommended' if index == 0 else
                             'shortlist' if record['moveCount'] <= shortest + 2 else 'extended')
    return records


def verify_insertion(record):
    """Confirm the displayed insertion preserves the rest of the B layer."""
    axis, layer, _ = g.MOVE_DEFS[record['B'][0][0]]
    perm = g.algorithm(record['A'])
    changed = {g.STICKERS[i]['p'] for i in range(54)
               if g.STICKERS[i]['p'][axis] == layer and perm[i] != i}
    assert len(changed) == 1, record['pair']
    outside = g.BY_LABEL[record['insertionFrom']]
    destination = g.BY_LABEL[record['insertionTo']]
    assert g.STICKERS[outside]['p'][axis] != layer
    assert perm[outside] == destination
    assert g.STICKERS[destination]['p'][axis] == layer


def build():
    base = json.loads((HERE / 'cases.json').read_text())
    previous_path = HERE / 'alternatives.json'
    previous = json.loads(previous_path.read_text()) if previous_path.exists() else {'buffers': {}}
    pool = route_pool()
    output = {
        'version': 2,
        'method': 'All distinct execution sequences found in the local search of three-move insertions, one-face interchanges and their setup conjugates, independently verified. This is not an exhaustive list of commutator families or a claim of global or finger-trick optimality.',
        'ranking': {'metric': 'HTM',
                    'description': 'Fewer simplified face turns first (a half-turn counts as one), then fewer setup moves, fewer teaching moves and fewer distinct faces. Further ties favor fewer executed F/B/L turns, a beginner heuristic preferring R/U/D turns rather than a measured speed claim. Remaining ties use a deterministic move-sequence order. Shortlist routes are within two turns of the shortest found for this pair. Saved preferences remain personal choices.',
                    'criteria': ['simplified face turns', 'setup moves', 'teaching moves', 'distinct faces', 'F/B/L turns (R/U/D beginner heuristic)', 'move-sequence order']},
        'buffers': {},
    }
    report = {'buffers': {}, 'allExactStickerCycles': 'pass',
              'independentCubieModel': 'pass', 'insertionLayerPreserved': 'pass',
              'reverseRoutesAreExactInverses': 'pass', 'originalLessonRoutesPreserved': 'pass',
              'rankedBestFoundFirst': 'pass', 'allPoolSequencesIncluded': 'pass',
              'previousIdsAndExecutionsPreserved': 'pass'}
    for buffer_name, buffer in base['buffers'].items():
        cases = {}
        previous_cases = previous['buffers'].get(buffer_name, {}).get('cases', {})
        for pair, original in sorted(buffer['cases'].items()):
            if pair in cases:
                continue
            permutation = g.algorithm(original['expanded'])
            choices = list(pool[permutation].values())
            inverse_permutation = g.algorithm(g.inverse(original['expanded']))
            choices += [reverse(route) for route in pool[inverse_permutation].values()]
            # IDs are anchored to the alphabetically first pair direction, not
            # its display rank. Both directions keep exactly inverse executions.
            routes = all_routes(original, choices, previous_cases.get(pair, []))
            forwards, backwards = [], []
            for route, route_id in routes:
                if route_id == 'original':
                    forward_record = deepcopy(original)
                    reverse_record = deepcopy(buffer['cases'][pair[::-1]])
                else:
                    forward_record = g.make_record(route, pair, buffer_name, buffer['letter'])
                    reverse_record = g.make_record(reverse(route), pair[::-1], buffer_name, buffer['letter'])
                forwards.append(describe(forward_record, route_id))
                backwards.append(describe(reverse_record, route_id))
            cases[pair], cases[pair[::-1]] = rank(forwards), rank(backwards)

        preserved = 0
        for pair, records in cases.items():
            assert len(records) >= 3
            assert len({record['id'] for record in records}) == len(records)
            assert len({tuple(record['simplified']) for record in records}) == len(records)
            assert records == sorted(records, key=ranking_key)
            for record in records:
                verify_record(record, buffer['letter'])
                verify_insertion(record)
                matching = next(r for r in cases[pair[::-1]] if r['id'] == record['id'])
                assert matching['expanded'] == g.inverse(record['expanded'])
            by_id = {record['id']: record for record in records}
            assert by_id['original']['expanded'] == buffer['cases'][pair]['expanded']
            for old in previous_cases.get(pair, []):
                assert old['id'] in by_id, (buffer_name, pair, old['id'])
                assert by_id[old['id']]['expanded'] == old['expanded'], (buffer_name, pair, old['id'])
                preserved += 1
        assert len(cases) == 378
        output['buffers'][buffer_name] = {'cases': dict(sorted(cases.items()))}
        report['buffers'][buffer_name] = {
            'pairs': len(cases), 'routes': sum(map(len, cases.values())),
            'choiceCounts': dict(sorted(Counter(map(len, cases.values())).items())),
            'minimumChoices': min(map(len, cases.values())), 'maximumChoices': max(map(len, cases.values())),
            'previousRoutesPreserved': preserved,
            'qualityCounts': dict(Counter(record['quality'] for records in cases.values() for record in records)),
            'pairsWithShorterRouteThanOriginal': sum(
                records[0]['moveCount'] < next(record['moveCount'] for record in records if record['originalRoute'])
                for records in cases.values()),
        }
    report['maximumChoices'] = max(item['maximumChoices'] for item in report['buffers'].values())
    serialized = json.dumps(output, ensure_ascii=False, separators=(',', ':'))
    (HERE / 'alternatives.json').write_text(serialized + '\n')
    (HERE / 'alternatives-data.js').write_text('window.CORNER_ALTERNATIVES=' + serialized + ';\n')
    (HERE / 'alternatives-verification.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    build()
