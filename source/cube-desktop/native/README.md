# Cube Studio for macOS

This is the native host for the existing offline cube lessons. The application
uses AppKit and WebKit, with no Electron, Node, Python, or external server needed
at launch. Both Apple Silicon and Intel Macs running macOS 13 or later are built
by default.

## Build

From the workspace containing `cube-pocket/` and `cube-desktop/`:

```sh
python3 cube-desktop/build.py
```

Build prerequisites are Xcode or the Command Line Tools, Python 3, and Node.
The result is `cube-desktop/dist/Cube Studio.app` plus a ZIP and SHA-256 checksum.
The build copies only the application's explicit runtime allowlist, then compiles
the native host, draws the icon, creates an ad-hoc local signature, and verifies
the resulting signature. It does not upload progress or publish anything.

For an extracted GitHub repository where the runtime is at its root, pass
`--runtime` with that root path. The content-verified offline manifest supplies
the runtime list when the development test manifest is not alongside it.

The local signature supports running the locally built app. It is not an Apple
Developer ID signature or notarization; distribution to another Mac requires
that distinction to remain clear. Do not remove quarantine or change macOS
security settings as part of a build.

## Runtime and saved progress

`LocalLibrary.swift` serves only bundled files on `127.0.0.1:49731`. This fixed
origin lets all lesson frames share storage and retain it across upgrades or
moving the app bundle. The server accepts only GET/HEAD, rejects foreign Host
and Origin values, rejects traversal and symlinks, and has no write endpoint.
If the port is already occupied, the app reports the problem instead of silently
switching origins and appearing to lose the user's progress.

`WKWebsiteDataStore.default()` provides persistent application storage. It is
separate from Safari, Chrome, and the public website. Progress can be imported
through the app's review-and-merge interface and exported with the native Save
panel. Existing browser storage is never scanned or silently copied.

The host injects `window.__CUBE_DESKTOP__ = true` before document scripts. The
web shell and offline module use that flag to skip service-worker caching in
the bundled app. Bundled resources are already available offline and are
served without a stale HTTP cache.

Before the first document request on each launch, the native host removes only
WebKit's disk cache, memory cache, Fetch cache, and service-worker registrations
from this application's website data store. It waits for that operation to
finish before loading the shell. This prevents a worker left by an older build
from serving an older interface after an update. Local storage, session storage,
IndexedDB, cookies, memo selections, uploaded pictures, and learning progress
are not included in that removal; Safari and Chrome data stores are untouched.

## Native interface

Only the main frame at the exact local `desktop.html` address may invoke the
`desktop` message handler. Remote navigations open in the default browser and
cannot access this handler. JSON imports and exports are capped at 64 MB.

```js
window.webkit.messageHandlers.desktop.postMessage({ action: 'import' });
window.webkit.messageHandlers.desktop.postMessage({
  action: 'export', name: 'cube-studio-backup.json', data: jsonText
});
```

The shell provides `DesktopNative.onImport(text)` and
`DesktopNative.onStatus(message)` callbacks. It validates and previews the
import before merging. File > Export calls `DesktopApp.exportBackup()`.
Go menu items call `DesktopApp.navigate('home'|'learn'|'practice'|'memo'|'backups')`.
Find calls `DesktopApp.search()`. Standard copy/paste, file inputs, JavaScript
dialogs, downloads, zoom, and full-screen are available to the existing lessons.

Run the compiled binary with `--self-test` to verify the local library's path,
symlink, and MIME safety checks without opening a window. Actual WebKit behavior
and progress persistence should also be checked in the built application.

Apple's [WKWebView documentation](https://developer.apple.com/documentation/webkit/wkwebview)
describes the embedded web view used by the host.
