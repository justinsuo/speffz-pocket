"""Copy only public app runtime files into the existing Pages checkout."""
from pathlib import Path
import shutil
import argparse
SOURCE=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description='Copy runtime files into a separate static-host directory.')
parser.add_argument('destination', type=Path)
DEST=parser.parse_args().destination.resolve()
if DEST == SOURCE or DEST in SOURCE.parents:raise SystemExit('Choose a separate destination directory.')
DEST.mkdir(parents=True,exist_ok=True)
files=['index.html','styles.css','data.js','state.js','app.js','sync.js','guide-bridge.js','manifest.webmanifest','sw.js','icon.svg','icon-192.png','icon-512.png','commutator-examples.html','lessons.css','lessons.js','lesson-data.js','lesson-cube.js','mechanism-model.js','mechanism-coach.js','mechanism-coach.css','learn.html','learn.js','learn.css','curriculum.js','challenge.html','challenges.js','challenges.css','offline.js','offline.css','offline-manifest.json','offline-documents.json']
files += ['desktop.html','desktop.css','desktop.js','desktop-focus.js','desktop-progress.js','saved-progress.json']
for name in files:
    if not (SOURCE/name).is_file():raise SystemExit('Missing runtime file: '+name)
for name in files:shutil.copy2(SOURCE/name,DEST/name)
for name in ['assets','guides']:shutil.copytree(SOURCE/name,DEST/name,dirs_exist_ok=True)
(DEST/'.nojekyll').write_text('')
print('Prepared direct GitHub Pages app with',len(files),'root files plus pictures and guides.')
