#!/usr/bin/env python3
"""Package the existing cube lessons and picture banks for the mobile site.

Original lesson files and image masters are never changed. Run from any directory.
Only assets referenced by the published lessons or photo bank are copied.
"""
from pathlib import Path
import json
import re
import subprocess

import argparse
import os

parser=argparse.ArgumentParser(description='Legacy picture-bank rebuild; requires the original guides and image masters.')
parser.add_argument('--legacy-project',type=Path,required=True,help='Folder containing original guides, corner-lab-assets and memo-assets masters')
parser.add_argument('--output',type=Path,required=True,help='Separate generated app directory; do not overwrite the maintained application')
args=parser.parse_args()
HERE=args.output.resolve()
ROOT=args.legacy_project.resolve()
HERE.mkdir(parents=True,exist_ok=True)
SHARP=os.environ.get('SHARP_MODULE','sharp')
GUIDE_NAMES = ['m2-edge-guide.html', '3style-corner-guide.html', '3style-visual-atlas.html']
IMAGE_REF = re.compile(r'memo-assets/[^\s"\'<>\)]+\.(?:png|jpg|jpeg|webp|svg)')


def main():
    original = (ROOT / GUIDE_NAMES[0]).read_text()
    banks = {name: json.loads(raw) for name, raw in re.findall(
        r'<script type="application/json" id="([^"]+)">(.*?)</script>', original)}
    requested = json.loads(re.search(r'const requestedChoices=(\[.*?\]);', original).group(1))
    seeds = {entry['pair']: entry['word'] for entry in requested}
    photos = banks['memo-photo-data']
    sources = set(photo['src'] for photo in photos.values())
    guide_sources = {name: (ROOT / name).read_text() for name in GUIDE_NAMES}
    runtime = set()
    for text in guide_sources.values():
        sources.update(IMAGE_REF.findall(text))
        runtime.update(re.findall(r'(?:src|href)="(corner-lab-assets/[^"#]+\.(?:js|css))"', text))
    # The bundled guides use explicit scripts, with no dynamic source imports.
    runtime_sources = {name: (ROOT / name).read_text() for name in sorted(runtime)}
    for text in runtime_sources.values():
        sources.update(IMAGE_REF.findall(text))
    missing = [name for name in sources if not (ROOT / name).is_file()]
    if missing:
        raise ValueError('Missing source pictures: ' + ', '.join(missing))

    mapping = {name: 'assets/' + str(Path(name).relative_to('memo-assets').with_suffix('.webp')) for name in sorted(sources)}
    jobs = [{'src': str(ROOT / src), 'dest': str(HERE / dest)} for src, dest in mapping.items()]
    for job in jobs:
        Path(job['dest']).parent.mkdir(parents=True, exist_ok=True)
    program = r'''
const fs = require('node:fs');
const sharp = require(process.argv[1]);
const jobs = JSON.parse(fs.readFileSync(0, 'utf8'));
(async () => {
  for (let i = 0; i < jobs.length; i += 4) {
    await Promise.all(jobs.slice(i, i+4).map(async ({src,dest}) => {
      if (fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= fs.statSync(src).mtimeMs) return;
      await sharp(src).rotate().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true})
        .webp({quality:78,effort:4}).toFile(dest);
    }));
  }
})().catch(error => { console.error(error.message); process.exit(1); });
'''
    subprocess.run(['node', '-e', program, str(SHARP)], input=json.dumps(jobs), text=True, check=True)

    data = {
        'alphabet': 'ABCDEFGHIJKLMNOPQRSTUVWX',
        'edge': banks['memo-pair-data'],
        'corner': banks['memo-corner-data'],
        'photos': {word: dict(photo, src=mapping[photo['src']]) for word, photo in photos.items()},
        'seeds': {'edge': {}, 'corner': seeds},
        # Only explicit new requests may replace an existing saved selection.
        'requestedChoices': [{key: entry[key] for key in ('id', 'pair', 'word')}
                             for entry in requested if entry.get('applyInBridge') is True],
    }
    (HERE / 'data.js').write_text('window.CUBE_DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')

    def substitute_assets(text, prefix):
        return IMAGE_REF.sub(lambda match: prefix + mapping[match.group(0)], text)

    for name, text in guide_sources.items():
        text = substitute_assets(text, '../')
        return_link = '<nav aria-label="Pocket navigation" style="padding:12px 18px;font:500 16px/1.5 system-ui"><a href="../index.html">Cube Pocket · flashcards and your progress</a></nav>'
        text = re.sub(r'(<body[^>]*>)', r'\1' + return_link, text, count=1)
        target = HERE / 'guides' / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text)
    for name, text in runtime_sources.items():
        target = HERE / 'guides' / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(substitute_assets(text, '../../'))

    report = {
        'edgePairs': len(data['edge']), 'cornerPairs': len(data['corner']),
        'edgeOptions': sum(map(len, data['edge'].values())),
        'cornerOptions': sum(map(len, data['corner'].values())),
        'photos': len(photos), 'imageSources': len(mapping), 'savedCornerSelections': len(seeds),
        'sourceImageBytes': sum((ROOT / src).stat().st_size for src in mapping),
        'publishedImageBytes': sum((HERE / dest).stat().st_size for dest in mapping.values()),
        'guideRuntimeFiles': sorted(runtime),
        'guidePages': GUIDE_NAMES,
        'sourceChoiceRequests': len(requested),
        'missingPictureOptions': [f'{pair}: {option["word"]}' for pair, options in data['corner'].items() for option in options
                                  if re.sub(r'\s+', ' ', option['word'].strip()).lower() not in photos],
        'migration': {'browserStorageKey': 'm2-guide-memo-v2', 'backupFormat': 'cube-memo-choices', 'backupVersion': 2,
                      'note': 'Seeds preserve conversation requests. Additional browser choices need legacy import or browser transfer; they are not present in source HTML.'},
    }
    (HERE / 'asset-report.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({k: v for k, v in report.items() if k not in ['guideRuntimeFiles', 'migration', 'missingPictureOptions']}, indent=2))
    if report['missingPictureOptions']:
        raise ValueError('Corner options without pictures: ' + str(report['missingPictureOptions'][:10]))


if __name__ == '__main__':
    main()
