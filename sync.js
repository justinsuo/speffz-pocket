/* Manual, public GitHub snapshots. No credentials or background uploads. */
(function (global) {
  'use strict';
  const panel = document.getElementById('sync-panel'), S = global.CubeStore;
  if (!panel || !S) return;
  const REPOSITORY = 'https://github.com/justinsuo/speffz-pocket';
  const UPLOAD = 'https://github.com/justinsuo/speffz-pocket/upload/main/progress';
  // Read the committed file directly. The app's offline worker may serve an
  // older same-origin snapshot; this host bypasses that cache and fails offline.
  const SNAPSHOT_URL = 'https://raw.githubusercontent.com/justinsuo/speffz-pocket/main/progress/latest.json';
  const MAX_BYTES = 65 * 1024 * 1024;
  const node = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const link = (text, href) => {
    const a = node('a', text); a.className = 'github-link'; a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
  };
  const button = (id, text, fn, className) => {
    const b = node('button', text, className); b.id = id; b.type = 'button'; b.addEventListener('click', fn); return b;
  };
  const title = node('h3', 'Keep a copy on GitHub');
  const introduction = node('p', 'Your public repository can keep your memo choices, uploaded pictures and lesson progress in a dated snapshot.');
  const repository = link('Open the complete public repository', REPOSITORY);
  const steps = node('ol', undefined, 'github-steps');
  const first = node('li', 'Download latest.json from this device.');
  const second = node('li');
  second.append(link('Upload latest.json to GitHub', UPLOAD), document.createTextNode(', replace the previous file in progress/, and choose Commit changes. Sign in to GitHub if needed.'));
  steps.append(first, second);
  const note = node('p', 'Backups update when you upload them. New practice still saves on this device automatically; it does not upload itself.', 'subtle');
  const actions = node('div', undefined, 'github-actions');
  const status = node('p', '', 'feedback'); status.id = 'github-backup-status'; status.setAttribute('role', 'status');
  const jsonPanel = node('div', undefined, 'github-backup-json-panel'); jsonPanel.hidden = true;
  const jsonLabel = node('label', 'Current backup JSON'); jsonLabel.htmlFor = 'github-backup-json';
  const json = node('textarea'); json.id = 'github-backup-json'; json.readOnly = true; json.rows = 8; json.spellcheck = false;
  json.setAttribute('aria-label', 'Current backup JSON');
  const jsonNote = node('p', 'This is the same complete snapshot as the download. It refreshes when your saved progress changes.', 'subtle');
  let busy = false;

  function tell(message, error = false) {
    status.textContent = message; status.className = error ? 'feedback error' : 'feedback';
  }
  function serialized() {
    const value = { ...S.exportObject(), exportedAt: new Date().toISOString() };
    const text = JSON.stringify(value, null, 2) + '\n';
    if (new Blob([text]).size > MAX_BYTES) throw Error('This backup is larger than 65 MB. Use the local backup controls below.');
    return text;
  }
  function refreshJSON() {
    if (!jsonPanel.hidden) json.value = serialized();
  }
  function showJSON() {
    try {
      jsonPanel.hidden = !jsonPanel.hidden;
      show.textContent = jsonPanel.hidden ? 'Show backup JSON' : 'Hide backup JSON';
      show.setAttribute('aria-expanded', String(!jsonPanel.hidden));
      refreshJSON();
    } catch (error) { tell(error.message, true); }
  }
  function download() {
    try {
      const text = serialized(), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = node('a'); a.href = url; a.download = 'latest.json'; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (!jsonPanel.hidden) json.value = text;
      tell('Downloaded latest.json. Next, upload it to progress/ in GitHub and commit the change.');
    } catch (error) { tell('Could not start the download: ' + error.message + ' Use Show backup JSON instead.', true); }
  }
  async function copy() {
    try {
      json.value = serialized();
      if (!global.navigator?.clipboard?.writeText) throw Error('Clipboard unavailable');
      await global.navigator.clipboard.writeText(json.value);
      tell('Backup JSON copied. Save it as latest.json before uploading to GitHub.');
    } catch (_) {
      json.focus(); json.select();
      tell('Automatic copying is unavailable. The backup JSON is selected; use your device’s Copy command.', true);
    }
  }
  async function readLimited(response) {
    const declared = Number(response.headers?.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_BYTES) throw Error('The GitHub snapshot exceeds 65 MB.');
    if (!response.body?.getReader) {
      const text = await response.text();
      if (new Blob([text]).size > MAX_BYTES) throw Error('The GitHub snapshot exceeds 65 MB.');
      return text;
    }
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let length = 0, text = '';
    try {
      while (true) {
        const part = await reader.read(); if (part.done) break;
        length += part.value.byteLength;
        if (length > MAX_BYTES) { await reader.cancel(); throw Error('The GitHub snapshot exceeds 65 MB.'); }
        text += decoder.decode(part.value, { stream: true });
      }
      return text + decoder.decode();
    } finally { reader.releaseLock?.(); }
  }
  function dateLabel(value) {
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return 'an undated snapshot';
    return 'the snapshot exported ' + new Date(value).toLocaleString();
  }
  async function merge() {
    if (busy) return;
    busy = true; restore.disabled = true; tell('Reading the saved GitHub snapshot…');
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(SNAPSHOT_URL + '?updated=' + Date.now(), { method: 'GET', cache: 'no-store', credentials: 'omit', signal: controller.signal });
      if (!response.ok) throw Error(response.status === 404 ? 'No progress/latest.json has been committed yet.' : 'GitHub returned HTTP ' + response.status + '. Try again later.');
      const incoming = JSON.parse(await readLimited(response));
      // The store validates the complete snapshot before changing any records.
      // Timestamp merging preserves newer local choices and lesson checkpoints.
      const changed = S.mergeRemote(incoming), saved = S.status().saved;
      tell((changed ? 'Merged ' : 'Already up to date with ') + dateLabel(incoming.exportedAt) + '. Newer local records were kept.' + (saved ? ' Saved on this device.' : ' Browser storage could not save the result. Download a backup before closing this tab.'), !saved);
      refreshJSON();
    } catch (error) {
      tell('Could not merge the GitHub snapshot. ' + (error.name === 'AbortError' ? 'The request timed out; reconnect and try again.' : error.message) + ' Your current progress was kept.', true);
    } finally { clearTimeout(timer); busy = false; restore.disabled = false; }
  }
  const downloadButton = button('github-backup-download', '1 · Download latest.json', download, 'primary');
  const show = button('github-backup-show', 'Show backup JSON', showJSON);
  show.setAttribute('aria-expanded', 'false'); show.setAttribute('aria-controls', 'github-backup-json-panel');
  jsonPanel.id = 'github-backup-json-panel';
  const copyButton = button('github-backup-copy', 'Copy backup JSON', copy);
  const restore = button('github-backup-merge', 'Merge saved GitHub snapshot', merge);
  actions.append(downloadButton, show);
  jsonPanel.append(jsonLabel, json, jsonNote, copyButton);
  const restoreNote = node('p', 'On another device, merge the snapshot saved in GitHub. It keeps the newer version of each saved record. An internet connection is needed.', 'subtle');
  panel.replaceChildren(title, introduction, repository, steps, actions, jsonPanel, note, restore, restoreNote, status);
  S.onChange(() => { try { refreshJSON(); } catch (error) { tell(error.message, true); } });
})(window);
