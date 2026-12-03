from pathlib import Path
import json
HERE=Path(__file__).resolve().parent
DEST=HERE.parents[1]/'archive/labs/speffz-commutator-workshop.html'
data=json.loads((HERE/'scramble-example-data.json').read_text())
cases={}
for pair in ['DG','AH','PH']:
 s=next(s for e in data['examples'] for s in e['solutions'] if s['pair']==pair)
 cases[pair]={k:s[k] for k in ['pair','targets','A','B','order','setup','expanded','insertionFrom','insertionTo','interchangeFrom','interchangeTo','interchangeFace']}
model=(HERE/'cube-visual.js').read_text()
# Keep the mathematical model shared with the independently checked guide.
parts=[(HERE/'commutator-workshop-shell.html').read_text(),'<script>\nif (!window.CubeLab) {\n'+model+'\n}\n</script>', '<script>window.COMMUTATOR_WORKSHOP_CASES='+json.dumps(cases,separators=(',',':'))+';</script>', '<script>\n'+(HERE/'discovery-view.js').read_text()+'\n</script>','<script>\n'+(HERE/'commutator-workshop.js').read_text()+'\n</script>']
fragment='\n'.join(parts)+'\n'
DEST.write_text(fragment)
(HERE/'commutator-workshop-section.html').write_text('<section id="build-your-commutator">\n'+fragment+'</section>\n')
print('Built shared Speffz workshop:',DEST)
