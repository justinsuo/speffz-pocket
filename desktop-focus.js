/* Focus the existing, verified teaching pages inside the desktop workspace. */
(function (global) {
  'use strict';
  const mounted = new WeakMap();
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWX'];
  const styleText = `
    :root{color-scheme:dark!important;--paper:#1a293d;--ink:#edf3ff;--muted:#a5b6cd;--line:#30425a;--panel:#22344b;--accent:#9bb5ff;--wash:#22344b;--bg:#111b2b;--page:#111b2b;--surface:#1a293d;--text:#edf3ff;--border:#30425a;--background:#111b2b;--foreground:#edf3ff;--muted-foreground:#a5b6cd;--primary:#789aff;--primary-foreground:#0d1930;--card:#1a293d;--card-foreground:#edf3ff;--accent-foreground:#edf3ff;--secondary:#22344b;--secondary-foreground:#edf3ff;--soft:#22344b;--teal:#84dac5;--teal-soft:#1e3e48;--peach:#392f29;--peach-ink:#efc475;--gold:#efc475;--danger:#ffb2bd;--shadow:0 12px 40px #050b1680}
    html[data-desktop-family=m2]{--muted:#22344b;--accent:#22344b}
    html{background:#111b2b!important;scroll-behavior:auto!important}
    body{background:#111b2b!important;color:#edf3ff!important;margin:0!important;padding:0!important;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif!important}
    main{max-width:1140px!important;margin:0 auto!important;padding:28px 32px 64px!important}
    body>nav,body>.topbar,.bottom-nav,main>header,.hero,.page-header,.topline,.phone-progress-transfer,#phone-progress-transfer,main>footer,body>footer{display:none!important}
    [data-desktop-hidden]{display:none!important}
    main>section{margin-top:30px!important;scroll-margin-top:24px!important}
    main>section:first-of-type{margin-top:0!important}
    main>section>h2{max-width:31ch;font-size:clamp(25px,2.8vw,35px)!important;line-height:1.18!important}
    .player,.answer-card,.chapter,.explorer,.checkpoint,.flashcard,.custom-form{background:#1a293d!important;border-color:#30425a!important;box-shadow:0 5px 22px #050b1629}
    .player{margin-top:24px!important;border-radius:16px!important}
    body[data-desktop-route="cases"] #mechanism>:not(#player),body[data-desktop-route="workshop"] #mechanism>:not(#player),body[data-desktop-route="examples"] #mechanism>:not(#player),body[data-desktop-route="families"] #mechanism>:not(#player){display:none!important}
    @media(min-width:900px) and (max-height:800px){body[data-desktop-view="discovery"] #lesson-cube{max-height:340px!important}body[data-desktop-view="discovery"] #visual-stage{max-width:100%!important}}
    .app-shell{max-width:1140px!important;margin:auto!important;padding:0!important}
    .app-shell>main{padding-top:16px!important}
    .deck-switch{max-width:1076px!important;margin:24px 32px 0!important;background:#22344b!important}
    .study-course-link{display:none!important}
    .section-top{margin-bottom:24px!important}
    .choice-options{grid-template-columns:repeat(auto-fill,minmax(155px,1fr))!important;gap:14px!important}
    #panel-study{max-width:860px;margin-left:auto;margin-right:auto}
    .desktop-memo-map{margin:18px 0 24px;border:1px solid #30425a;border-radius:12px;background:#1a293d;overflow:hidden}
    .desktop-memo-map>summary{list-style:none;cursor:pointer;display:flex;gap:16px;align-items:center;justify-content:space-between;padding:15px 17px;font-weight:650;color:#edf3ff}
    .desktop-memo-map>summary::-webkit-details-marker{display:none}
    .desktop-memo-map>summary::after{content:'＋';font-size:20px;font-weight:400}
    .desktop-memo-map[open]>summary::after{content:'−'}
    .desktop-memo-map p{font-size:13px;color:#a5b6cd;margin:0 17px 12px}
    .desktop-pair-scroll{overflow:auto;max-height:510px;padding:0 12px 12px}
    .desktop-pair-table{border-collapse:separate;border-spacing:3px;width:100%;min-width:740px;table-layout:fixed;margin:0}
    .desktop-pair-table th{font-size:11px;color:#a5b6cd;font-weight:650;text-align:center;padding:3px;position:sticky;top:0;background:#1a293d;z-index:1}
    .desktop-pair-table th:first-child{left:0;z-index:2;width:25px}
    .desktop-pair-table td{padding:0;border:0!important}
    .desktop-pair-table button{padding:4px 0!important;min-height:27px!important;width:100%;border:1px solid transparent!important;border-radius:5px!important;background:#22344b!important;color:#a5b6cd!important;font:500 10px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace!important;cursor:pointer}
    .desktop-pair-table button[data-saved]{background:#1e3e48!important;color:#84dac5!important}
    .desktop-pair-table button[aria-pressed=true]{border-color:#b7caff!important;background:#789aff!important;color:#0d1930!important;box-shadow:0 0 0 2px #111b2b}
    .desktop-pair-table button:hover{outline:2px solid #9bb5ff;outline-offset:0}
    .desktop-pair-table button:focus-visible{outline:3px solid #9bb5ff;outline-offset:1px}
    :where(button,a.button,a.btn):not(:where(.option,.cm-option,.mq-image-choice,.mc-frame,.concept)){background:#2d4568!important;color:#edf3ff!important;border-color:#5b76a0!important}
    :where(button,a.button,a.btn):not(:where(.option,.cm-option,.mq-image-choice,.mc-frame,.concept)):hover:not(:disabled){background:#3a5882!important;color:#f5f8ff!important;border-color:#8ba9d5!important}
    :where(button.primary,.button.primary,button.btn-primary,.cm-button){background:#789aff!important;color:#0d1930!important;border-color:#a4bcff!important}
    :where(button.primary,.button.primary,button.btn-primary,.cm-button):hover:not(:disabled){background:#a6bdff!important;color:#0d1930!important;border-color:#c4d3ff!important}
    :where(button,.button,.btn)[aria-pressed=true]:not(:where(.option,.cm-option,.mc-frame)){background:#789aff!important;color:#0d1930!important;border-color:#a4bcff!important}
    :where(button,.button,.btn)[aria-pressed=true]:hover:not(:disabled):not(:where(.option,.cm-option,.mc-frame)){background:#a6bdff!important;color:#0d1930!important;border-color:#c4d3ff!important}
    .button.quiet,.btn-ghost,.text-button{background:#223854!important;color:#dce8ff!important;border-color:#4f678c!important}
    .button.quiet:hover:not(:disabled),.btn-ghost:hover:not(:disabled),.text-button:hover:not(:disabled){background:#344f74!important;color:#f5f8ff!important;border-color:#8ba9d5!important}
    .phase-label{background:transparent!important;color:#c2d2ee!important;border-color:transparent!important}
    .phase-label:hover:not(:disabled){background:#2d4568!important;color:#f5f8ff!important;border-color:transparent!important}
    .move-button{background:#22344b!important;color:#edf3ff!important}
    .move-button.done{opacity:1!important;color:#b6c9e5!important}
    .move-button.done:hover:not(:disabled){color:#f5f8ff!important}
    .move-button.current{background:#9bb5ff!important;color:#0d1930!important}
    .move-button.current:hover:not(:disabled){background:#b8ccff!important;color:#0d1930!important}
    :where(.ratings button) small{color:#c2d2ee!important}
    :where(button,.button,.btn)[aria-pressed=true] small{color:inherit!important}
    :where(button,.button,.btn):disabled[disabled]{opacity:1!important;background:#22344b!important;color:#9eafc7!important;border-color:#405675!important;box-shadow:none!important;filter:none!important;cursor:not-allowed!important}
    input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea,.cm-custom input{background:#111b2b!important;color:#edf3ff!important;border-color:#30425a!important}
    input::placeholder,textarea::placeholder{color:#879bb8!important;opacity:1}
    input[type=checkbox],input[type=range]{accent-color:#789aff}
    a:not(.button):not(.btn){color:#9bb5ff}
    .cm-card,.cm-dialog,.cm-option{background:#1a293d!important;color:#edf3ff!important;border-color:#30425a!important}
    .cm-dialog{box-shadow:0 24px 90px #0008!important}
    .cm-dialog::backdrop{background:#060c18c9!important}
    .cm-eyebrow,.cm-copy small,.cm-option small,.cm-hint,.cm-unrevealed{color:#a5b6cd!important}
    .cm-current{background:#22344b!important;color:#edf3ff!important}
    .cm-custom{border-top-color:#30425a!important}
    .cm-photo-empty{color:#a5b6cd!important;background:repeating-linear-gradient(135deg,#1a293d,#1a293d 12px,#22344b 12px,#22344b 24px)!important}
    .cm-picker-status,.cm-suggestion-label{color:#efc475!important}
    .cm-dialog .cm-quiet,.cm-use-suggestion{background:transparent!important;color:#9bb5ff!important;border-color:#49618b!important}
    .cm-option:hover,.cm-option[aria-pressed=true]{border-color:#9bb5ff!important;outline-color:#9bb5ff!important;box-shadow:0 3px 12px #050b1666!important}
    .cm-unrevealed{border-color:#49618b!important}
    .algorithm-card.selected{border-color:#efc475!important;box-shadow:inset 0 0 0 1px #efc475!important;background:#2d3341!important}
    @media(max-width:800px){main{padding:20px 20px 48px!important}.deck-switch{margin-inline:20px!important}.choice-options{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))!important}}
  `;

  function findContext(frame) {
    try {
      const win = frame.contentWindow, doc = frame.contentDocument;
      if (!win || !doc || !doc.body) return null;
      // Accessing the document itself establishes that this is a local same-origin view.
      if (win.location.origin !== global.location.origin) return null;
      return { win, doc };
    } catch (_) { return null; }
  }

  function clearHidden(doc) {
    doc.querySelectorAll('[data-desktop-hidden]').forEach(el => el.removeAttribute('data-desktop-hidden'));
  }

  function focus(frame, route) {
    const context = findContext(frame);
    if (!context) return false;
    const { win, doc } = context, record = mounted.get(frame);
    if (route.id !== 'fingertricks') win.FingertricksDebug?.pause?.();
    if (record) record.route = route;
    doc.documentElement.dataset.desktopFamily = doc.getElementById('gp-type') ? 'm2' : 'default';
    doc.body.dataset.desktopView = route.kind || 'guide';
    doc.body.dataset.desktopRoute = route.id || '';
    clearHidden(doc);
    if (route.sections?.length) {
      const main = doc.querySelector('main');
      if (main) {
        const targets = route.sections.map(id => doc.getElementById(id)).filter(Boolean);
        for (const child of main.children) {
          if (['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE', 'IFRAME'].includes(child.tagName)) continue;
          if (!targets.some(target => target === child || child.contains(target))) child.setAttribute('data-desktop-hidden', '');
        }
      }
    }
    if (route.kind === 'memo' || route.kind === 'flashcards') {
      const app = win.CubePocketDebug;
      if (app) {
        if (route.deck) app.switchDeck(route.deck);
        app.showTab(route.kind === 'memo' ? 'choose' : 'study');
      }
      if (record) ensureMemoGrid(record);
    }
    if (route.anchor) {
      const target = doc.getElementById(route.anchor.replace(/^#/, ''));
      if (target) {
        for (let ancestor = target; ancestor; ancestor = ancestor.parentElement) {
          if (ancestor.tagName === 'DETAILS') ancestor.open = true;
        }
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      } else win.scrollTo(0, 0);
    } else win.scrollTo(0, 0);
    return true;
  }

  function ensureMemoGrid(record) {
    const { win, doc } = record, panel = doc.getElementById('panel-choose');
    if (!panel || !win.CubePocketDebug || !win.CubeStore || record.grid) return;
    const details = doc.createElement('details');
    details.className = 'desktop-memo-map';
    details.id = 'desktop-memo-map';
    const summary = doc.createElement('summary');
    summary.textContent = 'Your full A–X grid · 576 pairs';
    const hint = doc.createElement('p');
    hint.textContent = 'Row = first letter · column = second letter. Green cells have a saved choice. Click any pair to choose or rechoose.';
    const scroll = doc.createElement('div');
    scroll.className = 'desktop-pair-scroll';
    const table = doc.createElement('table');
    table.className = 'desktop-pair-table';
    table.setAttribute('aria-label', 'All 576 memo pairs');
    const head = doc.createElement('thead'), header = doc.createElement('tr');
    for (const letter of ['↘', ...letters]) {
      const th = doc.createElement('th');
      th.textContent = letter; th.scope = 'col'; header.append(th);
    }
    head.append(header); table.append(head);
    const body = doc.createElement('tbody'), buttons = new Map();
    for (const first of letters) {
      const row = doc.createElement('tr'), label = doc.createElement('th');
      label.scope = 'row'; label.textContent = first; row.append(label);
      for (const second of letters) {
        const pair = first + second, td = doc.createElement('td'), button = doc.createElement('button');
        button.type = 'button'; button.textContent = pair; button.dataset.pair = pair;
        button.addEventListener('click', () => {
          win.CubePocketDebug.setPair(pair);
          doc.querySelector('.pair-heading')?.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
        button.addEventListener('keydown', event => {
          const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -24, ArrowDown: 24 };
          if (!(event.key in moves)) return;
          event.preventDefault();
          const at = letters.indexOf(first) * 24 + letters.indexOf(second), next = Math.max(0, Math.min(575, at + moves[event.key]));
          buttons.get(letters[Math.floor(next / 24)] + letters[next % 24])?.focus();
        });
        buttons.set(pair, button); td.append(button); row.append(td);
      }
      body.append(row);
    }
    table.append(body); scroll.append(table); details.append(summary, hint, scroll);
    const tools = panel.querySelector('.browse-tools');
    if (tools) tools.before(details); else panel.prepend(details);
    record.grid = { details, buttons };
    const update = () => {
      const session = win.CubePocketDebug.getSession(), deck = session.type;
      const words = win.CubeStore.get().vocab[deck] || {};
      summary.textContent = (deck === 'corner' ? 'Corner images' : 'Edge sounds') + ' · full A–X grid · ' + Object.keys(words).length + ' / 576 saved';
      for (const [pair, button] of buttons) {
        button.toggleAttribute('data-saved', !!words[pair]);
        button.setAttribute('aria-pressed', String(pair === session.pair));
        button.setAttribute('aria-label', pair + (words[pair] ? ': ' + words[pair] + '. Rechoose.' : ': no saved memo. Choose.'));
        button.title = words[pair] ? pair + ' · ' + words[pair] : pair + ' · choose a memo';
      }
    };
    record.unsubscribe = win.CubeStore.onChange(update);
    update();
  }

  function cleanup(frame) {
    const previous = mounted.get(frame);
    if (!previous) return;
    previous.doc.removeEventListener('click', previous.click, true);
    previous.doc.removeEventListener('keydown', previous.keydown, true);
    previous.unsubscribe?.();
    previous.grid?.details.remove();
    previous.style?.remove();
    delete previous.doc.documentElement.dataset.desktopFamily;
    clearHidden(previous.doc);
    mounted.delete(frame);
  }

  function mount(frame, route, onNavigate) {
    const context = findContext(frame);
    if (!context) return () => {};
    const existing = mounted.get(frame);
    if (existing?.doc === context.doc) {
      existing.navigate = onNavigate;
      focus(frame, route);
      return () => cleanup(frame);
    }
    cleanup(frame);
    const { win, doc } = context;
    const style = doc.createElement('style');
    style.id = 'desktop-focus-style'; style.textContent = styleText; doc.head.append(style);
    const record = { ...context, route, style, navigate: onNavigate };
    record.click = event => {
      const target = event.target.closest?.('a,button');
      if (!target || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (target.matches('[data-tab="save"],#export-backup,#export-progress,#restore-progress,#gp-export') || target.closest('#phone-progress-transfer')) {
        event.preventDefault(); event.stopPropagation(); record.navigate?.({ command: 'backups' }); return;
      }
      if (target.tagName !== 'A' || target.hasAttribute('download')) return;
      let url;
      try { url = new URL(target.getAttribute('href'), win.location.href); } catch (_) { return; }
      if (!['http:', 'https:'].includes(url.protocol)) return;
      event.preventDefault(); event.stopPropagation(); record.navigate?.({ url: url.href });
    };
    record.keydown = event => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      const commands = { k: 'search', '1': 'home', '2': 'learn', '3': 'practice', '4': 'memo', '5': 'backups' };
      const command = commands[event.key.toLowerCase()];
      if (!command) return;
      event.preventDefault(); event.stopPropagation(); record.navigate?.({ command });
    };
    doc.addEventListener('click', record.click, true);
    doc.addEventListener('keydown', record.keydown, true);
    mounted.set(frame, record);
    focus(frame, route);
    return () => cleanup(frame);
  }

  global.DesktopFocus = Object.freeze({ mount, focus, cleanup });
})(window);
