"""Publish the desktop HTML interface without replacing the expanded phone guides.

Uses the original local source when available, or the repository's archived source.
Only deployment navigation, shared progress adapters and optimized asset URLs differ.
"""
from pathlib import Path
import json
import re

HERE = Path(__file__).resolve().parent
APP = HERE.parent if HERE.name == 'development' else HERE
SOURCE = APP.parent if (APP.parent / '3style-corner-guide.html').exists() else APP / 'source' / 'desktop'
LAB = SOURCE / 'corner-lab-assets' if (SOURCE / 'corner-lab-assets').exists() else APP / 'source' / 'corner-lab'
DEST = APP / 'guides' / 'desktop'
PAGES = ['3style-corner-guide.html', 'm2-edge-guide.html', '3style-visual-atlas.html']
IMAGE = re.compile(r'memo-assets/[^\s"\'<>\)]+\.(?:png|jpg|jpeg|webp|svg)')


def assets(text):
    def replace(match):
        target = Path('assets') / Path(match[0]).relative_to('memo-assets').with_suffix('.webp')
        if not (APP / target).is_file():
            raise ValueError('Missing optimized desktop image: ' + str(target))
        return '../../' + target.as_posix()
    return IMAGE.sub(replace, text)


def build():
    originals = {name: (SOURCE / name).read_text() for name in PAGES}
    requests = json.loads(re.search(r'const requestedChoices=(\[.*?\]);', originals['m2-edge-guide.html']).group(1))
    ids = json.dumps([item['id'] for item in requests], separators=(',', ':'))
    bridge = ('<script src="../../data.js"></script><script src="../../state.js"></script>'
              '<script>window.CUBE_REQUEST_IDS=' + ids + ';</script>'
              '<script src="../../guide-bridge.js"></script><script src="desktop-store-bridge.js"></script>')
    nav = ('<nav aria-label="Desktop guide navigation" style="padding:12px 18px;font:500 16px/1.5 system-ui">'
           '<a href="3style-corner-guide.html">3-Style desktop guide</a> · '
           '<a href="../../index.html#save">Backups &amp; offline download</a> · '
           '<a href="../3style-corner-guide.html#corner-twist-helper">Corner twists &amp; full-solve helpers</a> · '
           '<a href="https://github.com/justinsuo/speffz-pocket/tree/main/guides/desktop">GitHub source</a></nav>')
    runtime = set()
    DEST.mkdir(parents=True, exist_ok=True)
    for name, original in originals.items():
        runtime.update(re.findall(r'(?:src|href)="corner-lab-assets/([^"#?]+\.(?:js|css))"', original))
        text = assets(original).replace('<head>', '<head>' + bridge, 1)
        text = re.sub(r'(<body[^>]*>)', lambda m: m[0] + nav, text, count=1)
        text = text.replace('</body>', '<script src="../../offline.js"></script></body>')
        (DEST / name).write_text(text)
    for name in sorted(runtime):
        path = DEST / 'corner-lab-assets' / name
        path.parent.mkdir(parents=True, exist_ok=True)
        # Runtime image references, if any, resolve relative to the document.
        path.write_text(assets((LAB / name).read_text()))
    (DEST / 'desktop-store-bridge.js').write_text((HERE / 'desktop-store-bridge.js').read_text())
    print(f'Published desktop source: {len(PAGES)} HTML pages + {len(runtime)} unchanged-interface modules; reused optimized local images.')


if __name__ == '__main__':
    build()
