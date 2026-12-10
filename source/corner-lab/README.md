# Desktop corner laboratory source

This directory preserves the current desktop guide's controllers, styles, mathematical generators, datasets, templates and tests. The matching original HTML files are in [`../desktop/`](../desktop/). The published desktop teacher is [`../../guides/desktop/3style-corner-guide.html`](../../guides/desktop/3style-corner-guide.html); the existing expanded course guide remains separate.

`generate_cases.py` and `verify_cases.py` implement the original case corpus and independent checks. `build_alternatives.py` derives and ranks distinct, phase-compatible constructions for every valid ordinary pair under both supported buffers. `test-alternatives.py` checks all 15,702 generated routes using geometric stickers and independent cubie tables, including exact inverse routes and restoration of unaffected pieces. `build_atlas_data.py`, `build_examples.py`, and `build_scramble_examples.py` derive other constructions and traces. These scripts use paths relative to this directory.

`build_guide.py` assembles the checked-in templates into `source/desktop/3style-corner-guide.html`. Those templates include the memo-picture cards, shared memo bridge, alternative-algorithm chooser and saved per-pair preferences. The original desktop HTML is preserved without hosting substitutions. Publication uses the separate `development/build-desktop-guide.py` adapter to package its dependencies, reuse optimized pictures and connect the hosted app's storage. Do not replace the separate expanded course guide wholesale with desktop output: its corner-twist helpers and other integrations remain available there.

DOM tests require `linkedom`; `CORNER_QA_DOM` may specify its module location. Run these from the repository root:

```sh
PYTHONDONTWRITEBYTECODE=1 python3 source/corner-lab/test-alternatives.py
node source/corner-lab/test-memo-host.cjs
node source/corner-lab/test-alternatives-ui.cjs
node source/corner-lab/test-corner-memo.cjs
node source/corner-lab/test-guide.cjs
node source/corner-lab/test-worked-examples.cjs
node source/corner-lab/test-commutator-workshop.cjs
node source/corner-lab/test-memo-scopes.cjs
```

Archived DOM tests read the HTML from `source/desktop/` and controllers from this directory. The memo-scope test checks source sprite coordinates against the optimized mappings in `source/memo/vocabulary.json`, then verifies the corresponding files in the repository's `assets/`. `CORNER_QA_ASSETS_ROOT` can select another packaged app root. Generated test illustrations go to the operating system's temporary directory. The prior three `qa-*.svg` reference illustrations remain preserved, but new preview screenshots and machine-specific cache files are excluded.

The alternatives are sorted by simplified face-turn count, then setup length and teaching simplicity; ties favor fewer F/B/L turns before deterministic move order. The default shortlist includes routes within two turns of the shortest found. The search covers three-move insertion / one-face interchange constructions and their setups; it is not an exhaustive catalog of all commutator families or a speed ranking. Stable route IDs retain previous saved preferences, including the original teaching route.
