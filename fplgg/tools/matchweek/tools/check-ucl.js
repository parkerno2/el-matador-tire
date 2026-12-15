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
     its search, a pick by taps, a whole draft; no sideways scroll and no console error on any screen; nothing asked of
     ESPN, of its badge host or of Polymarket.

       node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out /tmp/mw-demo/demo
       NODE_PATH=/opt/node22/lib/node_modules node fplgg/tools/matchweek/tools/check-ucl.js --dir /tmp/mw-demo [--shots DIR] [--width 390] [--height 844] [--fonts DIR]

   --dir     the folder that holds demo/ (as the gallery and the contrast audit take it)
   --shots   photographs as PNG, named in walk order (01-table.png, ...)
   --width, --height   the phone (390 x 844 by default; the review also runs 360 x 780)
   --fonts   a folder with fonts.css and its files, for a machine that cannot reach Google Fonts: the page is served
             with that stylesheet in place of Google's (the demo on disk is not changed)
   Exits 1 on any failure. Not part of the CI gate (it needs a browser). */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const FONT_LINK = /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/;
const arg = (argv, name, dflt) => { const i = argv.indexOf(name); return i > -1 && argv[i + 1] ? argv[i + 1] : dflt; };
/* the hosts the club draft may ever ask (this season, in the league's own app): never in the demo */
const UCL_HOSTS = /(^|\.)(espn\.com|espncdn\.com|polymarket\.com)$/i;
const STOPS = ['The draft', 'Play-off first legs', 'Play-off second legs', 'Round of 16 first legs', 'Round of 16 second legs', 'Quarter-final first legs', 'Quarter-final second legs', 'Semi-final first legs', 'Semi-final second legs', 'The final'];

/* a folder served on a local port; --fonts swaps the page's font link for the local stylesheet on the way out */
function serve(dir, fonts) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const m = fonts && /^\/demo\/fonts\/([\w.-]+)$/.exec(p), f = m ? path.join(fonts, m[1]) : path.join(dir, p);
      if (!(m || f.startsWith(dir)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      let body = fs.readFileSync(f);
      if (fonts && /\/demo\/index\.html$/.test(p)) body = Buffer.from(String(body).replace(FONT_LINK, '<link href="fonts/fonts.css" rel="stylesheet">').replace(/<link rel="(?:preconnect|dns-prefetch)" href="https?:\/\/fonts\.[^"]*"[^>]*>\n?/g, ''));
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

(async () => {
  const argv = process.argv.slice(2);
  const dir = path.resolve(arg(argv, '--dir', '/tmp/mw-demo')), shots = arg(argv, '--shots', ''), fonts = arg(argv, '--fonts', '') ? path.resolve(arg(argv, '--fonts', '')) : '';
  const W = +arg(argv, '--width', 390), H = +arg(argv, '--height', 844);
  if (!fs.existsSync(path.join(dir, 'demo', 'index.html'))) { console.error('no demo at ' + path.join(dir, 'demo') + ' (build it: node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out ' + path.join(dir, 'demo') + ')'); process.exit(2); }
  if (fonts && !fs.existsSync(path.join(fonts, 'fonts.css'))) { console.error('--fonts: no fonts.css in ' + fonts); process.exit(2); }
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const { chromium } = require('playwright');
  const { srv, port } = await serve(dir, fonts), base = 'http://127.0.0.1:' + port + '/', home = base + 'demo/';
  const browser = await chromium.launch({ headless: true });
  let fails = 0, shotN = 0;
  const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info !== undefined ? '  ' + String(info).slice(0, 500) : '')); };
  const wide = [], errors = [], asked = [];

  /* a phone: every request that leaves this machine is refused and noted (the page must not need one) */
  async function phone(opt) {
    const o = opt || {};
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
    await ctx.route(u => !String(u).startsWith(base), r => { const u = new URL(r.request().url()); if (UCL_HOSTS.test(u.hostname)) asked.push(u.href.slice(0, 120)); return r.abort(); });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() !== 'error') return; const loc = (m.location() || {}).url || ''; if (/\/show\/gw\d+\.json$/.test(loc) || /Failed to load resource/.test(m.text())) return; errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('pageerror: ' + String(e && e.message || e).slice(0, 200)));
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
  const stopName = page => page.evaluate(() => (document.querySelector('.ucl-sn') || {}).textContent || '');
  const toStop = async (page, i) => { for (let k = 0; k < 12; k++) { const at = STOPS.indexOf(await stopName(page)); if (at === i || at < 0) break; await tapSel(page, '[data-ucl-step="' + (at < i ? 1 : -1) + '"]', 120); } await page.waitForTimeout(200); };
  const rowsOf = page => page.evaluate(() => [...document.querySelectorAll('.ucl-tr')].map(r => ({ team: (r.getAttribute('data-open') || '').replace(/^ucl:mgr:/, ''), pts: +r.querySelector('.pts').textContent, club: r.querySelector('.cp') ? +r.querySelector('.cp').textContent : null })));
  const skin = page => page.evaluate(() => ({ page: document.body.dataset.page, base: getComputedStyle(document.body).getPropertyValue('--base').trim(), body: getComputedStyle(document.body).backgroundColor, nav: getComputedStyle(document.querySelector('#app > .nav')).backgroundColor, tabs: document.querySelector('.pills') ? getComputedStyle(document.querySelector('.pills')).backgroundColor : '', bar: document.querySelector('meta[name="theme-color"]').content, scheme: getComputedStyle(document.body).colorScheme, theme: document.documentElement.dataset.theme }));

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
  await tapSel(page, '.pills a[href="#/ucl/matches"]'); await screen(page, 'matches-the-final');
  await tapSel(page, '.pills a[href="#/ucl/bracket"]'); await screen(page, 'bracket-the-final');
  await tapSel(page, '[data-ucl-round="round-of-16"]'); await screen(page, 'bracket-last-16-whole', true);
  await tapSel(page, '[data-ucl-round="quarterfinals"]'); await screen(page, 'bracket-quarters-whole', true);
  await tapSel(page, '.pills a[href="#/ucl/favourites"]'); await screen(page, 'favourites'); await screen(page, 'favourites-whole', true);
  await tapSel(page, '.pills a[href="#/ucl/draft"]'); await screen(page, 'draft-sample'); await screen(page, 'draft-sample-whole', true);
  check('each tab has its own address, and Back walks them', (await page.evaluate(() => location.hash)) === '#/ucl/draft' && (await page.evaluate(() => { history.back(); return new Promise(r => setTimeout(() => r(location.hash), 350)); })) === '#/ucl/favourites');
  /* the ten stops */
  await go(page, '#/ucl/table');
  const names = [];
  for (let i = 9; i >= 0; i--) { await toStop(page, i); names.unshift(await stopName(page)); }
  check('the arrows walk the ten stops by name', names.join('|') === STOPS.join('|'), names.join('|'));
  const draftRows = await rowsOf(page);
  check('at The draft each manager has his one bye and nothing else', draftRows.every(r => r.pts === 4 && r.club === 4), JSON.stringify(draftRows.map(r => r.pts)));
  await screen(page, 'replay-the-draft-table');
  await tapSel(page, '.pills a[href="#/ucl/matches"]'); await screen(page, 'replay-the-draft-matches-whole', true);
  await tapSel(page, '.pills a[href="#/ucl/bracket"]'); await tapSel(page, '[data-ucl-round="round-of-16"]'); await screen(page, 'replay-the-draft-bracket-last-16-whole', true);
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

  check('no sideways scroll on any screen of the walk', wide.length === 0, wide.join('; '));
  check('no console error and no page error on the way', errors.length === 0, errors.slice(0, 4).join(' | '));
  check('the demo asks nothing of ESPN, of its badge host or of Polymarket', asked.length === 0, asked.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  console.log((fails ? fails + ' FAILED' : 'ALL PASS') + (shots ? ' (' + fs.readdirSync(shots).filter(f => /\.png$/.test(f)).length + ' photographs in ' + shots + ')' : ''));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
