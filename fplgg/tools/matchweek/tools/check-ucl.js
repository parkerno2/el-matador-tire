/* fplgg/tools/matchweek/tools/check-ucl.js: European Nights, the club draft, in a real browser (wave 17, 15 Dec 2026).
   The browser half of tests/app-ucl.js: what Node cannot see (the page laid out at phone size, the wheel turning, the
   sheets, the night skin under both themes, a draft made by taps) checked on a built demo, and every screen
   photographed in walk order for the review.

   Part 1, the replay and a draft of your own, on the built demo (the demo league: fictional managers, no network):
     the page opens on 2025/26 at The final and settles on its tab's address; the night skin in Midnight and in
     Daylight, the browser's bar with it, both given back on leaving; the ten stops by the arrows; Play (a stop every
     1.5 s, stopped by any tap, not offered with reduced motion); a row's sheet against the row; the player rule's
     switch kept across a reload; the wheel (the draw kept before it turns, the buttons off while it turns, the manager
     under the pointer the one who takes the place, Spin the rest, Redo asking first); the board, the club's sheet and
     its search, a pick by taps, a whole draft; a name beside a mark on the mark's centre in every kind of row; no
     sideways scroll and no console error on any screen; nothing asked of ESPN, of its badge host or of Polymarket.

   Part 2, this season (2026/27), which the demo does not carry. The same folder is served again at /live/ with the
   app bundled here without the demo's flag (the preview build's flag: no service worker, no error report, nothing
   sent), so the league is still the demo's fictional one and the reader of ESPN and Polymarket is in. Nothing leaves
   this machine: the Sheet's tabs are answered from the demo's data files, ESPN and Polymarket from fixtures in their
   own shapes (tests/fixtures/ucl-fixtures.js), built out of the recorded snapshot data/ucl/2026-27-snapshot.json,
   and the page's clock is set to the state on show:
     today (15 Dec 2026, after Matchday 6): the page still opens on 2025/26; this season asks its three addresses once;
       no draft yet and the calendar; the next matchday; the open bracket; Polymarket's prices; a mock draft on the
       table as it stands (MOCK in the state pill, prices on the tiles, a club's squad from ESPN with the player rule
       on); a source that does not answer, named with its copy's time (one alone, two with copies of different
       times, two with copies of one time said once)
     after Matchday 8 (the snapshot's table taken as final: a fixture, the real league phase had two matchdays left):
       the mock thrown away, the real pool, the real draft by taps
     a play-off night (first legs whose pairings and scores are made up for the fixture: not the draw, not results):
       LIVE in the state pill, a match being played with its minute, the day's scoreboard asked a minute on
   Skipped, and said so, where esbuild is not installed (npm ci in fplgg/tools/matchweek).

   Part 3, with --official DIR (a demo built with --no-clean, where brand.images 'official' asks ESPN for badges):
     every crest asks ESPN's badge host for its club; refused, our own mark takes its place in the same box; answered
     (with a stand-in picture drawn here, not a badge), the picture sits in the kit's badge disc.

       node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out /tmp/mw-demo/demo
       NODE_PATH=/opt/node22/lib/node_modules node fplgg/tools/matchweek/tools/check-ucl.js --dir /tmp/mw-demo [--shots DIR] [--width 390] [--height 844] [--fonts DIR] [--official DIR]

   --dir     the folder that holds demo/ (as the gallery and the contrast audit take it)
   --shots   photographs as PNG, named in walk order (01-table.png, ...)
   --width, --height   the phone (390 x 844 by default; the review also runs 360 x 780)
   --fonts   a folder with fonts.css and its files, for a machine that cannot reach Google Fonts: the page is served
             with that stylesheet in place of Google's (the demo on disk is not changed)
   --official   a folder that holds demo/ built with --no-clean, for part 3
   --part N  one part alone (1, 2 or 3), for a quicker run while working on it
   Exits 1 on any failure. Not part of the CI gate (it needs a browser). */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), { spawnSync } = require('child_process');
const APP = path.join(__dirname, '..'), FIXTURES = path.join(APP, '..', '..', '..', 'tests', 'fixtures', 'ucl-fixtures.js');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const FONT_LINK = /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/;
const arg = (argv, name, dflt) => { const i = argv.indexOf(name); return i > -1 && argv[i + 1] ? argv[i + 1] : dflt; };
/* the hosts the club draft may ever ask (this season, in the league's own app): never in the demo */
const UCL_HOSTS = /(^|\.)(espn\.com|espncdn\.com|polymarket\.com)$/i;
const STOPS = ['The draft', 'Play-off first legs', 'Play-off second legs', 'Round of 16 first legs', 'Round of 16 second legs', 'Quarter-final first legs', 'Quarter-final second legs', 'Semi-final first legs', 'Semi-final second legs', 'The final'];

/* a folder served on a local port; --fonts swaps the page's font link for the local stylesheet on the way out.
   more: { live: a bundle served as /live/app.js, the rest of /live/ being /demo/; official: a second folder whose
   demo/ is served at /official/ } */
function serve(dir, fonts, more) {
  const x = more || {};
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const part = /^\/(demo|live|official)\/(.*)$/.exec(p), root = part && part[1] === 'official' ? x.official : dir;
      if (!part || !root || (part[1] === 'live' && !x.live)) { res.writeHead(404); res.end('not found'); return; }
      const m = fonts && /^fonts\/([\w.-]+)$/.exec(part[2]);
      const f = m ? path.join(fonts, m[1]) : part[1] === 'live' && part[2] === 'app.js' ? x.live : path.join(root, 'demo', part[2]);
      if (!(m || f === x.live || f.startsWith(root)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      let body = fs.readFileSync(f);
      if (fonts && part[2] === 'index.html') body = Buffer.from(String(body).replace(FONT_LINK, '<link href="fonts/fonts.css" rel="stylesheet">').replace(/<link rel="(?:preconnect|dns-prefetch)" href="https?:\/\/fonts\.[^"]*"[^>]*>\n?/g, ''));
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}
/* the app bundled as the preview build bundles it (its flag, the demo's own esbuild settings): '' where esbuild is not
   installed */
function liveBundle() {
  const esb = path.join(APP, 'node_modules', '.bin', 'esbuild');
  if (!fs.existsSync(esb)) return '';
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ucl-live-')), 'app.js');
  const r = spawnSync(esb, ['src/main.js', '--bundle', '--minify-whitespace', '--minify-syntax', '--format=iife', '--target=es2020', '--define:__MW_PREVIEW__=true', '--log-level=warning', '--legal-comments=none', '--outfile=' + out], { cwd: APP, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('esbuild failed: ' + (r.stderr || r.stdout || r.error));
  return out;
}

(async () => {
  const argv = process.argv.slice(2);
  const dir = path.resolve(arg(argv, '--dir', '/tmp/mw-demo')), shots = arg(argv, '--shots', ''), fonts = arg(argv, '--fonts', '') ? path.resolve(arg(argv, '--fonts', '')) : '';
  const official = arg(argv, '--official', '') ? path.resolve(arg(argv, '--official', '')) : '';
  const only = +arg(argv, '--part', 0), part = n => !only || only === n;
  const W = +arg(argv, '--width', 390), H = +arg(argv, '--height', 844);
  if (!fs.existsSync(path.join(dir, 'demo', 'index.html'))) { console.error('no demo at ' + path.join(dir, 'demo') + ' (build it: node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out ' + path.join(dir, 'demo') + ')'); process.exit(2); }
  if (fonts && !fs.existsSync(path.join(fonts, 'fonts.css'))) { console.error('--fonts: no fonts.css in ' + fonts); process.exit(2); }
  if (official && !fs.existsSync(path.join(official, 'demo', 'index.html'))) { console.error('--official: no demo at ' + path.join(official, 'demo') + ' (build it: node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out ' + path.join(official, 'demo') + ' --no-clean)'); process.exit(2); }
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const { chromium } = require('playwright');
  const liveJs = part(2) ? liveBundle() : '';
  const { srv, port } = await serve(dir, fonts, { live: liveJs, official }), base = 'http://127.0.0.1:' + port + '/', home = base + 'demo/';
  const browser = await chromium.launch({ headless: true });
  let fails = 0, shotN = 0;
  const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info !== undefined ? '  ' + String(info).slice(0, 500) : '')); };
  const wide = [], errors = [], asked = [];
  /* whose phone it is: the first team of the demo's table, so a row of your own is on show */
  const YOU = (() => { try { return String(JSON.parse(fs.readFileSync(path.join(dir, 'demo', 'data', 'standings.json'), 'utf8')).rows[0].Team || ''); } catch (e) { return ''; } })();
  const listen = page => {
    page.on('console', m => { if (m.type() !== 'error') return; const loc = (m.location() || {}).url || ''; if (/\/show\/gw\d+\.json$/.test(loc) || /Failed to load resource/.test(m.text())) return; errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('pageerror: ' + String(e && e.message || e).slice(0, 200)));
    return page.addInitScript(t => { try { if (t && localStorage.getItem('emt-myteam') === null) localStorage.setItem('emt-myteam', t); } catch (e) { } }, YOU);
  };

  /* a phone: every request that leaves this machine is refused and noted (the page must not need one) */
  async function phone(opt) {
    const o = opt || {};
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
    await ctx.route(u => !String(u).startsWith(base), r => { const u = new URL(r.request().url()); if (UCL_HOSTS.test(u.hostname)) asked.push(u.href.slice(0, 120)); return r.abort(); });
    const page = await ctx.newPage();
    await listen(page);
    if (o.theme) await page.addInitScript(t => { try { localStorage.setItem('emt-theme', t); } catch (e) { } }, o.theme);
    return { ctx, page };
  }
  const ready = async page => { await page.waitForSelector('#app > .nav', { timeout: 60000 }); await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 60000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(350); };
  const go = async (page, hash) => { await page.evaluate(h => { if (location.hash !== h) location.hash = h; }, hash); await page.waitForTimeout(300); };
  const tapSel = async (page, sel, ms) => { await page.locator(sel).first().tap(); await page.waitForTimeout(ms === undefined ? 300 : ms); };
  /* a screen: no sideways scroll (the page, and the sheet when one is open), then its photograph. whole: the picture
     shows the whole page or the whole sheet, on a viewport grown to hold it */
  async function screen(page, name, whole) {
    const s = await page.evaluate(() => { const sh = [...document.querySelectorAll('.sheet')].pop(); return { doc: document.documentElement.scrollWidth, win: innerWidth, sheet: sh ? [sh.scrollWidth, sh.clientWidth] : null, tall: Math.max(document.documentElement.scrollHeight, sh ? sh.scrollHeight + 60 : 0) }; });
    if (s.doc > s.win + 1) wide.push(name + ': the page is ' + s.doc + ' px wide in ' + s.win);
    if (s.sheet && s.sheet[0] > s.sheet[1] + 1) wide.push(name + ': the sheet is ' + s.sheet[0] + ' px wide in ' + s.sheet[1]);
    if (!shots) return;
    const file = path.join(shots, String(++shotN).padStart(2, '0') + '-' + name + '.png');
    if (whole && s.tall > H) { await page.setViewportSize({ width: W, height: Math.min(s.tall, 6000) }); await page.waitForTimeout(250); await page.screenshot({ path: file }); await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(200); }
    else await page.screenshot({ path: file });
  }
  const closeSheet = async page => { await page.evaluate(() => history.back()); await page.waitForTimeout(450); };
  /* a name beside a mark sits on the mark's centre: every row of a kind whose name takes one line is measured (the
     middle of the name against the middle of the mark), and one more than 1.2 px off is noted. root: '.sheet' for an
     open sheet */
  const off = []; let rowsRead = 0;
  async function centred(page, what, rowSel, markSel, nameSel, root) {
    const r = await page.evaluate(([rowSel, markSel, nameSel, root]) => { const R = root ? document.querySelector(root) : document, out = []; if (!R) return out; R.querySelectorAll(rowSel).forEach(row => { const m = row.querySelector(markSel), n = row.querySelector(nameSel); if (!m || !n) return; const a = m.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(n); const c = g.getClientRects()[0]; if (!c || !a.height) return; if ((n.closest('.who') || n).getBoundingClientRect().height > c.height * 1.7) return; /* a name and its chips on two lines are a block beside the mark, not a line */ out.push(Math.round(((c.top + c.height / 2) - (a.top + a.height / 2)) * 10) / 10); }); return out; }, [rowSel, markSel, nameSel, root || '']);
    rowsRead += r.length;
    if (!r.length) off.push(what + ': no row to measure');
    const worst = r.reduce((w, d) => (Math.abs(d) > Math.abs(w) ? d : w), 0);
    if (Math.abs(worst) > 1.2) off.push(what + ': ' + worst + ' px');
  }
  const stopName = page => page.evaluate(() => (document.querySelector('.ucl-sn') || {}).textContent || '');
  const toStop = async (page, i) => { for (let k = 0; k < 12; k++) { const at = STOPS.indexOf(await stopName(page)); if (at === i || at < 0) break; await tapSel(page, '[data-ucl-step="' + (at < i ? 1 : -1) + '"]', 120); } await page.waitForTimeout(200); };
  const rowsOf = page => page.evaluate(() => [...document.querySelectorAll('.ucl-tr')].map(r => ({ team: (r.getAttribute('data-open') || '').replace(/^ucl:mgr:/, ''), pts: +r.querySelector('.pts').textContent, club: r.querySelector('.cp') ? +r.querySelector('.cp').textContent : null })));
  const skin = page => page.evaluate(() => ({ page: document.body.dataset.page, base: getComputedStyle(document.body).getPropertyValue('--base').trim(), body: getComputedStyle(document.body).backgroundColor, nav: getComputedStyle(document.querySelector('#app > .nav')).backgroundColor, tabs: document.querySelector('.pills') ? getComputedStyle(document.querySelector('.pills')).backgroundColor : '', bar: document.querySelector('meta[name="theme-color"]').content, scheme: getComputedStyle(document.body).colorScheme, theme: document.documentElement.dataset.theme }));

  if (part(1)) {
  /* ---------- the night skin, in both themes ---------- */
  for (const theme of ['dark', 'light']) {
    const { ctx, page } = await phone({ theme });
    await page.goto(home + '#/league'); await ready(page);
    const before = await skin(page);
    await go(page, '#/ucl');
    const on = await skin(page), hash = await page.evaluate(() => location.hash);
    if (theme === 'dark') check('the plain address settles on its tab (#/ucl/table) and the page opens on 2025/26 at The final', hash === '#/ucl/table' && (await stopName(page)) === 'The final' && (await page.evaluate(() => (document.querySelector('.ucl-pill') || {}).textContent)) === 'REPLAY', hash);
    check('always night (' + (theme === 'dark' ? 'Midnight' : 'Daylight') + '): the page, its tabs and the bottom bar are the night\'s ground, the browser\'s bar with them, and text is set for a dark page', on.page === 'ucl' && on.base === '#050A1C' && on.body === 'rgb(5, 10, 28)' && on.nav === 'rgb(5, 10, 28)' && on.tabs === 'rgb(5, 10, 28)' && on.bar.toUpperCase() === '#050A1C' && on.scheme === 'dark' && on.theme === theme, JSON.stringify(on));
    await tapSel(page, '.abar .me', 500);
    const sh = await page.evaluate(() => { const s = document.querySelector('.sheet'); return s ? { bg: getComputedStyle(s).backgroundColor, scheme: getComputedStyle(s).colorScheme } : null; });
    check('a sheet opened over the page wears the night too (' + theme + ')', !!sh && sh.bg === 'rgb(7, 13, 36)' && sh.scheme === 'dark', JSON.stringify(sh));
    await closeSheet(page);
    await go(page, '#/league');
    const after = await skin(page);
    check('leaving gives everything back to the theme (' + theme + '): the ground, the bottom bar and the browser\'s bar are as they were', after.page === 'league' && after.base === before.base && after.nav === before.nav && after.bar === before.bar && after.scheme === before.scheme && after.base !== on.base, JSON.stringify(after));
    await ctx.close();
  }

  /* ---------- the walk ---------- */
  const { ctx, page } = await phone();
  await page.goto(home + '#/ucl/table'); await ready(page);
  const faces = await page.evaluate(() => [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')))]);
  check('the app\'s own faces are in (Archivo, Barlow Condensed), so what is measured and photographed is what a phone shows', faces.includes('Archivo') && faces.includes('Barlow Condensed'), 'loaded: ' + faces.join(', ') + ' (give --fonts DIR where Google Fonts cannot be reached)');
  await screen(page, 'table');
  await screen(page, 'table-whole', true);
  const rows = await rowsOf(page);
  check('the Table has eight managers, the total the big figure, the clubs\' and the players\' points beside it', rows.length === 8 && rows.every(r => r.club !== null && r.pts >= r.club) && rows.map(r => r.pts).join() === rows.map(r => r.pts).sort((a, b) => b - a).join(), JSON.stringify(rows.map(r => r.pts)));
  /* a row's sheet */
  await tapSel(page, '.ucl-tr', 500);
  const tot = await page.evaluate(() => { const s = document.querySelector('.sheet.sk-ucl'); return s ? { total: +s.querySelector('.ucl-tot .t-fig').textContent, lines: [...s.querySelectorAll('.ucl-ln .fg')].reduce((n, e) => n + (+e.textContent || 0), 0) } : null; });
  check('a row opens its manager\'s sheet, whose total is the row\'s and the sum of its lines', !!tot && tot.total === rows[0].pts && tot.lines === rows[0].pts, JSON.stringify(tot));
  await centred(page, 'a club in the manager\'s sheet', '.ucl-ch:not(.pl)', '.ucl-cm, .ucl-cb', '.t-lab', '.sheet');
  await screen(page, 'manager-sheet');
  await screen(page, 'manager-sheet-whole', true);
  await closeSheet(page);
  /* How points work, and its switch */
  await page.locator('[data-open="ucl:how"]').first().scrollIntoViewIfNeeded(); await tapSel(page, '[data-open="ucl:how"]', 500);
  await screen(page, 'how-points-work');
  await screen(page, 'how-points-work-whole', true);
  await page.locator('[data-ucl-rule="off"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-rule="off"]', 350);
  const offOn = await page.evaluate(() => document.querySelector('[data-ucl-rule="off"]').getAttribute('aria-checked'));
  await closeSheet(page);
  const rowsOff = await rowsOf(page);
  check('the player rule\'s switch turns it off at once: the Table is the clubs\' points alone', offOn === 'true' && rowsOff.every(r => r.club === null) && rowsOff.reduce((n, r) => n + r.pts, 0) === 266, JSON.stringify(rowsOff.map(r => r.pts)));
  await page.evaluate(() => scrollTo(0, 0)); await screen(page, 'table-player-rule-off');
  await page.reload(); await ready(page);
  check('and it is kept on the phone: off after a reload', (await rowsOf(page)).every(r => r.club === null));
  await page.locator('[data-open="ucl:how"]').first().scrollIntoViewIfNeeded(); await tapSel(page, '[data-open="ucl:how"]', 500); await page.locator('[data-ucl-rule="on"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-rule="on"]', 300); await closeSheet(page);
  await page.evaluate(() => scrollTo(0, 0));
  /* the other tabs at The final */
  await tapSel(page, '.pills a[href="#/ucl/matches"]'); await centred(page, 'a played match', '.ucl-mx-s', '.ucl-cm, .ucl-cb', '.nm'); await screen(page, 'matches-the-final');
  await tapSel(page, '.pills a[href="#/ucl/bracket"]'); await screen(page, 'bracket-the-final');
  await tapSel(page, '[data-ucl-round="round-of-16"]'); await centred(page, 'a tie of the bracket', '.ucl-tie-r', '.ucl-cm, .ucl-cb', '.t-lab'); await screen(page, 'bracket-last-16-whole', true);
  await tapSel(page, '[data-ucl-round="quarterfinals"]'); await screen(page, 'bracket-quarters-whole', true);
  await tapSel(page, '.pills a[href="#/ucl/favourites"]'); await centred(page, 'a club in Favourites', '.ucl-fv', '.ucl-cm, .ucl-cb', '.t-lab'); await screen(page, 'favourites'); await screen(page, 'favourites-whole', true);
  await tapSel(page, '.pills a[href="#/ucl/draft"]'); await centred(page, 'a club in a squad', '.ucl-sq-c', '.ucl-cm, .ucl-cb', '.t-lab'); await centred(page, 'a place in the draw order', '.ucl-ol-i', '.cr, svg.crest', '.t-lab'); await screen(page, 'draft-sample'); await screen(page, 'draft-sample-whole', true);
  check('each tab has its own address, and Back walks them', (await page.evaluate(() => location.hash)) === '#/ucl/draft' && (await page.evaluate(() => { history.back(); return new Promise(r => setTimeout(() => r(location.hash), 350)); })) === '#/ucl/favourites');
  /* the ten stops */
  await go(page, '#/ucl/table');
  const names = [];
  for (let i = 9; i >= 0; i--) { await toStop(page, i); names.unshift(await stopName(page)); }
  check('the arrows walk the ten stops by name', names.join('|') === STOPS.join('|'), names.join('|'));
  const draftRows = await rowsOf(page);
  check('at The draft each manager has his one bye and nothing else', draftRows.every(r => r.pts === 4 && r.club === 4), JSON.stringify(draftRows.map(r => r.pts)));
  await screen(page, 'replay-the-draft-table');
  await tapSel(page, '.pills a[href="#/ucl/matches"]'); await centred(page, 'a match to come', '.ucl-mx-s', '.ucl-cm, .ucl-cb', '.nm'); await screen(page, 'replay-the-draft-matches-whole', true);
  await tapSel(page, '.pills a[href="#/ucl/bracket"]'); await tapSel(page, '[data-ucl-round="round-of-16"]'); await centred(page, 'a bye and an open place of the bracket', '.ucl-tie-r', '.ucl-cm, .ucl-cb, .ucl-tbd', '.t-lab, .t-meta'); await screen(page, 'replay-the-draft-bracket-last-16-whole', true);
  await go(page, '#/ucl/table'); await toStop(page, 4);
  await screen(page, 'replay-middle-table');
  await tapSel(page, '.pills a[href="#/ucl/matches"]'); await screen(page, 'replay-middle-matches'); await screen(page, 'replay-middle-matches-whole', true);
  await tapSel(page, '.pills a[href="#/ucl/bracket"]'); await screen(page, 'replay-middle-bracket-whole', true);
  /* Play */
  await go(page, '#/ucl/table'); await toStop(page, 9);
  await tapSel(page, '[data-ucl-play]', 250);
  const p0 = await stopName(page); await page.waitForTimeout(1600); const p1 = await stopName(page); await page.waitForTimeout(1500); const p2 = await stopName(page);
  const playing = await page.evaluate(() => document.querySelector('[data-ucl-play]').textContent);
  await page.locator('.pt-t').tap(); await page.waitForTimeout(200);
  const stopped = await page.evaluate(() => document.querySelector('[data-ucl-play]').textContent); await page.waitForTimeout(1800); const p3 = await stopName(page);
  check('Play walks from the first stop, a stop every 1.5 s, and any tap stops it', p0 === STOPS[0] && p1 === STOPS[1] && p2 === STOPS[2] && playing === 'Stop' && stopped === 'Play' && p3 === p2, [p0, p1, p2, playing, stopped, p3].join(' | '));
  await tapSel(page, '[data-ucl-play]', 1700); const p4 = await stopName(page);
  await tapSel(page, '[data-ucl-play]', 300); const lab = await page.evaluate(() => document.querySelector('[data-ucl-play]').textContent); await page.waitForTimeout(1800);
  check('a tap on Play while it plays stops it and does not start it again', lab === 'Play' && (await stopName(page)) === p4 && p4 === STOPS[3], p4 + ' ' + lab);
  await toStop(page, 9);

  /* ---------- a draft of your own ---------- */
  await go(page, '#/ucl/draft'); await page.evaluate(() => scrollTo(0, 0));
  await tapSel(page, '[data-ucl-do="own"]', 400);
  const wheel = () => page.evaluate(() => ({ segs: document.querySelectorAll('.ucl-wh .segs path, .ucl-wh .segs circle').length, placed: [...document.querySelectorAll('.ucl-ol-i:not(.open) .t-lab')].map(e => e.textContent), off: [...document.querySelectorAll('.ucl-acts .btn')].map(b => b.disabled), kept: ((JSON.parse(localStorage.getItem('emt-ucl') || '{}').drafts || {})['2025-26'] || {}).drawn || [] }));
  const w0 = await wheel();
  check('Run your own opens the wheel: eight managers on the disc, eight open places, and the head says Your draft', w0.segs === 8 && w0.placed.length === 0 && (await page.evaluate(() => (document.querySelector('.ucl-kind') || {}).textContent)) === 'Your draft', JSON.stringify(w0));
  await screen(page, 'wheel-before-a-draw');
  await page.locator('[data-ucl-do="spin"]').tap(); await page.waitForTimeout(700);
  const mid = await wheel(), turning = await page.evaluate(() => { const d = document.querySelector('.ucl-wh-d'); return { t: d.style.transition, m: getComputedStyle(d).transform }; });
  check('Spin decides and keeps the draw before the wheel turns; while it turns the buttons are off and the place is not shown yet', mid.kept.length === 1 && mid.placed.length === 0 && mid.segs === 8 && mid.off.every(Boolean) && /transform 4000ms cubic-bezier/.test(turning.t) && turning.m !== 'none', JSON.stringify(mid) + ' ' + turning.t);
  await page.waitForTimeout(3250);
  /* at rest, just before the redraw: the name nearest the pointer is the manager drawn */
  const under = await page.evaluate(() => { const svg = document.querySelector('.ucl-wh').getBoundingClientRect(), cx = svg.left + svg.width / 2; let best = null; document.querySelectorAll('.ucl-wh text').forEach(t => { const r = t.getBoundingClientRect(), y = r.top + r.height / 2, x = r.left + r.width / 2; if (!best || y < best.y) best = { y, dx: Math.abs(x - cx), name: t.textContent }; }); return best; });
  await page.waitForTimeout(500);
  const w1 = await wheel();
  check('it turns for about four seconds and stops with the manager drawn under the pointer; he takes first place and leaves the wheel', w1.placed.length === 1 && w1.segs === 7 && !!under && under.name === w1.placed[0] && under.dx < 40 && w1.off.every(x => !x), JSON.stringify(under) + ' ' + JSON.stringify(w1.placed));
  /* leaving mid-spin changes nothing: the draw is already kept */
  await page.locator('[data-ucl-do="spin"]').tap(); await page.waitForTimeout(400);
  await page.evaluate(() => { location.hash = '#/ucl/table'; }); await page.waitForTimeout(300); await go(page, '#/ucl/draft'); await page.waitForTimeout(300);
  const w2 = await wheel();
  check('leaving in the middle of a spin loses nothing: the second place is taken when you come back', w2.kept.length === 2 && w2.placed.length === 2 && w2.segs === 6, JSON.stringify(w2.placed));
  await page.locator('[data-ucl-do="spin"]').tap(); await page.waitForTimeout(4400);
  await page.evaluate(() => scrollTo(0, 0)); await screen(page, 'wheel-after-three-draws'); await screen(page, 'wheel-after-three-draws-whole', true);
  /* Redo asks first */
  await page.locator('[data-ucl-do="redo?"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-do="redo?"]');
  const asks = await page.evaluate(() => { const a = document.querySelector('.ucl-ask'); return a ? a.querySelector('b').textContent + ' / ' + [...a.querySelectorAll('.btn')].map(b => b.textContent).join(' / ') : ''; });
  await screen(page, 'redo-asks-first');
  await tapSel(page, '[data-ucl-do="no"]');
  check('Redo asks first, and Keep it keeps the draw', asks === 'Redo the draw? / Redo / Keep it' && (await wheel()).placed.length === 3, asks);
  await page.evaluate(() => scrollTo(0, 0));
  const t0 = Date.now();
  await page.locator('[data-ucl-do="rest"]').tap();
  await page.waitForSelector('[data-ucl-do="go"]', { timeout: 15000 });
  const took = Date.now() - t0, done = await wheel();
  check('Spin the rest runs the remaining draws one after another, quickly, and the eighth is placed without a spin; the order stays on show with Start picking', done.placed.length === 8 && new Set(done.placed).size === 8 && took < 9000 && took > 1500, took + ' ms ' + JSON.stringify(done.placed));
  await screen(page, 'the-order-drawn');
  await tapSel(page, '[data-ucl-do="go"]', 400);
  const board = () => page.evaluate(() => ({ clock: (document.querySelector('.ucl-oc .t-name') || {}).textContent, meta: (document.querySelector('.ucl-oc .t-meta') || {}).textContent, tiles: document.querySelectorAll('.ucl-tile').length, taken: document.querySelectorAll('.ucl-tile.taken').length, done: document.querySelectorAll('.ucl-os i.done').length, now: document.querySelectorAll('.ucl-os i.now').length, cells: document.querySelectorAll('.ucl-os i').length }));
  const b0 = await board();
  check('the board: the first drawn is on the clock ("Pick 1 of 24 · Round 1"), 24 places on the strip, 24 clubs in the pool', b0.clock === done.placed[0] && b0.meta === 'Pick 1 of 24 · Round 1' && b0.cells === 24 && b0.now === 1 && b0.tiles === 24 && b0.taken === 0, JSON.stringify(b0));
  await screen(page, 'board-start'); await screen(page, 'board-start-whole', true);
  /* the club's sheet: a club with the bye, then one from the play-offs with a long list */
  await tapSel(page, '.ucl-tile', 500); await screen(page, 'club-sheet-bye-whole', true); await closeSheet(page);
  await page.locator('.ucl-tile').nth(10).scrollIntoViewIfNeeded(); await page.locator('.ucl-tile').nth(10).tap(); await page.waitForTimeout(500);
  const cs = await page.evaluate(() => { const s = document.querySelector('.sheet.sk-ucl'); return { name: s.querySelector('.ucl-sht').textContent, players: s.querySelectorAll('.ucl-pl').length, find: !!s.querySelector('.ucl-find-in'), off: s.querySelector('[data-ucl-pick]').disabled, label: s.querySelector('[data-ucl-pick]').textContent, first: (s.querySelector('.ucl-row.opp .t-lab') || {}).textContent }; });
  check('a tile opens the club\'s sheet: its record, its first opponent, its players with a search, and Pick waiting for a player', cs.name === 'Paris Saint-Germain' && cs.players === 12 && cs.find && cs.off && cs.label === 'Pick PSG for ' + done.placed[0] && cs.first === 'AS Monaco', JSON.stringify(cs));
  await screen(page, 'club-sheet'); await screen(page, 'club-sheet-whole', true);
  await page.locator('.ucl-find-in').fill('dembele'); await page.waitForTimeout(200);
  const found = await page.evaluate(() => [...document.querySelectorAll('.sheet .ucl-pl')].filter(p => !p.hidden).map(p => p.getAttribute('data-name')));
  check('the search finds a player whatever his accents', found.join() === 'Ousmane Dembélé', found.join());
  await screen(page, 'club-sheet-search');
  await tapSel(page, '.sheet .ucl-pl:not([hidden])', 200);
  const ready2 = await page.evaluate(() => ({ off: document.querySelector('[data-ucl-pick]').disabled, on: document.querySelectorAll('.sheet .ucl-pl[aria-checked="true"]').length }));
  await screen(page, 'club-sheet-player-chosen');
  await tapSel(page, '[data-ucl-pick]', 900);
  const b1 = await board(), sheetGone = await page.evaluate(() => !document.querySelector('.sheet'));
  check('choosing a player wakes Pick; the pick closes the sheet, dims the club under its owner\'s chip and moves the clock on', !ready2.off && ready2.on === 1 && sheetGone && b1.taken === 1 && b1.done === 1 && b1.clock === done.placed[1] && b1.meta === 'Pick 2 of 24 · Round 1', JSON.stringify(b1));
  /* six more picks, then the board mid-draft */
  const pickNext = async () => { const t = page.locator('.ucl-tile:not(.taken)').first(); await t.scrollIntoViewIfNeeded(); await t.tap(); await page.waitForTimeout(420); const p = page.locator('.sheet .ucl-pl').first(); if (await p.count()) await p.tap(); await page.locator('[data-ucl-pick]').tap(); await page.waitForTimeout(650); };
  for (let i = 0; i < 9; i++) await pickNext();
  await page.waitForTimeout(400); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
  const b10 = await board();
  check('ten picks in: the snake has turned (round 2, the eighth manager again) and ten places are filled', b10.done === 10 && b10.taken === 10 && b10.meta === 'Pick 11 of 24 · Round 2' && b10.clock === done.placed[5], JSON.stringify(b10));
  await screen(page, 'board-mid-draft'); await screen(page, 'board-mid-draft-whole', true);
  await page.locator('[data-ucl-do="undo"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-do="undo"]');
  check('Undo last pick takes one back', (await board()).done === 9);
  for (let i = 0; i < 15; i++) await pickNext();
  await page.waitForTimeout(500); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
  const fin = await page.evaluate(() => ({ squads: document.querySelectorAll('.ucl-sq').length, clubs: document.querySelectorAll('.ucl-sq-c').length, kind: (document.querySelector('.ucl-kind') || {}).textContent, picks: (((JSON.parse(localStorage.getItem('emt-ucl') || '{}').drafts || {})['2025-26'] || {}).picks || []).length }));
  check('24 picks finish the draft: eight squads of three, kept on the phone, and the page runs on your draft', fin.squads === 8 && fin.clubs === 24 && fin.kind === 'Your draft' && fin.picks === 24, JSON.stringify(fin));
  await screen(page, 'draft-done'); await screen(page, 'draft-done-whole', true);
  await go(page, '#/ucl/table'); await page.evaluate(() => scrollTo(0, 0));
  const mine = await rowsOf(page);
  check('the Table is your draft\'s: the same 266 points from the clubs, shared your way', mine.length === 8 && mine.reduce((n, r) => n + r.club, 0) === 266 && (await page.evaluate(() => (document.querySelector('.ucl-kind') || {}).textContent)) === 'Your draft', JSON.stringify(mine.map(r => r.pts)));
  await screen(page, 'table-your-draft');
  await go(page, '#/ucl/draft'); await page.locator('[data-ucl-do="sample?"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-do="sample?"]'); await screen(page, 'use-the-sample-asks-first'); await tapSel(page, '[data-ucl-do="sample"]');
  check('Use the sample draft asks first and brings the sample back', (await page.evaluate(() => (document.querySelector('.ucl-kind') || {}).textContent)) === 'Sample draft' && (await page.evaluate(() => !!document.querySelector('[data-ucl-do="own"]'))));
  /* what a finger can hit: the page's own controls are 44 px tall where they are tapped */
  await go(page, '#/ucl/table'); await page.evaluate(() => scrollTo(0, 0));
  const small = await page.evaluate(() => { const out = []; const probe = (el, name) => { const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; const hit = dy => { const e = document.elementFromPoint(x, y + dy); return !!e && (e === el || el.contains(e)); }; if (!(hit(-21) && hit(21))) out.push(name + ' ' + Math.round(r.height)); };
    document.querySelectorAll('[data-ucl-step]:not([disabled])').forEach(e => probe(e, 'arrow')); document.querySelectorAll('[data-ucl-play]').forEach(e => probe(e, 'play')); const row = document.querySelector('.ucl-tr'); if (row) probe(row, 'row'); return out; });
  check('the arrows, Play and a row are 44 px tall where a finger lands', small.length === 0, small.join(', '));
  check('a name beside a mark sits on the mark\'s centre, within 1.2 px, in every row of its kind (a played match and one to come, a tie, a bye, an open place, a club in Favourites, in a squad and in the manager\'s sheet, a place in the draw order: ' + rowsRead + ' rows measured)', off.length === 0 && rowsRead > 90, off.join('; '));
  await ctx.close();

  /* ---------- Daylight, for the eye: the same page ---------- */
  { const L = await phone({ theme: 'light' });
    await L.page.goto(home + '#/ucl/table'); await ready(L.page); await screen(L.page, 'daylight-table');
    await tapSel(L.page, '.pills a[href="#/ucl/bracket"]'); await screen(L.page, 'daylight-bracket');
    await tapSel(L.page, '.abar .me', 500); await screen(L.page, 'daylight-menu-over-the-page');
    await L.ctx.close(); }

  /* ---------- reduced motion ---------- */
  { const R = await phone({ reduced: true });
    await R.page.goto(home + '#/ucl/draft'); await ready(R.page);
    const noPlay = await R.page.evaluate(() => !document.querySelector('[data-ucl-play]') && document.querySelectorAll('[data-ucl-step]').length === 2);
    await tapSel(R.page, '[data-ucl-do="own"]', 300); await R.page.locator('[data-ucl-do="spin"]').tap(); await R.page.waitForTimeout(250);
    const one = await R.page.evaluate(() => ({ placed: document.querySelectorAll('.ucl-ol-i:not(.open)').length, segs: document.querySelectorAll('.ucl-wh .segs path').length, t: (document.querySelector('.ucl-wh-d') || { style: {} }).style.transition || '' }));
    await R.page.locator('[data-ucl-do="rest"]').tap(); await R.page.waitForTimeout(300);
    const all = await R.page.evaluate(() => ({ placed: document.querySelectorAll('.ucl-ol-i:not(.open)').length, go: !!document.querySelector('[data-ucl-do="go"]') }));
    check('with reduced motion asked for: no Play, and the wheel does not turn (a draw shows at once, Spin the rest all at once)', noPlay && one.placed === 1 && one.segs === 7 && one.t === '' && all.placed === 8 && all.go, JSON.stringify(one) + ' ' + JSON.stringify(all));
    await R.ctx.close(); }
  check('the demo asks nothing of ESPN, of its badge host or of Polymarket', asked.length === 0, asked.slice(0, 3).join(' | '));
  }


  /* ---------- part 2: this season ---------- */
  const strays = [];   /* a request of part 2 to ESPN or Polymarket that is not one of the two APIs (a badge, the market's page) */
  if (!part(2)) { /* not asked for */ }
  else if (!liveJs) console.log('SKIP part 2, this season (esbuild is not installed: npm ci in fplgg/tools/matchweek)');
  else {
    const F = require(FIXTURES), SNAP = F.snapshot(), REC = F.record(), live = base + 'live/';
    const TODAY = Date.parse('2026-12-15T14:45:00Z'), AFTER_MD8 = Date.parse('2027-01-28T10:00:00Z'), NIGHT = Date.parse('2027-02-16T21:20:00Z');
    /* what ESPN and Polymarket answer, changed as the walk moves on; down: a source that does not answer */
    const NET = { year: F.leagueFixtures(SNAP), table: F.standings(F.snapshotTable(SNAP)), market: F.market(SNAP.odds), day: null, down: {}, asked: [] };
    /* a club's squad in ESPN's shape: the players last season's record holds for it (names alone), none for a club it does not hold */
    const squad = id => ({ team: { id: String(id) }, athletes: F.recordSquad(REC, id).map(p => ({ id: p.id, displayName: p.name, fullName: p.name })) });
    const sheetTab = name => path.join(dir, 'demo', 'data', String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json');
    const cors = { 'access-control-allow-origin': '*' };
    const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    function answer(route) {
      const u = new URL(route.request().url());
      if (u.hostname === 'docs.google.com') {   /* the Sheet's JSONP read of a tab, from the demo's file of that tab */
        const name = u.searchParams.get('sheet') || '', cb = (/responseHandler:([\w$]+)/.exec(u.searchParams.get('tqx') || '') || [])[1], f = sheetTab(name);
        if (!cb) return route.abort();
        if (!fs.existsSync(f)) return route.fulfill({ status: 200, contentType: 'text/javascript', body: cb + '(' + JSON.stringify({ status: 'error', errors: [{ reason: 'invalid_query' }] }) + ');' });
        const t = JSON.parse(fs.readFileSync(f, 'utf8'));
        const rows = u.searchParams.get('tq') && name === 'GW Stats' ? t.rows.filter(r => Number(r.Mins) > 0 || String(r.Owner || '') !== '') : t.rows;   /* the app's trimmed read */
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: cb + '(' + JSON.stringify({ status: 'ok', table: { cols: t.cols.map(c => ({ label: c })), rows: rows.map(r => ({ c: t.cols.map(c => ({ v: r[c] === undefined ? null : r[c] })) })) } }) + ');' });
      }
      if (u.hostname === 'site.api.espn.com') {
        NET.asked.push(u.pathname.replace(/^.*uefa\.champions\//, '') + u.search);
        if (NET.down.espn) return route.abort();
        const d = u.searchParams.get('dates') || '', m = /\/teams\/(\d+)\/roster$/.exec(u.pathname);
        if (/\/scoreboard$/.test(u.pathname)) return json(route, d === '2027' ? NET.year : NET.day ? NET.day(d) : { events: [] });
        if (/\/standings$/.test(u.pathname)) return json(route, NET.table);
        if (m) return json(route, squad(m[1]));
        return route.fulfill({ status: 404, headers: cors, body: 'not found' });
      }
      if (u.hostname === 'gamma-api.polymarket.com') { NET.asked.push('polymarket' + u.pathname); return NET.down.odds ? route.abort() : json(route, NET.market); }
      if (UCL_HOSTS.test(u.hostname)) strays.push(u.href.slice(0, 140));
      return route.abort();   /* anything else is the app's own business (a Premier League badge), refused here as in part 1 */
    }
    const ctx2 = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
    await ctx2.route(u => !String(u).startsWith(base), answer);
    const page = await ctx2.newPage();
    await listen(page);
    await page.clock.setFixedTime(new Date(TODAY));
    const head = () => page.evaluate(() => ({ stop: (document.querySelector('.ucl-sn') || {}).textContent || '', pill: (document.querySelector('.ucl-pill') || {}).textContent || '', seasons: [...document.querySelectorAll('[data-ucl-season]')].map(b => b.textContent + (b.getAttribute('aria-selected') === 'true' ? '*' : '')).join(' '), note: (document.querySelector('.ucl-note') || {}).textContent || '', tag: (document.querySelector('.demo-tag b') || {}).textContent || '', rail: document.querySelectorAll('.ucl-rail i').length }));
    const keptDrafts = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('emt-ucl') || '{}').drafts || {}; } catch (e) { return {}; } });
    const copyAt = () => page.evaluate(() => { try { const c = JSON.parse(localStorage.getItem('emt-ucl-live') || 'null'); return c && c.table ? c.table.at : 0; } catch (e) { return 0; } });
    const thisSeason = async () => { await tapSel(page, '[data-ucl-season="2026-27"]', 250); };
    const tab = async id => { await tapSel(page, '.pills a[href="#/ucl/' + id + '"]', 350); await page.evaluate(() => scrollTo(0, 0)); };

    /* today, after Matchday 6 */
    await page.goto(live + '#/ucl/table'); await ready(page);
    const h0 = await head();
    check('the league\'s own bundle has both seasons and still opens on 2025/26 at The final; nothing has been asked of ESPN or Polymarket', h0.seasons === '2026/27 2025/26*' && h0.stop === 'The final' && h0.pill === 'REPLAY' && h0.tag === 'Preview' && NET.asked.length === 0, JSON.stringify(h0) + ' ' + NET.asked.join(' '));
    await screen(page, 'both-seasons-opens-on-the-replay');
    await thisSeason();
    await page.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('emt-ucl-live') || 'null').table; } catch (e) { return false; } }, null, { timeout: 20000 });
    await page.waitForTimeout(500);
    const h1 = await head(), t1 = await page.evaluate(() => ({ none: (document.querySelector('.ucl-none .t-lab') || {}).textContent, go: !!document.querySelector('.ucl-go'), cal: [...document.querySelectorAll('.ucl-cal')].map(r => r.textContent), rows: document.querySelectorAll('.ucl-tr').length }));
    check('this season asks its three addresses, once each: the year\'s scoreboard, the standings, Polymarket\'s event', NET.asked.slice().sort().join(' | ') === 'polymarket/events/659671 | scoreboard?dates=2027&limit=500 | standings', NET.asked.join(' | '));
    check('before the league phase ends the Table says there is no draft yet and gives the seven dates of the calendar; the head names the league phase alone: no state, and no rail of lights with nothing to step through', h1.seasons === '2026/27* 2025/26' && h1.stop === 'League phase' && h1.pill === '' && h1.note === '' && h1.rail === 0 && h0.rail === 10 && t1.none === 'No draft yet' && !t1.go && t1.rows === 0 && t1.cal.length === 7 && /^League phase ends27 Jan$/.test(t1.cal[0]) && /^Play-offs16 and 17 Feb, 23 and 24 Feb$/.test(t1.cal[2]) && /^The final5 Jun, Madrid$/.test(t1.cal[6]), JSON.stringify(h1) + ' ' + JSON.stringify(t1));
    await screen(page, 'this-season-table-no-draft-yet'); await screen(page, 'this-season-table-no-draft-yet-whole', true);
    await tab('matches');
    const m1 = await page.evaluate(() => ({ pre: document.querySelectorAll('.ucl-mx.pre').length, ko: [...document.querySelectorAll('.ucl-mx .ko')].map(e => e.textContent), own: document.querySelectorAll('.ucl-mx .ucl-own').length, days: document.querySelectorAll('.ucl-day').length }));
    check('Matches shows the next matchday: its 18 fixtures over two days with their kick-off times and no owners', m1.pre === 18 && m1.ko.length === 18 && m1.ko.every(k => /\d/.test(k)) && m1.own === 0 && m1.days === 2, JSON.stringify(m1));
    await screen(page, 'this-season-matches-next-matchday'); await screen(page, 'this-season-matches-next-matchday-whole', true);
    await tab('bracket');
    const b1 = await page.evaluate(() => ({ open: document.querySelectorAll('.ucl-tie .open, .ucl-tc .open, .ucl-ties .open').length, bye: [...document.querySelectorAll('.ucl-ties .chip')].filter(c => c.textContent === 'Bye').length, dots: document.querySelectorAll('.ucl-map circle, .ucl-mm circle').length }));
    check('the Bracket is open and gives no bye while the league phase is still being played', b1.bye === 0, JSON.stringify(b1));
    await screen(page, 'this-season-bracket-open'); await tapSel(page, '[data-ucl-round="round-of-16"]'); await screen(page, 'this-season-bracket-last-16-open-whole', true);
    await tab('favourites');
    const f1 = await page.evaluate(() => ({ rows: [...document.querySelectorAll('.ucl-fv')].map(r => [(r.querySelector('.who .t-lab') || {}).textContent, (r.querySelector('.fg') || {}).textContent]), src: (document.querySelector('.ucl-src') || {}).textContent || '', href: (document.querySelector('.ucl-src') || {}).href || '', title: [...document.querySelectorAll('.ucl-odds .t-sec')].map(e => e.textContent).join() }));
    const noPrice = f1.rows.filter(r => r[1] === 'No price').length;
    check('Favourites shows Polymarket\'s prices: the 36 clubs of the table, the dearest first (0.225 is 23%, 0.195 is 20%, 0.145 is 15%, 0.125 is 13%: a half always up), the source and the time read as one line linked to the market', f1.rows.length === 36 && f1.rows.slice(0, 4).map(r => r.join()).join(' ') === 'Barcelona,23% Real Madrid,20% Paris Saint-Germain,15% Arsenal,13%' && /^Polymarket, \d/.test(f1.src) && /^https:\/\/polymarket\.com\/event\/uefa-champions-league-2027-champion/.test(f1.href) && f1.title === 'To win it' && noPrice === 0, JSON.stringify(f1.rows.slice(0, 3)) + ' ' + f1.src + ' no price: ' + noPrice);
    await screen(page, 'this-season-favourites-prices'); await screen(page, 'this-season-favourites-prices-whole', true);
    /* the mock draft */
    await tab('draft');
    const wheel2 = key => page.evaluate(k => ({ segs: document.querySelectorAll('.ucl-wh .segs path, .ucl-wh .segs circle').length, placed: [...document.querySelectorAll('.ucl-ol-i:not(.open) .t-lab')].map(e => e.textContent), kept: (((JSON.parse(localStorage.getItem('emt-ucl') || '{}').drafts || {})[k] || {}).drawn || []).length }), key);
    const w0 = await wheel2('2026-27-mock'), hd = await head();
    check('the Draft tab offers the wheel on the table as it stands, and says MOCK in the state pill (there and on no other tab)', w0.segs === 8 && w0.placed.length === 0 && hd.pill === 'MOCK' && h1.pill === '', JSON.stringify(w0) + ' ' + hd.pill);
    await screen(page, 'this-season-mock-wheel');
    await page.locator('[data-ucl-do="spin"]').tap(); await page.waitForTimeout(4700);
    const w1 = await wheel2('2026-27-mock');
    check('a spin of the mock is kept under the mock\'s own name, apart from any real draft', w1.placed.length === 1 && w1.kept === 1 && !(await keptDrafts())['2026-27'], JSON.stringify(w1));
    await page.locator('[data-ucl-do="rest"]').tap(); await page.waitForSelector('[data-ucl-do="go"]', { timeout: 15000 });
    await page.evaluate(() => scrollTo(0, 0)); await screen(page, 'this-season-mock-order-drawn');
    await tapSel(page, '[data-ucl-do="go"]', 400);
    const tiles = () => page.evaluate(() => [...document.querySelectorAll('.ucl-tile')].map(t => ({ id: (t.getAttribute('data-open') || '').replace('ucl:club:', ''), price: (t.querySelector('.ft b') || {}).textContent || '', bye: /Bye/.test((t.querySelector('.ft') || {}).textContent || ''), taken: t.classList.contains('taken') })));
    const tl = await tiles(), top24 = SNAP.table.slice(0, 24).map(r => r.id);
    check('the mock board: the first 24 of the table as it stands, each tile with its price, the bye on the first eight', tl.length === 24 && tl.map(t => t.id).join() === top24.join() && tl.every((t, i) => /%$/.test(t.price) && t.bye === (i < 8)), JSON.stringify(tl.slice(0, 3)));
    await screen(page, 'this-season-mock-board'); await screen(page, 'this-season-mock-board-whole', true);
    await page.locator('[data-ucl-sort="price"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-sort="price"]', 350);
    const byPrice = await tiles(), num = t => parseFloat(t.price);
    check('sorted by price the dearest club comes first', byPrice.length === 24 && byPrice[0].id === '83' && byPrice.every((t, i) => i === 0 || num(byPrice[i - 1]) >= num(t)), JSON.stringify(byPrice.slice(0, 4)));
    await screen(page, 'this-season-mock-board-by-price');
    await tapSel(page, '.ucl-tile', 500);
    const cs = await page.evaluate(() => { const s = document.querySelector('.sheet.sk-ucl'); return { name: s.querySelector('.ucl-sht').textContent, chips: [...s.querySelectorAll('.ucl-sh .chip')].map(c => c.textContent).join(), boxes: [...s.querySelectorAll('.t-sec')].map(e => e.textContent).join(), price: [...s.querySelectorAll('.ucl-row')].map(r => r.textContent).filter(t => /^Polymarket/.test(t)).join(), players: s.querySelectorAll('.ucl-pl').length, off: s.querySelector('[data-ucl-pick]').disabled }; });
    check('a club\'s sheet in the mock: marked Mock (and Bye), its record from the table, its price, and with the player rule off (this season\'s setting) Pick is ready at once', cs.name === 'Barcelona' && cs.chips === 'Bye,Mock' && cs.boxes === 'League phase,To win it' && cs.price === 'Polymarket23%' && cs.players === 0 && !cs.off, JSON.stringify(cs));
    await screen(page, 'this-season-mock-club-sheet'); await screen(page, 'this-season-mock-club-sheet-whole', true);
    await tapSel(page, '[data-ucl-pick]', 900);
    /* the player rule on: a club's squad is asked of ESPN when its sheet opens */
    await page.locator('[data-open="ucl:how"]').first().scrollIntoViewIfNeeded(); await tapSel(page, '[data-open="ucl:how"]', 500);
    await screen(page, 'this-season-how-points-work-whole', true);
    await page.locator('[data-ucl-rule="on"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-rule="on"]', 300); await closeSheet(page);
    const before = NET.asked.length;
    await page.locator('.ucl-tile[data-open="ucl:club:160"]').scrollIntoViewIfNeeded(); await page.locator('.ucl-tile[data-open="ucl:club:160"]').tap();
    await page.waitForSelector('.sheet .ucl-pl', { timeout: 10000 }); await page.waitForTimeout(450);
    const sq = await page.evaluate(() => ({ players: [...document.querySelectorAll('.sheet .ucl-pl')].map(p => p.getAttribute('data-name')), off: document.querySelector('[data-ucl-pick]').disabled, find: !!document.querySelector('.sheet .ucl-find-in') }));
    check('with the player rule on, the sheet asks ESPN for the club\'s squad (once) and lists it; Pick waits for a player', NET.asked.slice(before).join() === 'teams/160/roster' && sq.players.length === F.recordSquad(REC, '160').length && sq.players.length > 8 && sq.off && sq.find, NET.asked.slice(before).join() + ' ' + sq.players.length);
    await screen(page, 'this-season-mock-club-sheet-squad-from-espn'); await screen(page, 'this-season-mock-club-sheet-squad-from-espn-whole', true);
    await tapSel(page, '.sheet .ucl-pl', 200); await tapSel(page, '[data-ucl-pick]', 900);
    await page.locator('.ucl-tile[data-open="ucl:club:2572"]').scrollIntoViewIfNeeded(); await page.locator('.ucl-tile[data-open="ucl:club:2572"]').tap();
    await page.waitForSelector('.sheet .ucl-retry', { timeout: 10000 }); await page.waitForTimeout(450);
    const nosq = await page.evaluate(() => ({ text: (document.querySelector('.sheet .ucl-retry .t-lab') || {}).textContent, again: (document.querySelector('.sheet [data-ucl-squad]') || {}).textContent, off: document.querySelector('[data-ucl-pick]').disabled }));
    check('a squad ESPN does not send is said so, with Try again, and the pick waits', nosq.text === 'ESPN did not send the squad' && nosq.again === 'Try again' && nosq.off, JSON.stringify(nosq));
    await screen(page, 'this-season-mock-club-sheet-squad-not-sent-whole', true);
    await closeSheet(page);
    await page.locator('[data-open="ucl:how"]').first().scrollIntoViewIfNeeded(); await tapSel(page, '[data-open="ucl:how"]', 500); await page.locator('[data-ucl-rule="off"]').scrollIntoViewIfNeeded(); await tapSel(page, '[data-ucl-rule="off"]', 300); await closeSheet(page);
    /* a pick by taps: the first club still free, or the last one */
    const pickNext2 = async last => { const free = page.locator('.ucl-tile:not(.taken)'), t = last ? free.last() : free.first(); await t.scrollIntoViewIfNeeded(); await t.tap(); await page.waitForTimeout(420); await page.locator('[data-ucl-pick]').tap(); await page.waitForTimeout(650); };
    for (let i = 0; i < 4; i++) await pickNext2();
    await page.waitForTimeout(400); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
    await screen(page, 'this-season-mock-board-six-picks'); await screen(page, 'this-season-mock-board-six-picks-whole', true);
    await tab('table');
    check('a mock is not a draft: the Table still has none', (await page.evaluate(() => (document.querySelector('.ucl-none .t-lab') || {}).textContent)) === 'No draft yet' && ((await keptDrafts())['2026-27-mock'] || { picks: [] }).picks.length === 6);
    /* a source that does not answer: Polymarket alone, then ESPN too (its copy twenty minutes newer), then neither
       with copies of one time. A notice a line, never split */
    const lines = () => page.evaluate(() => [...document.querySelectorAll('.ucl-note > span')].map(s => ({ text: s.textContent, lines: Math.round(s.getBoundingClientRect().height / (parseFloat(getComputedStyle(s).lineHeight) || 18)) })));
    const first = await copyAt();
    await page.clock.setFixedTime(new Date(TODAY + 20 * 60e3));
    NET.down.odds = true; await page.reload(); await ready(page); await thisSeason(); await tab('favourites');
    await page.waitForSelector('.ucl-note', { timeout: 20000 }); await page.waitForTimeout(400);
    const d1 = await head(), l1 = await lines(), dRows = await page.evaluate(() => document.querySelectorAll('.ucl-fv').length), kept = await copyAt();
    check('Polymarket not answering: the page says so with its copy\'s time, on one line, and the prices stay on show', /^Polymarket did not answer\. Copy from .+\.$/.test(d1.note) && l1.length === 1 && l1[0].lines === 1 && dRows === 36 && first > 0 && kept === TODAY + 20 * 60e3, JSON.stringify(l1));
    await screen(page, 'this-season-polymarket-not-answering');
    NET.down.espn = true; await page.reload(); await ready(page); await thisSeason();
    await page.waitForFunction(() => /ESPN did not answer/.test((document.querySelector('.ucl-note') || {}).textContent || ''), null, { timeout: 20000 }); await page.waitForTimeout(400);
    const d2 = await head(), l2 = await lines(), t2 = /^ESPN did not answer\. Copy from (.+)\. Polymarket did not answer\. Copy from (.+)\.$/.exec(d2.note);
    check('ESPN not answering either, its copy of another time: a notice a line, each with its own time, neither split, and the copy is not rewritten by the failures', !!t2 && t2[1] !== t2[2] && l2.length === 2 && l2.every(x => x.lines === 1) && (await copyAt()) === kept, JSON.stringify(l2));
    await screen(page, 'this-season-espn-and-polymarket-not-answering');
    await tab('matches'); await screen(page, 'this-season-matches-from-the-copy');
    NET.down = {}; await page.clock.setFixedTime(new Date(TODAY + 40 * 60e3)); await page.reload(); await ready(page); await thisSeason();
    await page.waitForFunction(t => { try { const c = JSON.parse(localStorage.getItem('emt-ucl-live') || 'null'); return !!c && c.table.at === t && c.market.at === t; } catch (e) { return false; } }, TODAY + 40 * 60e3, { timeout: 20000 });
    NET.down = { espn: true, odds: true }; await page.reload(); await ready(page); await thisSeason();
    await page.waitForSelector('.ucl-note', { timeout: 20000 }); await page.waitForTimeout(400);
    const d3 = await head(), l3 = await lines();
    check('neither answering, both copies of one time: said once, for the two together', /^ESPN and Polymarket did not answer\. Copy from .+\.$/.test(d3.note) && l3.length === 1 && l3[0].lines <= 2, JSON.stringify(l3));
    await screen(page, 'this-season-neither-answering-said-once');

    /* after Matchday 8: the snapshot's table taken as final (a fixture), no knockout fixture yet */
    NET.down = {}; NET.year = F.leagueFixtures(SNAP, { done: true }); NET.table = F.standings(F.finishedTable(SNAP));
    await page.clock.setFixedTime(new Date(AFTER_MD8));
    await page.goto(live + '#/ucl/table'); await page.reload(); await ready(page); await thisSeason();
    await page.waitForSelector('.ucl-go', { timeout: 20000 }); await page.waitForTimeout(400);
    const a0 = await head(), dr0 = await keptDrafts();
    check('after Matchday 8 the 24 are known: the mock is thrown away, the Table offers the draft and the head stands at The draft', !dr0['2026-27-mock'] && !dr0['2026-27'] && a0.stop === 'The draft' && a0.note === '' && a0.pill === '' && a0.rail === 0, JSON.stringify(a0) + ' ' + Object.keys(dr0).join());
    await screen(page, 'after-matchday-8-table-go-to-the-draft');
    await tab('matches'); await screen(page, 'after-matchday-8-matches-none-yet');
    await tab('bracket'); await tapSel(page, '[data-ucl-round="round-of-16"]');
    check('the top eight wait in the Last 16 with their bye', (await page.evaluate(() => [...document.querySelectorAll('.ucl-ties .chip')].filter(c => c.textContent === 'Bye').length)) === 8);
    await screen(page, 'after-matchday-8-bracket-last-16-whole', true);
    await tab('table'); await tapSel(page, '.ucl-go', 400);
    const w8 = await wheel2('2026-27'), h8 = await head();
    check('Go to the draft opens the real wheel: eight managers, no MOCK', (await page.evaluate(() => location.hash)) === '#/ucl/draft' && w8.segs === 8 && h8.pill === '', JSON.stringify(w8) + ' ' + h8.pill);
    await screen(page, 'after-matchday-8-the-real-wheel');
    await page.locator('[data-ucl-do="rest"]').tap(); await page.waitForSelector('[data-ucl-do="go"]', { timeout: 20000 });
    await tapSel(page, '[data-ucl-do="go"]', 400);
    await screen(page, 'the-real-board'); 
    /* two rounds from the top of the table, the third from its foot, so the play-off ties that follow have two owners */
    for (let i = 0; i < 24; i++) await pickNext2(i >= 16);
    await page.waitForTimeout(500); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
    const real = (await keptDrafts())['2026-27'] || { picks: [], drawn: [] };
    const fin2 = await page.evaluate(() => ({ squads: document.querySelectorAll('.ucl-sq').length, clubs: document.querySelectorAll('.ucl-sq-c').length }));
    check('24 picks by taps finish the real draft: eight squads of three, kept on the phone as this season\'s draft', fin2.squads === 8 && fin2.clubs === 24 && real.picks.length === 24 && real.drawn.length === 8 && real.picks.map(p => p.club).slice().sort().join() === top24.slice().sort().join(), JSON.stringify(fin2));
    await screen(page, 'the-real-draft-done'); await screen(page, 'the-real-draft-done-whole', true);
    await tab('table');
    const r0 = await rowsOf(page);
    check('after the draft the Table is the draft\'s: eight managers, and so far only the byes (32 points, 4 for each of the top eight)', r0.length === 8 && r0.reduce((n, r) => n + r.pts, 0) === 32 && r0.every(r => r.pts % 4 === 0), JSON.stringify(r0.map(r => r.pts)));
    await screen(page, 'after-the-draft-table'); await screen(page, 'after-the-draft-table-whole', true);
    await tab('favourites'); await screen(page, 'after-the-draft-favourites-holding-the-winner'); await screen(page, 'after-the-draft-favourites-whole', true);
    const hold = await page.evaluate(() => ({ rows: document.querySelectorAll('.ucl-hw').length, sum: [...document.querySelectorAll('.ucl-hw .fg')].reduce((n, e) => n + parseFloat(e.textContent), 0), chips: document.querySelectorAll('.ucl-odds .ucl-own').length }));
    check('Favourites then leads with each manager\'s summed chance of holding the winner, and every club left in wears its owner\'s chip', hold.rows === 8 && hold.sum > 90 && hold.sum < 101 && hold.chips === 24, JSON.stringify(hold));

    /* a play-off night: first legs whose pairings and scores are made up for the fixture */
    const night = clock => F.playoffNight(SNAP, { clock }), tonight = clock => ({ events: night(clock).events.filter(e => e.season.slug === 'knockout-round-playoffs' && /^2027-02-16/.test(e.date)) });
    NET.year = night("63'"); NET.day = d => (d === '20270216' ? tonight("64'") : { events: [] }); NET.asked.length = 0;
    await page.clock.setFixedTime(new Date(NIGHT));
    await page.reload(); await ready(page);
    await page.waitForSelector('.ucl-pill.live', { timeout: 20000 }); await page.waitForTimeout(400);
    await tab('table');
    const n0 = await head(), rN = await rowsOf(page);
    check('with a real draft on the phone the page opens on this season by itself, and reads it at once', n0.seasons === '2026/27* 2025/26' && NET.asked.slice().sort().join(' | ') === 'polymarket/events/659671 | scoreboard?dates=2027&limit=500 | standings', n0.seasons + ' ' + NET.asked.join(' | '));
    check('a play-off night: LIVE in the state pill, the head at Play-off first legs with the rail of lights now on it, and the Table has the one finished leg\'s 2 points on top of the byes (a match being played gives nothing yet)', n0.pill === 'LIVE' && n0.stop === 'Play-off first legs' && n0.rail === 10 && rN.reduce((n, r) => n + r.pts, 0) === 34, JSON.stringify(n0) + ' ' + rN.map(r => r.pts).join());
    await screen(page, 'play-off-night-table');
    await tapSel(page, '.ucl-tr', 500); await screen(page, 'play-off-night-manager-sheet-whole', true); await closeSheet(page);
    await tab('matches');
    const mN = () => page.evaluate(() => ({ live: [...document.querySelectorAll('.ucl-mx.live')].map(r => (r.querySelector('.lv') || {}).textContent + ' ' + [...r.querySelectorAll('.sc')].map(s => s.textContent).join('-')), done: document.querySelectorAll('.ucl-mx:not(.live):not(.pre)').length, pre: document.querySelectorAll('.ucl-mx.pre').length, takes: [...document.querySelectorAll('.ucl-mx .tk')].map(e => e.textContent).join(), owners: document.querySelectorAll('.ucl-day .ucl-mx .ucl-own').length, one: [...document.querySelectorAll('.ucl-mx .chip')].filter(c => c.textContent === 'One owner').length }));
    const m63 = await mN();
    check('Matches on the night: three matches being played with the minute and the score as it stands, the early one finished with what its owner took (+2), tomorrow\'s four to come, every club under its owner\'s chip', m63.live.length === 3 && m63.live.every(x => /^63' \d-\d$/.test(x)) && m63.done === 1 && m63.pre === 4 && m63.takes === '+2' && m63.owners === 16 && m63.one === 0, JSON.stringify(m63));
    await screen(page, 'play-off-night-matches'); await screen(page, 'play-off-night-matches-whole', true);
    await tab('bracket'); await screen(page, 'play-off-night-bracket'); await screen(page, 'play-off-night-bracket-whole', true);
    await tab('favourites'); await screen(page, 'play-off-night-favourites');
    /* a minute on: the day's scoreboard is asked, and the minute moves on the page */
    await tab('matches');
    const nBefore = NET.asked.length;
    await page.clock.setFixedTime(new Date(NIGHT + 61e3));
    await page.waitForFunction(() => [...document.querySelectorAll('.ucl-mx.live .lv')].some(e => /64/.test(e.textContent)), null, { timeout: 25000 });
    const m64 = await mN();
    check('a minute on, that day\'s scoreboard is asked (and nothing else), and the minute moves on the page without a touch', NET.asked.slice(nBefore).join(' | ') === 'scoreboard?dates=20270216' && m64.live.length === 3 && m64.live.every(x => /^64' /.test(x)), NET.asked.slice(nBefore).join(' | ') + ' ' + JSON.stringify(m64.live));
    await screen(page, 'play-off-night-matches-a-minute-on');
    await ctx2.close();
    check('this season\'s walk asked ESPN and Polymarket for nothing but their two APIs (the fictional league draws its own club marks: no badge is asked for)', strays.length === 0, strays.slice(0, 4).join(' | '));
  }

  /* ---------- part 3: official badges ---------- */
  if (official && part(3)) {
    const off = base + 'official/', badge = /^https:\/\/a\.espncdn\.com\/i\/teamlogos\/soccer\/500\/(\d+)\.png$/;
    /* a stand-in picture, drawn here: a plain shield, so the badge disc can be seen with a picture in it */
    const STAND_IN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 5 90 19v31c0 25-17 39-40 45C27 89 10 75 10 50V19z" fill="#5B6B8C"/><path d="M50 17 79 27v23c0 18-12 28-29 33C33 78 21 68 21 50V27z" fill="#C9D2E3"/></svg>';
    for (const mode of ['refused', 'answered']) {
      const got = [], other = [];
      const c3 = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
      await c3.route(u => !String(u).startsWith(base), r => { const url = r.request().url(), m = badge.exec(url); if (!m) { if (UCL_HOSTS.test(new URL(url).hostname)) other.push(url.slice(0, 120)); return r.abort(); } got.push(m[1]); return mode === 'answered' ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: STAND_IN }) : r.abort(); });
      const page = await c3.newPage(); await listen(page);
      await page.goto(off + '#/ucl/table'); await ready(page); await page.waitForTimeout(900);
      const st = await page.evaluate(() => ({ discs: document.querySelectorAll('#ucl .ucl-cb').length, marks: document.querySelectorAll('#ucl .ucl-cm').length, imgs: [...document.querySelectorAll('#ucl .ucl-cb img')].filter(i => i.complete && i.naturalWidth > 0).length, broken: [...document.querySelectorAll('#ucl img')].filter(i => i.complete && i.naturalWidth === 0).length, box: [...new Set([...document.querySelectorAll('#ucl .ucl-tr .ucl-cm, #ucl .ucl-tr [data-ucl-crest]')].map(e => Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)))].join() }));
      if (mode === 'refused') check('official badges: every crest of the Table asks ESPN\'s badge host for its club (24 clubs); refused, our own mark takes each one\'s place in the same box and no broken picture is left', new Set(got).size === 24 && st.discs === 0 && st.marks === 24 && st.broken === 0 && st.box === '22x22' && other.length === 0, JSON.stringify(st) + ' asked ' + new Set(got).size + ' ' + other.join(' '));
      else check('official badges answered (with a stand-in picture): each sits in the kit\'s badge disc, the same box as our mark', new Set(got).size === 24 && st.discs === 24 && st.imgs === 24 && st.marks === 0 && st.broken === 0 && st.box === '22x22' && other.length === 0, JSON.stringify(st) + ' asked ' + new Set(got).size);
      await screen(page, 'official-badges-' + (mode === 'refused' ? 'refused-our-marks' : 'stand-in-picture') + '-table');
      if (mode === 'answered') {
        await tapSel(page, '.ucl-tr', 500); await screen(page, 'official-badges-stand-in-picture-manager-sheet'); await closeSheet(page);
        await tapSel(page, '.pills a[href="#/ucl/matches"]'); await screen(page, 'official-badges-stand-in-picture-matches');
        await tapSel(page, '.pills a[href="#/ucl/bracket"]'); await screen(page, 'official-badges-stand-in-picture-bracket');
        await tapSel(page, '.pills a[href="#/ucl/favourites"]'); await screen(page, 'official-badges-stand-in-picture-favourites');
        await tapSel(page, '.pills a[href="#/ucl/draft"]'); await screen(page, 'official-badges-stand-in-picture-draft');
      }
      await c3.close();
    }
  }

  check('no sideways scroll on any screen of the walk', wide.length === 0, wide.join('; '));
  check('no console error and no page error on the way', errors.length === 0, errors.slice(0, 4).join(' | '));
  await browser.close(); srv.close();
  console.log((fails ? fails + ' FAILED' : 'ALL PASS') + (shots ? ' (' + fs.readdirSync(shots).filter(f => /\.png$/.test(f)).length + ' photographs in ' + shots + ')' : ''));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
