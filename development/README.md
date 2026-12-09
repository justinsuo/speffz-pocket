# Development and preservation notes

The maintained application is at the repository root. Tests in this directory resolve their application input paths there, so run them from any working directory. Most use Node’s built-in modules. The desktop publication DOM check additionally needs `linkedom`, resolved normally or via `CORNER_QA_DOM`. The offline-manifest builder also needs Python 3.

`test-pages-package.cjs` defines the runtime publication list used by the offline builder. Source archives and progress snapshots belong to the repository but need not be part of the phone’s offline lesson pack. Keep these two lists separate. Download the complete source archive through GitHub’s repository ZIP; it is not added to the phone’s offline lesson pack.

`build-offline-manifest.py` gives local scripts/styles content revisions, reconstructs the exact HTML envelope and hashes the offline resources. Run it only after finishing runtime edits. `test-offline.cjs` verifies completed downloads, restarts, corrupt content, interrupted updates, repair, and retention of the previous working library.

`package_pages.py DESTINATION` copies the runtime into a separate directory for another static host. It does not copy this development archive or personal progress. The repository itself already serves the maintained GitHub Pages site.

`build_assets.py --legacy-project FOLDER --output FOLDER` preserves the earlier image/guide packaging workflow. It requires the original PNG/JPEG masters and legacy guides and the `sharp` Node package (or a `SHARP_MODULE` location). The masters are not needed to run, modify or restore this app; all final optimized pictures are in `assets/`. Use a separate output directory: this legacy builder predates later guide integrations.

`source/corner-lab/` retains the original generators, mathematical data, HTML templates and tests. Python generator outputs are historical construction artifacts; inspect differences before incorporating them into the maintained guide. Its DOM-oriented legacy tests additionally require `linkedom`, resolved normally or via `CORNER_QA_DOM`. Generated screenshots use the operating system’s temporary directory.

Private-host sync tests and backend configuration are intentionally not part of this static GitHub Pages project. A local browser save or exported snapshot does not imply automatic cross-device synchronization.

`node development/validate-progress.cjs progress/latest.json` validates a saved snapshot against the real state model in isolated memory, checks its vocabulary/reviews/lesson records survive import unchanged, and prints counts without modifying browser progress.

`build-desktop-guide.py` reproduces `guides/desktop/` from `source/desktop/` and `source/corner-lab/`, retaining the computer guide layout while reusing optimized `assets/` and injecting the shared hosted-progress bridge. Run this builder before rebuilding the offline manifest. `desktop-store-bridge.js` is hosted-only; the original local HTML keeps its legacy storage owner.

Desktop checks: `node development/test-desktop-progress.cjs` and `node development/test-desktop-shell.cjs` (the latter needs Linkedom). The desktop host source is in `source/cube-desktop/`. Native builds copy only the runtime allowlist, compile for both Mac architectures, and verify the application signature. Browser and native app storage are separate; manual backup import/export is the supported transfer workflow.
