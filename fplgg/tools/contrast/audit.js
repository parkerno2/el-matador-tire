/* fplgg/tools/contrast/audit.js — the contrast audit of the whole app (Parker, 10 Oct 2026: "a contrast pass on the
   entire app to make sure that it's following the rules that we've outlined"; the rules are docs/DESIGN.md).
   Opens the built demo league (site/public/demo: the current app on the frozen, anonymised snapshot) in headless
   Chromium at phone width, with the page's clock fixed at the snapshot's own time so the gameweek is in the state the
   snapshot caught (before kick-off, live, full time), walks every page and sub-tab (Matchday's Home, closed and with every matchup card open, every matchup
   with its pitch, the first one's other side, List and folded numbers, the Gameweek screen, this week, the one before and the next; My team's six pages, the Lineup
   as pitch and as list; the League's five pages; the Feed's four tabs) and opens the sheets (a player who is owned, a
   free agent, a doubt and a Returning player, with the Matches, History and ICT tabs, a manager, the menu and How it works, search, club
   identity, a Feed post), and on every screen measures each visible piece of text against what is really painted
   behind it: the text is made transparent, the screen is photographed, and the pixels under each text box are read,
   so gradients, photos, hairlines, scrims, overlapping layers and opacity are all accounted for. A number (the numeric
   font, class n, or numeric text) needs 7:1 against both the darkest and the lightest pixel behind it, other text
   4.5:1, display type of 24 px and up 3:1; a number never sits on purple and is never purple (the Plate tiers excepted).
       NODE_PATH=/opt/node22/lib/node_modules node fplgg/tools/contrast/audit.js [--dir DIR] [--shots DIR] [--report FILE] [--width 390] [--list N] [--at ISO] [--no-photos] [--pal NAME] [--theme light|dark|auto]
   A sheet is read on its own layer once its slide-in has finished (10 Oct 2026: read with the page, the scrim under it
   counted as a cover and every sheet read 0 text boxes; a sheet that reads 0 boxes is a failed check now). --no-photos
   refuses every image from another host, so the initials fallback in the face circles is read as a phone without the
   photos would show it.
   --shots writes one screenshot per screen, --crops a close-up of each offending text (one per selector and colour,
   the first 80), --report the JSON of every offender with its rect. DIR holds the demo as demo/ (default: site/public). Exits 1 with the list of offenders (screen, selector, text,
   colours, ratio, rule) when any text fails, 0 and "CONTRAST OK" when none does. The CI steps in preview.yml and
   matchweek.yml run it; README.md says how to run it locally. The Gameweek Show's screens need a voiced show, which the
   demo does not carry, so they are checked by tests/app-contrast.js from the stylesheet's own colours instead.
   --product (wave 13): the walk on Matchweek, the product build, for a league served the way matchweek.gg serves one:
   DIR holds app/ (fplgg/tools/matchweek/product-build.sh DIR/app), league.json and data/ (fplgg/tools/demo/synth.js
   --out DIR), and the local stub (fplgg/tools/matchweek/tools/product-stub.js) composes /l/<id>/ from them and answers
   the app's Supabase requests from data/. The followed team is the product's key for that league; after the sheets the
   walk reads two screens only the product has: "Which team is yours?" on a first open, and "Setting up" (the same
   league before its first ingest).
   European Nights, the club draft (wave 17, 15 Dec 2026): a hidden page of the league's app and of the demo, read after
   the sheets through fplgg/tools/matchweek/tools/ucl-walk.js, the module the gallery walks it with (every tab, the
   replay at three stops, the sheets, the wheel before and after a draw, the board). The page is always night, so its
   text is read against the night in --theme light too; never under --product, whose bundle does not carry it. */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
/* the Stats tab's groups and their stats, in the order of src/pages/stats/board.js GROUPS (wave 8) */
const STAT_GROUPS = [['results', ['pf', 'ap', 'luck', 'close']], ['positions', ['GKP', 'DEF', 'MID', 'FWD']], ['scoring', ['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards']], ['decisions', ['bench', 'noshow', 'moves']]];
const L = require('./lib.js');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const UCL = require(path.join(ROOT, 'fplgg', 'tools', 'matchweek', 'tools', 'ucl-walk.js'));   /* the club draft's screens, shared with the gallery */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' };
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const dbg = m => { if (process.env.MWA_DEBUG) console.error('  [' + new Date().toISOString().slice(11, 19) + '] ' + m); };
const MAX_VIEWS = 10;   /* viewports scanned per screen: the Feed can be far longer, and its later posts repeat the same styles */

function serve(dir) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(dir, p);
      if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

/* the lib's functions as page source (they use only each other) */
const PAGE_SRC = Object.keys(L.PAGE_FNS).map(k => {
  const v = L.PAGE_FNS[k];
  if (typeof v === 'function') { const src = v.toString(); return /^function\b/.test(src) ? src : 'const ' + k + ' = ' + src + ';'; }
  if (v instanceof RegExp) return 'const ' + k + ' = ' + v.toString() + ';';
  return 'const ' + k + ' = ' + JSON.stringify(v) + ';';
}).join('\n');

/* in the page: every visible text box in the viewport, with what the audit needs to judge it. Scroller: 'window' or a
   selector for the open sheet. A text box counts when the element under its centre is the text's own element, a
   descendant or an ancestor (a scrim, another sheet or a fixed bar on top means the text is covered, not read). */
function collectSrc(rootSel) {
  return PAGE_SRC + `
  const vw = innerWidth, vh = innerHeight, out = [];
  /* the layer read: the page (body), or the open sheet alone. A sheet is a fixed box over a scrim that is painted under
     it, so reading the whole document would count the scrim as a cover and drop every text in the sheet (the hole of
     10 Oct 2026: every sheet read 0 text boxes); scoped to the sheet, only its own sticky bars can cover its text */
  const root = ${JSON.stringify(rootSel || '')} ? document.querySelector(${JSON.stringify(rootSel || '')}) : document.body;
  if (!root) return out;
  const sig = el => { const parts = []; let a = el, n = 0; while (a && a !== document.body && n < 3) { const c = String(a.className && a.className.baseVal !== undefined ? a.className.baseVal : a.className || '').trim().split(/\\s+/).filter(x => x && !/^(on|in|open|live|lv|dim|th|r|t|b|last|prov|long)$/.test(x)).slice(0, 3); if (c.length || n === 0) { parts.unshift(a.tagName.toLowerCase() + (c.length ? '.' + c.join('.') : '')); n++; } a = a.parentElement; } return parts.join(' '); };
  const SC = new Map(), OP = new Map(), DIS = new Map();
  const style = e => { let s = SC.get(e); if (!s) { s = getComputedStyle(e); SC.set(e, s); } return s; };
  const opOf = e => { if (!e || e === document.documentElement) return 1; if (OP.has(e)) return OP.get(e); const s = style(e); const v = (s.display === 'none' ? 0 : parseFloat(s.opacity)) * opOf(e.parentElement); OP.set(e, v); return v; };
  const disabledIn = e => { if (!e || e === document.documentElement) return false; if (DIS.has(e)) return DIS.get(e); const v = e.hasAttribute('disabled') || e.getAttribute('aria-disabled') === 'true' || disabledIn(e.parentElement); DIS.set(e, v); return v; };
  /* what floats over the page: fixed and sticky boxes (the section pills, a compact header, the nav bar, a sheet's tab
     bar). Text under one of them is covered, whatever the hit test says (a bar that passes taps through is still
     painted), so a text box is clipped away from a cover it does not belong to, and dropped when mostly under it */
  const covers = [];
  const union = e => { let r = e.getBoundingClientRect(); let L = r.left, T = r.top, R = r.right, B = r.bottom; e.querySelectorAll('*').forEach(d => { if (style(d).display === 'none') return; const q = d.getBoundingClientRect(); if (!q.width || !q.height) return; L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom); }); return { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T }; };
  root.querySelectorAll('*').forEach(e => { const ps = style(e).position; if (ps !== 'fixed' && ps !== 'sticky') return; if (e.closest('.sheet') && !e.classList.contains('sheet')) { /* inside a sheet: a sticky tab bar, measured as any other */ } const r = union(e); /* a zero-height sticky anchor carries its bar as a positioned child */ if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh) covers.push({ e, r }); });
  const uncover = (el, L, T, R, B) => {
    for (const c of covers) {
      if (c.e.contains(el)) continue;
      const ol = Math.max(0, Math.min(R, c.r.right) - Math.max(L, c.r.left)) * Math.max(0, Math.min(B, c.r.bottom) - Math.max(T, c.r.top));
      if (!ol) continue;
      if (ol > 0.4 * (R - L) * (B - T)) return null;
      if (c.r.bottom > T && c.r.top <= T) T = c.r.bottom; else if (c.r.top < B && c.r.bottom >= B) B = c.r.top; else return null;
    }
    return [L, T, R, B];
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const t = node.nodeValue; if (!t || !t.trim()) continue;
    const el = node.parentElement; if (!el) continue;
    if (el.closest('script,style,noscript,template,svg,.sr,[data-mwa-skip]')) continue;
    const cs = style(el);
    if (cs.display === 'none' || cs.visibility !== 'visible' || parseFloat(cs.fontSize) < 1) continue;
    const op = opOf(el);
    if (op < 0.05 || disabledIn(el)) continue;
    const fill = cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color ? cs.webkitTextFillColor : cs.color;
    let col = parseColor(fill), clipText = '';
    if (!col || col[3] * op < 0.05) {
      if ((cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text') && cs.backgroundImage !== 'none') { clipText = cs.backgroundImage; el.setAttribute('data-mwa-clip', '1'); col = [255, 255, 255, 1]; }
      else continue;
    }
    const range = document.createRange(); range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter(r => r.width >= 2 && r.height >= 4 && r.bottom > 1 && r.top < vh - 1 && r.right > 1 && r.left < vw - 1);
    /* the element itself or an ancestor that clips (overflow other than visible, an ellipsis) bounds what is painted:
       the hidden tail of an ellipsised run lies under whatever is drawn beside it (a chip) and is not read */
    const clips = [];
    for (let a = el; a && a !== document.body; a = a.parentElement) { const s = style(a); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') clips.push(a.getBoundingClientRect()); }
    for (const r0 of rects) {
      let L = r0.left, T = r0.top, R = r0.right, B = r0.bottom;
      clips.forEach(c => { L = Math.max(L, c.left); T = Math.max(T, c.top); R = Math.min(R, c.right); B = Math.min(B, c.bottom); });
      if (R - L < 2 || B - T < 4) continue;
      const u = uncover(el, L, T, R, B); if (!u) continue; [L, T, R, B] = u;
      if (R - L < 2 || B - T < 4) continue;
      const x = Math.min(vw - 1, Math.max(0, (L + R) / 2)), y = Math.min(vh - 1, Math.max(0, (T + B) / 2));
      const hit = document.elementFromPoint(x, y);
      if (!hit || !(el.contains(hit) || hit.contains(el))) continue;
      /* the glyphs sit in the middle of the line box; its top and bottom 15% are leading, where a border or a neighbour's edge can lie */
      const lead = (B - T) * 0.15;
      const x0 = Math.max(0, Math.floor(L) + 1), y0 = Math.max(0, Math.round(T + lead)), x1 = Math.min(vw, Math.ceil(R) - 1), y1 = Math.min(vh, Math.round(B - lead));
      if (x1 - x0 < 1 || y1 - y0 < 2) continue;
      const sw = parseFloat(cs.webkitTextStrokeWidth) || 0, sc = sw >= 1 ? parseColor(cs.webkitTextStrokeColor) : null;
      out.push({ sel: sig(el), text: t.trim().replace(/\\s+/g, ' ').slice(0, 60), color: col, opacity: op, size: parseFloat(cs.fontSize), cls: String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || ''), plate: !!el.closest('.fc'), clipText, stroke: sc && sc[3] > 0 ? sc : null, rect: [x0, y0, x1 - x0, y1 - y0] });
    }
  }
  return out;`;
}
/* in the page: the darkest, lightest and median pixel of each rect in the given PNG of the viewport */
const SAMPLE_SRC = `async ([png, rects, dpr]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const lum = (r, gg, b) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
  return rects.map(([x, y, w, h]) => {
    const d = g.getImageData(Math.round(x * dpr), Math.round(y * dpr), Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))).data;
    const px = [];
    for (let i = 0; i < d.length; i += 4) px.push([lum(d[i], d[i + 1], d[i + 2]), d[i], d[i + 1], d[i + 2]]);
    px.sort((a, b) => a[0] - b[0]);
    const at = q => px[Math.min(px.length - 1, Math.floor(q * px.length))];
    const dk = at(0.02), lt = at(0.98), md = at(0.5);
    return { dark: [dk[1], dk[2], dk[3]], light: [lt[1], lt[2], lt[3]], median: [md[1], md[2], md[3]] };
  });
}`;
/* in the page: a crop of a PNG, scaled up 3 times, as base64 */
const CROP_SRC = `async ([png, [x, y, w, h]]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const c = document.createElement('canvas'); c.width = w * 3; c.height = h * 3; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(img, x, y, w, h, 0, 0, w * 3, h * 3); return c.toDataURL('image/png').split(',')[1];
}`;
const OUTLINE_SRC = `async ([png, rects]) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  g.strokeStyle = '#FF00FF'; g.lineWidth = 1; rects.forEach(([x, y, w, h]) => g.strokeRect(x + .5, y + .5, w, h)); return c.toDataURL('image/png').split(',')[1];
}`;
const HIDE = '*{color:transparent!important;-webkit-text-fill-color:transparent!important;-webkit-text-stroke:0!important;text-shadow:none!important;caret-color:transparent!important}[data-mwa-clip]{background-image:none!important}';
const gradientColors = s => (String(s).match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g) || []).map(L.parseColor).filter(Boolean);

(async () => {
  const dir = path.resolve(arg('--dir', path.join(ROOT, 'site', 'public'))), shots = arg('--shots', ''), crops = arg('--crops', ''), report = arg('--report', ''), width = +arg('--width', 390), listN = +arg('--list', 400);
  if (shots) fs.mkdirSync(shots, { recursive: true });
  if (crops) fs.mkdirSync(crops, { recursive: true });
  let cropN = 0;
  const product = process.argv.includes('--product');   /* wave 13: the product build on a league through the local stub */
  const PS = product ? require(path.join(ROOT, 'fplgg', 'tools', 'matchweek', 'tools', 'product-stub.js')) : null;
  const PL = product ? PS.fromDir(dir) : null;
  const demo = product ? PL.app : path.join(dir, 'demo'), dataDir = product ? PL.data : path.join(demo, 'data');
  if (!fs.existsSync(path.join(demo, 'index.html'))) { console.error(product ? 'no product build at ' + demo + ' (bash fplgg/tools/matchweek/product-build.sh ' + demo + ')' : 'no demo at ' + demo + ' (build it: node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out ' + demo + ')'); process.exit(2); }
  let index = {}; try { index = JSON.parse(fs.readFileSync(path.join(dataDir, 'index.json'), 'utf8')); } catch (e) { }
  const at = arg('--at', '') || index.taken || new Date().toISOString();
  const { chromium } = require('playwright');
  const stub = product ? await PS.serve({ app: PL.app, leagues: PL.leagues }) : null;
  const { srv, port } = product ? stub : await serve(dir);
  const base = product ? stub.base(PL.id) : 'http://127.0.0.1:' + port + '/demo/';
  /* the product's keys for its league (src/ui.js lsKey); the demo's are today's */
  const KEY = k => (product ? PS.lsKey(k, PL.id) : k);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 1 });
  if (product) {
    await PS.route(page, PL.leagues);   /* Supabase's host answered by the stub */
    /* the followed team is there before the first open, so the walk never meets the question (it is read on its own below) */
    let first = ''; try { first = (JSON.parse(fs.readFileSync(path.join(dataDir, 'standings.json'), 'utf8')).rows[0] || {}).Team || ''; } catch (e) { }
    await page.addInitScript(([k, t]) => { try { if (t && localStorage.getItem(k) === null) localStorage.setItem(k, t); } catch (e) { } }, [KEY('emt-myteam'), first]);
  }
  /* --no-photos: every image from another host is refused (the FPL photos, the crests, the flags), so the screens show
     the fallbacks a phone shows when a photo fails to load (the initials in the face circles), and those are read too */
  const noPhotos = process.argv.includes('--no-photos');
  /* --pal <name>: the walk in one of the trial palettes (royal, graphite, matchnight; src/palette.js). The remembered
     choice is written before the page's first script runs, so the page's own inline switch sets html[data-pal] before first paint */
  const pal = arg('--pal', '');
  if (pal) await page.addInitScript(p => { try { localStorage.setItem('emt-pal', p); } catch (e) { } }, pal);
  /* --theme light|dark|auto: the walk in one theme (Daylight, 8 Dec 2026; Menu > Appearance, src/palette.js). The pick is
     written before the page's first script runs, so the inline script applies html[data-theme] before the first paint */
  const theme = arg('--theme', '');
  if (theme) await page.addInitScript(t => { try { localStorage.setItem('emt-theme', t); } catch (e) { } }, theme);
  if (noPhotos) await page.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.request().resourceType() === 'image' ? r.abort() : r.continue());
  const errors = [], offsite = [];
  page.on('console', m => { if (m.type() !== 'error') return; const loc = (m.location() || {}).url || ''; if (/\/show\/gw\d+\.json$/.test(loc)) return; if (/^https?:/.test(loc) && !loc.startsWith(base) && /Failed to load resource/.test(m.text())) { offsite.push(loc.slice(0, 80)); return; } errors.push((loc ? loc.slice(-50) + ': ' : '') + m.text().slice(0, 160)); });
  page.on('pageerror', e => errors.push('pageerror: ' + String(e && e.message || e).slice(0, 160)));
  await page.clock.setFixedTime(new Date(at));
  const settled = async () => { await page.waitForSelector('.nav', { timeout: 60000 }); await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 60000 }); await page.waitForTimeout(350); };
  /* a sheet is read once its slide-in has finished: the open sheet's box ends at the bottom of the viewport */
  const sheetOpen = async () => { await page.waitForSelector('.sheet.in', { timeout: 8000 }); await page.waitForFunction(() => { const s = document.querySelector('.sheet.in'); return !!s && Math.abs(s.getBoundingClientRect().bottom - innerHeight) < 1; }, null, { timeout: 8000 }); await page.waitForTimeout(400); };
  const closeSheets = async () => { dbg('close sheets'); for (let k = 0; k < 4 && await page.$('.sheet'); k++) { await page.evaluate(() => window.MW.closeSheet()); await page.waitForTimeout(400); } };
  const go = async h => { dbg('go ' + h); await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(700); };
  const only = arg('--only', '');   /* 'sheets': skip the pages (for debugging the sheet steps) */
  const tap = async sel => { const el = await page.$(sel); if (!el) return false; await el.click(); await page.waitForTimeout(500); return true; };

  const offenders = [], screensDone = [], checks = []; let texts = 0;
  const check = (label, ok, info) => { checks.push({ label, ok, info }); console.log((ok ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
  /* one screen: scroll the window (or the open sheet) a viewport at a time, collect the visible text, photograph the
     viewport with the text hidden, read the pixels under each text box */
  async function scan(name, opt = {}) {
    dbg('scan ' + name);
    const scroller = opt.sheet ? '.sheet.in' : 'window';
    const total = await page.evaluate(s => s === 'window' ? document.documentElement.scrollHeight : (document.querySelector(s) || {}).scrollHeight || 0, scroller);
    const vh = 844, views = Math.min(MAX_VIEWS, Math.max(1, Math.ceil(total / vh)));
    let n = 0;
    for (let v = 0; v < views; v++) {
      await page.evaluate(([s, y]) => { if (s === 'window') scrollTo(0, y); else { const e = document.querySelector(s); if (e) e.scrollTop = y; } }, [scroller, v * vh]);
      await page.waitForTimeout(v ? 350 : 40);   /* a scroll can show a sticky bar through an observer and a transition (the matchup's pinned score): the covers are read once those have settled, so they match the photograph */
      dbg('  view ' + v + ' collect');
      const items = await page.evaluate('(() => {' + collectSrc(opt.sheet ? scroller : '') + '\n})()');
      dbg('  ' + items.length + ' items, shot');
      if (!items.length) continue;
      const hide = await page.addStyleTag({ content: HIDE });
      const png = (await page.screenshot({ type: 'png' })).toString('base64');
      await hide.evaluate(e => e.remove());
      const samples = await page.evaluate(new Function('a', 'return (' + SAMPLE_SRC + ')(a)'), [png, items.map(i => i.rect), 1]);
      dbg('  sampled');
      items.forEach((it, i) => {
        const s = samples[i]; if (!s) return;
        n++;
        const rule = L.ruleFor(it.text, it.cls, it.size);
        const fgs = it.clipText ? gradientColors(it.clipText) : [it.color];
        if (!fgs.length) return;
        let worst = null;
        /* outlined display type (a text-stroke of 1 px or more in another colour: the tabloid cards' headlines): the
           glyph sits on its own outline, so the fill is read against the outline, which surrounds every stroke */
        const outline = it.stroke && (it.stroke[0] !== it.color[0] || it.stroke[1] !== it.color[1] || it.stroke[2] !== it.color[2]) ? L.over([it.stroke[0], it.stroke[1], it.stroke[2], it.stroke[3] * it.opacity], s.median) : null;
        fgs.forEach(c => { const col = [c[0], c[1], c[2], (c.length > 3 ? c[3] : 1) * it.opacity]; const rd = outline ? L.reading(col, outline, outline, outline) : L.reading(col, s.dark, s.light, s.median); const why = L.verdict(rule, rd, { plate: it.plate, medianRGB: outline || s.median, fgRGB: L.over(col, outline || s.median) }); if (why.length && (!worst || rd.ratio < worst.rd.ratio)) worst = { rd, why }; });
        if (worst) offenders.push({ screen: name, sel: it.sel, text: it.text, fg: worst.rd.fg, dark: worst.rd.dark, light: worst.rd.light, ratio: Math.round(worst.rd.ratio * 100) / 100, rule: rule.kind + ' ' + rule.min + ':1', why: worst.why, size: it.size, view: v, rect: it.rect });
      });
      if (process.env.MWA_DUMP && name.includes(process.env.MWA_DUMP_SCREEN || '')) {   /* debugging: the view with every offending rect outlined */
        const plain = (await page.screenshot({ type: 'png' })).toString('base64');
        const rs = offenders.filter(o => o.screen === name && o.view === v).map(o => o.rect);
        const b64 = await page.evaluate(new Function('a', 'return (' + OUTLINE_SRC + ')(a)'), [plain, rs]);
        fs.writeFileSync(path.join(process.env.MWA_DUMP, name.replace(/[^a-z0-9]+/gi, '-') + '-v' + v + '.png'), Buffer.from(b64, 'base64'));
        const b64h = await page.evaluate(new Function('a', 'return (' + OUTLINE_SRC + ')(a)'), [png, rs]);
        fs.writeFileSync(path.join(process.env.MWA_DUMP, name.replace(/[^a-z0-9]+/gi, '-') + '-v' + v + '-hidden.png'), Buffer.from(b64h, 'base64'));
      }
      if (crops) {   /* close-ups cut from a plain screenshot of this view, for the eye */
        const plain = (await page.screenshot({ type: 'png' })).toString('base64'); const seen = new Set();
        for (const o of offenders.filter(o => o.screen === name && o.view === v)) {
          const k = o.sel + '|' + o.fg; if (seen.has(k) || cropN >= 80) continue; seen.add(k); cropN++;
          const [x, y, w, h] = o.rect; const cx = Math.max(0, x - 12), cy = Math.max(0, y - 12), cw = Math.min(width - cx, w + 24), ch = Math.min(844 - cy, h + 24);
          const b64 = await page.evaluate(new Function('a', 'return (' + CROP_SRC + ')(a)'), [plain, [cx, cy, cw, ch]]);
          fs.writeFileSync(path.join(crops, String(cropN).padStart(2, '0') + '-' + o.sel.replace(/[^a-z0-9]+/gi, '-').slice(0, 50) + '.png'), Buffer.from(b64, 'base64'));
        }
      }
      if (shots && v === 0) await page.screenshot({ path: path.join(shots, String(screensDone.length + 1).padStart(2, '0') + '-' + name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.png') });
    }
    texts += n;
    screensDone.push(name);
    if (opt.sheet) check(name + ': the sheet\'s text was read (' + n + ' boxes)', n > 0);
    const mine = offenders.filter(o => o.screen === name).length;
    console.log('  ' + name + ': ' + n + ' text boxes over ' + views + ' view' + (views === 1 ? '' : 's') + (mine ? ', ' + mine + ' offender' + (mine === 1 ? '' : 's') : ''));
    await page.evaluate(([s]) => { if (s === 'window') scrollTo(0, 0); else { const e = document.querySelector(s); if (e) e.scrollTop = 0; } }, [scroller]);
  }

  /* boot: follow the first team in the table, so My team and the Matchup open on a team */
  await page.goto(base, { waitUntil: 'domcontentloaded' }); await settled();
  const team = await page.evaluate(() => (D.st && D.st[0] && D.st[0].Team) || Object.keys(TEAMS)[0]);
  await page.evaluate(([t, k, v]) => { try { localStorage.setItem(k, t); localStorage.setItem(v, 'pitch'); } catch (e) { } }, [team, KEY('emt-myteam'), KEY('emt-tm-lview')]);
  await page.goto(base + '#/matchday/home', { waitUntil: 'domcontentloaded' }); await settled();
  const now = await page.evaluate(() => new Date().toISOString());
  const state = await page.evaluate(() => ({ gw: D.gw, phase: (window.MW && window.MW.UI && window.MW.UI.statePill && window.MW.UI.statePill().replace(/<[^>]+>/g, '')) || '' }));
  console.log('demo ' + base + ' at ' + now + ' (snapshot ' + (index.taken || 'unknown') + '), GW' + state.gw + ' ' + state.phase + ', following ' + team + ', ' + width + ' px' + (pal ? ', palette ' + (await page.evaluate(() => document.documentElement.getAttribute('data-pal')) || 'NOT SET (' + pal + ')') : '') + (theme ? ', theme ' + (await page.evaluate(() => document.documentElement.getAttribute('data-theme')) || 'NOT SET (' + theme + ')') : '') + (noPhotos ? ', no photos (the initials fallback)' : ''));
  if (theme && theme !== 'auto') { const got = await page.evaluate(() => document.documentElement.getAttribute('data-theme')); check('the walk is in the ' + theme + ' theme (html[data-theme])', got === theme, got || 'not set'); }

  /* Matchday */
  if (only !== 'sheets') {
  await scan('matchday home');
  /* design D (7 Dec 2026, Parker's change 1): every matchup card expands in place; read them all open, then close them */
  if (await page.$('[data-md-more]')) { await page.evaluate(() => document.querySelectorAll('[data-md-more]').forEach(b => b.click())); await page.waitForTimeout(300); await scan('matchday home, every matchup open'); await page.evaluate(() => document.querySelectorAll('[data-md-more][aria-expanded="true"]').forEach(b => b.click())); await page.waitForTimeout(200); }
  const fx = await page.evaluate(() => (D.fx || []).filter(f => +f.GW === D.gw).map(f => f.Home + ' v ' + f.Away));
  /* an odd league's matchup against the average team (wave 12) has one XI and no switches: the switches and the numbers
     are read on the first matchup between two managers */
  const avgAt = await page.evaluate(() => (D.fx || []).filter(f => +f.GW === D.gw).map(f => typeof isAvg === 'function' && (isAvg(f.Home) || isAvg(f.Away))));
  const pairAt = Math.max(0, avgAt.indexOf(false));
  for (let i = 0; i < fx.length; i++) {
    await go('#/matchday/matchup/' + i); await page.evaluate(() => { const b = document.querySelector('[data-md-view="pitch"]'); b && b.click(); }); await page.waitForTimeout(300);
    /* the team name (a label) with the manager line under it ("Dec · 4-0-9", the second review, 5 Dec 2026) */
    /* League average (an odd league) is nobody: its name and its mark, no manager line */
    const bar = await page.evaluate(() => [...document.querySelectorAll('#md-mh .k-mh-t')].map(b => ({ team: (b.querySelector('.k-mh-n') || {}).textContent, sub: (b.querySelector('.k-mh-m .t-meta') || {}).textContent, avg: !!b.querySelector('.cr-avg') })));
    check('matchup ' + (i + 1) + ' (' + fx[i] + '): the header carries a manager line with each team name, never the team name twice' + (avgAt[i] ? ' (League average: none)' : ''), bar.length === 2 && bar.every(b => b.avg ? b.team && !b.sub : b.team && b.sub && !b.sub.startsWith(b.team)), JSON.stringify(bar));
    await scan('matchup ' + (i + 1) + ' pitch (' + fx[i] + ')');
    if (i === pairAt) {
      await tap('[data-md-side="R"]'); await scan('matchup ' + (i + 1) + ' pitch, the other side'); await tap('[data-md-side="L"]');
      await tap('[data-md-view="h2h"]'); await scan('matchup ' + (i + 1) + ' head to head');
      await tap('[data-md-fold="why"]'); await scan('matchup ' + (i + 1) + ' head to head, the numbers open'); await tap('[data-md-fold="why"]'); await tap('[data-md-view="pitch"]');
    }
  }
  await go('#/matchday/gameweek'); await scan('matchday gameweek');
  /* wave 11: the Gameweek screen is on the one matchup card, each opening to its More: read them all open, then close them */
  if (await page.$('[data-md-more]')) { await page.evaluate(() => document.querySelectorAll('[data-md-more]').forEach(b => b.click())); await page.waitForTimeout(300); await scan('matchday gameweek, every matchup open'); await page.evaluate(() => document.querySelectorAll('[data-md-more][aria-expanded="true"]').forEach(b => b.click())); await page.waitForTimeout(200); }
  if (await tap('[data-md-plall]')) { await scan('matchday gameweek, players shown'); await tap('[data-md-plall]'); }
  { const g = await page.evaluate(() => D.gw); if (g > 1) { await go('#/matchday/gameweek/' + (g - 1)); await scan('matchday gameweek, the one before'); /* wave 14: a finished matchup of an earlier gameweek, its own page (the later views carry its pinned bar) */ await go('#/matchday/matchup/' + (g - 1) + '/0'); await scan('matchup, a finished one of an earlier gameweek');
    /* wave 15: a finished matchup with an automatic substitution (the Auto subs box, the SUB chip): the newest one the GW Log's Sub column holds; a league whose log has none yet walks on without it */
    const sb = await page.evaluate(() => { const row = (D.gl || []).filter(r => r.Started === 'XI' && /^\d+$/.test(String(r.Sub === undefined || r.Sub === null ? '' : r.Sub).trim())).sort((a, b) => num(b.GW) - num(a.GW))[0]; if (!row) return null; const g = num(row.GW), i = (D.fx || []).filter(f => num(f.GW) === g).findIndex(f => f.Home === row.Team || f.Away === row.Team); return i < 0 || g >= D.gw ? null : { g, i }; });
    if (sb) { await go('#/matchday/matchup/' + sb.g + '/' + sb.i); await scan('matchup, a finished one with an automatic substitution'); } } await go('#/matchday/gameweek/' + (g + 1)); await scan('matchday gameweek, the next'); }

  /* My team */
  await go('#/team/overview');
  if (await page.$('[data-pick]')) { await tap('[data-pick="' + team + '"]') || await tap('[data-pick]'); }
  /* wave 6: the club hero became the one context strip (src/context.js), the team name with the manager under it */
  const head = await page.evaluate(() => ({ team: (document.querySelector('.tm .cx .cx-n') || {}).textContent, mgr: (document.querySelector('.tm .cx .cx-mt') || {}).textContent }));
  check('My team: the context strip shows the manager\'s name under the team name', !!head.team && !!head.mgr && head.mgr.trim() !== head.team.trim(), JSON.stringify(head));
  await scan('team overview');
  await go('#/team/lineup'); await tap('[data-lview="pitch"]'); await scan('team lineup pitch');
  await tap('[data-lview="list"]'); await scan('team lineup list'); await tap('[data-lview="pitch"]');
  /* wave 15: Lineup's bench call (a benched player who out-projects a starter at his position: a To do row that links
     out, and the box's foot). The followed team may have none, so for this one screen the walk follows the first team
     whose Lineup shows one, then the followed team again; a week past its deadline, or a league without one, has none to read */
  if (!(await page.$('.tm-tdb'))) { const call = await page.evaluate(() => { const U = window.MW.UI, keep = U.you(); for (const t of Object.keys(TEAMS)) { if (t === keep) continue; U.setYou(t); window.MW.render(); if (document.querySelector('.tm-tdb')) return { keep }; } if (keep) U.setYou(keep); window.MW.render(); return null; }); if (call) { await page.waitForTimeout(400); await scan('team lineup, a bench call'); await page.evaluate(k => { if (k) window.MW.UI.setYou(k); window.MW.render(); }, call.keep); await page.waitForTimeout(300); } }
  /* wave 16: your lineup plan (src/plan.js), before the deadline only: Plan mode after the first tap (a starter picked,
     the players a swap with him would make illegal unavailable), then a plan in force (YOUR PLAN, Reset, the link out)
     on Lineup and on your matchup's Head to head and Pitch; Reset leaves the phone as the walk found it */
  /* the toggle redraws the page: wait until plan mode is on before tapping a card (on a slow runner the tap otherwise
     lands on the card as it was, a player's sheet opens and covers the bench: Preview run #37) */
  if (await tap('[data-plan-mode]') && await page.waitForSelector('.tm-planb.on', { timeout: 8000 }).then(() => true, () => false)) {
    if (await tap('.tm-pitch .tm-prow:not(.gk) .tm-pp button') && !(await page.$('.sheet.in'))) { await scan('team lineup, plan mode, a player picked');
      if (await tap('.tm-bench .tm-pp:not(.no):not(.sel) button')) { await tap('[data-plan-mode]'); await scan('team lineup, your plan');
        await go('#/matchday/matchup'); await tap('[data-md-view="h2h"]'); await scan('matchup, your plan, head to head'); await tap('[data-md-view="pitch"]'); await scan('matchup, your plan, pitch');
        await go('#/team/lineup'); await tap('[data-plan-reset]'); } }
    if (await page.$('.sheet.in')) await page.evaluate(() => { for (let k = 0; k < 4 && document.querySelector('.sheet'); k++) window.MW.closeSheet(); });
    if (await page.$('.tm-planb.on')) await tap('[data-plan-mode]');
  }
  for (const s of ['squad', 'season', 'fixtures']) { await go('#/team/' + s); await scan('team ' + s); }   /* wave 8: Season (in place of Players), Fixtures (wave 6) */
  /* Transfer scout with every Read more open (7 Dec): the case under each free agent */
  await go('#/team/squad'); await page.evaluate(() => document.querySelectorAll('[data-sc-more]').forEach(b => b.click())); await scan('team squad, scout open');

  /* League */
  for (const s of ['overview', 'results', 'derbies', 'alltime']) { await go('#/league/' + s); await scan('league ' + s); }   /* wave 6: five tabs, Money under the Table, Stats in the Stats tab */
  for (const s of ['transfers', 'transfers/draft']) { await go('#/league/' + s); await scan('league ' + s); }   /* the FPL-parity pages (4 Dec 2026; Moves is Transfers since 8 Dec 2026) */
  await go('#/league/motm'); await scan('league motm');   /* the MOTM race (its own tab since 6 Dec 2026; walked since wave 11) */

  /* Stats (wave 8, 6 Dec 2026): one page, four groups of leader cards */
  await go('#/stats'); await scan('stats results');
  for (const g of ['positions', 'scoring', 'decisions']) { if (await tap('[data-sx-tab="' + g + '"]')) await scan('stats ' + g); else check('stats: the ' + g + ' tab is there', false); }
  await tap('[data-sx-tab="results"]');
  }

  /* the sheets: a player who is owned and starts, a free agent, a doubt; a manager; the menu; How it works; search; club
     identity (the Feed and its post sheet were cut on 5 Dec 2026) */
  await go('#/team/lineup');
  const codes = await page.evaluate(t => { const ro = D.ro || [], plr = D.plr || []; const mine = ro.filter(p => p.Team === t); const owned = ro.find(p => p.Team === t && (p.Status === 'a' || !p.Status)) || mine[0] || ro[0]; const doubt = ro.find(p => p.Status === 'd') || ro.find(p => p.Status === 'i' || p.Status === 's') || null; const ownedCodes = new Set(ro.map(p => String(p.Code))); const fa = plr.find(p => !ownedCodes.has(String(p.Code)) && +(p['Total points'] || p.Pts || 0) > 10) || plr.find(p => !ownedCodes.has(String(p.Code))); const ret = ro.find(p => { const r = window.MW && MW.form && MW.form.playerRole(p.Code); return r && r.key === 'returning'; }); return { owned: owned && String(owned.Code), ownedTeam: owned && owned.Team, doubt: doubt && String(doubt.Code), fa: fa && String(fa.Code), ret: ret && String(ret.Code) }; }, team);
  if (codes.owned) {
    await page.evaluate(c => window.MW.openSheet('player', c), codes.owned); await sheetOpen();
    const own = await page.evaluate(() => ({ pill: (document.querySelector('.sk-player .ps-own') || {}).textContent || '', fa: !!document.querySelector('.sk-player .ps-own.fa'), name: (document.querySelector('.sk-player .ps-name') || {}).textContent || '', web: (document.querySelector('.sk-player .ps-web') || {}).textContent || '' }));
    check('player sheet (owned): the owner pill names his team, not Free agent', !own.fa && own.pill.includes(codes.ownedTeam), JSON.stringify(own));
    check('player sheet: no second name line that is part of the full name', !own.web || !own.name.toLowerCase().includes(own.web.toLowerCase()), JSON.stringify({ name: own.name, web: own.web }));
    await scan('player sheet, owned', { sheet: true });
    for (const t of ['matches', 'history', 'ict']) { if (await tap('.sk-player [data-tab="' + t + '"]')) await scan('player sheet, ' + t, { sheet: true }); }
    await closeSheets();
  }
  if (codes.fa) { await page.evaluate(c => window.MW.openSheet('player', c), codes.fa); await sheetOpen(); await scan('player sheet, free agent', { sheet: true }); await closeSheets(); }
  if (codes.doubt) { await page.evaluate(c => window.MW.openSheet('player', c), codes.doubt); await sheetOpen(); await scan('player sheet, a doubt', { sheet: true }); await closeSheets(); }
  /* a Returning player (7 Dec): the RoleTag and its line under the chips */
  if (codes.ret) { await page.evaluate(c => window.MW.openSheet('player', c), codes.ret); await sheetOpen(); await scan('player sheet, returning', { sheet: true }); await closeSheets(); }
  await page.evaluate(t => window.MW.openSheet('manager', t), team); await sheetOpen(); await scan('manager sheet', { sheet: true });
  for (const t of ['results', 'squad', 'alltime']) { if (await tap('.sk-manager [data-tab="' + t + '"]')) await scan('manager sheet, ' + t, { sheet: true }); }
  /* wave 11: the Squad table sorted by another column (a column's head sorts it) */
  if (await tap('.sk-manager [data-tab="squad"]') && await tap('.sk-manager [data-ms-sort="form"]')) await scan('manager sheet, squad sorted by form', { sheet: true });
  await closeSheets();
  /* the stat sheets (wave 8): each group's first stat, then its next arrow through the rest of the group; each read
     with its first row open (wave 11b: the lines his figure is made of; a closed row is the same row without them) */
  const rowOpen = async i => { if (!await tap('.sheet.in [data-sx-row]')) check('stats sheet ' + i + ': a row opens', false); };
  for (const [g, ids] of STAT_GROUPS) {
    await page.evaluate(i => window.MW.openSheet('stat', i), ids[0]); await sheetOpen(); await rowOpen(ids[0]); await scan('stats sheet, ' + ids[0] + ', a row open', { sheet: true });
    for (const i of ids.slice(1)) { if (await tap('.sheet.in [data-sx-go="next"]')) { await rowOpen(i); await scan('stats sheet, ' + i + ', a row open', { sheet: true }); } else check('stats sheet ' + g + ': the next arrow reaches ' + i, false); }
    await closeSheets();
  }
  await page.evaluate(() => window.MW.openSheet('menu')); await sheetOpen(); await scan('menu', { sheet: true }); await closeSheets();
  await page.evaluate(() => window.MW.openSheet('menu', 'how')); await sheetOpen(); await scan('menu, how it works', { sheet: true }); await closeSheets();
  await page.evaluate(() => window.MW.openSheet('search')); await sheetOpen(); await page.evaluate(() => { const i = document.querySelector('.sk-search input'); if (i) { i.value = 'sa'; i.dispatchEvent(new Event('input', { bubbles: true })); } }); await page.waitForTimeout(500); await scan('search', { sheet: true }); await closeSheets();
  await page.evaluate(() => window.MW.openSheet('identity')); await page.waitForTimeout(300); if (await page.$('.sheet')) { await sheetOpen(); await scan('club identity', { sheet: true }); await closeSheets(); }
  /* wave 17: European Nights, the club draft (a hidden page: its address alone opens it; the product has none) */
  if (!product && only !== 'sheets') { await closeSheets(); await UCL.walk({ page, go, scan, sheetOpen, closeSheets, fail: (name, why) => check(name + ': ' + why, false) }); }
  /* the product's own screens (wave 13): Switch team from the menu, then the first open of the same league before its
     first ingest: "Which team is yours?", and once answered, "Setting up" */
  if (product) {
    await page.evaluate(() => window.MW.pick()); await page.waitForSelector('.pk .pk-row', { timeout: 8000 }); await page.waitForTimeout(300);
    check('product: Switch team shows every team of the league once, the followed one marked', (await page.$$eval('.pk .pk-row', b => b.length)) === Object.keys(PL.leagues[PL.id].cfg.teams).length && (await page.$$eval('.pk .pk-row.you', b => b.length)) === 1);
    await scan('team picker, switch team');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await page.goto(stub.base(PL.pendingId), { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.pk .pk-row', { timeout: 30000 }); await page.waitForTimeout(400);
    await scan('team picker, first open');
    await tap('.pk [data-pk=""]'); await page.waitForSelector('#app > .mw-setup', { timeout: 30000 }); await page.waitForTimeout(300);
    await scan('setting up');
  }

  check('no console errors during the walk', errors.length === 0, errors.slice(0, 4).join(' || '));
  if (offsite.length && !noPhotos) console.log('  note: ' + offsite.length + ' third-party image or font requests failed on this network (a crest, flag or font host): ' + [...new Set(offsite.map(u => u.replace(/^https?:\/\/([^/]+).*/, '$1')))].join(', '));
  await browser.close(); srv.close();

  const R = L.report(offenders, screensDone.length);
  console.log('');
  R.lines.slice(0, listN).forEach(l => console.log('  ' + l));
  if (R.lines.length > listN) console.log('  ... and ' + (R.lines.length - listN) + ' more groups');
  if (report) fs.writeFileSync(report, JSON.stringify({ at, snapshot: index.taken || null, width, screens: screensDone, texts, offenders, groups: R.groups, checks }, null, 1));
  const failedChecks = checks.filter(c => !c.ok).length;
  console.log((offenders.length ? 'CONTRAST FAIL: ' : 'CONTRAST OK: ') + R.head + ', ' + texts + ' text boxes read' + (failedChecks ? '; ' + failedChecks + ' check' + (failedChecks === 1 ? '' : 's') + ' failed' : ''));
  process.exit(offenders.length || failedChecks ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
