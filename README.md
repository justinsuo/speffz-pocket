# Cube Studio · Speffz Pocket

A visual, offline-capable Rubik’s Cube blindfold-learning app: M2 edges, corner 3-Style, and a personal letter-pair vocabulary.

**[Your desktop 3-Style guide](https://justinsuo.github.io/speffz-pocket/guides/desktop/3style-corner-guide.html) · [Open the app](https://justinsuo.github.io/speffz-pocket/) · [Visual commutator teacher](https://justinsuo.github.io/speffz-pocket/commutator-examples.html) · [Complete corner guide](https://justinsuo.github.io/speffz-pocket/guides/3style-corner-guide.html)**

## Desktop app

[Open the desktop workspace](https://justinsuo.github.io/speffz-pocket/desktop.html) or [download Cube Studio for macOS](https://github.com/justinsuo/speffz-pocket/releases/tag/v1.0.7).

Cube Studio is a native Mac app with an organized sidebar, focused lesson screens, quick search (Command-K), full A–X memo grids, flashcards, progress dashboard, and native backup import/export. All lessons, cube animations and images are bundled for offline use. Optional videos and external websites still need internet. Edge speech uses an installed device voice.

The application supports Apple Silicon and Intel Macs with macOS 13 or later. The downloadable build has a local ad-hoc signature; it is not Apple notarized. Source and reproducible build instructions are in [source/cube-desktop/native/README.md](source/cube-desktop/native/README.md). From a clone on a Mac: `python3 source/cube-desktop/build.py --runtime .`.

Browser progress and native-app progress are separate. Import a full Cube Pocket backup through **Progress & backups** to bring current choices across. Imported files are validated and previewed before merging. Newer local choices are protected. The 35 explicit memo choices already recorded in the project are included; the older GitHub snapshot is available through a separate preview/merge action. Nothing uploads automatically.

## What is saved here

- The complete maintained HTML/CSS/JavaScript application, its offline worker, and all optimized picture assets.
- M2 setups, C/W and I/S exception practice, parity, notation and Speffz addresses.
- Corner 3-Style construction, five guided examples, scramble/trace/solve lessons, corner twists, orientation pairs, and the matching M2 + UFR parity finish.
- The desktop `3style-corner-guide.html` interface, with memo-photo selection inside lessons and 15–30 ranked, selectable algorithms for every ordinary case in each supported corner buffer (15,702 verified routes across UFR and UBL). The recommendation appears first; shorter alternatives form a shortlist and every searched route remains available. Ranking uses executed face-turn count, then setup/teaching simplicity, with R/U/D turns favored in ties—not measured execution speed or a global optimum. Preferred algorithms save per pair and buffer, and existing favorites remain intact. Every example shows its saved memo photo or a clearly labeled pictured suggestion beside the animated cube; suggestions are saved only when chosen.
- The 378 ordinary-case explorer for each supported corner buffer; teaching constructions and independent verification tools.
- A dedicated Fingertricks section with moving cube demonstrations, hand diagrams, per-move finger cues, BP insertion/commutator practice, and saved practice checkpoints.
- A 12-chapter course, 111 practice questions, review schedules and learning checkpoints.
- Separate A–X edge-sound and corner-image vocabulary grids, custom choices, reselection, and 3,551 pictured corner options.
- Twelve earlier interactive labs in [the archive](archive/labs/index.html).
- Development tests and builders, original corner-teaching source/templates, vocabulary data, and image-source credits.
- Your exported progress snapshot at [`progress/latest.json`](progress/latest.json), with 32 chosen corner images and five saved lesson records in the initial capture. Its `exportedAt` field records how current each subsequent backup is.

Git commits preserve changes to the app and to committed progress snapshots. The repository is public, including any committed vocabulary choices and progress files.

## Progress and phone use

The desktop-style web guide shares choices and algorithm preferences with the app on this GitHub Pages origin. The local `file://` guide stays unchanged and keeps its own browser storage; use a progress backup to transfer choices between the local file and hosted site.

The app saves choices, review history, custom pictures and lesson checkpoints in the current browser. Use **Save → Download my backup**, then **Restore or merge a backup** on another device. These are separate from the downloaded offline app files.

The committed [`progress/latest.json`](progress/latest.json) is a snapshot, not a live view of browser storage. New browser changes are not automatically committed to GitHub by this static app. The `progress/` documentation describes the captured snapshot and how to refresh or restore it.

For offline use, choose **Save → Download full library** (or **Download update**) and wait for **Ready offline**. On your phone, add the app to the home screen. Videos and external reference websites still require a connection.

Choose **Cube style** beside the player controls for classic black plastic, bright stickerless, white plastic, or pastel stickerless. The selected look is shared across the visual lessons and included in progress backups. Changing it preserves the current move, camera, and tracking mode.

The pair and atlas players start from each selected algorithm’s exact inverse scramble and solve it. Choose **Show hidden numbers** to see 1, 2 and 3 through a solid cube, or **Transparent cube** to reveal the tracked sticker surfaces too. Hidden stickers use square badges with a BACK label; visible stickers use circles. Family examples label each setup, core block and undo, including cancellation boundaries.

## Learn by following the pieces

Start **BP → See the insertion** in the [commutator teacher](https://justinsuo.github.io/speffz-pocket/commutator-examples.html). Predict each destination before playing **Open → Load → Close**. The entrance marker, moving sticker trail, highlighted interchange layer and restoration map show why the insertion works. **Put them together** demonstrates why the reverse route can carry a different sticker after the interchange.

Examples BP, DG, AH, PH and AX introduce loading direction, interchange-first order, the Down layer and setup moves. The algorithm strip is optional; the cube mathematics checks actual sticker destinations and every surrounding piece.

## Repository layout

| Location | Contents |
| --- | --- |
| Root pages and scripts | Maintained application and visual teacher |
| `guides/desktop/` | The computer guide, memo-grid companion and visual atlas, published with their original layout |
| `guides/` | Expanded M2/corner guides, twist/full-solve helpers and visual atlas |
| `source/desktop/` | Unmodified local HTML source for the computer guides |
| `assets/` | Optimized local images used by the app |
| `development/` | Current tests, offline-manifest builder and static packaging tools |
| `source/corner-lab/` | Original mathematical generators, templates, source datasets and legacy tests |
| `source/memo/` | Complete vocabulary/image mapping, choice-expansion records and credits |
| `archive/labs/` | Earlier standalone interactive lessons |
| `progress/` | Exported learning-progress snapshots and restoration instructions |
| `repository-files.json` | Explicit list of source/archive files preserved in this repository |

The complete source archive is available through GitHub’s **Code → Download ZIP**. It is preserved in the repository separately from the smaller offline lesson library downloaded by the app.

## Run and check

No application build step or server account is required. From the repository root:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. Current checks use Node.js and Python 3:

```sh
node development/test-state.cjs
node development/test-desktop-store-bridge.cjs
CORNER_QA_DOM=/path/to/linkedom node development/test-desktop-publish.cjs
node development/test-github-backup.cjs
node development/test-repository-archive.cjs
node development/test-lesson-data.cjs
node development/test-mechanism-model.cjs
node development/test-mechanism-renderer.cjs
node development/test-visual-lessons.cjs
node development/test-course.cjs
node development/test-challenges.cjs
node development/test-guide-finishes.cjs
node development/test-twists.cjs
node development/test-twist-helper-ui.cjs
python3 development/build-offline-manifest.py
node development/test-offline.cjs
node development/test-pages-package.cjs
```

Regenerate the offline manifest after changing runtime files so cached downloads receive a verified update. [Development notes](development/README.md) explain source generators and the distinction between the offline runtime and this source archive.

## Sources and scope

The guides link their tutorial and reference sources next to the material they support. The local cube models check exact sticker effects, inverse solutions and restoration of unaffected pieces. The algorithms prioritize understandable teaching constructions; they are not an assertion of optimal speed algorithms.

The archive preserves project artifacts and a factual [feature record](docs/FEATURES.md). It does not contain the full chat transcript, private hosting credentials or unrelated projects. Photo credits remain in [`source/memo/image-credits/`](source/memo/image-credits/); inclusion in this learning tool does not transfer ownership of third-party images.

Choose **Play with cube** beside a lesson cube to try your own turns from the current position. The free-play view offers animated face turns, undo/redo, a move-sequence input, speed and appearance controls, and the tracked stickers. **Return to example** closes free play and returns to the same paused lesson step. Experiments do not change saved progress or algorithm choices.
