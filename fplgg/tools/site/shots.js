/* fplgg/tools/site/shots.js: the screens on matchweek.gg's landing page (wave 15, 10 Dec 2026). Parker: the landing
   shows the product as it is today, so every picture on it is a real screen of the current app, photographed here.
       node fplgg/tools/site/shots.js                       # build, photograph, write site/public/shots/
       node fplgg/tools/site/shots.js --fonts DIR           # DIR holds fonts.css and its files: for a machine that
                                                            # cannot reach Google Fonts (the page links them otherwise)
       node fplgg/tools/site/shots.js --out DIR --keep DIR2 # the pictures elsewhere; the built demo kept in DIR2
   Needs `npm ci` in fplgg/tools/matchweek (esbuild, for the demo build) and Playwright with Chromium (as the gallery).

   What it photographs: the demo league (the committed, anonymised snapshot in site/public/demo/data: a real league,
   the managers and teams renamed, the players and every number real), built by fplgg/tools/demo/build-demo.js from this
   checkout's source with the settings a league added today gets and nothing more (newLeague below: the league's name
   and each team's manager, initials, short name and colour; no crest art, named derbies, earlier seasons, Manager of
   the Month, pot, market, rules or articles, which are El Matador's own or off for new leagues), so a picture never
   promises what a new league does not get. brand.images is 'own': initials for faces and our club marks, so nothing on
   the marketing page is somebody else's picture and the result does not depend on the network. A request to any other
   host than this build's (and the two font hosts when no --fonts is given) is refused, and an image among them fails
   the run.
   How: Chromium at 390 x 844, device scale 2, the clock fixed at the snapshot's own time, London time, the team the
   gallery follows. Each screen is reached the way a manager reaches it (an address, then taps), photographed as PNG
   and encoded as WebP by Chromium's own canvas (no encoder to install), the quality stepped down until the file is
   inside the budget. A run whose app fonts did not load (Archivo, Barlow Condensed) fails rather than photograph a
   fallback face.
   Writes OUT/<name>.webp and OUT/shots.json ({ made, demo: { taken, gw, state }, team, viewport, shots: [{ file,
   label, theme, route, steps, width, height, bytes, quality }] }) and removes any other .webp in OUT. Written to
   site/public/shots (no --out), it also sets the gameweek in the page's one caption line (#shots-cap in
   site/public/index.html), so the line stays true of the files beside it. tests/site.js holds the page to all of
   this: every picture exists at the size its <img> states, each under 150 KB, 700 KB in all, shots.json agrees with
   the files and the caption names the gameweek shots.json records. The pictures change only when this is run again:
   look at them before committing (a screen that moved in the app moves here). */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const DEMO = path.join(ROOT, 'site', 'public', 'demo');
const OUT = path.join(ROOT, 'site', 'public', 'shots');
const VIEW = { width: 390, height: 844, scale: 2 };
const TEAM = 'Isak Newton';                 /* the team the gallery and the contrast audit follow (fplgg/tools/demo/names.js: fictional) */
const EACH_MAX = 150 * 1024, ALL_MAX = 700 * 1024;   /* the page's budget (tests/site.js holds the same two) */
const AIM = 112 * 1024;                     /* what each file is encoded down to, so six stay inside ALL_MAX */
const QUALITIES = [0.9, 0.86, 0.82, 0.78, 0.74, 0.7, 0.66, 0.62, 0.58, 0.54, 0.5];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const FONT_LINK = /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/;
const FONTS_NEEDED = ['Archivo', 'Barlow Condensed'];   /* the app's text and its figures: a screen without them is not the app */
const PAGE = path.join(ROOT, 'site', 'public', 'index.html');
const CAPTION = /(<p class="shots-cap t-meta" id="shots-cap">The demo league in Gameweek )\d+/;   /* the page's one line about the pictures */

/* the settings a league added today gets, from the demo's own LEAGUE header (anonymised already): supabase/functions/
   _shared/leaguecfg.js builds the same keys from FPL Draft's league details (a team's manager, initials, short name
   and colour; brand), and nothing that only El Matador's stored row sets */
function newLeague(demoCore) {
  const line = String(demoCore).split('\n')[0];
  if (line.indexOf('const LEAGUE=') !== 0) throw new Error('the demo\'s core.js does not start with the LEAGUE header');
  const L = JSON.parse(line.slice('const LEAGUE='.length).replace(/;\s*$/, ''));
  const teams = {};
  Object.keys(L.teams).forEach(t => {
    const x = L.teams[t];
    teams[t] = { mgr: x.mgr, first: x.first, ini: x.ini, short: x.short, col: x.col };
    if (x.preset) teams[t].preset = x.preset;
  });
  return { name: L.name, brand: { clean: true, images: 'own' }, teams };
}

/* the screens, the hero's first, then the five in the page's order. label: the page's own label under the phone
   (tests/site.js holds the two together); route: the address opened (MINE the followed team's matchup among this
   gameweek's, LAST/MINE its matchup in the gameweek before, the last one finished); steps: what is tapped after it,
   in words for shots.json; run: the taps themselves */
const tap = async (page, sel) => { await page.click(sel); await page.waitForTimeout(450); };
const SHOTS = [
  { name: 'home', label: 'Home', theme: 'dark', route: '#/matchday/home', steps: [] },
  { name: 'pitch', label: 'Your matchup, on the pitch', theme: 'dark', route: '#/matchday/matchup/MINE', steps: ['Pitch'],
    run: async page => { await tap(page, '[data-md-view="pitch"]'); } },
  { name: 'fulltime', label: 'A finished matchup', theme: 'dark', route: '#/matchday/matchup/LAST/MINE', steps: [] },
  { name: 'table', label: 'All-play and luck', theme: 'light', route: '#/league/overview', steps: ['scrolled to All-play and luck'],
    run: async page => { await page.evaluate(() => { const box = document.getElementById('lg-ap'); if (!box) throw new Error('no All-play and luck box on League > Table'); scrollTo(0, box.getBoundingClientRect().top + scrollY - 60); }); await page.waitForTimeout(400); } },
  { name: 'luck', label: 'Luck, with the working', theme: 'dark', route: '#/stats', steps: ['Luck', 'your row'],
    run: async page => { await tap(page, '[data-open="stat:luck"]'); await page.waitForSelector('.sheet.in'); await page.waitForTimeout(700); await tap(page, '.sheet.in [data-sx-row="' + TEAM + '"]'); } },
  { name: 'scout', label: 'Transfer scout', theme: 'dark', route: '#/team/squad', steps: [] },
];

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
function serve(dir) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (f.indexOf(dir) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  return new Promise(done => srv.listen(0, '127.0.0.1', () => done({ srv, base: 'http://127.0.0.1:' + srv.address().port })));
}
const arg = (argv, k) => { const i = argv.indexOf(k); return i > -1 ? argv[i + 1] : ''; };

async function main(argv) {
  const log = m => console.log('[shots] ' + m);
  const out = arg(argv, '--out') ? path.resolve(arg(argv, '--out')) : OUT;
  const fonts = arg(argv, '--fonts') ? path.resolve(arg(argv, '--fonts')) : '';
  const keep = arg(argv, '--keep') ? path.resolve(arg(argv, '--keep')) : '';
  if (fonts && !fs.existsSync(path.join(fonts, 'fonts.css'))) throw new Error('--fonts: no fonts.css in ' + fonts);
  const work = keep || fs.mkdtempSync(path.join(os.tmpdir(), 'mw-shots-'));
  fs.mkdirSync(work, { recursive: true });
  const dir = path.join(work, 'demo');

  /* 1. the demo league with a new league's settings, built from this checkout on the committed snapshot */
  fs.writeFileSync(path.join(work, 'league.json'), JSON.stringify(newLeague(fs.readFileSync(path.join(DEMO, 'core.js'), 'utf8')), null, 1));
  const b = spawnSync(process.execPath, [path.join(ROOT, 'fplgg', 'tools', 'demo', 'build-demo.js'), '--data', path.join(DEMO, 'data'), '--league', path.join(work, 'league.json'), '--out', dir], { encoding: 'utf8' });
  if (b.status !== 0) throw new Error('the demo build failed: ' + (b.stderr || b.stdout || b.error));
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'index.json'), 'utf8'));
  /* the page's hints to open a connection to another host go (the app's template names the official pictures' host
     whatever the league's setting; a hint is not a request, so the refusal below would never see it); with --fonts
     the fonts' two go as well and the stylesheet is the local one, so the run touches no network at all */
  let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  html = html.replace(/<link rel="(?:preconnect|dns-prefetch)" href="https?:\/\/([^"\/]+)"[^>]*>\n?/g, (m, host) => (!fonts && FONT_HOSTS.includes(host) ? m : ''));
  if (fonts) {
    fs.cpSync(fonts, path.join(dir, 'fonts'), { recursive: true });
    if (!FONT_LINK.test(html)) throw new Error('the demo page\'s font link is not where --fonts expects it');
    html = html.replace(FONT_LINK, '<link href="fonts/fonts.css" rel="stylesheet">');
  }
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  log('built the demo league with a new league\'s settings (snapshot ' + index.taken + ')' + (fonts ? ', fonts from ' + fonts : ''));

  /* 2. the screens */
  const { chromium } = require('playwright');
  const { srv, base } = await serve(dir);
  const browser = await chromium.launch();
  const refused = [], errors = [], made = [];
  let state = null;
  try {
    /* the encoder: a blank page whose canvas writes WebP */
    const enc = await (await browser.newContext()).newPage();
    const webp = (png, q) => enc.evaluate(async ([b64, q]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
      const url = c.toDataURL('image/webp', q);
      if (url.indexOf('data:image/webp') !== 0) throw new Error('this browser does not write WebP');
      return { b64: url.slice(url.indexOf(',') + 1), w: c.width, h: c.height };
    }, [png.toString('base64'), q]);

    for (const s of SHOTS) {
      const ctx = await browser.newContext({ viewport: { width: VIEW.width, height: VIEW.height }, deviceScaleFactor: VIEW.scale, isMobile: true, hasTouch: true, timezoneId: 'Europe/London', locale: 'en-US', colorScheme: s.theme === 'light' ? 'light' : 'dark' });
      await ctx.addInitScript(([team, theme]) => { try { localStorage.setItem('emt-myteam', team); localStorage.setItem('emt-intro', '1'); localStorage.setItem('emt-theme', theme); } catch (e) { } }, [TEAM, s.theme]);
      await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin === base || (!fonts && FONT_HOSTS.includes(u.hostname))) return r.continue(); refused.push({ shot: s.name, url: u.href, type: r.request().resourceType() }); return r.abort(); });
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(s.name + ': ' + String(e.message)));
      await page.clock.setFixedTime(new Date(index.taken));
      await page.goto(base + '/index.html#/matchday/home', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.nav', { timeout: 60000 }); await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 60000 });
      const at = await page.evaluate(team => {
        const of = g => (D.fx || []).filter(f => +f.GW === g).findIndex(f => f.Home === team || f.Away === team);
        return { gw: D.gw, mine: of(D.gw), mineLast: of(D.gw - 1), theme: document.documentElement.getAttribute('data-theme') || '',
          state: (window.MW && MW.UI && MW.UI.weekState && String((MW.UI.weekState() || {}).key || '')) || '',
          pill: (window.MW && MW.UI && MW.UI.statePill && MW.UI.statePill().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) || '' };
      }, TEAM);
      if (at.theme !== s.theme) throw new Error(s.name + ': the page is in the ' + at.theme + ' theme, not ' + s.theme);
      if (at.mine < 0 || (/LAST/.test(s.route) && (at.gw < 2 || at.mineLast < 0))) throw new Error(s.name + ': ' + TEAM + ' has no matchup to open in ' + (/LAST/.test(s.route) ? 'the gameweek before ' : '') + 'GW' + at.gw);
      state = state || at;
      const route = s.route.replace('LAST/MINE', (at.gw - 1) + '/' + at.mineLast).replace('MINE', at.mine);
      await page.evaluate(h => { location.hash = h; }, route); await page.waitForTimeout(800);
      if (s.run) await s.run(page);
      await page.evaluate(() => document.fonts.ready);
      const faces = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')));
      if (!FONTS_NEEDED.every(f => faces.includes(f))) throw new Error(s.name + ': the app\'s fonts did not load (' + FONTS_NEEDED.filter(f => !faces.includes(f)).join(', ') + '): give --fonts DIR on a machine that cannot reach Google Fonts');
      await page.waitForTimeout(500);
      const png = await page.screenshot({ type: 'png' });
      let best = null;
      for (const q of QUALITIES) { const r = await webp(png, q); const buf = Buffer.from(r.b64, 'base64'); best = { buf, q, w: r.w, h: r.h }; if (buf.length <= AIM) break; }
      if (best.buf.length > EACH_MAX) throw new Error(s.name + ': ' + best.buf.length + ' bytes at the lowest quality, over the ' + EACH_MAX + ' a picture may weigh');
      made.push({ file: s.name + '.webp', label: s.label, theme: s.theme, route, steps: s.steps, width: best.w, height: best.h, bytes: best.buf.length, quality: best.q, buf: best.buf });
      log(s.name + '.webp  ' + route + (s.steps.length ? ' > ' + s.steps.join(' > ') : '') + '  ' + s.theme + '  ' + best.w + 'x' + best.h + '  ' + (best.buf.length / 1024).toFixed(1) + ' KB at q' + best.q);
      await ctx.close();
    }
  } finally { await browser.close(); srv.close(); }

  /* 3. the checks, then the files */
  const images = refused.filter(r => r.type === 'image');
  if (images.length) throw new Error('a picture from another site was asked for (brand.images is own, so none should be): ' + images.slice(0, 5).map(r => r.shot + ' ' + r.url).join(', '));
  if (errors.length) throw new Error('the app threw while it was photographed: ' + errors.join(' | '));
  const total = made.reduce((a, m) => a + m.bytes, 0);
  if (total > ALL_MAX) throw new Error('the pictures weigh ' + total + ' bytes together, over ' + ALL_MAX);
  fs.mkdirSync(out, { recursive: true });
  fs.readdirSync(out).filter(f => /\.webp$/.test(f)).forEach(f => fs.unlinkSync(path.join(out, f)));
  made.forEach(m => fs.writeFileSync(path.join(out, m.file), m.buf));
  const json = { made: new Date().toISOString().slice(0, 10), demo: { taken: index.taken, gw: state.gw, state: state.pill }, team: TEAM,
    league: 'the demo league with the settings a league added today gets', images: 'own', viewport: VIEW,
    shots: made.map(m => ({ file: m.file, label: m.label, theme: m.theme, route: m.route, steps: m.steps, width: m.width, height: m.height, bytes: m.bytes, quality: m.quality })) };
  fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify(json, null, 1) + '\n');
  if (out === OUT) {   /* the page's caption names the gameweek of the files beside it */
    const html = fs.readFileSync(PAGE, 'utf8');
    if (!CAPTION.test(html)) throw new Error('the pictures are written, but the page\'s caption (#shots-cap) is not where this script expects it: set its gameweek to ' + state.gw + ' by hand');
    const next = html.replace(CAPTION, '$1' + state.gw);
    if (next !== html) { fs.writeFileSync(PAGE, next); log('the page\'s caption now says Gameweek ' + state.gw); }
  }
  if (!keep) fs.rmSync(work, { recursive: true, force: true });
  log(made.length + ' pictures, ' + (total / 1024).toFixed(1) + ' KB in all, GW' + state.gw + ' (' + state.pill + '), written to ' + out + (refused.length ? '; refused ' + refused.length + ' request(s) to other hosts, none an image' : ''));
  return 0;
}
module.exports = { ROOT, OUT, PAGE, CAPTION, VIEW, TEAM, EACH_MAX, ALL_MAX, FONTS_NEEDED, SHOTS, newLeague, main };
if (require.main === module) main(process.argv.slice(2)).then(code => process.exit(code), e => { console.error('[shots] ' + (e && e.stack || e)); process.exit(1); });
