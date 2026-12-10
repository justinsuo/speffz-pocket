/* Static-host audit. Run from any directory; does not publish or inspect browser data. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const rootFlag = process.argv.indexOf('--root');
const ROOT = rootFlag < 0 ? require('node:path').resolve(__dirname,'..') : path.resolve(process.argv[rootFlag + 1] || '.');
const BASE = 'https://justinsuo.github.io/speffz-pocket/';
const ROOT_FILES = [
  'desktop.html', 'desktop.css', 'desktop.js', 'desktop-focus.js', 'desktop-progress.js', 'saved-progress.json',
  'index.html', 'styles.css', 'data.js', 'state.js', 'app.js', 'sync.js',
  'guide-bridge.js', 'manifest.webmanifest', 'sw.js', 'icon.svg',
  'icon-192.png', 'icon-512.png', 'commutator-examples.html',
  'lesson-data.js', 'lesson-cube.js', 'mechanism-model.js', 'mechanism-coach.js', 'mechanism-coach.css', 'lessons.js', 'lessons.css',
  'learn.html', 'learn.js', 'learn.css', 'curriculum.js',
  'challenge.html', 'challenges.js', 'challenges.css',
  'offline.js', 'offline.css', 'offline-manifest.json', 'offline-documents.json'
];

function tree(dir) {
  const out = [];
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const name = path.posix.join(dir, entry.name);
    assert(!entry.isSymbolicLink(), 'Publish tree must not follow a symlink: ' + name);
    if (entry.isDirectory()) out.push(...tree(name));
    else if (entry.isFile()) out.push(name);
  }
  return out;
}
function publishFiles() {
  const result = [...ROOT_FILES, ...tree('assets'), ...tree('guides')];
  if (fs.existsSync(path.join(ROOT, '.nojekyll'))) result.push('.nojekyll');
  for (const name of result) {
    assert(fs.statSync(path.join(ROOT, name)).isFile(), 'Missing publish file: ' + name);
    assert(!/(?:^|\/)(?:\.git|\.openai|node_modules|test[^/]*|\.env[^/]*|.*backup.*)(?:\/|$)/i.test(name), 'Non-runtime file in publish tree: ' + name);
    assert(!/\.(?:py|cjs|jsonl|log|map|ts|tsx)$/.test(name), 'Source/private record unexpectedly selected: ' + name);
  }
  return [...new Set(result)].sort();
}
// Repository preservation is intentionally separate from the phone's offline pack.
function repositoryFiles(baseRoot = ROOT) {
  const localArchive = path.join(baseRoot, 'repository-content');
  const archiveRoot = fs.existsSync(path.join(localArchive, 'repository-files.json')) ? localArchive : baseRoot;
  const manifest = path.join(archiveRoot, 'repository-files.json');
  if (!fs.existsSync(manifest)) return { root: archiveRoot, names: [] };
  assert(!fs.lstatSync(manifest).isSymbolicLink(), 'Archive manifest must not be a symlink');
  assert(fs.statSync(manifest).size < 100 * 1024 * 1024, 'Archive manifest is oversized');
  const names = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  assert(Array.isArray(names) && names.length && names.every(name => typeof name === 'string'), 'Archive manifest must be a nonempty path array');
  assert.deepEqual(names, [...new Set(names)].sort(), 'Archive manifest must be sorted and unique');
  assert(names.includes('repository-files.json'), 'Archive manifest must include itself');
  const rootFiles = new Set(['README.md', '.gitignore', 'repository-files.json']);
  const directories = new Set(['development', 'source', 'archive', 'docs', 'progress']);
  for (const name of names) {
    const parts = name.split('/');
    assert(name && !/[\\\x00-\x1f]/.test(name) && !path.posix.isAbsolute(name) && path.posix.normalize(name) === name && parts.every(part => part && part !== '.' && part !== '..'), 'Unsafe source archive path: ' + name);
    assert(rootFiles.has(name) || parts.length > 1 && directories.has(parts[0]), 'Unexpected source archive destination: ' + name);
    assert(!parts.some(part => ['.git', '.openai', 'node_modules', '__pycache__'].includes(part) || /^\.env(?:\.|$)/.test(part)), 'Private source archive path: ' + name);
    let full = archiveRoot;
    for (const part of parts) {
      full = path.join(full, part);
      assert(!fs.lstatSync(full).isSymbolicLink(), 'Source archive must not follow symlinks: ' + name);
    }
    assert(fs.statSync(full).isFile(), 'Archive entry must be a file: ' + name);
    assert(fs.statSync(full).size < 100 * 1024 * 1024, 'GitHub file limit exceeded: ' + name);
    if (name === '.gitignore' || /\.(?:md|txt|html|css|js|cjs|mjs|json|py|svg|webmanifest)$/.test(name)) {
      const content = fs.readFileSync(full, 'utf8');
      assert(!/\/(?:Users|private)\/|\/home\/[A-Za-z0-9_.-]+\//.test(content), 'Private absolute host path in archive: ' + name);
      assert(!/\b(?:ghp_|github_pat_|sk-proj-)[A-Za-z0-9_]{12,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\bBearer [A-Za-z0-9_\-.]{24,}/.test(content), 'Credential material in archive: ' + name);
    }
  }
  return { root: archiveRoot, names };
}

function checkProgressRead(code) {
  const fetches = code.match(/\bfetch\s*\(/g) || [];
  if (!fetches.length) return;
  assert.equal(fetches.length, 1, 'Progress controller may only read one public snapshot endpoint');
  assert(/\bconst\s+SNAPSHOT_URL\s*=\s*['"]https:\/\/raw\.githubusercontent\.com\/justinsuo\/speffz-pocket\/main\/progress\/latest\.json['"]\s*;/.test(code), 'Snapshot endpoint must be the exact public GitHub progress file');
  const request = code.match(/\bfetch\s*\(\s*SNAPSHOT_URL(?:\s*\+\s*['"]\?updated=['"]\s*\+\s*Date\.now\(\))?\s*,\s*\{([^{}]*)\}\s*\)/);
  assert(request, 'Snapshot request must use the fixed endpoint and explicit read-only options');
  assert(/\bmethod\s*:\s*['"]GET['"]/.test(request[1]) && /\bcredentials\s*:\s*['"]omit['"]/.test(request[1]), 'Snapshot request must be an unauthenticated GET');
  assert(!/\b(?:body|headers)\s*:|\bmethod\s*:\s*['"](?:POST|PUT|PATCH|DELETE)['"]|\b(?:XMLHttpRequest|sendBeacon|WebSocket|EventSource)\b|['"]Authorization['"]\s*:|\bauthorization\s*:/i.test(code), 'Public snapshot loading must not authenticate, write or use another network channel');
}
function checkLocal(from, reference, files) {
  let ref = reference.trim().replace(/&amp;/g, '&');
  if (!ref || ref.startsWith('#') || /^(?:https?:|data:|blob:|mailto:|tel:|javascript:|\/\/)/i.test(ref)) return;
  assert(!ref.startsWith('/'), from + ' has a site-root path that escapes /speffz-pocket/: ' + ref);
  const resolved = new URL(ref, new URL(from, BASE));
  assert(resolved.href.startsWith(BASE), from + ' escapes the project subdirectory: ' + ref);
  const relative = decodeURIComponent(resolved.pathname.slice(new URL(BASE).pathname.length)) || 'index.html';
  const target = relative.endsWith('/') ? relative + 'index.html' : relative;
  assert(files.has(target), from + ' refers to missing/unpublished ' + target);
}
function checkSyntax(code, label, module = false) {
  const result = spawnSync(process.execPath, ['--check', ...(module ? ['--input-type=module'] : [])], { input: code, encoding: 'utf8' });
  assert.equal(result.status, 0, label + '\n' + result.stderr);
}
function audit() {
  const names = publishFiles(), repository = repositoryFiles();
  const expected = [...new Set([...names, ...repository.names])].sort(), selected = new Set(expected);
  assert.equal(expected.length, names.length + repository.names.length, 'Runtime and source archive must have distinct paths');
  if (rootFlag >= 0) assert.deepEqual(tree('').filter(name => !name.startsWith('.git/')).sort(), expected, 'Generated deployment must exactly match runtime plus repository archive allowlists');
  let references = 0, scripts = 0;
  for (const name of names) {
    const full = path.join(ROOT, name);
    assert(fs.statSync(full).size < 100 * 1024 * 1024, 'GitHub file limit exceeded: ' + name);
    if (!/\.(?:html|css|js|webmanifest|svg)$/.test(name)) continue;
    const text = fs.readFileSync(full, 'utf8');
    assert(!/\/Users\/|\/private\/tmp\/|\b(?:ghp_|github_pat_|sk-proj-)[A-Za-z0-9_]{12,}|siwc_bypass_bearer_token/.test(text), 'Private host path or credential material in ' + name);
    assert(!/https:\/\/[^\s"']+\.chatgpt\.site/.test(text), 'Runtime must not route to a separate private Sites app: ' + name);
    assert(!/\blocation\.(?:href\s*=(?!=)|replace\s*\(|assign\s*\()|\blocation\s*=/.test(text), 'Unexpected JavaScript redirect in ' + name);
    if (name.endsWith('.html')) {
      const withoutScripts = text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
      for (const m of withoutScripts.matchAll(/\b(?:src|href|poster)\s*=\s*["']([^"']+)["']/g)) { checkLocal(name, m[1], selected); references++; }
      const ids = [...withoutScripts.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map(m => m[1]);
      assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML id in ' + name);
      for (const m of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        const source = m[1].match(/\bsrc\s*=\s*["']([^"']+)["']/);
        if (source) { checkLocal(name, source[1], selected); references++; continue; }
        if (!m[2].trim()) continue;
        if (/application\/json/.test(m[1])) JSON.parse(m[2]);
        else { checkSyntax(m[2], name + ' inline script', /\btype\s*=\s*["']module/.test(m[1])); scripts++; }
      }
      assert(!/<meta[^>]+http-equiv=["']refresh/i.test(text), 'Unexpected automatic redirect: ' + name);
    }
    if (/\.(?:html|css)$/.test(name)) {
      for (const m of text.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) { checkLocal(name, m[1], selected); references++; }
    }
    if (name.endsWith('.js')) { checkSyntax(text, name); scripts++; }
  }
  const context = { window: {} }; vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8'), context, { timeout: 2000 });
  const data = context.window.CUBE_DATA;
  assert.equal(data.alphabet, 'ABCDEFGHIJKLMNOPQRSTUVWX');
  assert.equal(Object.keys(data.corner).length, 576);
  assert.equal(Object.keys(data.edge).length, 576);
  const normalize = value => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  let pictures = 0;
  for (const [word, photo] of Object.entries(data.photos)) {
    checkLocal('data.js', photo.src, selected); references++;
    assert(Number.isInteger(photo.columns) && photo.columns > 0 && Number.isInteger(photo.rows) && photo.rows > 0, 'Invalid sprite dimensions: ' + word);
    assert(Number.isInteger(photo.index) && photo.index >= 0 && photo.index < photo.columns * photo.rows, 'Invalid sprite index: ' + word);
  }
  for (const [pair, options] of Object.entries(data.corner)) {
    assert(/^[A-X]{2}$/.test(pair) && options.length, 'Invalid/empty corner pair: ' + pair);
    for (const option of options) { assert(data.photos[normalize(option.word)], 'Corner option has no picture: ' + pair + ' / ' + option.word); pictures++; }
  }
  assert.equal(Object.keys(data.seeds.corner).length, 35, 'Conversation-selected corner choices changed unexpectedly');
  assert(data.photos[normalize(data.seeds.corner.FN)].src.includes('lil-tjay-photo'), 'FN must retain the Lil Tjay photograph');
  assert.equal(data.seeds.corner.DI, 'dinosaur');
  assert.equal(data.seeds.corner.DV, 'D.Va');
  assert(data.photos['d.va'].src.endsWith('corner-dv-dva.webp'));
  assert.equal(data.seeds.corner.UA, 'United Airlines');
  assert(data.corner.UA.some(option => option.word === 'United Airlines'));
  assert(data.photos['united airlines']?.src.endsWith('.webp'), 'UA must have a bundled United Airlines image');
  assert(data.requestedChoices?.some(item => item.id === 'ua-united-airlines-2026-12-09' && item.pair === 'UA' && item.word === 'United Airlines'), 'Existing UA choices need the explicit one-time request');
  assert.equal(data.seeds.corner.SK, 'South Korea');
  assert.equal(data.corner.SK[0].word, 'South Korea');
  assert(data.photos['south korea']?.src.endsWith('corner-sk-south-korea.webp'), 'SK must have a bundled South Korean flag image');
  assert.equal(data.requestedChoices?.filter(item => item.id === 'sk-south-korea-2026-12-09' && item.pair === 'SK' && item.word === 'South Korea').length, 1, 'Existing SK choices need exactly one explicit one-time request');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) checkLocal('manifest.webmanifest', icon.src, selected);
  for (const field of ['start_url', 'scope', 'id']) if (manifest[field]) {
    assert(new URL(manifest[field], BASE).href.startsWith(BASE), 'Manifest ' + field + ' leaves the Pages subdirectory');
  }
  const worker = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const match = worker.match(/const SHELL\s*=\s*(\[[\s\S]*?\]);/);
  assert(match, 'Could not find service-worker shell');
  const shell = vm.runInNewContext(match[1]);
  for (const file of shell) checkLocal('sw.js', file, selected);
  const sync = fs.readFileSync(path.join(ROOT, 'sync.js'), 'utf8');
  checkProgressRead(sync);
  const bytes = names.reduce((total, name) => total + fs.statSync(path.join(ROOT, name)).size, 0);
  const repositoryBytes = repository.names.reduce((total, name) => total + fs.statSync(path.join(repository.root, name)).size, 0);
  return { files: names.length, repositoryFiles: repository.names.length, totalFiles: expected.length, references, checkedScripts: scripts, cornerOptionsWithPictures: pictures, seedChoices: Object.keys(data.seeds.corner).length, bytes, repositoryBytes, base: BASE };
}
module.exports = { publishFiles, repositoryFiles, checkProgressRead, audit };
if (require.main === module) {
  const result = audit();
  if (process.argv.includes('--list')) process.stdout.write(JSON.stringify(publishFiles(), null, 2) + '\n');
  else console.log('PASS Pages package:', JSON.stringify(result, null, 2));
}
