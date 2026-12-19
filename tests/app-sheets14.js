// Wave 14, sheets and scrolling (8 Dec 2026, fixes from the hands-on review of the live app, the review's findings 1, 7
// and 8 and three of its smaller ones):
//   T  a sheet's tab change opens the new tab at its top: a sheet scrolled past the tab bar comes back to where the bar
//      rests (pinned there, as it was), one that has not reached it stays put, never deeper (src/sheets/kit.js tabTop,
//      tabReset, wireTabs; the marker before the bar). The old reset read the pinned bar's own offsetTop and never moved
//   N  every name on a manager sheet's pitch whole: the cards sized as the Matchup's pitch sizes them (up to 72 px, 66
//      under 375, a row of five sharing the width) and a name still wider than its card stepped down until it fits
//      (src/sheets/manager.js fitPitch, 60-sheets.css)
//   A  the article's back arrow goes back: the browser's Back when the app had a page behind the article, the gameweek on
//      a cold open, kept on the history entry (src/pages/article.js backPlan)
//   H  a drag that starts on a sheet's 44 px head strip moves the sheet however far it has scrolled, and the strip pans
//      nothing once the sheet has scrolled (src/main.js onSheetHead, swipeToClose; 60-sheets.css)
//   B  the bottom bar's lit tab on a page scrolled down takes it to the top, and at the top adds no history entry for the
//      page it names (src/main.js)
//   S  the Transfer scout's Standing line says whose figure is whose (src/pages/team/worth.js)
//   R  where Playwright is installed and MW_DEMO_DIR names a built demo (fplgg/tools/demo/build-demo.js --out DIR): the
//      same in Chromium at phone size with touch, every manager's pitch at 360, 390 and 402. Not in the CI gate.
// Plain Node, the modules run in a vm with small fakes.   node tests/app-sheets14.js
//   MW_DEMO_DIR=/path/to/demo NODE_PATH=$(npm root -g) node tests/app-sheets14.js
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + String(info).slice(0, 500) : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg', 'tools', 'matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const KIT = rd('src/sheets/kit.js'), MGR = rd('src/sheets/manager.js'), ART = rd('src/pages/article.js'), MAIN = rd('src/main.js'), WORTH = rd('src/pages/team/worth.js');
const SCSS = rd('src/css/60-sheets.css').replace(/\/\*[\s\S]*?\*\//g, '');

/* an ES module as a function of its imports (the pattern of tests/app-product.js) */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const ANY = new Proxy({}, { get: () => () => '' });
function load(src, ctx, stubs) { vm.createContext(ctx); return vm.runInContext(modFn(src), ctx)(p => stubs[p] || ANY); }
/* a top-level function or const by name, braces matched */
function lift(src, name) {
  const i = src.search(new RegExp('^(export )?(function ' + name + '\\(|const ' + name + ' ?=)', 'm')); if (i < 0) throw new Error('no ' + name);
  const start = src.slice(i).startsWith('export ') ? i + 7 : i;
  if (src.slice(start).startsWith('const')) return src.slice(start, src.indexOf('\n', start) + 1);
  let depth = 0, j = src.indexOf('{', start);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(start, j + 1) + '\n';
}

/* ---------- T the tab change ---------- */
console.log('--- T a tab change opens the new tab at its top (sheets/kit.js)');
{
  /* a sheet 28 px from the top of the screen; the marker 224 px down its content; the bar sticks 44 px down (62-words.css) */
  const listen = {};
  const mk = (o = {}) => Object.assign({ dataset: {}, style: {}, hidden: false, attrs: {}, cls: new Set(), setAttribute(k, v) { this.attrs[k] = String(v); },
    classList: { toggle() { } }, addEventListener(t, f) { (listen[t] = listen[t] || []).push(f); } }, o);
  const btn = id => { const b = mk({ dataset: { tab: id } }); b.classList = { toggle: (c, on) => { b.on = on; } }; b.closest = () => b; return b; };
  const B = ['overview', 'squad', 'results'].map(btn);
  const P = ['overview', 'squad', 'results'].map(id => mk({ dataset: id === 'overview' ? { panel: id, done: '1' } : { panel: id }, innerHTML: '' }));
  const nav = mk({ cs: { top: '44px' } });
  const sheet = mk({ scrollTop: 0, getBoundingClientRect: () => ({ top: 28 }) });
  const marker = { getBoundingClientRect: () => ({ top: 28 + 224 - sheet.scrollTop }) };
  sheet.querySelector = s => (s === '.sk-tabs-at' ? marker : s === '.sk-tabs' ? nav : s === '.sk-tabs [data-tab]' ? B[0] : /^\[data-panel="(\w+)"\]$/.test(s) ? P.find(p => p.dataset.panel === RegExp.$1) : null);
  sheet.querySelectorAll = s => (s === '.sk-tabs [data-tab]' ? B : s === '[data-panel]' ? P : []);
  const shown = [];
  const K = load(KIT, { console, Math, Object, String, Number, parseFloat, getComputedStyle: e => e.cs || { top: 'auto' } }, { '../ui.js': { esc: s => String(s), showOn() { } }, '../kit.js': {} });
  check('T1 the switcher is the marker, then the bar: the marker an empty span the stylesheet keeps at no height', /^<span class="sk-tabs-at" aria-hidden="true"><\/span><nav class="pills sk-tabs" role="tablist"/.test(K.tabs([['a', 'A'], ['b', 'B']], 'a')) && /\.sk-tabs-at\{display:block;height:0\}/.test(SCSS));
  sheet.scrollTop = 900;
  check('T2 tabTop: where the marker is in the content less the bar\'s sticky top (224 - 44 = 180), whatever the scroll', K.tabTop(sheet) === 180 && (sheet.scrollTop = 0, K.tabTop(sheet) === 180), K.tabTop(sheet));
  check('T3 tabTop is null on a sheet with no tab bar', K.tabTop({ querySelector: () => null }) === null && K.tabTop(null) === null);
  K.wireTabs(sheet, { squad: () => '<p>squad</p>', results: () => '<p>results</p>' }, id => shown.push(id));
  check('T4 wiring shows the first tab and tells after() which', sheet.dataset.tab === 'overview' && shown.join() === 'overview' && !P[0].hidden && P[1].hidden);
  const click = id => listen.click.forEach(f => f({ target: { closest: () => B.find(b => b.dataset.tab === id) } }));
  sheet.scrollTop = 900; click('squad');
  check('T5 scrolled 900 deep (the bar pinned), Squad opens with the bar at its resting place, still pinned: the sheet at 180', sheet.scrollTop === 180 && sheet.dataset.tab === 'squad' && P[1].innerHTML === '<p>squad</p>' && !P[1].hidden && P[0].hidden, sheet.scrollTop);
  sheet.scrollTop = 40; click('results');
  check('T6 a sheet that has not reached the bar (40) stays where it is: never moved deeper', sheet.scrollTop === 40 && sheet.dataset.tab === 'results');
  sheet.scrollTop = 180; click('overview');
  check('T7 at the resting place exactly it stays (180)', sheet.scrollTop === 180);
  sheet.scrollTop = 700; click('overview');
  check('T8 the tab already on show, tapped again, moves nothing', sheet.scrollTop === 700);
  check('T9 after() hears every tab shown, in order', shown.join() === 'overview,squad,results,overview,overview', shown.join());
  check('T10 the old reset (the pinned bar\'s offsetTop) is gone; the manager and the player sheet both wire the one switcher', !/nav\.offsetTop - 4/.test(KIT) && /if \(was !== b\.dataset\.tab\) tabReset\(el\);/.test(KIT) && /K\.wireTabs\(el, \{ squad:/.test(MGR) && /K\.wireTabs\(el, \{ matches:/.test(rd('src/sheets/player.js')));
}

/* ---------- N the names on a manager's pitch ---------- */
console.log('--- N every name on a manager sheet\'s pitch whole (sheets/manager.js, 60-sheets.css)');
{
  const M = load(MGR, { console, Math, Object, String, Number, Set, parseFloat, getComputedStyle: e => ({ fontSize: e.style.fontSize || e.css + 'px' }) }, {});
  /* a name on a card: its box, its letters at 0.62 em each, the size the stylesheet gives it */
  const nm = (text, box, css) => ({ text, css, style: { fontSize: '' }, clientWidth: box, get scrollWidth() { return Math.ceil(text.length * 0.62 * parseFloat(this.style.fontSize || this.css + 'px')); } });
  const long = nm('Calvert-Lewin', 54, 7.4), fits = nm('Saka', 54, 11.5), hidden = nm('Donnarumma', 0, 9), wide = nm('Alexander-Arnold', 40, 9);
  wide.style.fontSize = '3px';   /* left from a wider card before a turn of the phone */
  const root = { querySelectorAll: s => (s === '.ms-pitch .fc .nm' ? [long, fits, hidden, wide] : []) };
  const steps = M.fitPitch(root);
  check('N1 a name wider than its card steps down a quarter pixel at a time until it is whole', long.scrollWidth <= long.clientWidth && parseFloat(long.style.fontSize) < 7.4 && parseFloat(long.style.fontSize) >= 6.5 && Math.abs(((7.4 - parseFloat(long.style.fontSize)) * 4) % 1) < 1e-9 && (() => { long.style.fontSize = (parseFloat(long.style.fontSize) + 0.25) + 'px'; const over = long.scrollWidth > long.clientWidth; M.fitPitch({ querySelectorAll: () => [long] }); return over; })(), long.style.fontSize + ' ' + long.scrollWidth);
  check('N2 a name that fits keeps the stylesheet\'s size (nothing written)', fits.style.fontSize === '' && fits.scrollWidth <= fits.clientWidth);
  check('N3 a pitch on a hidden tab measures nothing and is left for when it shows', hidden.style.fontSize === '');
  check('N4 every fit starts from the stylesheet\'s size again (a turn of the phone, a refresh)', wide.style.fontSize !== '3px' && wide.scrollWidth <= wide.clientWidth, wide.style.fontSize);
  check('N5 it counts its steps; a second pass starts from the stylesheet\'s size again and lands on the same size', steps > 0 && M.fitPitch(root) > 0 && (() => { const a = nm('Calvert-Lewin', 54, 7.4); M.fitPitch({ querySelectorAll: () => [a] }); const s = a.style.fontSize; return M.fitPitch({ querySelectorAll: () => [a] }) > 0 && a.style.fontSize === s; })());
  const tiny = nm('Wan-Bissaka-Wan-Bissaka', 10, 9); M.fitPitch({ querySelectorAll: () => [tiny] });
  check('N6 a floor stops a box that can never fit (FIT_MIN, 4 px)', M.FIT_MIN === 4 && parseFloat(tiny.style.fontSize) <= 4 && parseFloat(tiny.style.fontSize) > 3.7);
  check('N7 the sheet fits its names when Overview shows (a refresh too: mount wires the tabs again) and once the fonts are in', /K\.wireTabs\(el, \{ squad: \(\) => squadPanel\(team\), results: \(\) => resultsPanel\(team\), alltime: \(\) => alltimePanel\(team\) \}, id => \{ if \(id === 'overview'\) fitLater\(el\); \}\);/.test(MGR) && /document\.fonts\.ready\.then\(\(\) => \{ if \(el\.isConnected\) fitPitch\(el\); \}\)/.test(MGR));
  check('N8 the cards as the Matchup\'s pitch has them: up to 72 px (66 under 375), a row of five sharing the width, 4 px apart; no fifth-of-the-width rule', /\.ms-pitch \.plate\{flex:0 1 72px;width:auto!important;min-width:0\}/.test(SCSS) && /@media \(max-width:374px\)\{\.ms-pitch \.plate\{flex-basis:66px\}\}/.test(SCSS) && /\.ms-pitch \.row\{[^}]*gap:4px/.test(SCSS) && /\.ms-pitch\{position:relative;padding:14px 4px 12px;/.test(SCSS) && !/\(100% - 20px\) \/ 5/.test(SCSS)
    && /\.md-tk\{flex:0 1 72px;/.test(rd('src/css/20-matchday.css')) && /\.md-tk\{flex-basis:66px\}/.test(rd('src/css/20-matchday.css')));
  check('N10 the rating a hair lower on these cards (8.5% for the art\'s 7%), inside a dark tier\'s shaded corner at every width a row of five gives (the contrast audit read 4.5:1 on an Elite card at 55.6 px)', /\.ms-pitch \.fc \.rt\{top:8\.5%\}/.test(SCSS) && /\.fc \.rt\{position:absolute;top:7%;/.test(rd('src/css/00-plate.gen.css')));
  check('N9 the names sized from their length as on the Matchup\'s pitch (the same rule)', /\.ms-pitch \.fc \.nm\{top:65\.5%;left:4%;right:4%;font-size:min\(11\.5px,16\.5cqw,calc\(132cqw \/ var\(--nl,10\)\)\)/.test(SCSS));
}

/* ---------- A the article's back arrow ---------- */
console.log('--- A the article\'s back arrow goes back (pages/article.js)');
{
  const ev = {}, H = { state: null, backs: 0, writes: [], replaceState(s) { this.state = s; this.writes.push(s); }, back() { this.backs++; } };
  const ctx = { console, Object, history: H, location: { hash: '#/article/recap/emt-gw14-recap' }, addEventListener: (t, f) => { (ev[t] = ev[t] || []).push(f); } };
  const A = load(ART, ctx, { '../ui.js': { esc: s => String(s), empty: () => '' }, '../kit.js': { appBar: o => '<header><a class="k-back" href="' + o.back + '">' }, '../feed/articles.js': { articlesWanted() { }, KIND: () => 'Recap' }, '../feed/article.js': { reader: () => '<p>x</p>', restoreNote() { }, gwHref: g => '#/matchday/gameweek' + (g ? '/' + g : '') } });
  const P = A.default;
  check('A1 the arrow\'s link is still the article\'s gameweek (the cold open\'s way back)', /href="#\/matchday\/gameweek\/14"/.test(P.render('recap', ['emt-gw14-recap'])) && /back: gwHref\(g\)/.test(ART));
  const bp = A.backPlan;
  check('A2 backPlan: a fresh entry with no app page behind it is a cold open, written on the entry', JSON.stringify(bp(null, 0)) === '{"behind":false,"state":{"artBack":false}}');
  check('A3 a fresh entry after the app has moved has a page behind it, and the entry\'s other state is kept', JSON.stringify(bp({ x: 1 }, 2)) === '{"behind":true,"state":{"x":1,"artBack":true}}');
  check('A4 an entry that knows answers for itself, written nothing (a reload, a Back or Forward to it)', JSON.stringify(bp({ artBack: true }, 0)) === '{"behind":true,"state":null}' && JSON.stringify(bp({ artBack: false }, 5)) === '{"behind":false,"state":null}');
  /* the root and its arrow */
  const anchor = () => { const a = { l: [], addEventListener(t, f) { this.l.push([t, f]); } }; return a; };
  let a = anchor();
  P.mount({ querySelector: s => (s === '.arp .k-back' ? a : null) }, 'recap', ['emt-gw14-recap']);
  check('A5 a cold open (no address change yet): the entry says so and the arrow stays the gameweek link', H.state && H.state.artBack === false && a.l.length === 0);
  check('A6 the module counts the app\'s address changes from when it loads (before main.js\'s own listener, which renders)', (ev.hashchange || []).length === 1 && /import article from '\.\/pages\/article\.js';/.test(MAIN) && MAIN.indexOf("import article from './pages/article.js'") < MAIN.indexOf("addEventListener('hashchange', () => render());"));
  ev.hashchange[0](); H.state = null; a = anchor();
  P.mount({ querySelector: s => (s === '.arp .k-back' ? a : null) }, 'recap', ['emt-gw14-recap']);
  let prevented = 0;
  a.l.forEach(([t, f]) => t === 'click' && f({ preventDefault: () => { prevented++; } }));
  check('A7 opened from a page of the app: the entry says so, and the arrow is the browser\'s Back (no navigation of its own)', H.state.artBack === true && a.l.length === 1 && a.l[0][0] === 'click' && prevented === 1 && H.backs === 1);
  H.state = { artBack: false }; a = anchor(); const w = H.writes.length;
  P.mount({ querySelector: s => (s === '.arp .k-back' ? a : null) }, 'recap', ['emt-gw14-recap']);
  check('A8 back on a cold-opened entry later (the app has moved since), it is still a cold open: the gameweek link', a.l.length === 0 && H.writes.length === w);
  /* a data refresh redraws the article while a sheet is open over it: the sheet's own entry is on top */
  H.state = { sheet: 1 }; a = anchor(); const w2 = H.writes.length;
  P.mount({ querySelector: s => (s === '.arp .k-back' ? a : null) }, 'recap', ['emt-gw14-recap']);
  check('A9 redrawn under a sheet, it keeps the article\'s own answer (here a cold open: the link) and writes nothing on the sheet\'s entry', a.l.length === 0 && H.writes.length === w2 && JSON.stringify(H.state) === '{"sheet":1}');
  H.state = null; a = anchor(); P.mount({ querySelector: s => (s === '.arp .k-back' ? a : null) }, 'recap', ['emt-gw14-recap']);
  H.state = { sheet: 1 }; a = anchor(); P.mount({ querySelector: s => (s === '.arp .k-back' ? a : null) }, 'recap', ['emt-gw14-recap']);
  check('A10 and an article opened from a page of the app, redrawn under a sheet, keeps its Back', a.l.length === 1 && JSON.stringify(H.state) === '{"sheet":1}');
}

/* ---------- H the head strip is a handle ---------- */
console.log('--- H a drag from the head strip moves the sheet however far it has scrolled (main.js, 60-sheets.css)');
{
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(lift(MAIN, 'SWIPE') + lift(MAIN, 'onSheetHead') + 'this.onSheetHead = onSheetHead; this.SWIPE = SWIPE;', ctx);
  const sh = { getBoundingClientRect: () => ({ top: 28 }) }, plain = { closest: () => null }, inHead = { closest: s => (/\.sheet-hd/.test(s) ? {} : null) };
  check('H1 the strip is 44 px: a touch within it is on the head, below it is not (whatever the target)', ctx.SWIPE.head === 44 && ctx.onSheetHead(sh, 28 + 44, plain) && ctx.onSheetHead(sh, 30, plain) && !ctx.onSheetHead(sh, 28 + 45, plain));
  check('H2 a touch whose target is the strip (or the search sheet\'s bar, its head) is on the head', ctx.onSheetHead(sh, 400, inHead) && ctx.onSheetHead(sh, 400, { closest: s => (/\.sr-bar/.test(s) ? {} : null) }));
  check('H3 touchstart: a scrolled sheet ignores a drag unless it starts on the head', /head = onSheetHead\(sh, e\.touches\[0\]\.clientY, e\.target\);\n    if \(sh\.scrollTop > 0 && !head\) \{ y0 = null; return; \}/.test(MAIN));
  check('H4 touchmove: the drag from the head is not dropped for the scroll; upward and sideways still are', /if \(dy < -2 \|\| \(sh\.scrollTop > 0 && !head\) \|\| Math\.abs\(e\.touches\[0\]\.clientX - x0\) > Math\.max\(6, dy\)\)/.test(MAIN));
  check('H5 once the sheet has scrolled the strip takes the touch and pans nothing; over the sheet\'s own top it stays clear (the hero under it keeps its taps)', /\.sheet\.sc:not\(\.sk-search\) \.sheet-hd\{pointer-events:auto;touch-action:none\}/.test(SCSS) && /\.sheet-hd\{position:sticky;top:0;z-index:25;height:44px;margin-bottom:-27px;pointer-events:none;/.test(rd('src/css/02-components.css')));
  check('H6 the search sheet\'s bar pans nothing (a tap still focuses its field)', /\.sheet\.sk-search \.sr-bar\{touch-action:none\}/.test(SCSS));
}

/* ---------- B the lit tab ---------- */
console.log('--- B the bottom bar\'s lit tab (main.js)');
{
  check('B1 on a page scrolled down it scrolls to the top in place: no navigation, no history entry', /const nv = e\.target\.closest\('#app > \.nav a\.on'\);\n  if \(nv && !STACK\.length\) \{\n    if \(pageY\(\) > 0\) \{ e\.preventDefault\(\); toTop\(\); return; \}/.test(MAIN));
  check('B2 at the top, on the page it names, it does nothing (no second entry for the same page); from a page pushed under it, the link', /const r = parse\(nv\.getAttribute\('href'\)\);\n    if \(CUR && r\.page === CUR\.page && r\.sub === CUR\.sub && r\.args\.join\('\/'\) === CUR\.args\.join\('\/'\)\) \{ e\.preventDefault\(\); return; \}/.test(MAIN));
  const calls = [];
  const run = reduce => { const ctx = { window: { scrollTo: o => calls.push(o) }, matchMedia: () => ({ matches: reduce }), setPageY: y => calls.push(y) }; vm.createContext(ctx); vm.runInContext(lift(MAIN, 'toTop') + 'toTop();', ctx); };
  run(false); run(true);
  check('B3 toTop scrolls smoothly, and at once where the phone asks for less motion', JSON.stringify(calls) === '[{"top":0,"behavior":"smooth"},{"top":0,"behavior":"auto"}]', JSON.stringify(calls));
}

/* ---------- S the scout's Standing line ---------- */
console.log('--- S the Transfer scout\'s Standing line says whose figure is whose (pages/team/worth.js)');
{
  const C = { gap: null, list: [{ code: 1, name: 'Gyokeres', club: 'ARS', pos: 'FWD', gap: false, status: 'a', chance: null, rank: 166, seasonPpg: 2.2, ppg: 3.1, n: 5, pts4: 18, mins: 700, xgi: 0.5, m4: 4, seasonXgi: 0.4, next: [],
    out: { code: 2, name: 'Watkins', why: 'season', pts4: 6, ppg: 1.5, mins: 900, rank: 147, status: 'a', m4: 4, starts: 3, matches: 4, season: 40 } },
  { code: 3, name: 'Kroupi.Jr', club: 'BOU', pos: 'FWD', gap: false, status: 'a', chance: null, rank: 0, seasonPpg: 4.04, ppg: 4, n: 5, pts4: 20, mins: 600, xgi: 0.5, m4: 4, seasonXgi: 0.4, next: [],
    out: { code: 4, name: 'Wood', why: 'season', pts4: 3, ppg: 2.25, mins: 900, rank: null, status: 'a', m4: 4, starts: 4, matches: 4, season: 30 } }] };
  const W = load(WORTH, { console, Math, Object, String, Set, JSON }, { '../../ui.js': Object.assign({ player: () => null, face: () => '', club: c => c, say: (a, b) => b, icon: () => '', empty: () => '' }, require('./fixtures/num.js')), '../../kit.js': { box: o => o.body }, '../../data/claims.js': { claims: () => C, CLAIM: { recent: 4 }, startsWords: () => 'started 4 of the last 5' }, './bits.js': { esc: s => String(s), lastFive: () => '' }, '../../sheets/player-parity.js': { fdrChip: () => '' } });
  const html = W.worthBlock('X'), n = v => '<span class="n">' + v + '</span>';
  const stand = html.split('Standing</span>').slice(1).map(s => s.slice(0, s.indexOf('</div></div>')));
  check('S1 the rank names both players, the free agent first: "Draft rank: Gyokeres 166, Watkins 147"', stand[0] && stand[0].includes('Draft rank: Gyokeres ' + n(166) + ', Watkins ' + n(147)), stand[0]);
  check('S2 the season names both too: "This season: Gyokeres 2.2 a game, Watkins 1.5"', stand[0] && stand[0].includes('This season: Gyokeres ' + n('2.2') + ' a game, Watkins ' + n('1.5')), stand[0]);
  check('S3 a player FPL left unranked says so by his name', stand[1] && stand[1].includes('Draft rank: Kroupi.Jr unranked, Wood unranked') && stand[1].includes('This season: Kroupi.Jr ' + n('4.0') + ' a game, Wood ' + n('2.3')), stand[1]);
  check('S4 "to" is gone from the line: no figure without its owner', stand.every(s => !/Draft rank [^:]|a game this season to/.test(s)));
}

/* ---------- R Chromium ---------- */
(async () => {
  let pw = null; try { pw = require('playwright'); } catch (e) { }
  const DIR = process.env.MW_DEMO_DIR;
  if (!pw || !DIR || !fs.existsSync(path.join(DIR || '.', 'index.html'))) console.log('--- R skipped: ' + (!pw ? 'Playwright is not installed here' : 'MW_DEMO_DIR names no built demo') + ' (a browser pass, not in the gate)');
  else await browserChecks(pw, DIR);
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

async function browserChecks(pw, DIR) {
  console.log('--- R the real thing in Chromium (' + DIR + ')');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
  const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(DIR, p); if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/index.html#';
  let browser;
  try { browser = await pw.chromium.launch(); } catch (e) { console.log('--- R skipped: Chromium did not launch'); srv.close(); return; }
  const errs = [];
  const open = async (W, H, hash) => {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
    await ctx.addInitScript(() => { try { localStorage.setItem('emt-myteam', 'Isak Newton'); localStorage.setItem('emt-intro', '1'); } catch (e) { } });
    const page = await ctx.newPage(); page.on('pageerror', e => errs.push(e.message));
    await page.goto(base + hash); await page.waitForFunction(() => typeof D !== 'undefined' && D.ro && D.ro.length && document.querySelector('#app .nav'), null, { timeout: 20000 }); await page.waitForTimeout(400);
    return { ctx, page };
  };
  try {
    /* T: the manager sheet and the player sheet, scrolled deep then a tab tapped */
    let { ctx, page } = await open(390, 844, '/matchday/home');
    const T = await page.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
      for (const [kind, arg, tabs] of [['manager', Object.keys(TEAMS).find(t => t !== 'Isak Newton'), ['squad', 'results', 'alltime', 'overview']], ['player', D.ro.find(p => p.Team === 'Isak Newton').Code, ['matches', 'overview']]]) {
        const sh = MW.openSheet(kind, arg); await wait(500);
        const nav = sh.querySelector('.sk-tabs'), at = sh.querySelector('.sk-tabs-at'), rest = at ? Math.round(at.getBoundingClientRect().top - sh.getBoundingClientRect().top + sh.scrollTop - 44) : -1;
        const rows = [];
        for (const t of tabs) { sh.scrollTop = 900; await wait(60); const was = sh.scrollTop; nav.querySelector('[data-tab="' + t + '"]').click(); await wait(60); rows.push({ t, was, now: Math.round(sh.scrollTop), bar: Math.round(nav.getBoundingClientRect().top - sh.getBoundingClientRect().top) }); }
        sh.scrollTop = 30; await wait(40); nav.querySelector('[data-tab="' + tabs[0] + '"]').click(); await wait(40);
        out[kind] = { rest, rows, shallow: Math.round(sh.scrollTop) };
        history.back(); await wait(400);
      }
      return out;
    });
    check('R1 a manager sheet scrolled 900 deep: every tab opens with the bar at its pinned place and the sheet at its resting depth', T.manager.rows.every(r => r.was === 900 && r.now === Math.min(T.manager.rest, r.now) && r.now <= T.manager.rest && r.bar === 44) && T.manager.rows.some(r => r.now === T.manager.rest), JSON.stringify(T.manager));
    check('R2 the player sheet the same (Matches no longer opens on GW6 and the totals); a sheet at 30 stays at 30', T.player.rows.every(r => r.now <= T.player.rest && r.now < 900) && T.player.rows.some(r => r.now === T.player.rest) && T.manager.shallow === 30 && T.player.shallow === 30, JSON.stringify(T.player));

    /* H: a drag on the head of a scrolled sheet; a drag on its body */
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const drag = async (y0, dy, steps) => { await touch('touchStart', 140, y0); for (let i = 1; i <= steps; i++) { await touch('touchMove', 140, y0 + dy * i / steps); await page.waitForTimeout(16); } };
    const scrolled = () => page.evaluate(async () => { MW.openSheet('manager', Object.keys(TEAMS).find(t => t !== 'Isak Newton')); await new Promise(r => setTimeout(r, 500)); const sh = document.querySelector('.sheet.in'); sh.scrollTop = 600; await new Promise(r => setTimeout(r, 200)); return sh.getBoundingClientRect().top; });
    let top = await scrolled();
    await drag(top + 20, 60, 6);
    const h1 = await page.evaluate(() => { const sh = document.querySelector('.sheet.in'); return { st: sh.scrollTop, tf: sh.style.transform }; });
    await touch('touchEnd', 0, 0); await page.waitForTimeout(450);
    const h1b = await page.evaluate(() => { const sh = document.querySelector('.sheet.in'); return { open: !!sh, st: sh && sh.scrollTop, tf: sh && sh.style.transform }; });
    check('R3 a drag from the head of a sheet scrolled 600 moves the sheet with the finger and leaves its scroll; short of 90 px it springs back', h1.st === 600 && /translate3d\(0px, 60px, 0px\)/.test(h1.tf) && h1b.open && h1b.st === 600 && h1b.tf === '', JSON.stringify([h1, h1b]));
    await drag(top + 20, 160, 8); await touch('touchEnd', 0, 0); await page.waitForTimeout(500);
    check('R4 past 90 px it closes', await page.evaluate(() => !document.querySelector('.sheet.in')));
    top = await scrolled();
    await drag(top + 320, 120, 8); await touch('touchEnd', 0, 0); await page.waitForTimeout(500);
    const h3 = await page.evaluate(() => { const sh = document.querySelector('.sheet.in'); return { open: !!sh, st: sh && sh.scrollTop, tf: sh && sh.style.transform }; });
    check('R5 a drag on the body of a scrolled sheet scrolls it, as before (the sheet stays)', h3.open && h3.st < 600 && !h3.tf, JSON.stringify(h3));
    await page.evaluate(() => history.back()); await page.waitForTimeout(400);

    /* B: the lit tab */
    await page.evaluate(() => { location.hash = '#/league/table'; }); await page.waitForTimeout(700);
    await page.evaluate(() => scrollTo(0, 600)); await page.waitForTimeout(250);
    const b0 = await page.evaluate(() => [location.hash, history.length]);
    await page.tap('#app > .nav a.on'); await page.waitForTimeout(900);
    const b1 = await page.evaluate(() => [scrollY, location.hash, history.length]);
    await page.tap('#app > .nav a.on'); await page.waitForTimeout(500);
    const b2 = await page.evaluate(() => [scrollY, location.hash, history.length]);
    check('R6 the lit tab on a page scrolled 600 takes it to the top, same address, no new history entry; tapped again at the top, nothing', b1[0] === 0 && b1[1] === b0[0] && b1[2] === b0[1] && b2[1] === b0[0] && b2[2] === b0[1], JSON.stringify([b0, b1, b2]));

    /* A: the article, opened from League then the arrow; and a cold open */
    await page.evaluate(() => scrollTo(0, 400)); await page.waitForTimeout(250);
    const from = await page.evaluate(() => location.hash);
    await page.evaluate(() => { location.hash = '#/article/recap/emt-gw14-recap'; }); await page.waitForTimeout(600);
    await page.tap('.arp .k-back'); await page.waitForTimeout(700);
    const a1 = await page.evaluate(() => [location.hash, scrollY]);
    check('R7 the article opened from League: its arrow goes back to League where it was', a1[0] === from && a1[1] === 400, JSON.stringify([from, a1]));
    await ctx.close();
    ({ ctx, page } = await open(390, 844, '/article/recap/emt-gw14-recap'));
    await page.tap('.arp .k-back'); await page.waitForTimeout(700);
    check('R8 the article opened cold: its arrow goes to its gameweek', await page.evaluate(() => location.hash) === '#/matchday/gameweek/14');
    await ctx.close();

    /* N: every manager's pitch at 360, 390 and 402, then with a wider face than the stylesheet expects */
    for (const [W, H] of [[360, 780], [390, 844], [402, 874]]) {
      ({ ctx, page } = await open(W, H, '/matchday/home'));
      const r = await page.evaluate(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms)), cut = [], wide = [], sizes = [];
        for (const t of Object.keys(TEAMS)) {
          const sh = MW.openSheet('manager', t); await wait(250);
          const names = [...sh.querySelectorAll('.ms-pitch .fc .nm')];
          names.forEach(n => { sizes.push(parseFloat(getComputedStyle(n).fontSize)); if (n.scrollWidth > n.clientWidth) cut.push(n.textContent + ' ' + n.scrollWidth + '/' + n.clientWidth); });
          /* a phone whose letters run wider (a minimum size, another face): the fit still leaves every name whole */
          const st = document.createElement('style'); st.textContent = '.ms-pitch .fc .nm{letter-spacing:.08em}'; document.head.append(st);
          window.dispatchEvent(new Event('resize')); await wait(260);
          names.forEach(n => { if (n.scrollWidth > n.clientWidth) wide.push(n.textContent); });
          st.remove(); history.back(); await wait(300);
        }
        sizes.sort((a, b) => a - b);
        return { cut, wide, n: sizes.length, min: sizes[0], med: sizes[sizes.length >> 1] };
      });
      check('R9 ' + W + ' px: every name on every manager\'s pitch whole (' + r.n + ' names, ' + r.min.toFixed(1) + ' to ' + r.med.toFixed(1) + ' px), and still whole with wider letters', r.n >= 88 && !r.cut.length && !r.wide.length && r.min >= 6.5, JSON.stringify(r));
      await ctx.close();
    }

    /* S: the scout's Standing line on My team > Squad, Read more open */
    ({ ctx, page } = await open(402, 874, '/team/squad'));
    const s = await page.evaluate(() => [...document.querySelectorAll('.tm-cxr')].filter(r => /Standing/.test(r.textContent)).map(r => r.querySelector('.tm-cxv').textContent));
    check('R10 every Standing line on the scout names its two players by the figures', s.length > 0 && s.every(t => /^Draft rank: .+ (\d+|unranked), .+ (\d+|unranked)This season: .+ \d+\.\d a game, .+ \d+\.\d$/.test(t)), JSON.stringify(s));
    await ctx.close();
    check('R11 no script error on any page', !errs.length, errs.join(' | '));
  } finally { await browser.close(); srv.close(); }
}
