/* fplgg/tools/gallery/gallery.js — the screenshot gallery and the invariant checks of the whole app (Parker's Q4, 10 Oct
   2026: "the scheduled agents seem sloppy, we need a better way to oversee them"). Opens the built demo league (the
   current app on the frozen, anonymised snapshot) at phone width in headless Chromium AND WebKit, in two states where the
   data allows (before kick-off: the page's clock set 2 hours before the gameweek's deadline; and at the snapshot's own
   time: live or full time, whatever it caught), walks the same screens as the contrast audit (every page and sub-tab, Home with every matchup card open too,
   every matchup, the player, manager, menu, How it works, search, club identity and Feed post sheets), photographs each
   one and checks on each one:
     - no player twice in one team view (the Matchup pitch, list and bench, the Lineup pitch, bench and list, the manager
       sheet's pitch and bench; BUGS.md #37);
     - no NaN, undefined or null shown as a word;
     - no horizontal overflow of the page or the open sheet, no clipped text (a text wider than its box while the box
       hides its overflow; an overflow on a secondary line, class sub, is the design and is noted, not failed);
     - zero console errors and page errors;
     - no request for an EA asset (faces/, fc27, ea-map; the demo carries none);
     - under league.json's brand.images 'own' (wave 12; never the published demo, which shows the official pictures), no
       request for a picture from another site at all (a player photo, a club crest, a flag) and none to
       resources.premierleague.com of any kind;
     - no em dash, and no en dash in prose, in UI text (an en dash tight inside a figure is noted: BUGS.md #43);
     - one line, one baseline: on a line that mixes fonts or sizes the glyph baselines of neighbouring texts agree within
       1 px (the second review, 5 Dec 2026, Parker's "biggest overarching" note: "If it ended now 7th" sat 2 px low);
     - the five text roles: every text outside the chrome is a role of 02-components.css in white, the one grey or a
       status colour (lib.js roleOf); anything else is reported with its font, size, weight and colour.
       Both type checks fail the gallery on the screens in lib.js TYPE_SCOPE (or --type-scope all|<prefixes>, comma
       separated) and are counted per screen, not failed, on the others until their own pass lands.
   Writes OUT/<state>/<browser>/NN-screen.jpg, OUT/index.html (every screen in walk order, the browsers side by side, the
   findings on top) and OUT/report.json, prints the readable list of findings and exits 1 when there is one.
       NODE_PATH=... node fplgg/tools/gallery/gallery.js [--dir DIR] [--out DIR] [--width 390] [--browsers chromium,webkit] [--states pre,snap] [--quality 70] [--only sheets] [--pal NAME] [--theme light|dark|auto] [--no-photos] [--at ISO] [--type-scope all|PREFIXES]
   --at ISO sets the snapshot state's clock elsewhere than the snapshot's own time (a demo made into another match state
   by tests/fixtures/matchday-states.js carries its own time).
   DIR holds the demo as demo/ (default: site/public). The Preview workflow runs it on the branch's app over the committed
   snapshot and commits OUT as preview/shots/ beside the preview; the Build workflow runs it on the fresh demo and keeps OUT
   as the run's artifact; a finding makes either run red and nothing is published. The contrast rules are the contrast
   audit's business (fplgg/tools/contrast/audit.js), which runs beside this and is not repeated here.
   --product (wave 13): the walk on Matchweek, the product build, for a league served the way matchweek.gg serves one:
   DIR holds app/ (fplgg/tools/matchweek/product-build.sh DIR/app), league.json and data/ (fplgg/tools/demo/synth.js
   --out DIR), and the local stub (fplgg/tools/matchweek/tools/product-stub.js) composes /l/<id>/ from them and answers
   the app's Supabase requests from data/. The followed team is written under the product's key for that league, and
   no request may go to the Sheet (docs.google.com, script.google.com); after the sheets the walk photographs Switch
   team, then the first open of the same league before its first ingest: "Which team is yours?" and "Setting up".
   European Nights, the club draft (wave 17, 15 Dec 2026): a hidden page of the league's app and of the demo, walked after
   the sheets by fplgg/tools/matchweek/tools/ucl-walk.js, the module the contrast audit walks it with (every tab, the
   replay at three stops, the sheets, the wheel before and after a draw, the board); never under --product, whose
   bundle does not carry the page. Its screens are in the type checks' scope (lib.js TYPE_SCOPE). */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const L = require('./lib.js');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const UCL = require(path.join(ROOT, 'fplgg', 'tools', 'matchweek', 'tools', 'ucl-walk.js'));   /* the club draft's screens, shared with the contrast audit */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' };
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const dbg = m => { if (process.env.MWG_DEBUG) console.error('  [' + new Date().toISOString().slice(11, 19) + '] ' + m); };
const EA_RE = /\/faces\/|fc27|ea[-_]?map/i;
/* a request brand.images 'own' must never make: any picture from another site, anything from the Premier League's hosts */
const thirdParty = (u, type, origin) => /^https?:/i.test(u) && !u.startsWith(origin) && (type === 'image' || /(^|\.)premierleague\.com$/i.test(u.replace(/^https?:\/\/([^/:]+).*/i, '$1')));
const slug = s => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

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
/* the Stats tab's groups and their stats, in the order of src/pages/stats/board.js GROUPS (wave 8) */
const STAT_GROUPS = [['results', ['pf', 'ap', 'luck', 'close']], ['positions', ['GKP', 'DEF', 'MID', 'FWD']], ['scoring', ['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards']], ['decisions', ['bench', 'noshow', 'moves']]];
/* in the page: what the checks need from one screen. rootSel: '' for the page, or the open sheet's selector */
function collectSrc(rootSel) {
  return PAGE_SRC + `
  const root = ${JSON.stringify(rootSel || '')} ? document.querySelector(${JSON.stringify(rootSel || '')}) : document.body;
  const out = { texts: 0, bad: [], dashes: [], minus: [], codes: [], clipped: [], broken: [], overflow: null, base: [], roles: [] };
  if (!root) return out;
  /* type: one line, one baseline, and the five roles (lib.js), read from what is drawn */
  try {
    const P = typePieces(${JSON.stringify(rootSel || '')});
    const seen = new Set();
    baselineMisses(P).forEach(m => { const k = m.a.sel + '|' + m.b.sel; if (seen.has(k)) return; seen.add(k); out.base.push({ d: m.d, a: m.a.text, as: m.a.sel, af: m.a.fam + ' ' + m.a.size + '/' + m.a.weight, b: m.b.text, bs: m.b.sel, bf: m.b.fam + ' ' + m.b.size + '/' + m.b.weight }); });
    out.roles = roleMisses(P);
  } catch (e) { out.typeErr = String(e && e.message || e).slice(0, 160); }
  /* horizontal overflow: the page wider than the viewport, or the sheet's content wider than the sheet */
  out.overflow = root === document.body ? (document.documentElement.scrollWidth > innerWidth + 1 ? document.documentElement.scrollWidth + ' px wide in a ' + innerWidth + ' px viewport' : '') : (root.scrollWidth > root.clientWidth + 1 ? 'the sheet scrolls sideways: ' + root.scrollWidth + ' of ' + root.clientWidth + ' px' : '');
  const SC = new Map(); const style = e => { let s = SC.get(e); if (!s) { s = getComputedStyle(e); SC.set(e, s); } return s; };
  const shown = el => { if (!el.getClientRects().length) return false; const cs = style(el); return cs.visibility === 'visible' && parseFloat(cs.fontSize) >= 1; };
  const sig = el => { const parts = []; let a = el, n = 0; while (a && a !== document.body && n < 3) { const c = String(a.className && a.className.baseVal !== undefined ? a.className.baseVal : a.className || '').trim().split(/\\s+/).filter(x => x && !/^(on|in|open|live|lv|dim|th|r|t|b|last|prov|long)$/.test(x)).slice(0, 3); if (c.length || n === 0) { parts.unshift(a.tagName.toLowerCase() + (c.length ? '.' + c.join('.') : '')); n++; } a = a.parentElement; } return parts.join(' '); };
  /* every visible text: the words that mean a value was never computed, and the dashes */
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const t = node.nodeValue; if (!t || !t.trim()) continue;
    const el = node.parentElement; if (!el || el.closest('script,style,noscript,template,svg,.sr')) continue;
    if (!shown(el)) continue;
    out.texts++;
    const text = t.trim().replace(/\\s+/g, ' ').slice(0, 80);
    const w = badWords(text); if (w) out.bad.push({ sel: sig(el), text, word: w });
    const dk = dashKind(text); if (dk) out.dashes.push({ sel: sig(el), text, kind: dk });
    if (hyphenMinus(text)) out.minus.push({ sel: sig(el), text });   /* a number below zero carries the minus sign (src/ui.js) */
  }
  /* the team views: every player code shown on an XI or bench surface, with where */
  const counted = new Set();
  root.querySelectorAll(TEAM_VIEW_SEL).forEach(surface => {
    const where = String(surface.className || '').trim().split(/\\s+/).filter(c => /^(md|tm|ms)-/.test(c))[0] || surface.tagName.toLowerCase();
    surface.querySelectorAll('[data-open^="player:"]').forEach(a => { if (counted.has(a) || !shown(a)) return; counted.add(a); out.codes.push({ code: a.getAttribute('data-open').slice(7), where, name: (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 40) }); });
  });
  /* clipped text: an element with its own text that is wider than its box while the box hides its overflow (an
     ellipsis, a line clamp or a plain cut). On a primary line (a name, a team, a figure) it fails: Parker's rule for the
     League table (Q6) is that a team name may take two lines and is never cut, and a player's name is read the same
     way. On a secondary line (class sub: the meta line under a name gives way to the name) it is the design and is
     noted. A face circle's initials sit under the photo on purpose and are not read. */
  root.querySelectorAll('*').forEach(el => {
    if (el.closest('script,style,noscript,template,svg,.sr,.fc-i')) return;
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()); if (!own) return;
    if (!shown(el)) return;
    const cs = style(el); if (cs.overflowX !== 'hidden' && cs.overflowX !== 'clip') return;
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) out.clipped.push({ sel: sig(el), text: el.textContent.trim().replace(/\\s+/g, ' ').slice(0, 60), by: el.scrollWidth - el.clientWidth, designed: el.classList.contains('sub') });
  });
  /* a word broken across lines: an element whose own text is one word (no space; a hyphen is a place a word may break)
     and whose text sits on more than one line ("Donnarumm" / "a", the Q4 review's finding 1). A surname is one word. */
  root.querySelectorAll('*').forEach(el => {
    if (el.closest('script,style,noscript,template,svg,.sr,.fc-i,.fc')) return;
    const nodes = [...el.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim());
    if (nodes.length !== 1 || [...el.childNodes].some(n => n.nodeType === 1 && n.textContent.trim())) return;
    const word = nodes[0].nodeValue.trim(); if (/[\\s\\u00a0-]/.test(word) || word.length < 4) return;
    if (!shown(el)) return;
    const range = document.createRange(); range.selectNodeContents(nodes[0]);
    const tops = [...new Set([...range.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top)))];
    if (tops.length > 1) out.broken.push({ sel: sig(el), text: word.slice(0, 60), lines: tops.length });
  });
  return out;`;
}

(async () => {
  const dir = path.resolve(arg('--dir', path.join(ROOT, 'site', 'public'))), out = path.resolve(arg('--out', path.join(ROOT, 'preview', 'shots'))), width = +arg('--width', 390), quality = +arg('--quality', 70);
  const browsers = arg('--browsers', 'chromium,webkit').split(',').map(s => s.trim()).filter(Boolean), only = arg('--only', ''), alt = arg('--alt', ''), pal = arg('--pal', ''), theme = arg('--theme', ''), noPhotos = process.argv.includes('--no-photos');   /* --alt 360/index.html: a link on the index to the same screens at another width */
  const tsArg = arg('--type-scope', ''), typeScope = !tsArg ? L.TYPE_SCOPE : tsArg === 'all' ? 'all' : tsArg.split(',').map(s => s.trim()).filter(Boolean);
  const product = process.argv.includes('--product');   /* wave 13: the product build on a league through the local stub */
  const PS = product ? require(path.join(ROOT, 'fplgg', 'tools', 'matchweek', 'tools', 'product-stub.js')) : null;
  const PL = product ? PS.fromDir(dir) : null;
  const demo = product ? PL.app : path.join(dir, 'demo'), dataDir = product ? PL.data : path.join(demo, 'data');
  if (!fs.existsSync(path.join(demo, 'index.html'))) { console.error(product ? 'no product build at ' + demo + ' (bash fplgg/tools/matchweek/product-build.sh ' + demo + ')' : 'no demo at ' + demo + ' (build it: node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out ' + demo + ')'); process.exit(2); }
  let index = {}; try { index = JSON.parse(fs.readFileSync(path.join(dataDir, 'index.json'), 'utf8')); } catch (e) { }
  const taken = arg('--at', '') || index.taken || new Date().toISOString();
  /* the states the data allows: the snapshot's own time always; before kick-off when a deadline has passed by then */
  let mw = []; try { mw = JSON.parse(fs.readFileSync(path.join(dataDir, 'matchweeks.json'), 'utf8')).rows || []; } catch (e) { }
  let teamOnDisk = ''; try { const st = JSON.parse(fs.readFileSync(path.join(dataDir, 'standings.json'), 'utf8')).rows || []; teamOnDisk = (st[0] && st[0].Team) || ''; } catch (e) { }
  if (!teamOnDisk) { console.error('no team in ' + path.join(dataDir, 'standings.json')); process.exit(2); }
  const passed = mw.map(r => Date.parse(r['Deadline (UTC)'])).filter(d => d && d <= Date.parse(taken)).sort((a, b) => b - a);
  const deadline = passed[0] ? new Date(passed[0]).toISOString() : '';
  const STATES = { snap: { at: taken, label: 'At the snapshot (' + taken.slice(0, 16).replace('T', ' ') + ' UTC)' } };
  if (deadline) STATES.pre = { at: new Date(passed[0] - 2 * 3600e3).toISOString(), label: 'Before kick-off (2 h before the deadline of ' + deadline.slice(0, 16).replace('T', ' ') + ' UTC)' };
  const states = arg('--states', deadline ? 'pre,snap' : 'snap').split(',').map(s => s.trim()).filter(s => STATES[s]);
  if (!states.length) { console.error('no state to run'); process.exit(2); }
  const pw = require('playwright');
  const stub = product ? await PS.serve({ app: PL.app, leagues: PL.leagues }) : null;
  const { srv, port } = product ? stub : await serve(dir);
  const base = product ? stub.base(PL.id) : 'http://127.0.0.1:' + port + '/demo/';
  const SHEET_RE = /^https:\/\/(docs|script)\.google\.com\//i;   /* the product never reads the Sheet or its web app */
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const findings = [], noted = [], shots = [], screensAll = [], typeCounts = [];
  let textsAll = 0;
  const find = (kind, screen, browser, state, detail) => { findings.push({ kind, screen, browser, state, detail }); };

  for (const bname of browsers) {
    if (!pw[bname]) { find('screen', 'launch', bname, '-', 'no such Playwright browser: ' + bname); continue; }
    let browser;
    try { browser = await pw[bname].launch({ headless: true }); } catch (e) { find('screen', 'launch', bname, '-', bname + ' did not launch: ' + String(e.message || e).split('\n')[0].slice(0, 160)); continue; }
    console.log(bname + ' ' + (browser.version ? browser.version() : ''));
    for (const st of states) {
      const S = STATES[st];
      /* the followed team is written before the page's first script runs (an init script on the context), so both browsers
         load the followed state once, with no reload: a hash change alone is a same-document navigation in Chromium and a
         reload in WebKit (the Q4 review's finding 2), and a reload after the first load cut WebKit's late fetches short
         (pageerrors on managers.json, posts.json, show/gw6.json: the Preview run 22). The team is the Standings' first row. */
      const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1 });
      await context.addInitScript(t => { try { if (t && !localStorage.getItem('emt-myteam')) localStorage.setItem('emt-myteam', t); localStorage.setItem('emt-tm-lview', 'pitch'); } catch (e) { } }, teamOnDisk);
      /* --pal <name>: the screens in one of the trial palettes (src/palette.js): the remembered choice is there before the page's own inline switch reads it */
      if (pal) await context.addInitScript(p => { try { localStorage.setItem('emt-pal', p); } catch (e) { } }, pal);
      /* --theme light|dark|auto: the Appearance choice (Menu; src/palette.js THEMES) is there before the page's own inline
         script reads it, so the first paint is already in that theme (Daylight, 8 Dec 2026) */
      if (theme) await context.addInitScript(t => { try { localStorage.setItem('emt-theme', t); } catch (e) { } }, theme);
      /* the product (wave 13): Supabase's host answered by the stub, and the followed team under the league's own key */
      if (product) {
        await PS.route(context, PL.leagues);
        await context.addInitScript(([k, v, t]) => { try { if (t && localStorage.getItem(k) === null) localStorage.setItem(k, t); localStorage.setItem(v, 'pitch'); } catch (e) { } }, [PS.lsKey('emt-myteam', PL.id), PS.lsKey('emt-tm-lview', PL.id), teamOnDisk]);
      }
      const page = await context.newPage();
      /* --no-photos: every image from another host is refused (the FPL photos, the crests, the flags), as the contrast
         audit's flag: the screens show the initials fallback, and two runs of the same build photograph the same pixels
         (the pixel comparison of a change that must not change the look) */
      if (noPhotos) await page.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.request().resourceType() === 'image' ? r.abort() : r.continue());
      const errors = [], ea = [], offsite = [], third = [];
      const screenState = { name: 'boot' };
      page.on('console', m => { if (m.type() !== 'error') return; const loc = (m.location() || {}).url || ''; if (/\/show\/gw\d+\.json$/.test(loc)) return; if (/^https?:/.test(loc) && !loc.startsWith(base) && /Failed to load resource/.test(m.text())) { offsite.push(loc.slice(0, 80)); return; } errors.push({ screen: screenState.name, text: (loc ? loc.slice(-50) + ': ' : '') + m.text().slice(0, 160) }); });
      page.on('pageerror', e => errors.push({ screen: screenState.name, text: 'pageerror: ' + String(e && e.message || e).slice(0, 160) }));
      page.on('request', r => { const u = r.url(); if (EA_RE.test(u.replace(base, ''))) ea.push({ screen: screenState.name, url: u.slice(0, 120) }); if (thirdParty(u, r.resourceType(), 'http://127.0.0.1:' + port + '/')) third.push({ screen: screenState.name, url: u.slice(0, 120) }); if (product && SHEET_RE.test(u)) find('sheet-read', screenState.name, bname, st, u.slice(0, 120)); });
      let own = false;
      await page.clock.setFixedTime(new Date(S.at));
      const settled = async () => { await page.waitForSelector('.nav', { timeout: 60000 }); await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 60000 }); await page.waitForTimeout(350); };
      const sheetOpen = async () => { await page.waitForSelector('.sheet.in', { timeout: 8000 }); await page.waitForFunction(() => { const s = document.querySelector('.sheet.in'); return !!s && Math.abs(s.getBoundingClientRect().bottom - innerHeight) < 1; }, null, { timeout: 8000 }); await page.waitForTimeout(400); };
      const closeSheets = async () => { for (let k = 0; k < 4 && await page.$('.sheet'); k++) { await page.evaluate(() => window.MW.closeSheet()); await page.waitForTimeout(400); } };
      const go = async h => { dbg('go ' + h); await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(700); };
      const tap = async sel => { const el = await page.$(sel); if (!el) return false; await el.click(); await page.waitForTimeout(500); return true; };
      const seenHere = [];
      const shotDir = path.join(out, st, bname); fs.mkdirSync(shotDir, { recursive: true });
      /* one screen: photograph it, read it, judge it */
      async function scan(name, opt = {}) {
        dbg('scan ' + name + ' [' + bname + ', ' + st + ']');
        screenState.name = name;
        seenHere.push(name);
        if (!screensAll.includes(name)) screensAll.push(name);
        const file = String(seenHere.length).padStart(2, '0') + '-' + slug(name) + '.jpg';
        await page.evaluate(([s]) => { if (!s) scrollTo(0, 0); else { const e = document.querySelector(s); if (e) e.scrollTop = 0; } }, [opt.sheet ? '.sheet.in' : '']);
        await page.waitForTimeout(80);
        try { await page.screenshot({ path: path.join(shotDir, file), type: 'jpeg', quality }); shots.push({ state: st, browser: bname, screen: name, file: st + '/' + bname + '/' + file }); }
        catch (e) { find('screen', name, bname, st, 'no screenshot: ' + String(e.message || e).slice(0, 120)); }
        let r;
        try { r = await page.evaluate('(() => {' + collectSrc(opt.sheet ? '.sheet.in' : '') + '\n})()'); }
        catch (e) { find('screen', name, bname, st, 'the page could not be read: ' + String(e.message || e).slice(0, 120)); return; }
        textsAll += r.texts;
        if (opt.sheet && r.texts === 0) find('sheet', name, bname, st, 'the sheet shows no text');
        if (!opt.sheet && r.texts < (opt.min == null ? 5 : opt.min)) find('screen', name, bname, st, 'the page shows ' + r.texts + ' pieces of text');
        if (r.overflow) find('overflow', name, bname, st, r.overflow);
        r.bad.forEach(b => find('text', name, bname, st, '"' + b.word + '" in ' + b.sel + ': "' + b.text + '"'));
        (r.minus || []).forEach(d => find('minus', name, bname, st, d.sel + ': "' + d.text + '"'));
        r.dashes.forEach(d => { if (d.kind === 'fail') find('dash', name, bname, st, d.sel + ': "' + d.text + '"'); else noted.push({ screen: name + ' [' + bname + ', ' + st + ']', detail: d.sel + ': "' + d.text + '"' }); });
        L.duplicates(r.codes).forEach(d => { const nm = (r.codes.find(c => String(c.code) === d.code) || {}).name; find('duplicate', name, bname, st, 'code ' + d.code + (nm ? ' (' + nm + ')' : '') + ' on ' + d.where.join(' and ')); });
        (r.broken || []).forEach(b => find('broken', name, bname, st, b.sel + ': "' + b.text + '" on ' + b.lines + ' lines'));
        r.clipped.forEach(c => { if (c.designed) noted.push({ screen: name + ' [' + bname + ', ' + st + ']', detail: 'a secondary line cut by ' + c.by + ' px, ' + c.sel + ': "' + c.text + '"' }); else find('clipped', name, bname, st, c.sel + ': "' + c.text + '" cut by ' + c.by + ' px'); });
        /* type: fails in scope, counted out of it */
        if (r.typeErr) find('screen', name, bname, st, 'the type checks could not read the page: ' + r.typeErr);
        const tn = (r.roles || []).reduce((a, c) => a + c.n, 0), inScope = L.inTypeScope(name, typeScope);
        typeCounts.push({ screen: name, browser: bname, state: st, baseline: (r.base || []).length, roles: tn, combos: (r.roles || []).length, scope: inScope, detail: { base: r.base || [], roles: r.roles || [] } });
        if (inScope) {
          (r.base || []).forEach(m => find('baseline', name, bname, st, '"' + m.a + '" (' + m.af + ', ' + m.as + ') and "' + m.b + '" (' + m.bf + ', ' + m.bs + ') ' + Math.abs(m.d) + ' px apart'));
          (r.roles || []).forEach(c => find('type', name, bname, st, c.combo + ' x' + c.n + ', e.g. "' + c.text + '" in ' + c.sel));
        }
        console.log('  ' + name + ' [' + bname + ', ' + st + ']: ' + r.texts + ' texts, ' + r.codes.length + ' players on team views');
      }

      /* boot: follow the first team in the table, so My team and the Matchup open on a team */
      try {
        await page.goto(base + '#/matchday/home', { waitUntil: 'domcontentloaded' }); await settled();
        const team = await page.evaluate(() => { try { return localStorage.getItem('emt-myteam') || ''; } catch (e) { return ''; } }) || teamOnDisk;
        const followed = await page.evaluate(() => !!document.querySelector('.k-mc.mine, .k-mh.mine, .tm-pk.on') || !/Pick your team to make this page yours/.test(document.body.textContent));
        if (!followed) find('screen', 'matchday home', bname, st, 'the page opened in the state nobody follows (the init script did not take)');
        const state = await page.evaluate(() => ({ gw: D.gw, phase: (window.MW && window.MW.UI && window.MW.UI.statePill && window.MW.UI.statePill().replace(/<[^>]+>/g, '')) || '', now: new Date().toISOString(), theme: document.documentElement.getAttribute('data-theme') || '' }));
        console.log(' state ' + st + ' (' + S.label + '): page clock ' + state.now + ', GW' + state.gw + ' ' + state.phase + ', following ' + team + (theme ? ', theme ' + (state.theme || 'NOT SET (' + theme + ')') : ''));
        if (theme && theme !== 'auto' && state.theme !== theme) find('screen', 'matchday home', bname, st, 'the page is not in the ' + theme + ' theme (data-theme "' + state.theme + '")');
        STATES[st].phase = state.phase; STATES[st].gw = state.gw;
        own = await page.evaluate(() => typeof LEAGUE !== 'undefined' && !!LEAGUE && !!LEAGUE.brand && LEAGUE.brand.images === 'own').catch(() => false);

        if (only !== 'sheets') {
          await scan('matchday home');
          /* design D (7 Dec 2026, Parker's change 1): every matchup card expands in place; read them all open, then close them */
          if (await page.$('[data-md-more]')) { await page.evaluate(() => document.querySelectorAll('[data-md-more]').forEach(b => b.click())); await page.waitForTimeout(300); await scan('matchday home, every matchup open'); await page.evaluate(() => document.querySelectorAll('[data-md-more][aria-expanded="true"]').forEach(b => b.click())); await page.waitForTimeout(200); }
          const fx = await page.evaluate(() => (D.fx || []).filter(f => +f.GW === D.gw).map(f => f.Home + ' v ' + f.Away));
          /* the switches and the numbers on the first matchup between two managers (an odd league's against the average team has none) */
          const pairAt = Math.max(0, (await page.evaluate(() => (D.fx || []).filter(f => +f.GW === D.gw).map(f => typeof isAvg === 'function' && (isAvg(f.Home) || isAvg(f.Away))))).indexOf(false));
          for (let i = 0; i < fx.length; i++) {
            await go('#/matchday/matchup/' + i); await page.evaluate(() => { const b = document.querySelector('[data-md-view="pitch"]'); b && b.click(); }); await page.waitForTimeout(300);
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
          await go('#/team/overview');
          if (await page.$('[data-pick]')) { await tap('[data-pick="' + team + '"]') || await tap('[data-pick]'); }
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
          for (const s of ['overview', 'results', 'derbies', 'alltime']) { await go('#/league/' + s); await scan('league ' + s); }   /* wave 6: five tabs, Money under the Table, Stats in the Stats tab */
          for (const s of ['transfers', 'transfers/draft']) { await go('#/league/' + s); await scan('league ' + s); }   /* the FPL-parity pages (4 Dec 2026; Moves is Transfers since 8 Dec 2026) */
          await go('#/league/motm'); await scan('league motm');   /* the MOTM race (its own tab since 6 Dec 2026; walked since wave 11) */
          await go('#/stats'); await scan('stats results');   /* wave 8 (6 Dec 2026): one page, four groups of leader cards */
          for (const g of ['positions', 'scoring', 'decisions']) { if (await tap('[data-sx-tab="' + g + '"]')) await scan('stats ' + g); else find('screen', 'stats ' + g, bname, st, 'no ' + g + ' tab'); }
          await tap('[data-sx-tab="results"]');
        }
        /* the sheets */
        await go('#/team/lineup');
        const codes = await page.evaluate(t => { const ro = D.ro || [], plr = D.plr || []; const mine = ro.filter(p => p.Team === t); const owned = ro.find(p => p.Team === t && (p.Status === 'a' || !p.Status)) || mine[0] || ro[0]; const doubt = ro.find(p => p.Status === 'd') || ro.find(p => p.Status === 'i' || p.Status === 's') || null; const ownedCodes = new Set(ro.map(p => String(p.Code))); const fa = plr.find(p => !ownedCodes.has(String(p.Code)) && +(p['Total points'] || p.Pts || 0) > 10) || plr.find(p => !ownedCodes.has(String(p.Code))); const ret = ro.find(p => { const r = window.MW && MW.form && MW.form.playerRole(p.Code); return r && r.key === 'returning'; }); return { owned: owned && String(owned.Code), doubt: doubt && String(doubt.Code), fa: fa && String(fa.Code), ret: ret && String(ret.Code) }; }, team);
        const sheet = async (name, open, tabs) => {
          screenState.name = name;
          try { await open(); await sheetOpen(); } catch (e) { find('sheet', name, bname, st, 'the sheet did not open: ' + String(e.message || e).split('\n')[0].slice(0, 100)); await closeSheets(); return; }
          await scan(name, { sheet: true });
          for (const t of tabs || []) { if (await tap(t.sel || '.sheet.in [data-tab="' + t.key + '"]')) await scan(name + ', ' + t.label, { sheet: true }); else find('sheet', name, bname, st, 'no ' + t.label + ' tab'); }
          await closeSheets();
        };
        if (codes.owned) await sheet('player sheet, owned', () => page.evaluate(c => window.MW.openSheet('player', c), codes.owned), [{ key: 'matches', label: 'matches' }, { key: 'history', label: 'history' }, { key: 'ict', label: 'ICT' }]);
        if (codes.fa) await sheet('player sheet, free agent', () => page.evaluate(c => window.MW.openSheet('player', c), codes.fa));
        if (codes.doubt) await sheet('player sheet, a doubt', () => page.evaluate(c => window.MW.openSheet('player', c), codes.doubt));
        if (codes.ret) await sheet('player sheet, returning', () => page.evaluate(c => window.MW.openSheet('player', c), codes.ret));   /* the RoleTag and its line under the chips (7 Dec) */
        /* wave 11: the Squad table sorted by another column (a column's head sorts it) */
        await sheet('manager sheet', () => page.evaluate(t => window.MW.openSheet('manager', t), team), [{ key: 'results', label: 'results' }, { key: 'squad', label: 'squad' }, { sel: '.sheet.in [data-ms-sort="form"]', label: 'squad, sorted by form' }, { key: 'alltime', label: 'all-time' }]);
        /* the stat sheets (wave 8): each group's first stat, then its next arrow through the rest of the group; on each
           (wave 11b) the first row opened in place to what his figure is made of, and read again */
        for (const [g, ids] of STAT_GROUPS) await sheet('stats sheet, ' + ids[0], () => page.evaluate(i => window.MW.openSheet('stat', i), ids[0]), [].concat(...ids.map((i, k) => (k ? [{ sel: '.sheet.in [data-sx-go="next"]', label: 'next, ' + i }] : []).concat([{ sel: '.sheet.in [data-sx-row]', label: i + ', a row open' }]))));
        await sheet('menu', () => page.evaluate(() => window.MW.openSheet('menu')));
        await sheet('menu, how it works', () => page.evaluate(() => window.MW.openSheet('menu', 'how')));
        await sheet('search', async () => { await page.evaluate(() => window.MW.openSheet('search')); await page.waitForSelector('.sheet.in', { timeout: 8000 }); await page.evaluate(() => { const i = document.querySelector('.sk-search input'); if (i) { i.value = 'sa'; i.dispatchEvent(new Event('input', { bubbles: true })); } }); await page.waitForTimeout(500); });
        await page.evaluate(() => window.MW.openSheet('identity')); await page.waitForTimeout(300);
        if (await page.$('.sheet')) await sheet('club identity', async () => { });
        /* wave 17: European Nights, the club draft (a hidden page: its address alone opens it; the product has none) */
        if (!product && only !== 'sheets') { await closeSheets(); await UCL.walk({ page, go, scan, sheetOpen, closeSheets, fail: (name, why) => find('screen', name, bname, st, why) }); }
        /* the product's own screens (wave 13): Switch team, then the first open of the league before its first ingest */
        if (product) {
          await closeSheets();
          screenState.name = 'team picker, switch team';
          await page.evaluate(() => window.MW.pick()); await page.waitForSelector('.pk .pk-row', { timeout: 8000 }); await page.waitForTimeout(300);
          const n = await page.$$eval('.pk .pk-row', b => b.length), mine = await page.$$eval('.pk .pk-row.you', b => b.length);
          if (n !== Object.keys(PL.leagues[PL.id].cfg.teams).length || mine !== 1) find('screen', screenState.name, bname, st, n + ' teams, ' + mine + ' marked as yours');
          await scan('team picker, switch team');
          await page.keyboard.press('Escape'); await page.waitForTimeout(200);
          screenState.name = 'team picker, first open';
          await page.goto(stub.base(PL.pendingId), { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.pk .pk-row', { timeout: 30000 }); await page.waitForTimeout(400);
          await scan('team picker, first open');
          await tap('.pk [data-pk=""]'); await page.waitForSelector('#app > .mw-setup', { timeout: 30000 }); await page.waitForTimeout(300);
          await scan('setting up', { min: 1 });
        }
      } catch (e) {
        find('screen', screenState.name, bname, st, 'the walk stopped: ' + String(e.message || e).split('\n')[0].slice(0, 160));
      }
      errors.forEach(e => find('console', e.screen, bname, st, e.text));
      ea.forEach(e => find('ea', e.screen, bname, st, e.url));
      if (own) { third.forEach(e => find('thirdparty', e.screen, bname, st, e.url)); console.log('  brand.images own: ' + third.length + ' requests for a picture from another site or to the Premier League\'s hosts'); }
      if (offsite.length) console.log('  note: ' + offsite.length + ' third-party image or font requests failed on this network (a crest, flag or font host): ' + [...new Set(offsite.map(u => u.replace(/^https?:\/\/([^/]+).*/, '$1')))].join(', '));
      await context.close();
    }
    await browser.close();
  }
  srv.close();

  /* the preview's own build stamp when OUT is its shots/ folder (build-preview.js writes build.json beside it); else the demo's */
  let build = {}; try { build = JSON.parse(fs.readFileSync(path.join(out, '..', 'build.json'), 'utf8')); } catch (e) { }
  const meta = { build: build.build || index.build || '', from: process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 7) : '', branch: process.env.GITHUB_REF_NAME || '', snapshot: taken, width, browsers, states, stateLabels: Object.fromEntries(states.map(s => [s, STATES[s].label + (STATES[s].gw ? ', GW' + STATES[s].gw : '')])), findings, noted, alt };
  fs.writeFileSync(path.join(out, 'index.html'), L.indexHtml(shots, meta));
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ at: new Date().toISOString(), snapshot: taken, width, browsers, states: meta.stateLabels, screens: screensAll, shots: shots.length, texts: textsAll, findings, noted, typeScope, type: typeCounts }, null, 1));
  console.log('');
  const lines = L.lines(findings); lines.forEach(l => console.log('  ' + l));
  /* the type checks on the screens outside the scope: counted, not failed (each line: screen, state, baselines apart, texts outside the roles) */
  const outside = typeCounts.filter(t => !t.scope && (t.baseline || t.roles));
  if (outside.length) {
    console.log('  type, counted not failed (outside --type-scope ' + (typeScope === 'all' ? 'all' : typeScope.join(',')) + '): ' + outside.reduce((a, t) => a + t.baseline, 0) + ' baseline misses, ' + outside.reduce((a, t) => a + t.roles, 0) + ' texts outside the roles, on ' + new Set(outside.map(t => t.screen)).size + ' screens');
    outside.forEach(t => console.log('    ' + t.screen + ' [' + t.browser + ', ' + t.state + ']: ' + t.baseline + ' baseline, ' + t.roles + ' texts in ' + t.combos + ' combinations outside the roles'));
  }
  if (noted.length) console.log('  noted, not failed: ' + noted.length + ' (en dashes in figures, BUGS.md #43; secondary lines that give way)');
  console.log((findings.length ? 'GALLERY FAIL: ' + findings.length + ' finding' + (findings.length === 1 ? '' : 's') : 'GALLERY OK') + ': ' + shots.length + ' screenshots of ' + screensAll.length + ' screens in ' + browsers.join(' and ') + ', ' + states.length + ' state' + (states.length === 1 ? '' : 's') + ', ' + textsAll + ' texts read, written to ' + out);
  process.exit(findings.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
