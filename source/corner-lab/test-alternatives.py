"""Independent regression checks for the generated selectable constructions."""
import json
from pathlib import Path
from generate_cases import inverse
from verify_cases import verify_record
from build_alternatives import verify_insertion

HERE = Path(__file__).resolve().parent
base = json.loads((HERE / 'cases.json').read_text())
alternatives = json.loads((HERE / 'alternatives.json').read_text())
total = 0
for name, buffer in base['buffers'].items():
    cases = alternatives['buffers'][name]['cases']
    assert set(cases) == set(buffer['cases'])
    for pair, records in cases.items():
        assert 3 <= len(records) <= 8
        assert records[0]['id'] == 'original'
        assert records[0]['expanded'] == buffer['cases'][pair]['expanded']
        assert len({record['id'] for record in records}) == len(records)
        assert len({tuple(record['simplified']) for record in records}) == len(records)
        for record in records:
            assert record['pair'] == pair and record['buffer'] == name
            assert record['name'] and record['description']
            verify_record(record, buffer['letter'])
            verify_insertion(record)
            backward = next(r for r in cases[pair[::-1]] if r['id'] == record['id'])
            assert backward['expanded'] == inverse(record['expanded'])
            total += 1
en = alternatives['buffers']['UFR']['cases']['EN']
assert len(en) >= 3
assert len({tuple(record['A']) for record in en}) >= 3
assert len({tuple(record['setup']) for record in en}) >= 3
assert 'EN' not in alternatives['buffers']['UBL']['cases'], 'E is part of the UBL buffer'
print(f'PASS: {total} selectable routes across both 378-case buffers; exact sticker cycles, all edges restored, independent cubie checks, valid insertion layer, unique sequences, stable inverse IDs, original lessons preserved, and distinct EN constructions.')
