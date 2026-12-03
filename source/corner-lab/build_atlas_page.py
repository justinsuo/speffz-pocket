"""Rebuild the standalone atlas and its compact in-conversation player."""
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent/'generated'
ROOT.mkdir(exist_ok=True)
INLINE=HERE.parents[1]/'archive/labs/every-corner-case.html'
player=(HERE/'atlas-player.html').read_text()
page=(HERE/'atlas-page-shell.html').read_text().replace('<!-- ATLAS_PLAYER -->',player).replace('<!-- ATLAS_FAMILIES -->',(HERE/'atlas-families.html').read_text())
(ROOT/'3style-visual-atlas.html').write_text(page)
inline_player=player.replace('id="corner-atlas"','id="corner-atlas" data-compact="true"',1)
parts=[inline_player,'<style>',(HERE/'atlas-player.css').read_text(),'</style>']
for name in ['cube-visual.js','atlas-compact.js','atlas-loader.js','atlas-app.js']:
    parts+=['<script>',(HERE/name).read_text(),'</script>']
INLINE.write_text('\n'.join(parts))
assert INLINE.stat().st_size<1000000
print('Built standalone atlas and inline player:',INLINE.stat().st_size,'bytes')
