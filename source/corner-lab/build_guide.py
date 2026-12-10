from pathlib import Path

HERE=Path(__file__).resolve().parent
source=(HERE/'guide-shell.html').read_text()
for marker,name in [('FRONT_FACE_PRIMER','front-face-primer.html'),('ANIMATION_LESSONS','animation-lessons-section.html'),('NOTATION_SECTION','notation-section.html'),('STICKER_TRAVEL_SECTION','sticker-travel-section.html'),('COMMUTATOR_WORKSHOP','commutator-workshop-section.html'),('WORKED_EXAMPLES','worked-examples.html'),('FINGERTRICKS','fingertricks-section.html')]:
    assert '<!-- '+marker+' -->' in source
    source=source.replace('<!-- '+marker+' -->',(HERE/name).read_text())
destination=HERE.parent/'desktop'/'3style-corner-guide.html'
destination.parent.mkdir(exist_ok=True)
destination.write_text(source)
print('Built 3style-corner-guide.html with all seven lesson sections.')
