# Learning progress backups

This public folder preserves progress snapshots explicitly requested for this cube project. The app keeps working progress in your current browser. GitHub is updated manually, at the checkpoints you choose.

## Save a new checkpoint

1. Open [Cube Pocket → Save](https://justinsuo.github.io/speffz-pocket/index.html#save).
2. Choose **Download latest.json** under GitHub backups.
3. Choose **Upload to GitHub**, sign in to your GitHub account, upload the file to this `progress/` folder, and commit the change. Keep its name `latest.json` (remove an automatic `(1)` suffix if your browser added one).
4. Git history preserves previous committed snapshots. The app does not send new choices or practice results automatically.

If downloading is inconvenient, **Show backup JSON** exposes the same export and **Copy JSON** copies it. You can replace the contents of [`latest.json`](https://github.com/justinsuo/speffz-pocket/edit/main/progress/latest.json) in GitHub’s editor and commit.

## Restore on another device

Open the app’s Save tab and choose **Merge saved GitHub snapshot**, or download `latest.json` and use **Restore or merge a backup**. The GitHub merge compares per-record timestamps and keeps newer local choices and records. It does not overwrite everything with an older snapshot.

The snapshot includes both memo decks, uploaded memo pictures, flashcard reviews and schedules, learning preferences, and the lesson records captured by the current app. Snapshot metadata describes what was actually captured. Browser data on a different phone, browser profile or older hosting origin must be exported from that device/origin separately.

## Earlier inline labs

[`inline-lab-observations.json`](inline-lab-observations.json) preserves the two widget-state events available in this conversation. These records are kept separate because the original embedding host owns their storage. In the BP observation, `completed:true` means playback finished, while `correct:false` records a wrong prediction; it does not mark the lesson mastered.

The exported browser checkpoint may also include positions selected while building or checking the lessons. A saved position alone is not a claim of mastery.

The first captured browser export is recorded in [`initial-capture.json`](initial-capture.json): 32 corner choices, zero edge choices, zero flashcard review records, and five saved lesson records. These are the records actually present, not estimated progress. Later uploads replace `latest.json`; this initial-capture metadata remains historical.
