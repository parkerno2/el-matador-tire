/* tools/product.js: Matchweek, the product build (wave 13, 8 Dec 2026: the Matchweek beta, "a stranger's league has to
   work end to end"). One app for any league, served by matchweek.gg's Worker at /l/<FPL Draft league id>/. It is El
   Matador's source (one repo for now, so every fix lands in both), built with __MW_PRODUCT__ set and written to
   site/public/app/, the files the Worker composes a league's app from (the contract, brief-wave13.md):
     index.html            the app's page, __MW_NAME__ in its <title> (the Worker puts the league's name there, escaped)
     app.js, app.css       the app, the product flag on (src/data/tabs.js: Supabase alone for LEAGUE.fpl, never the
                           Sheet; src/pick.js: "Which team is yours?"; the theme Auto when nothing is kept)
     sw.js                 the service worker (its scope is the league's folder)
     core.gen.js           the engine with NO LEAGUE and NO HISTORY in front: the Worker serves core.js as
                           `const LEAGUE=<config>;\nconst HISTORY=[];\n` + this file, escaped as league.js header() does
     manifest.webmanifest  __MW_NAME__ and __MW_START__ for the Worker to fill (the league's name, its address)
     icons/                the app's icons and flags (the Worker serves any other file from app/)
   What makes it the product: the rights-clean words and the official pictures come from the league's config
   (brand: { clean: true, images: 'official' }, which every product league has); no FC faces (FC_FACES emptied as the
   demo's, so every player is FPL's photo, then initials; no faces/ folder); no HISTORY; no comment of the source
   ships (they quote people by name), so the engine, the service worker and the stylesheet go out without them; the
   page names no league (the Worker names it) and preconnects to Supabase, not the Sheet.
   The leak check (the demo's, fplgg/tools/demo: names.js and build-demo.js's mapping from league.json): the build fails
   when a file under the output carries any El Matador team, manager (full, first, last or short name) or league
   string (its name, a derby's name, its FPL id). A name of two letters (initials used as a first name) counts only
   written as initials, in capitals: in code "pj" is the projection's class, never a person.
       bash fplgg/tools/matchweek/product-build.sh [outdir]     # site/public/app by default (the Build workflow)
       node fplgg/tools/matchweek/tools/product.js --check DIR  # the leak check alone
   The same functions compose a league's files the way the Worker does (composeIndex, composeCore, composeManifest),
   for the local stub (tools/product-stub.js) the tests, the contrast audit and the gallery use. Plain Node. */
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const L = require('./league.js');

const HERE = path.resolve(__dirname, '..');                     /* fplgg/tools/matchweek */
const ROOT = path.resolve(HERE, '..', '..', '..');
const OUT = path.join(ROOT, 'site', 'public', 'app');
const DEMO_DIR = path.join(ROOT, 'fplgg', 'tools', 'demo');
const FILES = ['index.html', 'app.js', 'app.css', 'sw.js', 'core.gen.js', 'manifest.webmanifest'];
/* stylesheets the product does not carry: the club draft's (wave 17), a hidden page of the league's own app whose code
   src/main.js keeps out of this bundle; its styles stay out with it (tests/app-ucl.js builds the product and looks) */
const CSS_SKIP = ['63-ucl.css'];
const NAME = '__MW_NAME__', START = '__MW_START__';
const SUPABASE_ORIGIN = 'https://vcokquhzqpqvwrybndnr.supabase.co';
const TEXT_EXT = /\.(html?|js|mjs|css|json|webmanifest|txt|svg)$/i;

/* one replacement that must hit exactly once (a template that changed under the build fails it, never ships half done) */
function once(s, re, to, what) {
  const n = (s.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || []).length;
  if (n !== 1) throw new Error('product build: ' + what + ' found ' + n + ' times in the template, expected once');
  return s.replace(re, to);
}
/* index.html: the league's name only in <title> (the Worker's), the words name no league, Supabase in place of the
   Sheet, and the theme Auto when the phone keeps none (palette.js THEME_DEFAULT in the product) */
function productIndex(tpl, build) {
  let s = String(tpl);
  s = once(s, /<title>[^<]*<\/title>/, '<title>Matchweek · ' + NAME + '</title>', 'the title');
  s = once(s, /<meta name="description" content="[^"]*">/, '<meta name="description" content="Your Draft league on Matchweek: live matchups, your team, the table and the stats.">', 'the description');
  s = once(s, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="Matchweek">', 'og:title');
  s = once(s, /<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="Live matchups, projections, the table and the title odds for your Draft league.">', 'og:description');
  s = once(s, /<link rel="preconnect" href="https:\/\/docs\.google\.com">/, '<link rel="preconnect" href="' + SUPABASE_ORIGIN + '" crossorigin>', 'the Sheet preconnect');
  s = once(s, /if\(!R\.test\(v\)\)v='dark';/, "if(!R.test(v))v='auto';", "the theme script's default");
  return s.replace(/__BUILD__/g, build);
}
/* the manifest: the league's name and address for the Worker to fill; the rest El Matador's */
function productManifest(tpl) {
  const m = JSON.parse(tpl);
  m.name = 'Matchweek · ' + NAME;
  m.short_name = 'Matchweek';
  m.description = 'Your Draft league on Matchweek: live matchups, your team, the table and the stats.';
  m.start_url = START;
  m.scope = './';
  return JSON.stringify(m, null, 2) + '\n';
}
/* a stylesheet without its comments (they quote people by name); strings are left exactly as they are */
function stripCss(css) {
  let out = '', i = 0, q = '';
  const s = String(css);
  while (i < s.length) {
    const c = s[i];
    if (q) { out += c; if (c === '\\') { out += s[i + 1] || ''; i += 2; continue; } if (c === q) q = ''; i++; continue; }
    if (c === '"' || c === "'") { q = c; out += c; i++; continue; }
    if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; continue; }
    out += c; i++;
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
}
const esbuildBin = () => path.join(HERE, 'node_modules', '.bin', 'esbuild');
function run(cmd, args, opt) {
  const r = spawnSync(cmd, args, Object.assign({ cwd: HERE, encoding: 'utf8', maxBuffer: 64 << 20 }, opt || {}));
  if (r.status !== 0) throw new Error(path.basename(cmd) + ' ' + args.slice(0, 3).join(' ') + ' failed: ' + (r.stderr || r.stdout || r.error));
  return r.stdout;
}
/* a script without its comments, its code as it was (esbuild, whitespace only: no name changes, no syntax changes) */
function stripJs(src, name) { return run(esbuildBin(), ['--loader=js', '--minify-whitespace', '--legal-comments=none', '--log-level=warning', '--sourcefile=' + (name || 'x.js')], { input: String(src) }); }
/* the product is always rights-clean (brand.clean) and shows the official pictures unless a league's config says 'own':
   every product config has brand { clean: true, images: 'official' } (the contract), and this line holds it so whatever
   a config carries; it sets LEAGUE's brand, never defines LEAGUE */
const BRAND_GUARD = 'if(typeof LEAGUE!=="undefined"&&LEAGUE)LEAGUE.brand=Object.assign({images:"official"},LEAGUE.brand,{clean:true});\n';
/* the engine for the product: no FC faces (every player FPL's photo, then initials), no comment, nothing in front but
   the brand guard */
function productCore(core) {
  const { demoCore } = require(path.join(DEMO_DIR, 'build-demo.js'));
  const out = BRAND_GUARD + stripJs(demoCore(String(core)), 'core.gen.js');
  if (/^\s*(const|let|var)\s+(LEAGUE|HISTORY)\s*=/m.test(out)) throw new Error('product build: core.gen.js must not define LEAGUE or HISTORY');
  return out;
}
/* the app: src/main.js with __MW_PRODUCT__ set; identifiers kept (as the demo's), so a two-letter word in it is a word */
function productApp(outFile) {
  run(esbuildBin(), ['src/main.js', '--bundle', '--minify-whitespace', '--minify-syntax', '--format=iife', '--target=es2020', '--define:__MW_PRODUCT__=true', '--log-level=warning', '--legal-comments=none', '--outfile=' + outFile]);
}

/* ---------- the Worker's composition, as the contract has it (the local stub's; site/worker.mjs is the real one) ---------- */
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* index.html with the league's name in <title>, escaped */
function composeIndex(html, name) { return String(html).replace(/<title>([^<]*)<\/title>/, (m, t) => '<title>' + t.split(NAME).join(escHtml(name)) + '</title>'); }
/* core.js: the config, the empty history, the engine (the config escaped exactly as league.js header() escapes it) */
function composeCore(cfg, coreGen) { return L.header(cfg) + 'const HISTORY=[];\n' + String(coreGen); }
/* the manifest with the league's name and address, each a JSON string */
function composeManifest(tpl, name, start) { const j = v => JSON.stringify(String(v)).slice(1, -1); return String(tpl).split(NAME).join(j(name)).split(START).join(j(start)); }
/* a league's config as the product serves it (the contract): brand clean with the official pictures, its FPL id, no Sheet
   and none of El Matador's own pages; a synthetic league's config (fplgg/tools/demo/synth.js) made into one */
function productConfig(cfg, id) {
  const out = JSON.parse(JSON.stringify(cfg));
  ['sheet', 'classic', 'faceSwap', 'recaps', 'previews'].forEach(k => { delete out[k]; });
  out.fpl = id;
  out.brand = { clean: true, images: 'official' };
  const bad = L.problems(out);
  if (bad.length) throw new Error('product config: ' + bad.join('; '));
  return out;
}

/* ---------- the leak check (the demo's) ---------- */
function leakMap() {
  const names = require(path.join(DEMO_DIR, 'names.js')), B = require(path.join(DEMO_DIR, 'build-demo.js'));
  const cfg = L.load();
  const rows = Object.keys(cfg.teams || {}).map(t => ({ Team: t, Manager: cfg.teams[t].mgr }));
  const m = names.mapping(rows, B.leagueInitials(cfg), B.leagueShorts(cfg), cfg.aliases);
  m.ban = names.banMap(cfg);
  return { names, m };
}
/* { file: [names] } for every leak under dir (every text file, any depth); [] when clean */
function leakScan(dir) {
  const { names, m } = leakMap(), found = {};
  const walk = rel => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).forEach(e => {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) return walk(r);
    if (!TEXT_EXT.test(e.name)) return;
    const hits = names.leaks(fs.readFileSync(path.join(dir, r), 'utf8'), m, false).filter(w => !(w.length <= 2 && w !== w.toUpperCase()));
    if (hits.length) found[r] = hits;
  });
  walk('');
  return found;
}

/* ---------- the build ---------- */
function build(out, opt = {}) {
  out = path.resolve(out || OUT);
  const log = opt.log || (m => console.log('[product] ' + m));
  const stamp = opt.build || new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'mw-product-'));
  try {
    productApp(path.join(tmp, 'app.js'));
    const css = stripCss(fs.readdirSync(path.join(HERE, 'src', 'css')).filter(f => f.endsWith('.css') && CSS_SKIP.indexOf(f) < 0).sort().map(f => fs.readFileSync(path.join(HERE, 'src', 'css', f), 'utf8')).join(''));   /* name order, as ci-build.sh */
    const files = {
      'index.html': productIndex(fs.readFileSync(path.join(HERE, 'index.template.html'), 'utf8'), stamp),
      'app.js': fs.readFileSync(path.join(tmp, 'app.js'), 'utf8'),
      'app.css': css,
      'sw.js': stripJs(fs.readFileSync(path.join(HERE, 'sw.template.js'), 'utf8').replace(/__BUILD__/g, stamp), 'sw.js'),
      'core.gen.js': productCore(fs.readFileSync(path.join(HERE, 'core.gen.js'), 'utf8')),
      'manifest.webmanifest': productManifest(fs.readFileSync(path.join(HERE, 'manifest.template.webmanifest'), 'utf8')),
    };
    fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
    FILES.forEach(f => fs.writeFileSync(path.join(out, f), files[f]));
    fs.cpSync(path.join(ROOT, 'icons'), path.join(out, 'icons'), { recursive: true, filter: s => !/README\.md$/.test(s) });
    run(process.execPath, ['--check', path.join(out, 'app.js')]);
    run(process.execPath, ['--check', path.join(out, 'sw.js')]);
    /* the engine is checked as the Worker serves it: a config in front (the engine throws without one) */
    fs.writeFileSync(path.join(tmp, 'core.js'), 'const LEAGUE={};\nconst HISTORY=[];\n' + files['core.gen.js']);
    run(process.execPath, ['--check', path.join(tmp, 'core.js')]);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const leaks = leakScan(out), bad = Object.keys(leaks);
  if (bad.length) throw new Error('product build: an El Matador name is in the bundle: ' + bad.map(f => f + ' (' + leaks[f].join(', ') + ')').join('; '));
  log('written to ' + path.relative(ROOT, out) + ': ' + FILES.join(', ') + ', icons/ (build ' + stamp + '); leak check clean');
  return { out, build: stamp };
}

module.exports = { HERE, ROOT, OUT, FILES, CSS_SKIP, NAME, START, SUPABASE_ORIGIN, BRAND_GUARD, productIndex, productManifest, stripCss, stripJs, productCore, productApp, escHtml, composeIndex, composeCore, composeManifest, productConfig, leakMap, leakScan, build };
if (require.main === module) {
  const a = process.argv.slice(2);
  try {
    if (a[0] === '--check') {
      const dir = path.resolve(a[1] || OUT), leaks = leakScan(dir), bad = Object.keys(leaks);
      if (bad.length) { console.error('[product] an El Matador name is in ' + dir + ': ' + bad.map(f => f + ' (' + leaks[f].join(', ') + ')').join('; ')); process.exit(1); }
      console.log('[product] leak check clean: ' + dir);
    } else build(a[0]);
  } catch (e) { console.error('[product] ' + (e && e.message || e)); process.exit(1); }
}
