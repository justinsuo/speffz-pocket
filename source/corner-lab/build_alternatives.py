"""Derive several verified teaching routes for every ordinary corner pair.

Keep the existing lesson route first. Enumerate every pure three-move-insertion
commutator, then add one-face-turn conjugates of those routes and of the
generator's complete shortest-setup corpus. The results are teaching choices,
not an exhaustive or finger-trick-optimized algorithm list.
"""
from collections import Counter, defaultdict
from copy import deepcopy
import hashlib
import json
from pathlib import Path

import generate_cases as g
from verify_cases import verify_record

HERE = Path(__file__).resolve().parent
LIMIT = 6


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


def structure(route):
    return route['B'][0][0], route['order'], route['A'][0][0], route['A'][1][0]


def select_routes(original, choices):
    """Show a short alternative first, then short routes with different blocks."""
    current = candidate(original)
    unique = {sequence_key(route): route for route in choices}
    unique.pop(sequence_key(current), None)
    remaining = sorted(unique.values(), key=g.score)
    chosen = [current]
    if remaining:
        chosen.append(remaining.pop(0))
    shortest = min(g.score(route)[0] for route in chosen + remaining)
    while remaining and len(chosen) < LIMIT:
        short = [route for route in remaining if g.score(route)[0] <= shortest + 2]
        available = short or remaining
        seen = {structure(route) for route in chosen}
        layers = {route['B'][0][0] for route in chosen}
        # Every choice remains within two turns of the shortest route found,
        # when enough such choices exist. Favor a different working layer, then
        # insertion axes / block order; otherwise take the shortest sequence.
        next_route = min(available, key=lambda route: (
            route['B'][0][0] in layers,
            structure(route) in seen,
            g.score(route),
        ))
        chosen.append(next_route)
        remaining.remove(next_route)
    assert len(chosen) >= 3
    return chosen


def pretty(moves):
    return ' '.join(move.replace("'", '′') for move in moves)


def describe(record, route_id, index):
    record['id'] = route_id
    record['name'] = ('Original lesson route' if index == 0 else
                      f"{record['interchangeFace']}-layer · {'insert' if record['order'] == 'AB' else 'interchange'} first")
    setup = f"{pretty(record['setup'])} setup" if record['setup'] else 'No setup'
    record['description'] = f"{setup} · {pretty(record['A'])} insertion · {pretty(record['B'])} interchange"
    record['originalRoute'] = index == 0
    return record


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
    pool = route_pool()
    output = {
        'version': 1,
        'method': 'Locally derived and independently verified insertion/interchange teaching routes. Choices are not an exhaustive list or a claim of finger-trick optimality.',
        'buffers': {},
    }
    report = {'maximumChoices': LIMIT, 'buffers': {}, 'allExactStickerCycles': 'pass',
              'independentCubieModel': 'pass', 'insertionLayerPreserved': 'pass',
              'reverseRoutesAreExactInverses': 'pass', 'originalLessonRoutesPreserved': 'pass'}
    for buffer_name, buffer in base['buffers'].items():
        cases = {}
        for pair, original in buffer['cases'].items():
            if pair in cases:
                continue
            permutation = g.algorithm(original['expanded'])
            choices = list(pool[permutation].values())
            inverse_permutation = g.algorithm(g.inverse(original['expanded']))
            choices += [reverse(route) for route in pool[inverse_permutation].values()]
            # Select the same set for both orders, so reversing a chosen route
            # never silently switches to a different insertion or working layer.
            routes = select_routes(original, choices)
            forwards, backwards = [], []
            for index, route in enumerate(routes):
                route_id = 'original' if index == 0 else 'route-' + hashlib.sha256(
                    ' '.join(sequence_key(route)).encode()).hexdigest()[:12]
                if index == 0:
                    forward_record = deepcopy(original)
                    reverse_record = deepcopy(buffer['cases'][pair[::-1]])
                else:
                    forward_record = g.make_record(route, pair, buffer_name, buffer['letter'])
                    reverse_record = g.make_record(reverse(route), pair[::-1], buffer_name, buffer['letter'])
                forwards.append(describe(forward_record, route_id, index))
                backwards.append(describe(reverse_record, route_id, index))
            cases[pair], cases[pair[::-1]] = forwards, backwards

        for pair, records in cases.items():
            assert 3 <= len(records) <= LIMIT
            assert len({tuple(record['simplified']) for record in records}) == len(records)
            for record in records:
                verify_record(record, buffer['letter'])
                verify_insertion(record)
                matching = next(r for r in cases[pair[::-1]] if r['id'] == record['id'])
                assert matching['expanded'] == g.inverse(record['expanded'])
            assert records[0]['expanded'] == buffer['cases'][pair]['expanded']
        assert len(cases) == 378
        output['buffers'][buffer_name] = {'cases': dict(sorted(cases.items()))}
        report['buffers'][buffer_name] = {
            'pairs': len(cases), 'routes': sum(map(len, cases.values())),
            'choiceCounts': dict(Counter(map(len, cases.values()))),
            'pairsWithShorterRouteThanOriginal': sum(
                min(record['moveCount'] for record in records) < records[0]['moveCount']
                for records in cases.values()),
        }
    serialized = json.dumps(output, ensure_ascii=False, separators=(',', ':'))
    (HERE / 'alternatives.json').write_text(serialized + '\n')
    (HERE / 'alternatives-data.js').write_text('window.CORNER_ALTERNATIVES=' + serialized + ';\n')
    (HERE / 'alternatives-verification.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    build()
