# Original desktop HTML guides

These three files preserve the original computer guides:

- `3style-corner-guide.html`: the visual 3-Style teacher, shared corner memo pictures, guided scramble/trace/solve examples and ranked selectable constructions per valid pair.
- `m2-edge-guide.html`: the M2 teacher and the desktop's existing memo grids and picture chooser.
- `3style-visual-atlas.html`: the visual ordinary-case atlas.

The files are exact copies of the desktop HTML sources. Their sibling-relative `corner-lab-assets/` and `memo-assets/` paths describe the original desktop layout; this source folder is an archive, not a second runnable deployment. Controllers, styles, templates, verification data and tests are preserved in [`../corner-lab/`](../corner-lab/). Full image masters are not required or duplicated here: the repository includes the optimized pictures in [`../../assets/`](../../assets/) and their mapping/credits in [`../memo/`](../memo/).

Use [the published desktop guide](https://justinsuo.github.io/speffz-pocket/guides/desktop/3style-corner-guide.html), or serve the repository and open `guides/desktop/3style-corner-guide.html`. `development/build-desktop-guide.py` packages these sources for that route, adapting asset paths and hosted browser-storage integration while retaining the desktop interface. The existing `guides/3style-corner-guide.html` remains the separate expanded course guide.

Browser memo choices and preferred algorithms are not embedded in these source copies. They remain in browser storage until exported. Use the guide's backup controls and the repository's manual progress-backup workflow to transfer or preserve new learning progress.
