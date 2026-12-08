/* fplgg/tools/demo/build-demo.js — builds matchweek.gg's demo league into site/public/demo (Parker's Q2, 8 Oct 2026).
   Run after fplgg/tools/matchweek/ci-build.sh (the Build Matchweek app workflow does; `npm ci` in that folder first):
       node fplgg/tools/demo/build-demo.js            # snapshot the live tabs, anonymise, build, copy, check
       node fplgg/tools/demo/build-demo.js --check    # the leak check alone, over site/public, nothing written
       node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out /tmp/mw-demo/demo
                                                      # the app from this checkout on the committed snapshot, no Sheet read
                                                      # (what the contrast audit in CI builds, fplgg/tools/contrast)
       node fplgg/tools/demo/build-demo.js --data DIR/data --league DIR/league.json --out DIR/demo
                                                      # another league (wave 12): a synthetic one from synth.js, its own
                                                      # LEAGUE header as it is and no earlier seasons; the code's names are
                                                      # still substituted and the leak check still reads league.json's
   What it writes, and nothing else: site/public/demo/{index.html, app.js, app.css, core.js, data/*.json, data/index.json}
   plus copies of faces/, icons/ and voices/. The app is the same source as the league app, bundled with __MW_DEMO__ set
   (src/data/tabs.js: the data source fixed to the frozen tabs, nothing read from the Sheet, the web app or Supabase,
   every write off, no service worker, the Demo league label), and the league's built-in names in core.js, app.js and
   app.css replaced by the fictional ones (names.js). The snapshot is taken from the live Sheet at build time and
   anonymised with a mapping derived from its own rows, so no real name is ever written to the repo; when the Sheet
   cannot be read the demo is left as it was (the root build must never fail for the demo's sake) unless --strict.
   The leak check reads the real names from the live Standings tab and fails when one appears as a whole word, in any
   case, anywhere under site/public: team names, full names, first names, surnames, the engine's short names (SHORTOF),
   and the strings that identify the league itself (league.json: its name, every derby name, its FPL id; names.banMap).
   A first name a footballer in the Players tab shares (Jacob Ramsey, Ethan Nwaneri) passes only in front of that
   footballer's surname, and no first or short name is checked in the data files of the player tabs; team names, full
   names, surnames and the league's own strings always are (S1, 11 Oct 2026).
   Images (S1): the demo carries only the files on IMAGE_ALLOW (the app icons and the four fictional voices' pictures);
   any other image under site/public/demo fails the build, so a photo of a real person (press/, 7 to 11 Oct 2026) can
   never ship with it again. press/ is not copied, and the editorial posts that used it are not built in the demo
   (src/feed/build.js, DEMO).
   No EA assets (Parker, 9 Oct 2026): the demo uses FPL photos and initials only. faces/ is not copied and the demo's
   core.js has an empty FC_FACES, so every player goes through FPL's photo and then initials; the EA Map and FC27 tabs are
   not read or written, and the Rosters OVR column (an EA-based rating) is blanked, so the engine's rating derived from the
   FPL projection stands in (baseOvr, under ovrOf) and the player sheet's ICT tab says so (src/sheets/player.js, HOUSE). The EA check
   (eaScan) fails the build when a file byte-identical to one in faces/, a faces/ folder, a <code>.png of FC_FACES, or a
   file named fc27 or ea-map lands anywhere under site/public. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const names = require('./names.js'), snap = require('./snapshot.js');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const APP = path.join(ROOT, 'fplgg', 'tools', 'matchweek');
const league = require(path.join(APP, 'tools', 'league.js'));
const history = require(path.join(APP, 'tools', 'history.js'));   /* the earlier seasons, anonymised for the demo's HISTORY header (Q5) */   /* league.json: the names the engine keys by, and the demo's own LEAGUE header */
const SITE = path.join(ROOT, 'site', 'public');
const OUT = path.join(SITE, 'demo');
const TEXT_EXT = /\.(html?|js|mjs|css|json|jsonc|webmanifest|txt|md|svg|xml|csv)$/i;
const ASSET_DIRS = ['icons', 'voices'];   /* never faces/ (EA renders, 9 Oct 2026), never press/ (a real photo, S1, 11 Oct 2026) */
/* every image the demo may carry, by exact path under site/public/demo: the app icons and the four fictional voices'
   pictures (voices/README.md: original AI-made faces). Anything else with an image extension fails the build. */
const IMAGE_ALLOW = ['icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-32.png', 'icons/icon-512.png',
  'voices/archizio.jpg', 'voices/clark.jpg', 'voices/jive.jpg', 'voices/malcolm.jpg'];
const IMAGE_RE = /\.(png|jpe?g|webp|gif|svg|avif|ico|bmp|tiff?)$/i;
/* the app's own flags (4 Dec 2026): icons/flags/<code>.svg, copied with icons/. One passes the image check only when
   it is named as a flag and is byte for byte the repo's own file, so nothing else can ride in under a flag's name */
const FLAG_RE = /^icons\/flags\/[a-z]{2}(-[a-z]{2,3})?\.svg$/;
function isFlag(dir, rel) {
  if (!FLAG_RE.test(rel)) return false;
  try { return fs.readFileSync(path.join(dir, rel)).equals(fs.readFileSync(path.join(ROOT, rel))); } catch (e) { return false; }
}
const EA_TABS = ['EA Map', 'FC27'];                /* the EA tabs: not read, not written (9 Oct 2026) */
const EA_FILE_RE = /(^|[\\/])(fc27|ea[-_ ]?map)[^\\/]*$/i;   /* a data file named after them, anywhere, any extension */

/* the league's initials per team, from league.json (the engine keys its derby and series tables by them), so the mapping
   renames the keys it uses; and the short names (the one word a team goes by on a tight line), so they are fictional too */
function leagueInitials(cfg) { const out = {}; Object.keys(cfg.teams || {}).forEach(t => { out[t] = cfg.teams[t].ini; }); return out; }
function leagueShorts(cfg) { const out = {}; Object.keys(cfg.teams || {}).forEach(t => { out[t] = cfg.teams[t].short; }); return out; }
/* the engine for the demo: FC_FACES emptied, so faceUrls never names faces/<code>.png and every player takes FPL's photo,
   then initials (the set stays a Set: the engine calls .has on it) */
function demoCore(core) {
  const re = /const FC_FACES=new Set\('[^']*'\.split\(' '\)\);/;
  if (!re.test(core)) throw new Error('core.gen.js: the FC_FACES set is not where the demo build expects it');
  return core.replace(re, 'const FC_FACES=new Set();/* the demo carries no EA faces */');
}
/* the snapshot without the EA ratings: the Rosters OVR column blanked (Code.gs builds it on the FC27 base), so the
   engine's ovrOf falls back to its rating from the FPL projection; the EA tabs, if a caller passed them, dropped */
function dropRatings(tabs) {
  const out = {};
  Object.keys(tabs).forEach(n => { if (!EA_TABS.includes(n)) out[n] = tabs[n]; });
  if (out.Rosters && out.Rosters.cols.includes('OVR')) out.Rosters = { cols: out.Rosters.cols, rows: out.Rosters.rows.map(r => Object.assign({}, r, { OVR: '' })) };
  return out;
}
/* the EA check over a folder: { file: why } for every file that is byte-identical to one in faces/ (md5), sits in a
   faces/ folder, is named <code>.png for a code of FC_FACES, or is named fc27 or ea-map. faceDir: the EA renders to
   compare against (the repo's faces/ by default); codes: the FC_FACES codes (from core.gen.js by default). */
function faceHashes(faceDir) {
  const out = new Map();
  if (!fs.existsSync(faceDir)) return out;
  fs.readdirSync(faceDir).filter(f => /\.(png|jpe?g|webp)$/i.test(f)).forEach(f => out.set(crypto.createHash('md5').update(fs.readFileSync(path.join(faceDir, f))).digest('hex'), f));
  return out;
}
/* the hand-built recap and preview pages (league.json recaps and previews since wave 12; RECAPS and PREVIEWS in the
   engine read them) live beside the league app, not in the demo: in the demo an article card opens the page one folder
   up (site/public/recap-gwN.html, anonymised) when it exists, and an article whose page is not there is not shown (P1,
   Parker, 11 Oct 2026: six cards led to 404s). The config in, a copy out with the two lists so trimmed */
function demoArticles(cfg, publicDir) {
  const out = Object.assign({}, cfg);
  ['recaps', 'previews'].forEach(k => {
    if (!Array.isArray(cfg[k])) return;
    out[k] = cfg[k].filter(a => a && a.href && fs.existsSync(path.join(publicDir, a.href))).map(a => Object.assign({}, a, { href: '../' + a.href }));
  });
  return out;
}
function faceCodes(core) { const m = /const FC_FACES=new Set\('([^']*)'\.split\(' '\)\)/.exec(core); return new Set(m ? m[1].split(' ') : []); }
function eaScan(dir, faceDir, codes) {
  const hashes = faceHashes(faceDir === undefined ? path.join(ROOT, 'faces') : faceDir);
  codes = codes || faceCodes(fs.readFileSync(path.join(APP, 'core.gen.js'), 'utf8'));
  const found = {};
  const walkAll = rel => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { walkAll(r); continue; }
      if (/(^|\/)faces\//.test(r)) found[r] = 'in a faces folder';
      else if (EA_FILE_RE.test(r)) found[r] = 'an EA data file by name';
      else if (/^\d+\.png$/i.test(e.name) && codes.has(e.name.replace(/\.png$/i, ''))) found[r] = 'an FC face by code';
      else if (/\.(png|jpe?g|webp)$/i.test(e.name) && hashes.size) { const h = crypto.createHash('md5').update(fs.readFileSync(path.join(dir, r))).digest('hex'); if (hashes.has(h)) found[r] = 'byte-identical to faces/' + hashes.get(h); }
    }
  };
  walkAll('');
  return found;
}
/* the image check over a demo folder: { file: why } for every file with an image extension that is not on the
   allowlist (by its path relative to the folder, forward slashes), plus any file inside a press/ folder */
function imageScan(dir, allow) {
  allow = new Set(allow || IMAGE_ALLOW);
  const found = {};
  if (!fs.existsSync(dir)) return found;
  const walkAll = rel => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) { walkAll(r); continue; }
      if (/(^|\/)press\//.test(r)) found[r] = 'in a press folder';
      else if (IMAGE_RE.test(e.name) && !allow.has(r) && !isFlag(dir, r)) found[r] = 'an image not on the allowlist';
    }
  };
  walkAll('');
  return found;
}
/* the demo's index.html from the app's template: its own title and description, no manifest (not installable), no
   preconnect to the Sheet, the build stamp in place */
function demoIndex(template, build) {
  return template
    .replace(/<title>[^<]*<\/title>/, '<title>Matchweek · Demo league</title>')
    .replace(/<link rel="manifest"[^>]*>\n?/, '')
    .replace(/<link rel="preconnect" href="https:\/\/docs\.google\.com">\n?/, '')
    .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="The Matchweek demo league: the full app on a frozen week of real football data, with fictional managers.">')   /* no league named as ours (the rights-clean mode, wave 12) */
    .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="Matchweek · Demo league">')
    .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="Live matchups, projections, the table and the title odds, on a demo league you can tap through.">')
    .replace(/<meta name="apple-mobile-web-app-title" content="[^"]*">/, '<meta name="apple-mobile-web-app-title" content="Matchweek demo">')
    .replace(/__BUILD__/g, build);
}
/* every text file under dir (relative paths) */
function walk(dir, rel, out) {
  out = out || []; rel = rel || '';
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) walk(dir, r, out); else if (TEXT_EXT.test(e.name)) out.push(r);
  }
  return out;
}
/* the player tabs' data files, where first names are not checked */
const playerFile = rel => names.PLAYER_TABS.some(t => ('/' + rel.replace(/\\/g, '/')).endsWith('/data/' + names.slug(t)));   /* the folder scanned may be the demo itself, so the path can start at data/ */
/* { file: [names] } for every leak under dir; exempt: the footballers' first names (names.playerFirstNames) */
function leakScan(dir, m, exempt) {
  const found = {};
  walk(dir).forEach(rel => {
    const l = names.leaks(fs.readFileSync(path.join(dir, rel), 'utf8'), m, playerFile(rel), exempt);
    if (l.length) found[rel] = l;
  });
  return found;
}
function rmrf(p) { fs.rmSync(p, { recursive: true, force: true }); }
function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(cmd + ' ' + args.join(' ') + ' failed: ' + (r.stderr || r.stdout || r.error));
  return r.stdout;
}

/* the committed snapshot as the build's input (--data DIR: the anonymised data/*.json of an earlier build, index.json
   beside them), for a build that must not touch the Sheet (the contrast audit in CI, fplgg/tools/contrast). The mapping
   comes from league.json's own teams and managers, the rows the live Standings tab carries, so the names in core.js,
   app.js and app.css come out as they do from a live snapshot. The tabs are copied as they are. */
function fromData(dataDir, cfg) {
  const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json') && f !== 'index.json');
  if (!files.includes('players.json') || !files.includes('standings.json')) throw new Error('no demo snapshot in ' + dataDir + ' (players.json, standings.json)');
  let index = {}; try { index = JSON.parse(fs.readFileSync(path.join(dataDir, 'index.json'), 'utf8')); } catch (e) { }
  const rows = Object.keys(cfg.teams || {}).map(t => ({ Team: t, Manager: cfg.teams[t].mgr }));
  return { taken: index.taken || '', index, files, skipped: index.skipped || {}, tabs: { Standings: { rows }, Players: JSON.parse(fs.readFileSync(path.join(dataDir, 'players.json'), 'utf8')) } };
}
async function main(argv) {
  const checkOnly = argv.includes('--check'), strict = argv.includes('--strict');
  const noClean = argv.includes('--no-clean');   /* today's ratings and words, the rights-clean mode off (a side-by-side build; never the published demo) */
  const ownImages = argv.includes('--own-images');   /* brand.images 'own': no picture from another site (a side-by-side build; the published demo shows the official pictures) */
  const dataAt = argv.indexOf('--data'), dataDir = dataAt > -1 ? path.resolve(argv[dataAt + 1]) : '';
  const outAt = argv.indexOf('--out'), out = outAt > -1 ? path.resolve(argv[outAt + 1]) : OUT;
  const log = m => console.log('[demo] ' + m);
  const core = fs.readFileSync(path.join(APP, 'core.gen.js'), 'utf8');
  const cfg = league.load();
  /* --league FILE (wave 12): another league's config for the header, as it is (a synthetic league is fictional already),
     with no earlier seasons; the mapping and the leak check stay league.json's, so nothing of the real league gets in */
  const lgAt = argv.indexOf('--league'), other = lgAt > -1 ? league.load(path.resolve(argv[lgAt + 1])) : null;
  /* 1. the live tabs (or, with --data, the committed snapshot and league.json's own rows) */
  let shot;
  if (dataDir) shot = fromData(dataDir, cfg);
  else try { shot = await snap.snapshot(undefined, checkOnly ? null : log, EA_TABS); }
  catch (e) {
    const msg = 'the league Sheet could not be read (' + String(e && e.message || e).slice(0, 160) + ')';
    if (strict) throw new Error(msg);
    log(msg + '; the demo is left as it was');
    return 0;
  }
  const m = names.mapping(shot.tabs.Standings.rows, leagueInitials(cfg), leagueShorts(cfg), cfg.aliases);
  m.ban = names.banMap(cfg);   /* the league's own name, derby names and FPL id: replaced in the code, banned from the site (S1) */
  if (!checkOnly) {
    /* 2. the anonymised data (with --data: already anonymised, copied file by file below) */
    const tabs = dataDir ? null : dropRatings(names.anonymiseTabs(shot.tabs, m));   /* no EA ratings in the demo (9 Oct 2026) */
    const build = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'mw-demo-'));
    /* 3. the app with __MW_DEMO__ set; identifiers are kept so a name in a string is the only two-letter word that changes */
    run(path.join(APP, 'node_modules', '.bin', 'esbuild'), ['src/main.js', '--bundle', '--minify-whitespace', '--minify-syntax', '--format=iife', '--target=es2020', '--define:__MW_DEMO__=true', '--log-level=warning', '--legal-comments=none', '--outfile=' + path.join(tmp, 'app.js')], APP);
    const appJs = names.substituteCode(fs.readFileSync(path.join(tmp, 'app.js'), 'utf8'), m);
    const coreJs = (other ? league.header(other) + history.header([]) : league.header(names.anonymiseLeague(demoArticles(cfg, SITE), m, { clean: !noClean, images: ownImages ? 'own' : 'official' })) + history.header(history.anonymise(history.load(), m, cfg))) + names.substituteCode(demoCore(core), m);   /* the fictional league in front of the engine; no EA faces (9 Oct 2026) */
    const cssFiles = fs.readdirSync(path.join(APP, 'src', 'css')).filter(f => f.endsWith('.css')).sort();   /* name order, as ci-build.sh with LC_ALL=C */
    const appCss = names.substituteCode(cssFiles.map(f => fs.readFileSync(path.join(APP, 'src', 'css', f), 'utf8')).join(''), m);
    const index = demoIndex(fs.readFileSync(path.join(APP, 'index.template.html'), 'utf8'), build);
    /* 4. write it all, fresh */
    const dataFiles = dataDir ? shot.files.map(f => [f, fs.readFileSync(path.join(dataDir, f))]) : [];   /* read before out is emptied: out may be the data's own folder */
    const dataIndex = dataDir ? fs.readFileSync(path.join(dataDir, 'index.json'), 'utf8') : '';
    rmrf(out); fs.mkdirSync(path.join(out, 'data'), { recursive: true });
    fs.writeFileSync(path.join(out, 'index.html'), index);
    fs.writeFileSync(path.join(out, 'app.js'), appJs);
    fs.writeFileSync(path.join(out, 'core.js'), coreJs);
    fs.writeFileSync(path.join(out, 'app.css'), appCss);
    const counts = {};
    if (dataDir) { dataFiles.forEach(([f, b]) => fs.writeFileSync(path.join(out, 'data', f), b)); fs.writeFileSync(path.join(out, 'data', 'index.json'), dataIndex); }
    else {
      Object.keys(tabs).forEach(n => { fs.writeFileSync(path.join(out, 'data', names.slug(n)), JSON.stringify(tabs[n])); counts[n] = tabs[n].rows.length; });
      fs.writeFileSync(path.join(out, 'data', 'index.json'), JSON.stringify({ taken: shot.taken, build, tabs: counts, skipped: shot.skipped, teams: m.order.length }, null, 1));
    }
    ASSET_DIRS.forEach(d => { if (fs.existsSync(path.join(ROOT, d))) fs.cpSync(path.join(ROOT, d), path.join(out, d), { recursive: true, filter: s => !/README\.md$/.test(s) }); });
    run(process.execPath, ['--check', path.join(out, 'app.js')]);
    run(process.execPath, ['--check', path.join(out, 'core.js')]);
    rmrf(tmp);
    log('written' + (out !== OUT ? ' to ' + out : '') + ': ' + (dataDir ? dataFiles.length + ' tabs from ' + dataDir + ' (snapshot ' + shot.taken + ')' : Object.keys(tabs).length + ' tabs' + (Object.keys(shot.skipped).length ? ' (skipped: ' + Object.keys(shot.skipped).join(', ') + ')' : '')) + ', app ' + (appJs.length / 1024 | 0) + ' KB, core ' + (coreJs.length / 1024 | 0) + ' KB, build ' + build);
  }
  /* 5. the leak check, over the whole site (and over the out folder when it is elsewhere) */
  const exempt = names.playerNames(shot.tabs.Players);   /* a footballer's first name passes only before his surname (S1) */
  const found = leakScan(SITE, m, exempt);
  if (out !== OUT && !out.startsWith(SITE + path.sep)) Object.assign(found, leakScan(out, m, exempt));
  const files = Object.keys(found);
  if (files.length) {
    console.error('[demo] a real team or manager name is in site/public: ' + files.map(f => f + ' (' + found[f].length + ')').join(', '));
    return 1;
  }
  log('leak check: clean (' + walk(SITE).length + ' files)');
  /* 6. the EA check, over the whole site: no EA face, no fc27 or ea-map file (Parker, 9 Oct 2026) */
  const ea = eaScan(SITE);
  if (out !== OUT && !out.startsWith(SITE + path.sep)) Object.assign(ea, eaScan(out));
  const eaFiles = Object.keys(ea);
  if (eaFiles.length) {
    console.error('[demo] an EA asset is in site/public: ' + eaFiles.slice(0, 20).map(f => f + ' (' + ea[f] + ')').join(', ') + (eaFiles.length > 20 ? ' and ' + (eaFiles.length - 20) + ' more' : ''));
    return 1;
  }
  log('EA check: clean');
  /* 7. the image check: nothing under the demo but the icons and the voices' pictures, no press/ (S1, 11 Oct 2026) */
  const img = imageScan(OUT);
  if (out !== OUT) Object.assign(img, imageScan(out));
  const imgFiles = Object.keys(img);
  if (imgFiles.length) {
    console.error('[demo] an image the demo may not carry is in it: ' + imgFiles.slice(0, 20).map(f => f + ' (' + img[f] + ')').join(', ') + (imgFiles.length > 20 ? ' and ' + (imgFiles.length - 20) + ' more' : ''));
    return 1;
  }
  log('image check: clean (' + IMAGE_ALLOW.length + ' allowed, and the app\'s own flags)');
  return 0;
}
module.exports = { ROOT, APP, SITE, OUT, TEXT_EXT, ASSET_DIRS, IMAGE_ALLOW, IMAGE_RE, FLAG_RE, isFlag, EA_TABS, EA_FILE_RE, leagueInitials, leagueShorts, demoCore, demoArticles, dropRatings, faceHashes, faceCodes, eaScan, imageScan, demoIndex, walk, playerFile, leakScan, fromData, main };
if (require.main === module) main(process.argv.slice(2)).then(code => process.exit(code), e => { console.error('[demo] ' + (e && e.stack || e)); process.exit(1); });
