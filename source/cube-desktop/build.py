#!/usr/bin/env python3
"""Build Cube Studio.app from its explicit offline runtime and native Swift source.

Requires a Mac with Xcode/Command Line Tools, Python 3 and Node for the build.
The produced application requires none of those tools at launch.
"""
from pathlib import Path
import argparse
import hashlib
import json
import os
import plistlib
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
WORKSPACE = ROOT.parent
VERSION = "1.0.4"


def run(*args, **kwargs):
    subprocess.run([str(a) for a in args], check=True, **kwargs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", type=Path, default=WORKSPACE / "cube-pocket")
    parser.add_argument("--arch", choices=["universal", "arm64", "x86_64"], default="universal")
    parser.add_argument("--no-zip", action="store_true")
    parser.add_argument("--output", type=Path, default=ROOT / "dist", help="Build output directory")
    options = parser.parse_args()
    source = options.runtime.resolve()
    if not (source / "desktop.html").is_file():
        raise SystemExit("Missing desktop.html. Build the desktop web shell before packaging the app.")
    output = options.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    app = output / "Cube Studio.app"
    # Only replace this generator's own output bundle; never touch installed apps.
    if app.exists():
        shutil.rmtree(app)
    contents = app / "Contents"
    macos, resources = contents / "MacOS", contents / "Resources"
    macos.mkdir(parents=True)
    library = resources / "Library"
    library.mkdir(parents=True)
    test_manifest = source / "test-pages-package.cjs"
    if test_manifest.is_file():
        names = json.loads(subprocess.check_output(["node", "-e", "process.stdout.write(JSON.stringify(require('./test-pages-package.cjs').publishFiles()))"], cwd=source, text=True))
    else:
        manifest = json.loads((source / "offline-manifest.json").read_text())
        names = [item["path"] for item in manifest["resources"]] + ["offline-manifest.json"]
    # The desktop shell is also included when packaging older publication lists.
    names += [name for name in ("desktop.html", "desktop.css", "desktop.js", "desktop-progress.js", "desktop-focus.js", "desktop-focus.css", "saved-progress.json") if (source / name).is_file()]
    names = sorted(set(names))
    for name in names:
        relative = Path(name)
        candidate = source / relative
        if relative.is_absolute() or ".." in relative.parts or not candidate.is_file() or candidate.is_symlink():
            raise SystemExit("Unsafe or missing runtime path: " + name)
        if not candidate.resolve().is_relative_to(source):
            raise SystemExit("Runtime path leaves source: " + name)
        destination = library / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(candidate, destination)
    # Builds can be verified without trusting metadata in the source tree.
    manifest = {name: hashlib.sha256((library / name).read_bytes()).hexdigest() for name in names}
    (resources / "library-checksums.json").write_text(json.dumps(manifest, indent=2) + "\n")
    metadata = {
        "CFBundleName": "Cube Studio", "CFBundleDisplayName": "Cube Studio",
        "CFBundleIdentifier": "com.justinsuo.CubeStudio", "CFBundleExecutable": "CubeStudio",
        "CFBundlePackageType": "APPL", "CFBundleShortVersionString": VERSION,
        "CFBundleVersion": VERSION, "CFBundleIconFile": "CubeStudio.icns",
        "LSMinimumSystemVersion": "13.0", "NSHighResolutionCapable": True,
        "NSSupportsAutomaticGraphicsSwitching": True,
        "NSHumanReadableCopyright": "Cube Studio — personal cube learning studio",
        "NSAppTransportSecurity": {"NSAllowsLocalNetworking": True},
    }
    with (contents / "Info.plist").open("wb") as handle:
        plistlib.dump(metadata, handle)
    with tempfile.TemporaryDirectory(prefix="cube-studio-build-") as temporary:
        temp = Path(temporary)
        cache = temp / "module-cache"
        binaries = []
        for architecture in (["arm64", "x86_64"] if options.arch == "universal" else [options.arch]):
            binary = temp / ("CubeStudio-" + architecture)
            run("xcrun", "swiftc", "-swift-version", "5", "-O", "-target", architecture + "-apple-macos13.0", "-module-cache-path", cache,
                ROOT / "native/LocalLibrary.swift", ROOT / "native/main.swift", "-framework", "AppKit", "-framework", "WebKit", "-o", binary)
            binaries.append(binary)
        if len(binaries) == 2:
            run("lipo", "-create", *binaries, "-output", macos / "CubeStudio")
        else:
            shutil.copyfile(binaries[0], macos / "CubeStudio")
        (macos / "CubeStudio").chmod(0o755)
        run(macos / "CubeStudio", "--self-test")
        generator = temp / "IconMaker"
        run("xcrun", "swiftc", "-module-cache-path", cache, ROOT / "native/Icon.swift", "-framework", "AppKit", "-o", generator)
        iconset = temp / "CubeStudio.iconset"
        run(generator, iconset)
        run("iconutil", "-c", "icns", iconset, "-o", resources / "CubeStudio.icns")
    run("codesign", "--force", "--sign", "-", "--timestamp=none", app)
    run("codesign", "--verify", "--deep", "--strict", app)
    total = sum((library / name).stat().st_size for name in names)
    print(f"Built {app.name}: {options.arch}, {len(names)} offline resources, {total / 1024 / 1024:.1f} MB.")
    if not options.no_zip:
        archive = output / f"Cube-Studio-{VERSION}-macOS.zip"
        if archive.exists():
            archive.unlink()
        run("ditto", "-c", "-k", "--sequesterRsrc", "--keepParent", app, archive)
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        (output / (archive.name + ".sha256")).write_text(digest + "  " + archive.name + "\n")
        print(f"Packaged {archive.name} ({archive.stat().st_size / 1024 / 1024:.1f} MB).")


if __name__ == "__main__":
    main()
