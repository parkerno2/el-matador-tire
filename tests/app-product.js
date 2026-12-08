// Matchweek, the product (wave 13, 8 Dec 2026: the Matchweek beta, "a stranger's league has to work end to end"). One
// app for any league at matchweek.gg/l/<FPL Draft league id>/: El Matador's source built with __MW_PRODUCT__ by
// fplgg/tools/matchweek/product-build.sh into site/public/app/, which the Worker composes with the league's config.
// Parker's decisions (8 Dec): no sign-in for the beta (open the link, tap which team is yours, the phone remembers it),
// FPL's own pictures (brand.images 'official'), AI articles off for beta leagues (no article surface when there is none).
//   B  the build: every contract file; core.gen.js with no LEAGUE or HISTORY in front, no FC face and no comment; the page
//      names no league (__MW_NAME__ in <title> only), preconnects to Supabase and not the Sheet, Auto with no theme kept;
//      the manifest's two placeholders; the flag on in app.js; the icons beside it
//   L  the leak check (the demo's): clean on the build; a planted team, manager, first name, surname, short name, league
//      name, derby name or 45380 fails it; "pj" (the projection's class) passes, "PJ" does not
//   C  the composition the Worker does, as the local stub does it (tools/product-stub.js): core.js, the escaping of a name
//      with </script> and quotes, the title, the manifest; /l/<id> on to /l/<id>/, an unknown league to /join/?l=<id>, a
//      path out of app/ refused, the tabs function's 403 and 404
//   D  the data source (src/data/tabs.js in a vm with the flag): Supabase for LEAGUE.fpl whatever the URL or localStorage
//      say; never a gviz script; the Sheet-only, EA and unserved tabs empty without a request; SERVED is the tabs
//      function's TAB_ALLOW and the stub's; a 404 is an empty tab, and the league is setting up until Standings has rows;
//      the stale banner from Supabase's Meta, never the Sheet's
//   K  the keys: one set a league in the product (emt-<id>-...), the theme and the palette shared, El Matador's unchanged;
//      every localStorage key in src goes through UI.lsKey
//   P  the product in a vm on a synthetic league of ten (the build's own engine, its data through tabs.js and the stub's
//      answers, so a Sheet read anywhere would show): the picker (every team once, crest, team, first name, name order,
//      Just looking), a tap kept under the league's key, Just looking kept as '', asked only while nothing is kept; Menu
//      (Switch team, no sign-in, the product's words and legal links); no identity sheet; Home's Pick your team; no
//      article page and no Show; every page drawn with every team; no request but Supabase's
//   S  the setting-up screen and its retry (main.js)
//   W  the workflows: Build runs product-build.sh, audits and photographs the product and commits site/public/app; Preview
//      builds and checks it
//   R  where Playwright is installed (not in the CI gate, which runs before it; the workflows' --product audit and gallery
//      run the browser there): the real thing in Chromium through the stub
// Fixtures are synthetic leagues and neutral names only (fplgg/tools/demo/synth.js). Plain Node.   node tests/app-product.js
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm'), { spawnSync } = require('child_process');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + String(info).slice(0, 600) : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg', 'tools', 'matchweek'), DATA = path.join(ROOT, 'site', 'public', 'demo', 'data');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
/* a page's words: the tags out, their attributes with them (an onerror handler carries a > and a null of its own) */
const textOf = h => String(h).replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, ' ');
const L = require(path.join(MW, 'tools', 'league.js')), P = require(path.join(MW, 'tools', 'product.js')), PS = require(path.join(MW, 'tools', 'product-stub.js'));
const SY = require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'synth.js'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-product-'));
const APP = path.join(TMP, 'app');
const REAL = L.load();

/* ---------- B the build ---------- */
console.log('--- B the build');
/* the real build needs esbuild (npm ci in fplgg/tools/matchweek: the Build and Preview workflows have it; the Code.gs gate
   does not): without it the build's own checks are skipped and the rest runs on a stand-in made without a bundler (the
   page, the manifest and the engine as the build makes them, comments kept) */
const ESB = fs.existsSync(path.join(MW, 'node_modules', '.bin', 'esbuild'));
const b = ESB ? spawnSync('bash', [path.join(MW, 'product-build.sh'), APP], { encoding: 'utf8' }) : { status: null, stdout: '', stderr: '' };
if (!ESB) {
  console.log('SKIP the build itself (esbuild not installed: npm ci in fplgg/tools/matchweek); a stand-in without the bundle');
  fs.mkdirSync(APP, { recursive: true });
  fs.writeFileSync(path.join(APP, 'index.html'), P.productIndex(rd('index.template.html'), '20260101000000'));
  fs.writeFileSync(path.join(APP, 'manifest.webmanifest'), P.productManifest(rd('manifest.template.webmanifest')));
  fs.writeFileSync(path.join(APP, 'core.gen.js'), P.BRAND_GUARD + require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'build-demo.js')).demoCore(rd('core.gen.js')));
  fs.writeFileSync(path.join(APP, 'app.js'), '');
  fs.cpSync(path.join(ROOT, 'icons'), path.join(APP, 'icons'), { recursive: true });
}
if (ESB) check('B1 product-build.sh runs and says its leak check is clean', b.status === 0 && /leak check clean/.test(b.stdout), (b.stderr || b.stdout).slice(-400));
const has = f => fs.existsSync(path.join(APP, f));
const out = f => (has(f) ? fs.readFileSync(path.join(APP, f), 'utf8') : '');
if (ESB) check('B2 it writes every file of the contract: index.html, app.js, app.css, sw.js, core.gen.js, manifest.webmanifest, and the icons', P.FILES.join() === 'index.html,app.js,app.css,sw.js,core.gen.js,manifest.webmanifest' && P.FILES.every(has) && has('icons/icon-180.png') && has('icons/icon-512.png') && fs.existsSync(path.join(APP, 'icons', 'flags')));
const CORE = out('core.gen.js'), IDX = out('index.html'), MAN = out('manifest.webmanifest'), APPJS = out('app.js'), CSS = out('app.css'), SW = out('sw.js');
if (ESB) check('B3 core.gen.js has no LEAGUE and no HISTORY in front: the brand guard, then the engine, defining neither', !!CORE && !/^\s*const LEAGUE\b/.test(CORE) && !/(^|[;\n])\s*(const|let|var)\s+(LEAGUE|HISTORY)\s*=/.test(CORE) && CORE.startsWith(P.BRAND_GUARD + 'const SHEET=') && /typeof LEAGUE==="undefined"\)throw/.test(CORE));
if (ESB) check('B4 the engine carries no FC face (FPL photos only: FC_FACES empty, no faces/ folder) and no comment of the source', /const FC_FACES=new Set(\(\))?;/.test(CORE) && !/FC_FACES=new Set\("\d/.test(CORE) && !fs.existsSync(path.join(APP, 'faces')) && !/\/\*/.test(CORE.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '')));
const runCore = c => { const ctx = { console, localStorage: { getItem: () => null }, document: {}, window: {} }; vm.createContext(ctx); vm.runInContext(P.composeCore(c, CORE) + ';this.__t = Object.keys(TEAMS).join("|") + "/" + SHEET + "/" + HISTORY.length + "/" + CLEAN + "/" + OWN_IMG;', ctx); return ctx.__t; };
const two = { 'Alpha Rovers': { mgr: 'Ann Lee', first: 'Ann', ini: 'AL', short: 'Alpha', col: '#2E6BFF' }, 'Beta Town': { mgr: 'Bo Kim', first: 'Bo', ini: 'BK', short: 'Beta', col: '#D6001C' } };
check('B5 the engine runs as the Worker serves it: a product config in front, then the engine builds the league, rights-clean with the official pictures', (() => { try { return runCore({ name: 'Sample League', fpl: 999001, brand: { clean: true, images: 'official' }, teams: two }) === 'Alpha Rovers|Beta Town//0/true/false'; } catch (e) { return false; } })());
check('B5b the product is rights-clean whatever a config carries (the brand guard): no brand, or clean false, is still clean with the official pictures; a league\'s own "own" stands', (() => { try { return runCore({ name: 'Sample League', fpl: 999001, teams: two }) === 'Alpha Rovers|Beta Town//0/true/false' && runCore({ name: 'Sample League', fpl: 999001, brand: { clean: false }, teams: two }).endsWith('/true/false') && runCore({ name: 'Sample League', fpl: 999001, brand: { images: 'own' }, teams: two }).endsWith('/true/true'); } catch (e) { return false; } })());
if (ESB) check('B6 index.html: the league\'s name only in <title> (__MW_NAME__, the Worker\'s), no league named anywhere else', (IDX.match(/__MW_NAME__/g) || []).length === 1 && /<title>Matchweek · __MW_NAME__<\/title>/.test(IDX) && !/El Matador/i.test(IDX));
if (ESB) check('B7 index.html preconnects to Supabase and never to the Sheet; the build stamp is in', /<link rel="preconnect" href="https:\/\/vcokquhzqpqvwrybndnr\.supabase\.co" crossorigin>/.test(IDX) && !/docs\.google\.com|script\.google\.com/.test(IDX) && !/__BUILD__/.test(IDX) && /app\.js\?v=\d{14}/.test(IDX));
if (ESB) check('B8 the product\'s theme is Auto when the phone keeps none (the inline script, before the first paint); El Matador\'s template keeps Dark', /if\(!R\.test\(v\)\)v='auto';/.test(IDX) && !/v='dark';/.test(IDX) && /if\(!R\.test\(v\)\)v='dark';/.test(rd('index.template.html')));
const manJ = (() => { try { return JSON.parse(MAN); } catch (e) { return null; } })();
if (ESB) check('B9 manifest.webmanifest: __MW_NAME__ in its name and __MW_START__ as its start, scoped to its folder, the icons kept', !!manJ && manJ.name === 'Matchweek · __MW_NAME__' && manJ.start_url === '__MW_START__' && manJ.scope === './' && manJ.icons.length === 3 && !/El Matador/.test(MAN));
if (ESB) check('B10 app.js is built with the product flag (the Supabase source, the picker, Auto) and keeps its names (no identifier is minified, so a two-letter word is a word)', /Which team is yours\?/.test(APPJS) && /THEME_DEFAULT = "auto"|THEME_DEFAULT="auto"/.test(APPJS) && !/__MW_PRODUCT__/.test(APPJS) && /function guardedReadTab\(/.test(APPJS));
if (ESB) check('B11 app.css and sw.js ship without a comment (they quote people by name); the stylesheet is the app\'s own, the product\'s rules in it', !/\/\*/.test(CSS.replace(/"[^"]*"|'[^']*'/g, '')) && /\.pk-row\{/.test(CSS) && /\.mw-setup-t\{/.test(CSS) && !/\/\*/.test(SW) && /emt-v21-\d{14}/.test(SW));
check('B12 stripCss leaves strings alone and takes every comment', P.stripCss(".a{content:'/* not */'}/* gone */.b{x:1}") === ".a{content:'/* not */'}.b{x:1}");
check('B13 the El Matador build is unchanged by it: ci-build.sh is untouched and still writes the root files from league.json', !/product/.test(rd('ci-build.sh')) && /L\.header\(c\)\+H\.header\(h\)/.test(rd('ci-build.sh')));

/* ---------- L the leak check ---------- */
console.log('--- L the leak check');
const leaksIn = text => { const d = fs.mkdtempSync(path.join(TMP, 'leak-')); fs.writeFileSync(path.join(d, 'x.js'), text); return (P.leakScan(d)['x.js'] || []); };
if (ESB) check('L1 the build is clean', b.status === 0 && Object.keys(P.leakScan(APP)).length === 0, JSON.stringify(P.leakScan(APP)));
const t0 = Object.keys(REAL.teams)[0], x0 = REAL.teams[t0], mgrW = x0.mgr.split(' '), derby = Object.values(REAL.derbies || {})[0];
const planted = [['a team name', t0], ['a manager', x0.mgr], ['a first name', x0.first], ['a surname', mgrW[mgrW.length - 1]], ['a short name', x0.short], ['the league\'s name', REAL.name], ['the league\'s id', String(REAL.fpl)]].concat(derby ? [['a derby\'s name', derby]] : []);
planted.forEach(([what, v]) => check('L2 ' + what + ' in the bundle fails the check', leaksIn('var s = "' + v + '";').length > 0));
const inis = Object.values(REAL.teams).map(x => x.first).filter(f => f.length === 2);
check('L3 a two-letter first name counts only written as initials: "pj"-style lowercase class names pass, the capitals fail', !inis.length || inis.every(f => leaksIn('x.className = "' + f.toLowerCase() + '";').length === 0 && leaksIn('var who = "' + f + '";').length > 0));
if (ESB) check('L4 the CLI check fails on a planted name and passes on the build', (() => { const d = fs.mkdtempSync(path.join(TMP, 'cli-')); fs.writeFileSync(path.join(d, 'a.js'), 'x="' + REAL.name + '"'); const bad = spawnSync(process.execPath, [path.join(MW, 'tools', 'product.js'), '--check', d], { encoding: 'utf8' }), ok = spawnSync(process.execPath, [path.join(MW, 'tools', 'product.js'), '--check', APP], { encoding: 'utf8' }); return bad.status === 1 && ok.status === 0; })());
check('L5 it is the demo\'s check: names.js mapping and leaks from league.json\'s teams and managers, plus banMap (name, derbies, id)', /names\.mapping\(rows, B\.leagueInitials\(cfg\), B\.leagueShorts\(cfg\), cfg\.aliases\)/.test(rd('tools/product.js')) && /m\.ban = names\.banMap\(cfg\)/.test(rd('tools/product.js')) && /names\.leaks\(/.test(rd('tools/product.js')));

/* ---------- C the composition ---------- */
console.log('--- C the composition (the local stub of the Worker)');
const nasty = 'Bad </script><script>alert(1)</script> "League" & \'Co\'';
const cfgN = { name: nasty, fpl: 999003, brand: { clean: true, images: 'official' }, teams: { 'Alpha Rovers': { mgr: 'Ann Lee', first: 'Ann', ini: 'AL', short: 'Alpha', col: '#2E6BFF' }, 'Beta </script> Town': { mgr: 'Bo "Q" Kim', first: 'Bo', ini: 'BK', short: 'Beta', col: '#D6001C' } } };
const coreJs = P.composeCore(cfgN, 'ENGINE();');
check('C1 core.js is the config, the empty history and the engine, in that order, the config escaped as league.js header() escapes it', coreJs === L.header(cfgN) + 'const HISTORY=[];\nENGINE();' && coreJs.startsWith('const LEAGUE=') && !/<\/script/i.test(coreJs));
check('C2 the escaped config still reads back as the same config', (() => { const ctx = {}; vm.createContext(ctx); vm.runInContext(coreJs.replace('ENGINE();', '') + 'this.__c = LEAGUE;', ctx); return JSON.stringify(ctx.__c) === JSON.stringify(cfgN); })());
const title = (/<title>([^<]*)<\/title>/.exec(P.composeIndex(IDX, nasty)) || [])[1] || '';
check('C3 index.html: the name in <title>, HTML-escaped (no tag, no quote breaks out)', title === 'Matchweek · Bad &lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; &quot;League&quot; &amp; &#39;Co&#39;' && (P.composeIndex(IDX, nasty).match(/<script/g) || []).length === (IDX.match(/<script/g) || []).length);
const manC = (() => { try { return JSON.parse(P.composeManifest(MAN, nasty, '/l/999003/')); } catch (e) { return null; } })();
check('C4 the manifest stays JSON with the name and the start filled in', !!manC && manC.name === 'Matchweek · ' + nasty && manC.start_url === '/l/999003/');
const leagues = { 999003: { cfg: cfgN, data: null } };
const r = p => PS.leagueReply(APP, leagues, p);
check('C5 /l/<id> goes on to /l/<id>/; an unknown league to /join/?l=<id>; a path that is not a league\'s is not answered', r('/l/999003').status === 301 && r('/l/999003').headers.location === '/l/999003/' && r('/l/123/').status === 302 && r('/l/123/').headers.location === '/join/?l=123' && r('/demo/') === null);
check('C6 the league\'s page, engine and manifest are composed; any other file comes from app/; a path out of it is refused', /<title>Matchweek · Bad &lt;/.test(String(r('/l/999003/').body)) && String(r('/l/999003/core.js').body).startsWith('const LEAGUE=') && /"start_url": "\/l\/999003\/"/.test(String(r('/l/999003/manifest.webmanifest').body)) && r('/l/999003/app.js').status === 200 && r('/l/999003/icons/icon-180.png').status === 200 && r('/l/999003/../core.gen.js').status === 400 && r('/l/999003/%2e%2e/%2e%2e/package.json').status === 400 && r('/l/999003/nope.js').status === 404);
const tr = (lg, p) => PS.tabsReply(lg, p);
check('C7 the tabs stub: 403 off the allowlist, 404 for an unknown league or a tab with no rows, { ok, config } for a config', tr(leagues, '/league/999003/tab/Specials').status === 403 && tr(leagues, '/league/999003/tab/FC27').status === 403 && tr(leagues, '/league/42/tab/Standings').status === 404 && tr(leagues, '/league/999003/tab/Standings').status === 404 && JSON.parse(tr(leagues, '/league/999003/config').body).config.name === nasty && tr(leagues, '/league/42/config').status === 404);

/* ---------- D the data source ---------- */
console.log('--- D the data source (src/data/tabs.js with __MW_PRODUCT__)');
const TABS_SRC = rd('src/data/tabs.js').replace(/^export (function|const|let)/gm, '$1');
function tabsVm(opt = {}) {
  const fetched = [], scripts = [], store = Object.assign({ 'mw-data': 'sheet' }, opt.store || {});
  const ctx = { console: { warn() { }, log() { }, info() { } }, JSON, String, Date, Math, Number, Object, Array, Set, Error, RegExp, Promise, isNaN, encodeURIComponent, setTimeout, clearTimeout,
    __MW_PRODUCT__: opt.product !== false, LEAGUE: { name: 'Sample League', fpl: 999001, brand: { clean: true, images: 'official' }, teams: {} }, canonTeam: v => v,
    location: { search: opt.search || '?data=sheet' }, localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } },
    document: { createElement: t => { const s = { tag: t, remove() { } }; scripts.push(s); return s; }, head: { appendChild() { } } }, window: {},
    fetch: url => { fetched.push(String(url)); const u = new URL(String(url)); const x = opt.reply ? opt.reply(u) : PS.tabsReply(opt.leagues || {}, u.pathname.replace('/functions/v1/tabs', '')); return Promise.resolve({ status: x.status, ok: x.status >= 200 && x.status < 300, json: () => Promise.resolve(JSON.parse(x.body)) }); } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(TABS_SRC + '\n;this.__x = { TABS, SHEET_ONLY, SERVED, PRODUCT, dataSource, dataReport, guardedReadTab, readMeta, settingUp, sbUrl, ROWS };', ctx);
  return { x: ctx.__x, fetched, scripts, store };
}
const SL = SY.build(10, { data: DATA, pot: 0, motm: false, derbies: 0 });
const SDIR = path.join(TMP, 'synth10'); fs.mkdirSync(SDIR, { recursive: true });
Object.keys(SL.tabs).forEach(k => fs.writeFileSync(path.join(SDIR, PS.slug(k)), JSON.stringify(SL.tabs[k])));
const TAKEN = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')).taken;
const LG = { 999001: { cfg: P.productConfig(SL.cfg, 999001), data: SDIR, updated: TAKEN }, 999002: { cfg: P.productConfig(SL.cfg, 999002), data: SDIR, updated: TAKEN, pending: true } };
(async () => {
  {
    const T = tabsVm({ leagues: LG, search: '?data=sheet' });
    check('D1 the source is Supabase whatever the URL (?data=sheet) and localStorage (mw-data) say', T.x.PRODUCT === true && T.x.dataSource() === 'supabase');
    const tabFn = fs.readFileSync(path.join(ROOT, 'supabase', 'functions', 'tabs', 'index.ts'), 'utf8'), m = /const TAB_ALLOW = new Set\(\[([\s\S]*?)\]\);/.exec(tabFn);
    const allow = m ? m[1].split(',').map(s => s.trim().replace(/^'|'$/g, '')).filter(Boolean) : [];
    check('D2 SERVED, the tabs the product reads, is exactly the tabs function\'s TAB_ALLOW and the stub\'s (TABS less the Sheet-only and EA tabs, plus Meta)', Array.from(T.x.SERVED).sort().join('|') === allow.slice().sort().join('|') && allow.slice().sort().join('|') === PS.TAB_ALLOW.slice().sort().join('|') && !T.x.SERVED.includes('Specials') && !T.x.SERVED.includes('Managers'), JSON.stringify({ served: T.x.SERVED, allow }));
    const rows = {};
    for (const n of Object.keys(T.x.TABS).concat(['Draft Board'])) { try { rows[n] = await T.x.guardedReadTab(n); } catch (e) { rows[n] = 'ERR ' + e.message; } }
    check('D3 every tab is read from Supabase for LEAGUE.fpl and nothing from the Sheet: no gviz script, no Google address', T.scripts.length === 0 && T.fetched.length > 0 && T.fetched.every(u => u.startsWith('https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1/tabs/league/999001/tab/')), JSON.stringify(T.fetched.filter(u => !u.includes('/league/999001/'))));
    const unserved = ['Managers', 'Social', 'Posts', 'Specials', 'EA Map', 'FC27', 'Draft Board'];
    check('D4 the Sheet-only tabs (Managers, Social, Posts, Specials), the EA tabs and Draft Board are empty and never asked for, so D.api is blank and every write is off', unserved.every(n => Array.isArray(rows[n]) && rows[n].length === 0) && !T.fetched.some(u => unserved.some(n => u.endsWith('/tab/' + encodeURIComponent(n)))));
    check('D5 the served tabs come back as the engine reads them (every cell a string, TRUE and FALSE)', Array.isArray(rows.Standings) && rows.Standings.length === 10 && typeof rows.Standings[0]['League Pts'] === 'string' && rows['H2H Fixtures'].some(f => f.Finished === 'TRUE') && T.x.settingUp() === false);
    const rep = T.x.dataReport().tabs;
    check('D6 the report says where each tab came from: supabase, or not served', Object.keys(rep).every(n => /^supabase|^product \(not served|^left out \(house ratings\)/.test(rep[n])) && /not served/.test(rep.Specials), JSON.stringify(rep));
    const t = await T.x.readMeta();
    check('D7 the stale banner\'s time is Supabase\'s Meta (the ingest\'s last run), never the Sheet\'s', t === Date.parse(TAKEN) && T.scripts.length === 0 && T.fetched.some(u => /\/tab\/Meta$/.test(u)));
  }
  {
    const T = tabsVm({ leagues: { 999001: LG[999002] } });
    const st = await T.x.guardedReadTab('Standings'), ro = await T.x.guardedReadTab('Rosters'), pl = await T.x.guardedReadTab('Players');
    check('D8 a league before its first ingest: its own tabs 404 and are empty (the header guard passes), the season\'s are served, and settingUp() says so', st.length === 0 && ro.length === 0 && pl.length > 0 && T.x.settingUp() === true && T.scripts.length === 0);
    const T2 = tabsVm({ reply: u => (/\/tab\/Standings$/.test(u.pathname) ? { status: 200, body: JSON.stringify({ header: ['Team', 'W', 'D', 'L', 'League Pts', 'Pts For', 'Pts Against'], rows: [] }) } : { status: 404, body: '{}' }) });
    await T2.x.guardedReadTab('Standings');
    check('D9 Standings served with no rows is setting up too; any other failure rejects (no Sheet to fall back on)', T2.x.settingUp() === true && await tabsVm({ reply: () => ({ status: 500, body: '{}' }) }).x.guardedReadTab('Standings').then(() => false, e => /HTTP 500/.test(e.message)));
    const T3 = tabsVm({ product: false, search: '', leagues: LG });
    check('D10 El Matador (no flag) keeps the Sheet by default and never says setting up', T3.x.PRODUCT === false && T3.x.dataSource() === 'sheet' && T3.x.settingUp() === false);
  }

  /* ---------- K the keys ---------- */
  console.log('--- K the keys');
  const UISRC = rd('src/ui.js').replace(/^export (function|const|let|async function)/gm, '$1').replace(/^export \{[^}]*\};?\s*$/gm, '');
  const uiVm = (product, id) => { const store = {}; const ctx = { console, JSON, String, Number, Object, Array, Math, RegExp, Set, __MW_PRODUCT__: product, LEAGUE: { name: 'Sample League', fpl: id, teams: {} }, TEAMS: { 'Alpha Rovers': {} }, localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, document: {}, window: {}, authRead: () => null, myTeam: () => null };
    vm.createContext(ctx); vm.runInContext(UISRC + '\n;this.__x = { lsKey, setYou, clearYou, keptTeam, PRODUCT };', ctx); return { x: ctx.__x, store }; };
  const K1 = uiVm(true, 999001), K0 = uiVm(undefined, 45000);
  check('K1 the product keeps a league\'s things under its id: emt-myteam is emt-999001-myteam; the theme and the palette are the phone\'s', K1.x.lsKey('emt-myteam') === 'emt-999001-myteam' && K1.x.lsKey('emt-subs') === 'emt-999001-subs' && K1.x.lsKey('emt-theme') === 'emt-theme' && K1.x.lsKey('emt-pal') === 'emt-pal' && K1.x.lsKey('mw-data') === 'mw-data');
  check('K2 El Matador (no flag) keeps today\'s keys, word for word', K0.x.PRODUCT === false && K0.x.lsKey('emt-myteam') === 'emt-myteam' && K0.x.lsKey('emt-subs') === 'emt-subs');
  K1.x.setYou('Alpha Rovers'); const kept1 = K1.x.keptTeam(); K1.x.clearYou();
  check('K3 the product\'s answers: never asked (null), a team, or Just looking (\'\', kept); emt-myteam itself is never written', kept1 === 'Alpha Rovers' && K1.x.keptTeam() === '' && !('emt-myteam' in K1.store) && K1.store['emt-999001-myteam'] === '' && uiVm(true, 999001).x.keptTeam() === null);
  K0.x.setYou('Alpha Rovers'); K0.x.clearYou();
  check('K4 El Matador forgets the team (no team kept is "Pick your team"), as before', !('emt-myteam' in K0.store));
  check('K5 the stub and the tools write the same keys as the app (tools/product-stub.js lsKey)', ['emt-myteam', 'emt-tm-lview', 'emt-theme', 'emt-pal'].every(k => PS.lsKey(k, 999001) === K1.x.lsKey(k)));
  const srcFiles = []; (function walk(d) { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name)) srcFiles.push(p); }); })(path.join(MW, 'src'));
  const raw = []; srcFiles.forEach(f => { const s = fs.readFileSync(f, 'utf8'); let m; const re = /localStorage\.(?:get|set|remove)Item\('(emt-[\w-]+)'/g; while ((m = re.exec(s))) raw.push(path.relative(MW, f) + ':' + m[1]); });
  check('K6 every key a page keeps goes through UI.lsKey; the one literal left is El Matador\'s sign-in (no sign-in in the product) and the shared ones', raw.every(x => /identity\.js:emt-auth$|ui\.js:emt-myteam$/.test(x)), raw.join(', '));
  check('K7 the lists and sorts are namespaced too: search, the all-time sort, the lineup, squad and fixtures views, the sub-pages, the kept articles', /const LS = UI\.lsKey\('emt-recent'\)/.test(rd('src/sheets/search.js')) && /const KEY = UI\.lsKey\('emt-lg-at'\)/.test(rd('src/pages/league/alltime.js')) && /localStorage\.getItem\(UI\.lsKey\('emt-tm-lview'\)\)/.test(rd('src/pages/team/lineup.js')) && /localStorage\.getItem\(UI\.lsKey\('emt-subs'\)\)/.test(rd('src/main.js')) && /localStorage\.getItem\(UI\.lsKey\(k\)\)/.test(rd('src/feed/util.js')));

  /* ---------- P the product in a vm ---------- */
  console.log('--- P the product on a synthetic league of ten (the build\'s engine, the data through tabs.js)');
  const A = await bootProduct({ league: LG[999001], keep: null });
  check('P1 the first open of a league asks: wanted() while nothing is kept for it, and never in El Matador', A.M.pick.wanted() === true && A.M.ui.keptTeam() === null);
  const ph = A.M.pick.pickHTML({ first: true }), teams = Object.keys(SL.cfg.teams), sorted = teams.slice().sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  const rowsP = [...ph.matchAll(/data-pk="([^"]*)"/g)].map(m => m[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'"));
  check('P2 "Which team is yours?": every team once, in name order, then Just looking', /Which team is yours\?/.test(ph) && rowsP.slice(0, -1).join('|') === sorted.join('|') && rowsP[rowsP.length - 1] === '' && />Just looking</.test(ph));
  check('P3 each row is the team\'s crest, its name and its manager\'s first name, in its crest lane; the first open has no close button', sorted.every(t => { const i = ph.lastIndexOf('<button', ph.indexOf('data-pk="' + A.M.ui.esc(t) + '"')), row = ph.slice(i, ph.indexOf('</button>', i)); return /aria-label="[^"]* crest"/.test(row) && row.includes('<b class="t-lab">' + A.M.ui.esc(t) + '</b>') && row.includes('<span class="t-meta">' + A.M.ui.esc(SL.cfg.teams[t].first) + '</span>') && /k-row k-lane pk-row/.test(row); }) && !/data-pk-x/.test(ph) && /data-pk-x/.test(A.M.pick.pickHTML({})));
  A.M.pick.choose(sorted[3]);
  check('P4 a tap keeps the team for this league alone (emt-999001-myteam), the app follows it, and the question is not asked again', A.store['emt-999001-myteam'] === sorted[3] && !('emt-myteam' in A.store) && A.M.ui.you() === sorted[3] && A.M.pick.wanted() === false);
  const menu = A.M.sheets.menu.render(), how = A.M.sheets.menu.render('how');
  check('P5 Menu: your club with no sign-in, a Switch team row that opens the question, the product\'s words and the site\'s legal pages', /data-pickteam/.test(menu) && />Switch team</.test(menu) && !/Sign in|Signed in|Sign out|Following, not signed in|data-team=/.test(menu) && /No ads, no accounts\./.test(menu) && /href="\/privacy\.html"/.test(menu) && /href="\/terms\.html"/.test(menu) && new RegExp(A.M.ui.esc(sorted[3])).test(menu));
  check('P6 How it works: the privacy words say no accounts and that the pick stays on the phone; nothing about PINs or the Google Sheet', /No ads, no accounts, no sign-in\. The team you pick stays on this phone\./.test(how) && !/PIN|Google Sheet/.test(how));
  check('P7 no club identity in the product: the identity sheet does not open, and the team strip\'s crest is no way to it', A.M.sheets.identity.render() === null && !/data-open="identity"/.test(A.M.team.render('overview', [])));
  check('P8 Home and the pages draw on the league as yours: every team in the table, no NaN, undefined or null', (() => { const pages = [['matchday', 'home'], ['matchday', 'gameweek'], ['team', 'overview'], ['team', 'squad'], ['league', 'overview'], ['stats', '']].map(([p, s]) => A.M[p].render(s, [])), tbl = pages[4], txt = textOf(pages.join(' ')); return teams.every(t => tbl.includes(A.M.ui.esc(t))) && !/\b(NaN|undefined|null)\b/.test(txt) && /YOU|class="[^"]*\bmine\b/.test(pages[0]); })(), (() => { const pages = [['matchday', 'home'], ['league', 'overview']].map(([p, s]) => A.M[p].render(s, [])); return JSON.stringify({ miss: teams.filter(t => !pages[1].includes(A.M.ui.esc(t))), bad: (textOf(pages.join(' ')).match(/.{30}\b(NaN|undefined|null)\b.{30}/g) || []).slice(0, 3), you: /YOU|class="[^"]*\bmine\b/.test(pages[0]), err: (pages.join('').match(/class="err"[^<]*/g) || []).slice(0, 2) }); })());
  A.M.ui.clearYou();
  const home0 = A.M.matchday.render('home', []);
  check('P9 Just looking: kept as \'\' (asked once), no "you", and Home\'s Pick your team opens the question', A.store['emt-999001-myteam'] === '' && A.M.ui.you() === null && A.M.pick.wanted() === false && /class="md-pick" data-pickteam/.test(home0));
  check('P10 no article surface with no article (AI articles are off for beta leagues): no article line, no article page, no Show asked for', A.M.articles.allArticles().length === 0 && !/ar-line|md-show/.test(home0) && !/ar-line/.test(A.M.matchday.render('gameweek', [])) && /if \(SHOWQ \|\| UI\.PRODUCT\) return;/.test(rd('src/feed/facts.js')) && /export const ARTICLES = !UI\.PRODUCT \|\| \(typeof RECAPS !== 'undefined' && RECAPS\.length > 0\) \|\| \(typeof PREVIEWS !== 'undefined' && PREVIEWS\.length > 0\);\nconst PAGES = \{ matchday, team, league, stats, article \};\nif \(!ARTICLES\) delete PAGES\.article;/.test(rd('src/main.js')));
  check('P11 nothing was asked of the Sheet or its web app: every request went to Supabase for this league, no gviz script', A.scripts.length === 0 && A.fetched.length > 0 && A.fetched.every(u => u.startsWith('https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1/tabs/league/999001/')), JSON.stringify(A.fetched.filter(u => !u.includes('/league/999001/')).slice(0, 4)));
  const E = await bootProduct({ league: LG[999001], product: false, keep: sorted[0] });
  const eMenu = E.M.sheets.menu.render(), eId = E.M.sheets.identity.render(); E.M.ui.clearYou(); const eHome = E.M.matchday.render('home', []);
  check('P12 El Matador\'s own flow is unchanged: no question, the Switch team grid and the sign-in in Menu, the identity sheet, Home\'s Pick your team to the menu', E.M.pick.wanted() === false && /data-team=/.test(eMenu) && /Sign in to edit your club/.test(eMenu) && eId !== null && !('emt-myteam' in E.store) && /class="md-pick" data-open="menu"/.test(eHome));

  /* ---------- S the setting-up screen ---------- */
  console.log('--- S the setting-up screen');
  const MAIN = rd('src/main.js');
  check('S1 one calm screen, "Setting up <league name>. Back in a minute.", in the loading screen\'s place', /export const setupText = \(\) => 'Setting up ' \+ UI\.leagueName\(\) \+ '\. Back in a minute\.';/.test(MAIN) && /'<div class="boot mw-setup" role="status">'/.test(MAIN) && /<span class="mw-setup-t">' \+ setupText\(\)\.split\(/.test(MAIN));
  check('S2 it tries again on its own (every 30 s) until Standings has rows, and the first read with rows draws the app over it', /SETUP_RETRY_MS = 30e3/.test(MAIN) && /SETUP_T = setTimeout\(\(\) => reload\(true\), SETUP_RETRY_MS\)/.test(MAIN) && /export function render\(opt = \{\}\) \{\n  if \(settingUp\(\)\) \{ setupScreen\(\); return; \}[^\n]*\n  clearTimeout\(SETUP_T\);/.test(MAIN));
  check('S3 never the "could not reach" screen for a league setting up, and the question still asks while it sets up', /if \(settingUp\(\)\) \{ setupScreen\(\); return false; \}/.test(MAIN) && /if \(pickWanted\(\)\) openPicker\(\{ first: true \}\);/.test(MAIN));
  check('S4 the product shows no one-time intro (the question is the first screen) and nobody is signed in', /export function wanted\(fresh\) \{\n  if \(UI\.PRODUCT\) return false;/.test(rd('src/intro.js')) && /window\.authRead = \(\) => null;\n  window\.myTeam = \(\) => \{ const t = UI\.keptTeam\(\); return t && TEAMS\[t\] \? t : null; \};/.test(MAIN));

  /* ---------- W the workflows ---------- */
  console.log('--- W the workflows');
  const BUILD = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'matchweek.yml'), 'utf8'), PREV = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'preview.yml'), 'utf8');
  check('W1 the Build workflow runs product-build.sh after ci-build.sh and before the demo (whose leak check reads site/public/app too)', /run: bash fplgg\/tools\/matchweek\/product-build\.sh\n/.test(BUILD) && BUILD.indexOf('run: bash fplgg/tools/matchweek/ci-build.sh') < BUILD.indexOf('run: bash fplgg/tools/matchweek/product-build.sh') && BUILD.indexOf('run: bash fplgg/tools/matchweek/product-build.sh') < BUILD.indexOf('run: node fplgg/tools/demo/build-demo.js'));
  check('W2 it audits and photographs the product on a synthetic league of ten before the commit, both themes', /synth\.js --teams 10 --out \/tmp\/mw-product/.test(BUILD) && /audit\.js --product --dir \/tmp\/mw-product --theme dark/.test(BUILD) && /audit\.js --product --dir \/tmp\/mw-product --theme light/.test(BUILD) && /gallery\.js --product --dir \/tmp\/mw-product/.test(BUILD) && BUILD.indexOf('--product') < BUILD.indexOf('Commit the build'));
  check('W3 the commit carries site/public/app with the root files and the demo, and still refuses anything else', /FILES="index\.html app\.js app\.css core\.js sw\.js manifest\.webmanifest site\/public\/demo site\/public\/app"/.test(BUILD) && /site\/public\/demo\/\.\+\|site\/public\/app\/\.\+\)\$/.test(BUILD));
  check('W4 the Preview workflow builds the product aside and audits and photographs it, never publishing the build', /product-build\.sh \/tmp\/mw-product\/app/.test(PREV) && /audit\.js --product --dir \/tmp\/mw-product --theme dark/.test(PREV) && /gallery\.js --product/.test(PREV));
  check('W5 the two tools take --product: the stub, the league\'s key for the followed team, the picker and setting-up screens; the gallery fails on a request to the Sheet', ['contrast/audit.js', 'gallery/gallery.js'].every(f => { const s = fs.readFileSync(path.join(ROOT, 'fplgg', 'tools', f), 'utf8'); return /process\.argv\.includes\('--product'\)/.test(s) && /PS\.route\(/.test(s) && /PS\.lsKey\('emt-myteam', PL\.id\)|KEY\('emt-myteam'\)/.test(s) && /team picker, first open/.test(s) && /'setting up'/.test(s); }) && /find\('sheet-read'/.test(fs.readFileSync(path.join(ROOT, 'fplgg', 'tools', 'gallery', 'gallery.js'), 'utf8')));

  /* ---------- R the browser ---------- */
  let pw = null; try { pw = require('playwright'); } catch (e) { }
  if (!pw || !ESB) console.log('--- R skipped: ' + (ESB ? 'Playwright is not installed here' : 'no build (esbuild)') + ' (the workflows run the --product audit and gallery in Chromium)');
  else await browserChecks(pw);

  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

/* ---------- the product in a vm: the build's engine, the real modules, the data through tabs.js and the stub ---------- */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export \{([^}]+)\};?/gm, (m, list) => { list.split(',').map(x => x.trim()).filter(Boolean).forEach(n => out.push(n)); return ''; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
async function bootProduct(opt) {
  const product = opt.product !== false, cfg = opt.league.cfg, NOW = Date.parse(TAKEN);
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = {}, fetched = [], scripts = [];
  if (opt.keep != null) store[product ? 'emt-' + cfg.fpl + '-myteam' : 'emt-myteam'] = opt.keep;
  const el = () => ({ remove() { }, appendChild() { }, insertAdjacentHTML() { }, addEventListener() { }, removeEventListener() { }, setAttribute() { }, getAttribute: () => null, classList: { add() { }, remove() { }, toggle() { }, contains: () => false }, style: {}, dataset: {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ width: 0, height: 0, top: 0, left: 0 }) });
  const ctx = { console: { log() { }, warn() { }, error() { }, info() { } }, Date: FD, Math, JSON, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Symbol, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() { }, Intl, RegExp, Error, TypeError, Infinity, encodeURIComponent, decodeURIComponent, URL,
    window: {}, document: { documentElement: Object.assign(el(), { getAttribute: k => (k === 'data-pal' ? 'matchnight' : k === 'data-theme' ? 'dark' : null) }), createElement: t => { if (String(t).toLowerCase() === 'script') scripts.push(t); return el(); }, createElementNS: el, head: el(), body: Object.assign(el(), { getAttribute: () => 'gw' }), querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() { }, activeElement: null },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, sessionStorage: { getItem: () => null, setItem() { }, removeItem() { } }, navigator: { onLine: true }, location: { search: '', hash: '' }, history: { replaceState() { }, pushState() { }, state: null },
    requestAnimationFrame: () => 0, getComputedStyle: () => ({ getPropertyValue: () => '' }), matchMedia: () => ({ matches: false, addEventListener() { } }), innerWidth: 390, innerHeight: 844, addEventListener() { }, removeEventListener() { }, scrollTo() { }, scrollY: 0,
    fetch: url => { fetched.push(String(url)); const u = new URL(String(url)); const x = u.origin === P.SUPABASE_ORIGIN ? PS.tabsReply({ [cfg.fpl]: opt.league }, u.pathname.replace('/functions/v1/tabs', '')) : { status: 404, body: '{}' }; return Promise.resolve({ status: x.status, ok: x.status >= 200 && x.status < 300, json: () => Promise.resolve(JSON.parse(x.body)) }); } };
  if (product) ctx.__MW_PRODUCT__ = true;
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(P.composeCore(cfg, CORE), ctx, { filename: 'core.js' });
  const mods = {};
  const STUB = { 'usage.js': { usageHTML: () => '', usageWanted: () => false, countOpen: () => { } } };
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    mods[file] = {};
    const dir = path.posix.dirname(file), req = p => load(path.posix.normalize(path.posix.join(dir, p)));
    const m = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req);
    Object.defineProperties(mods[file], Object.getOwnPropertyDescriptors(m));
    return mods[file];
  };
  const M = {};
  M.palette = load('palette.js'); M.ui = load('ui.js'); M.ui.setPalette(M.palette);
  M.tabs = load('data/tabs.js');
  if (product) M.tabs.installReadTab();   /* the product's read: tabs.js, Supabase, the stub's answers */
  else { ctx.__tabs = name => { const f = path.join(opt.league.data, PS.slug(name)); return Promise.resolve(fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).rows : []); }; vm.runInContext('readTab = __tabs;', ctx); }   /* El Matador's tabs straight from the files */
  /* main.js's product overrides of the engine's two readers (nobody signs in; the team kept for this league) */
  ctx.__ui = M.ui;
  if (product) vm.runInContext('window.authRead = () => null; window.myTeam = () => { const t = __ui.keptTeam(); return t && TEAMS[t] ? t : null; };', ctx);
  await vm.runInContext('loadData(true)', ctx);
  ['matchday', 'team', 'league', 'stats'].forEach(p => { M[p] = load('pages/' + p + '.js').default; });
  M.sheets = load('sheets/index.js').SHEETS; M.pick = load('pick.js'); M.articles = load('feed/articles.js');
  return { M, store, fetched, scripts, ctx };
}

/* ---------- R: Chromium through the stub ---------- */
async function browserChecks(pw) {
  console.log('--- R the real thing in Chromium, through the local stub');
  const leagues = JSON.parse(JSON.stringify(LG));
  const stub = await PS.serve({ app: APP, leagues });
  let browser;
  try { browser = await pw.chromium.launch(); } catch (e) { console.log('--- R skipped: Chromium did not launch (' + String(e.message).split('\n')[0].slice(0, 80) + ')'); await stub.close(); return; }
  const sheetReqs = [];
  const ctxFor = async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await PS.route(c, leagues);
    await c.route(u => !u.href.startsWith(stub.origin) && !u.href.startsWith(P.SUPABASE_ORIGIN), r => r.abort());   /* no other host (photos, badges, fonts) in a test */
    c.on('request', q => { if (/^https:\/\/(docs|script)\.google\.com\//.test(q.url())) sheetReqs.push(q.url()); });
    return c;
  };
  try {
    const c1 = await ctxFor(), p1 = await c1.newPage(); const errs = []; p1.on('pageerror', e => errs.push(e.message));
    await p1.clock.setFixedTime(new Date(TAKEN));
    await p1.goto(stub.base(999001)); await p1.waitForSelector('.pk .pk-row', { timeout: 20000 });
    const first = await p1.evaluate(() => ({ n: document.querySelectorAll('.pk .pk-row').length, x: !!document.querySelector('.pk [data-pk-x]'), inert: document.getElementById('app').inert, title: document.title }));
    check('R1 the first open asks, full screen, with every team and no close button; the page behind is inert', first.n === 10 && !first.x && first.inert === true, JSON.stringify(first));
    await p1.waitForSelector('#app .nav', { state: 'attached', timeout: 20000 });   /* drawn under the question, hidden until it is answered */
    const hidden = await p1.evaluate(() => getComputedStyle(document.getElementById('app')).visibility);
    check('R1b the page under the question is not drawn (hidden and inert) until it is answered', hidden === 'hidden');
    const pickT = await p1.evaluate(() => document.querySelectorAll('.pk .pk-row')[2].getAttribute('data-pk'));
    await p1.click('.pk .pk-row >> nth=2'); await p1.waitForTimeout(400);
    const after = await p1.evaluate(k => ({ pk: !!document.querySelector('.pk'), kept: localStorage.getItem(k), raw: localStorage.getItem('emt-myteam'), me: window.MW.UI.you(), inert: document.getElementById('app').inert }), 'emt-999001-myteam');
    check('R2 a tap keeps the team for this league on this phone and the app is yours at once', !after.pk && after.kept === pickT && after.raw === null && after.me === pickT && after.inert === false, JSON.stringify(after));
    await p1.reload(); await p1.waitForSelector('#app .nav', { timeout: 20000 }); await p1.waitForTimeout(300);
    check('R3 the next open does not ask', !(await p1.$('.pk')));
    await p1.evaluate(() => window.MW.openSheet('menu')); await p1.waitForSelector('.sheet.in [data-pickteam]', { timeout: 8000 }); await p1.waitForTimeout(400);
    await p1.click('.sheet.in [data-pickteam]'); await p1.waitForSelector('.pk .pk-row', { timeout: 8000 });
    const sw = await p1.evaluate(() => ({ x: !!document.querySelector('.pk [data-pk-x]'), you: [...document.querySelectorAll('.pk .pk-row.you')].map(b => b.getAttribute('data-pk')), sheets: document.querySelectorAll('.sheet').length }));
    check('R4 Menu > Switch team closes the menu and asks again, with a close button and your team marked', sw.x && sw.you.length === 1 && sw.you[0] === pickT && sw.sheets === 0, JSON.stringify(sw));
    await p1.keyboard.press('Escape'); await p1.waitForTimeout(200);
    check('R5 Escape closes Switch team and changes nothing', !(await p1.$('.pk')) && await p1.evaluate(() => window.MW.UI.you()) === pickT);
    await p1.evaluate(() => { location.hash = '#/article/recap/gw1'; }); await p1.waitForTimeout(500);
    const art = await p1.evaluate(() => ({ page: document.body.dataset.page, sub: document.body.dataset.sub, hash: location.hash }));
    check('R6 an article address lands on Home: a league with no article has no article page', art.page === 'matchday' && art.sub === 'home' && /^#\/matchday\/home/.test(art.hash), JSON.stringify(art));
    check('R6b no page error on the way', errs.length === 0, errs.join(' | '));
    await c1.close();

    const c2 = await ctxFor(), p2 = await c2.newPage();
    await p2.clock.install({ time: new Date(TAKEN) });
    await p2.goto(stub.base(999002)); await p2.waitForSelector('.pk .pk-row', { timeout: 20000 });
    await p2.click('.pk [data-pk=""]'); await p2.waitForSelector('#app > .mw-setup', { timeout: 20000 });
    const su = await p2.evaluate(k => ({ text: document.querySelector('#app > .mw-setup .mw-setup-t').textContent, kept: localStorage.getItem(k), nav: !!document.querySelector('.nav') }), 'emt-999002-myteam');
    check('R7 Just looking is kept (\'\'), and a league before its first ingest shows "Setting up <name>. Back in a minute."', su.kept === '' && su.text === 'Setting up ' + SL.cfg.name + '. Back in a minute.' && !su.nav, JSON.stringify(su));
    await p2.clock.runFor(10000); await p2.waitForTimeout(300);
    check('R8 it waits calmly (still setting up before its retry)', !!(await p2.$('#app > .mw-setup')));
    leagues[999002].pending = false;   /* the first ingest has run */
    await p2.clock.runFor(25000); await p2.waitForSelector('#app .nav', { timeout: 20000 }).catch(() => { });
    const drawn = await p2.evaluate(() => ({ setup: !!document.querySelector('#app > .mw-setup'), nav: !!document.querySelector('#app .nav'), pick: !!document.querySelector('.md-pick[data-pickteam]') }));
    check('R9 when the data arrives the app draws itself on the next retry, no reload, and Just looking shows Pick your team', !drawn.setup && drawn.nav && drawn.pick, JSON.stringify(drawn));
    await c2.close();
    check('R10 not one request to the Sheet or its web app in all of it', sheetReqs.length === 0, sheetReqs.slice(0, 3).join(' '));
  } finally { await browser.close(); await stub.close(); }
}
