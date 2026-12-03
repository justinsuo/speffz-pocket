# Original corner laboratory source

This directory preserves the mathematical generators, source datasets, component templates and earlier tests from which the corner guides and atlas were built. The maintained app and guides are in the repository root and `guides/`; these files preserve how the teaching examples were developed.

`generate_cases.py` and `verify_cases.py` implement the case corpus and independent checks. `build_atlas_data.py`, `build_examples.py`, and `build_scramble_examples.py` derive teaching constructions and exercise traces. `verify_javascript.cjs` checks the same records with the JavaScript sticker model. These scripts use paths relative to this directory.

The HTML builders write assembled legacy guide pages into `source/generated/`. The inline workshop/atlas builders can refresh their archived labs. Do not replace the maintained guides wholesale with these legacy outputs: later integrations, corner-twist helpers and offline support were added to the maintained copies.

Legacy DOM tests require `linkedom` (`CORNER_QA_DOM` may specify its module location). Current end-to-end model/controller checks are maintained in `development/` and are the primary verification entry points.
