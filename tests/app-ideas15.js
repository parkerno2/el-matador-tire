// Wave 15, the two ideas from the hands-on review of 8 Dec 2026 ("Ideas, not bugs"), 10 Dec 2026:
//   F  the bench call's finder (fplgg/tools/matchweek/src/data/bench.js), a pure function, on built cases: a benched
//      keeper (the review's own: Raya 4.1 on the bench, Petrovic 3.2 in goal), two candidates at one position, a doubt,
//      equal projections, a bench player with no fixture, no projection on a card, the half point it asks (to the
//      tenth, never a float's rounding), one to one, biggest gap first, at most two, never across positions;
//   L  My team > Lineup's To do on the whole engine (core.gen.js under the demo's LEAGUE header) with the real modules in
//      a vm on the demo's tabs: before the deadline every manager's rows are the finder's answer, worked out again here
//      by a second method (every pair tried, the biggest gap taken, both players struck out, again), and each row's two
//      figures are the two on the cards the same page draws (the Plate's bubble on the pitch and the bench, the list's
//      number); the row links out to FPL Draft's own lineup page and the box's foot says so; after the deadline (locked,
//      live, provisional, final) the rows are gone. No value of one day's snapshot is pinned: where the snapshot has no
//      such pair, the cases are made by handing the engine's own projection reader two figures (the cards and the row
//      both read it), a doubt by flagging the man, a blank by taking his club's fixture away;
//   P  the same page under the product flag (__MW_PRODUCT__): the row, the link and the product's words;
//   S  Stats' tabs in the address: the page's sub-pages are the catalogue's four groups, each draws its own tab lit and
//      its own panel; main.js's router (parse and the block of render() that settles an address, both run here) opens
//      #/stats/<group>, opens plain #/stats on the remembered tab or the first and settles it on that tab's address in
//      place, lands every old address on a group, and leaves League's plain address alone; a tab's tap sets the address
//      once; the page stores nothing itself;
//   R  where Playwright is installed and MW_DEMO_DIR names a built demo (fplgg/tools/demo/build-demo.js --out DIR): the
//      same in Chromium at phone size: Back and Forward walk the tabs, a stat sheet closes back to its tab, and a bench
//      call's figures are the ones on the cards. Not in the CI gate.
// Plain Node.   node tests/app-ideas15.js
//   MW_DEMO_DIR=/path/to/demo NODE_PATH=$(npm root -g) node tests/app-ideas15.js
const fs = require('fs'), vm = require('vm'), path = require('path'), http = require('http');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + String(info).slice(0, 600) : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const S = require('./fixtures/matchday-states.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const CORE = names.substituteCode(rd('core.gen.js'), MAP);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + CORE;   /* El Matador's words (the rights-clean switch off) */
const ENGINE_CLEAN = L.header(names.anonymiseLeague(CFG, MAP)) + CORE;                /* the demo's and the product's */
const DATA = path.join(ROOT, 'site/public/demo/data');
const TABS = S.read(DATA);
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DASH = /[\u2013\u2014]/;
const un = s => String(s).replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#160;/g, ' ');
const text = h => un(String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (aria-label|title|onerror)="[^"]*"/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const DRAFT_TEAM = 'https://draft.premierleague.com/team/my';
const BENCH_SRC = rd('src/data/bench.js'), LINEUP = rd('src/pages/team/lineup.js'), BITS = rd('src/pages/team/bits.js'), PAGE = rd('src/pages/stats.js'), MAIN = rd('src/main.js'), TCSS = rd('src/css/30-team.css');

/* an ES module as a function body: imports become lookups by resolved path, exports a returned object */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}

/* ---------- F: the finder on built cases ---------- */
console.log('--- F the finder (src/data/bench.js)');
const B = vm.runInNewContext(modFn(BENCH_SRC), { Math, String, isFinite })(() => ({}));
let CODE = 100;
const P = (name, pos, proj, o = {}) => Object.assign({ Code: String(o.code || ++CODE), Player: name, Pos: pos, proj, Status: 'a' }, o);
const find = (xi, bench) => B.benchSwaps({ xi, bench, proj: p => p.proj, flagged: p => p.Status !== 'a', blank: p => !!p.blank });
const say = list => list.map(s => s.inn.Player + ' ' + f1(s.a) + ' for ' + s.out.Player + ' ' + f1(s.b) + ' ' + s.pos + ' ' + f1(s.gap)).join('; ');
/* an eleven with nothing to say: every starter projects 5.0 */
const XI = () => [P('Keeper', 'GKP', 5), ...['A', 'B', 'C', 'D'].map(n => P('Def ' + n, 'DEF', 5)), ...['A', 'B', 'C', 'D'].map(n => P('Mid ' + n, 'MID', 5)), ...['A', 'B'].map(n => P('Fwd ' + n, 'FWD', 5))];
const withXI = (...ps) => { const xi = XI(); ps.forEach(p => { const i = xi.findIndex(x => x.Pos === p.Pos && x.proj === 5); xi[i] = p; }); return xi; };
check('F0 the half point and the two rows are the module\'s constants; it reads no engine global, no page and no storage', B.BENCH.min === 0.5 && B.BENCH.limit === 2 && !/\b(D\.|epOf|hpPlayer|autoSubs|benchOf|xiOf|document|localStorage|window)\b/.test(BENCH_SRC.replace(/\/\*[\s\S]*?\*\//g, '')) && !/^import /m.test(BENCH_SRC));
{
  const r = find(withXI(P('Petrovic', 'GKP', 3.2)), [P('Raya', 'GKP', 4.1), P('Def E', 'DEF', 3), P('Mid E', 'MID', 3), P('Fwd C', 'FWD', 3)]);
  check('F1 a benched keeper: Raya 4.1 on the bench, Petrovic 3.2 in goal is one row, the two figures as given and the gap 0.9', say(r) === 'Raya 4.1 for Petrovic 3.2 GKP 0.9' && r[0].a === 4.1 && r[0].b === 3.2 && r[0].gap === 0.9, say(r));
}
{
  /* two bench defenders, both ahead of the weakest starter: the better takes the weakest, the other the next weakest */
  const xi = withXI(P('Low', 'DEF', 2.0), P('Mid-low', 'DEF', 3.0)), a = P('Best', 'DEF', 4.4), b = P('Next', 'DEF', 3.8);
  const r = find(xi, [P('GK2', 'GKP', 1), a, b, P('Fwd C', 'FWD', 1)]);
  check('F2 two candidates at one position: the best bench player takes the weakest starter, the next best the next weakest; nobody is named twice', say(r) === 'Best 4.4 for Low 2.0 DEF 2.4; Next 3.8 for Mid-low 3.0 DEF 0.8', say(r));
  const r2 = find(withXI(P('Low', 'DEF', 2.0)), [a, b]);
  check('F3 ... and when the second has only the same starter to beat (the next weakest is out of his reach), one row, not two rows for one starter', say(r2) === 'Best 4.4 for Low 2.0 DEF 2.4', say(r2));
  const r3 = find(withXI(P('Low', 'DEF', 2.0), P('Mid-low', 'DEF', 3.0)), [P('Twin one', 'DEF', 4.0, { code: 902 }), P('Twin two', 'DEF', 4.0, { code: 901 })]);
  check('F4 a tie is settled the same way every time (the lower code first)', say(r3) === 'Twin two 4.0 for Low 2.0 DEF 2.0; Twin one 4.0 for Mid-low 3.0 DEF 1.0', say(r3));
}
{
  const xi = withXI(P('Starter', 'MID', 2.0));
  const d75 = find(xi, [P('Doubt', 'MID', 4.5, { Status: 'd', News: 'Knock - 75% chance of playing' })]);
  const out = ['i', 's', 'u', 'n'].map(st => find(xi, [P('Out', 'MID', 4.5, { Status: st })]).length);
  check('F5 a doubt on the bench is never the suggestion, whatever his chance; nor a player who is injured, suspended, unavailable or not eligible', d75.length === 0 && out.join() === '0,0,0,0', say(d75) + ' | ' + out.join());
  const r = find(withXI(P('Shaky', 'MID', 2.0, { Status: 'd', News: 'Knock - 50% chance of playing' })), [P('Fit', 'MID', 3.1)]);
  check('F6 a doubt in the eleven can be the starter a fit bench player out-projects', say(r) === 'Fit 3.1 for Shaky 2.0 MID 1.1', say(r));
  const both = find(xi, [P('Doubt', 'MID', 4.5, { Status: 'd' }), P('Fit', 'MID', 3.0)]);
  check('F7 with a doubt and a fit man on the bench, the fit man is the row (the doubt takes no starter from him)', say(both) === 'Fit 3.0 for Starter 2.0 MID 1.0', say(both));
}
{
  const eq = find(withXI(P('Starter', 'FWD', 3.4)), [P('Level', 'FWD', 3.4)]);
  const under = find(withXI(P('Starter', 'FWD', 3.4)), [P('Behind', 'FWD', 3.0)]);
  check('F8 equal projections are no row; nor a bench player behind the starter', eq.length === 0 && under.length === 0);
  const g4 = find(withXI(P('Starter', 'FWD', 3.0)), [P('Near', 'FWD', 3.4)]), g5 = find(withXI(P('Starter', 'FWD', 3.2)), [P('Half', 'FWD', 3.7)]), g5b = find(withXI(P('Starter', 'FWD', 3.6)), [P('Half', 'FWD', 4.1)]);
  check('F9 the gap worth acting on is half a point on the figures as shown: 0.4 is no row, 0.5 is one, and 4.1 over 3.6 counts as 0.5 (tenths, not a float\'s 0.4999)', g4.length === 0 && say(g5) === 'Half 3.7 for Starter 3.2 FWD 0.5' && say(g5b) === 'Half 4.1 for Starter 3.6 FWD 0.5' && 4.1 - 3.6 < 0.5, say(g4) + ' | ' + say(g5) + ' | ' + say(g5b));
}
{
  const xi = withXI(P('Starter', 'DEF', 1.0));
  const blank = find(xi, [P('No game', 'DEF', 4.0, { blank: true })]), none = find(xi, [P('No figure', 'DEF', null)]), nan = find(xi, [P('Bad figure', 'DEF', NaN)]);
  check('F10 a bench player with no fixture is never the suggestion, nor one whose card shows no projection', blank.length === 0 && none.length === 0 && nan.length === 0);
  const r = find(withXI(P('No figure', 'DEF', null), P('Low', 'DEF', 2.0)), [P('Bench', 'DEF', 3.0)]);
  check('F11 a starter whose card shows no projection is never the comparison (there would be no second figure): the next starter is', say(r) === 'Bench 3.0 for Low 2.0 DEF 1.0', say(r));
  const zero = find(withXI(P('Blank starter', 'MID', 0)), [P('Bench', 'MID', 2.5)]);
  check('F12 a starter projected 0.0 (his club has no fixture and no cover came on) is a figure like any other', say(zero) === 'Bench 2.5 for Blank starter 0.0 MID 2.5', say(zero));
}
{
  const cross = find(withXI(P('Weak mid', 'MID', 0.5)), [P('Strong def', 'DEF', 9.0), P('Strong fwd', 'FWD', 9.0), P('Strong gk', 'GKP', 9.0)].map(p => Object.assign(p, { proj: p.Pos === 'DEF' || p.Pos === 'FWD' || p.Pos === 'GKP' ? 5.4 : p.proj })));
  check('F13 the same position only: a bench defender, forward or keeper never takes a midfielder\'s place, and 0.4 at their own position is no row (the formation never changes)', cross.length === 0, say(cross));
  const xi = withXI(P('GK low', 'GKP', 3.0), P('Def low', 'DEF', 2.0), P('Mid low', 'MID', 1.0), P('Fwd low', 'FWD', 2.5));
  const r = find(xi, [P('GK up', 'GKP', 3.6), P('Def up', 'DEF', 3.5), P('Mid up', 'MID', 3.2), P('Fwd up', 'FWD', 3.4)]);
  check('F14 biggest gap first and at most two rows (four positions with a gap: 2.2, 1.5, 0.9 and 0.6)', say(r) === 'Mid up 3.2 for Mid low 1.0 MID 2.2; Def up 3.5 for Def low 2.0 DEF 1.5', say(r));
  const tie = find(withXI(P('GK low', 'GKP', 3.0), P('Fwd low', 'FWD', 2.0)), [P('Fwd up', 'FWD', 3.0), P('GK up', 'GKP', 4.0)]);
  check('F15 level gaps: the higher bench projection first', say(tie) === 'GK up 4.0 for GK low 3.0 GKP 1.0; Fwd up 3.0 for Fwd low 2.0 FWD 1.0', say(tie));
  check('F16 nothing to read is no row and no error: no bench, no eleven, no readers', find(XI(), []).length === 0 && find([], [P('Bench', 'DEF', 9)]).length === 0 && B.benchSwaps().length === 0 && B.benchSwaps({ xi: XI(), bench: [P('Bench', 'DEF', 9)] }).length === 0);
  const frozen = find(xi, [P('Def up', 'DEF', 3.5)]);
  check('F17 a row is { pos, inn, out, a, b, gap } and the players are the page\'s own rows', frozen.length === 1 && Object.keys(frozen[0]).sort().join() === 'a,b,gap,inn,out,pos' && frozen[0].out === xi.find(p => p.Player === 'Def low'));
}

/* ---------- the harness: the engine and the real modules in a vm ---------- */
const STUB = {
  'feed/index.js': { jiveTodo: () => [], jiveCall: () => null, buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  'feed/render.js': { mediaHTML: () => '' }, 'feed/articles.js': { allArticles: () => [], isCommishTeam: () => false }, 'feed/voices.js': { pic: () => '', avatar: () => '', VOICES: {} },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'feed/gwarticles.js': { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
  'data/tabs.js': { DEMO: false, PREVIEW: false, SEEN: {} }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
};
async function boot(state, me, opt = {}) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = {};
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {}, insertAdjacentHTML() { } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() { } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, navigator: {}, location: { search: '', hash: '' } };
  if (opt.product) ctx.__MW_PRODUCT__ = true;
  vm.createContext(ctx);
  vm.runInContext(opt.engine || ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file);
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(p => load(path.posix.normalize(path.posix.join(dir, p))));
    return mods[file];
  };
  const M = {};
  ['ui.js', 'kit.js', 'data/bench.js', 'pages/team/bits.js', 'pages/team/lineup.js', 'pages/team.js', 'pages/stats/board.js', 'pages/stats.js'].forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
  /* who you are: El Matador's key, or the product's own for this league with main.js's two readers over the engine's */
  store[M.ui.lsKey('emt-myteam')] = me;
  if (opt.product) { ctx.__ui = M.ui; vm.runInContext('authRead = () => null; myTeam = () => { const t = __ui.keptTeam(); return t && TEAMS[t] ? t : null; };', ctx); }
  return { M, ctx, store, D: vm.runInContext('D', ctx), g: x => vm.runInContext(x, ctx) };
}
/* a page's To do box, its rows and the figure a player's card shows on that page */
const todoOf = h => (h.match(/<section class="k-box tm-todo-s">[\s\S]*?<\/section>/) || [''])[0];
const swapRows = box => [...box.matchAll(/<a target="_blank" rel="noopener" class="k-row k-lane tm-tdr tm-tdb" href="([^"]*)" aria-label="([^"]*)">([\s\S]*?)<\/a>/g)].map(m => ({ href: m[1], label: un(m[2]), html: m[3], name: un((/<b class="t-lab">([^<]*)</.exec(m[3]) || [, ''])[1]), chip: (/<span class="chip">([^<]*)<\/span>/.exec(m[3]) || [, ''])[1], sub: text((/<span class="k-row-i">[\s\S]*?<span class="t-meta">([\s\S]*?)<\/span><\/span><span class="k-row-f">/.exec(m[3]) || [, ''])[1]), fig: text((/<span class="k-row-f">([\s\S]*)$/.exec(m[3]) || [, ''])[1]) }));
const roleRows = box => (box.match(/class="k-row k-lane tm-tdr" data-open="player:/g) || []).length;
const plateFig = (h, code) => { const c = h.split('<span class="plate').find(x => x.indexOf('data-open="player:' + code + '"') > -1 && x.indexOf('data-open="player:' + code + '"') < 80); const m = c && /<span class="pts proj[^"]*"><b>([^<]*)<\/b>/.exec(c); return m ? m[1] : null; };
const listFig = (h, code) => { const c = h.split('<div class="row tap tm-lr').find(x => x.indexOf('data-open="player:' + code + '"') > -1 && x.indexOf('data-open="player:' + code + '"') < 40); const m = c && /<span class="tm-lpts n proj" title="Projected points">([^<]*)<\/span>/.exec(c); return m ? m[1] : null; };
const SPOT = { GKP: 'in goal', DEF: 'in defence', MID: 'in midfield', FWD: 'up front' };
const POSI = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };
/* the second method: every bench and starter pair at one position tried, the biggest gap taken (the same tie rules),
   both players struck out, and again; the figures straight from the engine's reader, not from the page's helper */
function reference(A, team) {
  const g = A.g, D = A.D, as = g('autoSubs')(team, true), on = new Set(as.subs.map(s => String(s.inn.Code)));
  const fig = p => { if (!D.hasEP || g('fxStarted')(p.Club)) return null; const e = g('epOf')(p.Code); return e === null || e === undefined ? null : Math.round(e * 10) / 10; };
  const plays = p => (D.cf || []).some(x => +x.GW === D.gw && (x.Home === p.Club || x.Away === p.Club));
  const bench = g('benchOf')(team).filter(p => !on.has(String(p.Code)) && String(p.Status || 'a') === 'a' && plays(p) && fig(p) !== null);
  let pairs = [];
  bench.forEach(b => as.xi.forEach(x => { if (x.Pos !== b.Pos || fig(x) === null) return; const d = Math.round(fig(b) * 10) - Math.round(fig(x) * 10); if (d >= 5) pairs.push({ pos: b.Pos, inn: b, out: x, a: fig(b), b: fig(x), gap: d / 10 }); }));
  const all = pairs.length, out = [];
  const key = (x, y) => y.gap - x.gap || y.a - x.a || POSI[x.pos] - POSI[y.pos] || String(x.inn.Code).localeCompare(String(y.inn.Code)) || String(x.out.Code).localeCompare(String(y.out.Code));
  while (pairs.length && out.length < 2) { pairs.sort(key); const top = pairs[0]; out.push(top); pairs = pairs.filter(p => p.inn !== top.inn && p.out !== top.out); }
  return { list: out, all, as, bench };
}
const same = (a, b) => a.length === b.length && a.every((s, i) => String(s.inn.Code) === String(b[i].inn.Code) && String(s.out.Code) === String(b[i].out.Code) && s.a === b[i].a && s.b === b[i].b && s.gap === b[i].gap && s.pos === b[i].pos);

(async () => {
  /* ---------- L: the code ---------- */
  console.log('--- L Lineup\'s To do, the code');
  check('L1 the page hands the finder the eleven and the bench it draws and the reader of the cards\' own figure; before the deadline only', /import \{ benchSwaps \} from '\.\.\/\.\.\/data\/bench\.js';/.test(LINEUP) && /export function swapList\(team\) \{\n  if \(UI\.weekState\(\) !== 'pre'\) return \[\];\n  const as = asOf\(team, true\), on = new Set\(as\.subs\.map\(s => String\(s\.inn\.Code\)\)\);/.test(LINEUP) && /xi: as\.xi, bench: benchOf\(team\)\.filter\(p => !on\.has\(String\(p\.Code\)\)\), proj: shownProj,/.test(LINEUP) && /flagged: p => String\(p\.Status \|\| 'a'\) !== 'a', blank: p => !!gwFix\(p\)\.blank,/.test(LINEUP));
  check('L2 that reader is the card\'s number itself (UI.plateNum, the Plate\'s bubble and the list\'s number): no second projection is worked out', /export function shownProj\(p\) \{\n  const n = UI\.plateNum\(p\);\n  if \(!n \|\| n\.st !== 'proj'\) return null;\n  const v = val\(n\.txt\);\n  return isFinite\(v\) \? v : null;\n\}/.test(BITS) && !/epOf|hpPlayer|teamProj/.test(BENCH_SRC.replace(/\/\*[\s\S]*?\*\//g, '')) && !/epOf\(/.test(LINEUP.slice(LINEUP.indexOf('export function swapList'), LINEUP.indexOf('function todoStrip'))));
  check('L3 the row and the foot link out to FPL Draft\'s own lineup page in a new tab; Matchweek writes nothing', LINEUP.includes("export const DRAFT_TEAM = '" + DRAFT_TEAM + "';") && /cls: 'tm-tdr tm-tdb', href: DRAFT_TEAM,/.test(LINEUP) && /\.replace\('<a class="k-row', '<a target="_blank" rel="noopener" class="k-row'\)/.test(LINEUP) && /foot: swaps\.length \? '<a class="tm-ext t-lab" href="' \+ DRAFT_TEAM \+ '" target="_blank" rel="noopener">'/.test(LINEUP) && !/fetch\(|method: 'POST'|XMLHttpRequest/.test(LINEUP + BENCH_SRC));
  check('L4 the stylesheet adds one rule for the row (the chip after the name), tokens only', /\.tm-tdb \.k-row-i > b \.chip\{margin-left:8px;vertical-align:1px\}/.test(TCSS) && (TCSS.replace(/\/\*[\s\S]*?\*\//g, '').match(/\.tm-tdb[^{]*\{[^}]*\}/g) || []).length === 1);
  check('L5 no em or en dash and no emoji in the new module, the page, its helpers, the Stats page or this test', ![BENCH_SRC, LINEUP, BITS, PAGE, fs.readFileSync(__filename, 'utf8')].some(s => DASH.test(s) || /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s)));

  /* ---------- L: every manager, before the deadline, on the demo's own figures ---------- */
  const PRE = S.pre(TABS);
  const teams = Object.keys((await boot(PRE, '')).g('TEAMS'));
  console.log('--- L before the deadline, the demo as it is: ' + teams.length + ' managers');
  const bad = { list: [], rows: [], figs: [], count: [], foot: [], holes: [] };
  let seen = 0, craft = null;
  const cands = [];
  for (const t of teams) {
    const A = await boot(PRE, t), LU = A.M['pages/team/lineup'], page = A.M['pages/team'].default;
    if (A.M.ui.weekState() !== 'pre') { bad.list.push(t + ': the state is ' + A.M.ui.weekState()); continue; }
    const got = LU.swapList(t), R = reference(A, t);
    if (!same(got, R.list)) bad.list.push(t + ': ' + say(got) + ' v ' + say(R.list));
    if (got.some(s => s.inn.Pos !== s.out.Pos || String(s.inn.Status || 'a') !== 'a' || !R.as.xi.includes(s.out) || !R.bench.includes(s.inn) || s.gap < 0.5) || got.length > 2 || new Set(got.flatMap(s => [s.inn.Code, s.out.Code])).size !== got.length * 2) bad.list.push(t + ': a row breaks a rule: ' + say(got));
    LU.VIEW.lineup = 'pitch';
    const hp = page.render('lineup', []), box = todoOf(hp), rows = swapRows(box);
    LU.VIEW.lineup = 'list';
    const hl = page.render('lineup', []);
    LU.VIEW.lineup = 'pitch';
    seen += got.length;
    if (rows.length !== got.length) bad.rows.push(t + ': ' + rows.length + ' rows for ' + got.length);
    got.forEach((s, i) => {
      const r = rows[i]; if (!r) return;
      const want = { name: s.inn.Player, chip: 'BENCH', sub: s.out.Player + ' starts ' + SPOT[s.pos] + ', proj ' + f1(s.b), fig: 'proj ' + f1(s.a), href: DRAFT_TEAM, label: s.inn.Player + ' is on the bench, projected ' + f1(s.a) + '. ' + s.out.Player + ' starts ' + SPOT[s.pos] + ', projected ' + f1(s.b) + '. Opens FPL Draft' };
      Object.keys(want).forEach(k => { if (r[k] !== want[k]) bad.rows.push(t + ': ' + k + ' "' + r[k] + '" v "' + want[k] + '"'); });
      /* the two figures are the ones on the cards: the bench Plate and the pitch Plate, and the list's two rows */
      const cards = [plateFig(hp, s.inn.Code), plateFig(hp, s.out.Code), listFig(hl, s.inn.Code), listFig(hl, s.out.Code)];
      if (cards.join() !== [f1(s.a), f1(s.b), f1(s.a), f1(s.b)].join()) bad.figs.push(t + ': ' + s.inn.Player + ' and ' + s.out.Player + ' on the cards ' + cards.join() + ', on the row ' + f1(s.a) + ' and ' + f1(s.b));
    });
    const n = +((/<h2 class="t-sec">To do <span class="k-sec-n">(\d+)<\/span>/.exec(box) || [, 0])[1]);
    if (box ? n !== roleRows(box) + rows.length || n === 0 : got.length > 0 || LU.todoList(t).length > 0) bad.count.push(t + ': ' + n + ' for ' + roleRows(box) + ' and ' + rows.length);
    if (box && box.lastIndexOf('tm-tdb') > -1 && box.lastIndexOf('tm-tdb') < box.lastIndexOf('class="k-row k-lane tm-tdr" data-open')) bad.rows.push(t + ': a bench call above a starter\'s row');
    const foot = /<footer class="k-box-f t-meta"><a class="tm-ext t-lab" href="https:\/\/draft\.premierleague\.com\/team\/my" target="_blank" rel="noopener">Opens FPL Draft<svg/.test(box);
    if (foot !== (got.length > 0)) bad.foot.push(t + ': the foot ' + foot + ' with ' + got.length + ' rows');
    if (/\bNaN\b|\bundefined\b|\bnull\b/.test(text(box)) || DASH.test(text(box))) bad.holes.push(t);
    /* a team to build the cases on: a fit bench outfielder with a fixture and a projection on his card, not coming on */
    R.bench.filter(p => p.Pos !== 'GKP' && R.as.xi.filter(x => x.Pos === p.Pos && A.M['pages/team/bits'].shownProj(x) !== null).length >= 2).forEach(b => cands.push({ team: t, code: String(b.Code) }));
  }
  check('L6 every manager\'s rows are the finder\'s answer worked out a second way (every pair tried, the biggest gap first, each player once); every row keeps the rules', bad.list.length === 0, bad.list.join(' | '));
  check('L7 each row: the bench player and BENCH, the starter and where he starts, both projections, the link out and what a screen reader hears', bad.rows.length === 0, bad.rows.join(' | '));
  check('L8 the two figures on a row are the two on the cards the page draws: the bench Plate\'s and the pitch Plate\'s bubbles, and the list view\'s two numbers', bad.figs.length === 0, bad.figs.join(' | '));
  check('L9 To do counts its rows, starters first and the bench calls last; the box is there for a bench call alone', bad.count.length === 0, bad.count.join(' | '));
  check('L10 the foot ("Opens FPL Draft", to the lineup page) is there when a bench call is and only then; no NaN, undefined, null or dash', bad.foot.length === 0 && bad.holes.length === 0, bad.foot.concat(bad.holes).join(' | '));
  console.log('   (' + seen + ' bench ' + (seen === 1 ? 'call' : 'calls') + ' in this snapshot before the deadline)');

  /* ---------- L: the cases, made on the engine ---------- */
  /* the engine's own reader, with two figures handed to it: the cards and the row both read it */
  const mk = async (engine, opt) => {
    const A = await boot(PRE, craft.team, Object.assign({ engine }, opt || {})), LU = A.M['pages/team/lineup'], page = A.M['pages/team'].default;
    const R = reference(A, craft.team), b = R.bench.find(p => String(p.Code) === craft.code);
    /* the starter: the weakest at his position among those whose card shows a projection (a starter with none, a
       blank or a match already under way, is never quoted, L19), so the case does not hang on one day's squads */
    const x = R.as.xi.filter(p => p.Pos === b.Pos && A.M['pages/team/bits'].shownProj(p) !== null).sort((p, q) => A.g('epOf')(p.Code) - A.g('epOf')(q.Code))[0];
    A.ctx.__fix = {}; A.g('(() => { const ep0 = epOf; epOf = c => (String(c) in __fix ? __fix[String(c)] : ep0(c)); })()');
    const set = (p, v) => { A.ctx.__fix[String(p.Code)] = v; };
    return { A, LU, page, b, x, set, draw: () => { LU.VIEW.lineup = 'pitch'; return page.render('lineup', []); } };
  };
  /* the bench first, then the eleven: a bench man the app already expects on for a flagged starter (a likely auto-sub)
     is in both lists, and he plays, so he is levelled with the eleven (19 Dec 2026: with one such sub in the snapshot
     he was left at 1.0 and became the starter the row quoted) */
  const level = K => { K.A.g('benchOf')(craft.team).forEach(p => K.set(p, 1.0)); K.A.g('autoSubs')(craft.team, true).xi.forEach(p => K.set(p, 5.0)); };
  check('L11 the demo has a manager with a fit bench outfielder to build the cases on', cands.length > 0);
  if (cands.length) {
    /* before the deadline the eleven is the likely one, and where last week's eleven has left the squad the app fills
       it by projection, so the figures handed below can move a man between the bench and the eleven. The cases are
       built on the first candidate the figures leave as he is: the bench player still on the bench, the starter still
       in the eleven (a squad changed by this week's waivers is skipped, not failed) */
    for (const c of cands.slice(0, 16)) {
      craft = c;
      const K = await mk(ENGINE);
      if (K.b && K.x) { level(K); K.set(K.b, 4.1); K.set(K.x, 3.2); if (K.A.g('benchOf')(c.team).includes(K.b) && K.A.g('autoSubs')(c.team, true).xi.includes(K.x)) break; }
      craft = null;
    }
    console.log('--- L the cases, made on ' + (craft ? craft.team : 'no team'));
    check('L11b one of them keeps his place under the handed figures (the bench player on the bench, the starter in the eleven)', !!craft, cands.length + ' candidates');
  }
  if (craft) {
    {
      const K = await mk(ENGINE);
      /* the eleven at 5.0 and the bench at 1.0, then the bench man 4.1 and one starter 3.2: the review's own figures */
      level(K);
      K.set(K.b, 4.1); K.set(K.x, 3.2);
      const got = K.LU.swapList(craft.team), h = K.draw(), rows = swapRows(todoOf(h));
      check('L12 a bench player handed 4.1 and a starter at his position handed 3.2: one row with those two figures, and the same two on their cards', got.length === 1 && got[0].inn === K.b && got[0].out === K.x && got[0].a === 4.1 && got[0].b === 3.2 && got[0].gap === 0.9 && rows.length === 1 && rows[0].fig === 'proj 4.1' && rows[0].sub === K.x.Player + ' starts ' + SPOT[K.b.Pos] + ', proj 3.2' && plateFig(h, K.b.Code) === '4.1' && plateFig(h, K.x.Code) === '3.2' && same(got, reference(K.A, craft.team).list), say(got) + ' | ' + JSON.stringify(rows[0] || null));
      check('L13 the word and its figure never part at a line\'s end (a no-break space in the row)', /, proj&#160;<b class="n">3\.2<\/b>/.test(todoOf(h)));
      K.set(K.x, 3.7);
      check('L14 at 3.7 the starter is within half a point (0.4): no row', K.LU.swapList(craft.team).length === 0 && swapRows(todoOf(K.draw())).length === 0);
      K.set(K.x, 3.6);
      check('L15 at 3.6 the gap is the half point: the row is back', say(K.LU.swapList(craft.team)) === K.b.Player + ' 4.1 for ' + K.x.Player + ' 3.6 ' + K.b.Pos + ' 0.5', say(K.LU.swapList(craft.team)));
      K.set(K.x, 3.2);
      /* FPL flags him: a doubt at 75% is not the engine's "out" (no sub is made for him), and still never the suggestion */
      const keep = [K.b.Status, K.b.News];
      K.b.Status = 'd'; K.b.News = 'Knock - 75% chance of playing';
      check('L16 flagged a doubt at 75%, he is never the suggestion', !K.LU.swapList(craft.team).some(s => s.inn === K.b) && !swapRows(todoOf(K.draw())).some(r => r.name === K.b.Player));
      K.b.Status = keep[0]; K.b.News = keep[1];
      check('L17 ... and fit again, he is', K.LU.swapList(craft.team).some(s => s.inn === K.b));
      /* his club's fixture this gameweek taken away: a blank */
      const D = K.A.D, cf = D.cf;
      D.cf = cf.filter(f => !(+f.GW === D.gw && (f.Home === K.b.Club || f.Away === K.b.Club)));
      check('L18 with no fixture for his club this gameweek, he is never the suggestion', D.cf.length < cf.length && !K.LU.swapList(craft.team).some(s => s.inn === K.b));
      D.cf = cf;
      /* a card that shows no projection: the row quotes none */
      K.set(K.x, null);
      const gone = K.LU.swapList(craft.team);
      check('L19 a starter whose card shows a dash is never quoted (the next starter, at 5.0, is no row)', gone.length === 0 && plateFig(K.draw(), K.x.Code) === '-' && !swapRows(todoOf(K.draw())).length, say(gone));
    }
    /* after the deadline: locked, live, provisional, final */
    for (const st of ['locked', 'live', 'prov', 'final']) {
      const A = await boot(S[st](TABS), craft.team), LU = A.M['pages/team/lineup'], page = A.M['pages/team'].default, wk = A.M.ui.weekState();
      const any = teams.map(t => LU.swapList(t).length).reduce((a, b) => a + b, 0), h = page.render('lineup', []);
      check('L20 ' + st + ' (the week is ' + wk + '): no bench call for any manager, no row and no To do on the page', wk !== 'pre' && any === 0 && !/tm-tdb|tm-todo-s/.test(h), wk + ' ' + any);
    }
    /* ---------- P: the product ---------- */
    console.log('--- P the same page under the product flag');
    {
      const K = await mk(ENGINE_CLEAN, { product: true });
      level(K);
      K.set(K.b, 4.1); K.set(K.x, 3.2);
      const h = K.draw(), box = todoOf(h), rows = swapRows(box);
      check('P1 the product build draws the same row for the same figures, with the product\'s words for the link out and the same link', K.A.M.ui.PRODUCT === true && K.A.M.ui.you() === craft.team && rows.length === 1 && rows[0].name === K.b.Player && rows[0].fig === 'proj 4.1' && rows[0].sub === K.x.Player + ' starts ' + SPOT[K.b.Pos] + ', proj 3.2' && rows[0].href === DRAFT_TEAM && / Opens the Draft game$/.test(rows[0].label) && />Opens the Draft game<svg/.test(box) && !/FPL/.test(text(box)), JSON.stringify(rows[0] || null));
    }
  }
  {
    const PB = fs.readFileSync(path.join(MW, 'tools/product.js'), 'utf8');
    check('P2 the product is built from the same source (src/main.js with the flag), so the new module ships in it', /__MW_PRODUCT__/.test(PB) && /src\/main\.js|main\.js/.test(PB));
  }

  /* ---------- S: Stats' tabs in the address ---------- */
  console.log('--- S Stats\' tabs in the address');
  const A = await boot(PRE, teams[0]), SP = A.M['pages/stats'], page = SP.default, GROUPS = A.M['pages/stats/board'].GROUPS;
  const ids = GROUPS.map(g => g.id);
  check('S1 the page\'s sub-pages are the catalogue\'s four groups, in the tabs\' order: results, positions, scoring, decisions', ids.join() === 'results,positions,scoring,decisions' && page.subs.map(s => s.id).join() === ids.join() && page.subs.map(s => s.label).join() === GROUPS.map(g => g.label).join() && SP.href('scoring') === '#/stats/scoring');
  const lit = h => [...h.matchAll(/data-sx-tab="(\w+)" aria-controls="sx-g-\w+" aria-selected="true" class="on"/g)].map(m => m[1]).join();
  const shown = h => ids.filter(id => new RegExp('data-sx-grp="' + id + '" role="tabpanel" aria-labelledby="sx-t-' + id + '">').test(h)).join();
  const hidden = h => (h.match(/role="tabpanel"[^>]* hidden>/g) || []).length;
  const draws = ids.map(id => { const h = page.render(id, []); return lit(h) + '/' + shown(h) + '/' + hidden(h); });
  check('S2 each address draws its own tab lit and its own group, the other three hidden', draws.join() === ids.map(id => id + '/' + id + '/3').join(), draws.join());
  const none = page.render(), odd = page.render('nonsense');
  check('S3 with no group named (or one that is none) the page draws the first; it keeps no tab of its own between draws', lit(none) === 'results' && shown(none) === 'results' && lit(odd) === 'results' && lit(page.render('decisions')) === 'decisions' && lit(page.render()) === 'results');
  check('S4 the page stores nothing itself (the remembered tab is the router\'s, with every other page\'s) and has no manager picker', !/localStorage|sessionStorage|emt-/.test(PAGE.replace(/\/\*[\s\S]*?\*\//g, '')) && !Object.keys(A.store).some(k => /stat|ix|grp/i.test(k)));
  {
    A.ctx.location.hash = '#/stats/results';
    const a = SP.openGroup('scoring'), at = A.ctx.location.hash;
    let sets = 0; const loc = { get hash() { return '#/stats/scoring'; }, set hash(v) { sets++; } }; A.ctx.location = loc;
    const b = SP.openGroup('scoring'), c = SP.openGroup('nonsense');
    A.ctx.location = { search: '', hash: '' };
    check('S5 a tab\'s tap sets the group\'s address; the lit tab\'s own tap sets nothing (no second history entry); a group that is none is refused', a === true && at === '#/stats/scoring' && b === true && c === false && sets === 0, at + ' ' + sets);
    check('S6 the page wires the tabs to it: a tap on [data-sx-tab] opens that group\'s address', /sx\.addEventListener\('click', e => \{ const b = e\.target\.closest\('\[data-sx-tab\]'\); if \(b\) openGroup\(b\.getAttribute\('data-sx-tab'\)\); \}\);/.test(PAGE) && /if \(location\.hash !== href\(id\)\) location\.hash = href\(id\);/.test(PAGE));
  }
  /* the router, run: main.js parse and the block of render() that settles an address, with Stats' own sub-pages, alias
     and settle, League's sub-pages and alias from its source, and a history that records what is replaced */
  {
    const pick = (src, start, end) => { const a = src.indexOf(start); return src.slice(a, src.indexOf(end, a) + end.length); };
    const LG = rd('src/pages/league.js'), lgSubs = pick(LG, 'const SUBS = ', '];').replace('const SUBS', 'const LG_SUBS'), lgAlias = /alias: (\{[^}]*\})/.exec(LG)[1];
    const block = MAIN.slice(MAIN.indexOf("  { const canon = '#/' + r.page"), MAIN.indexOf('  LAST[r.page] = r.sub;'));
    const rc = { decodeURIComponent, encodeURIComponent, JSON, location: { hash: '' }, __stats: { subs: JSON.parse(JSON.stringify(page.subs)), alias: JSON.parse(JSON.stringify(page.alias || {})), settle: page.settle } };
    rc.history = { state: null, replaced: [], pushed: 0, replaceState(s, t, url) { this.replaced.push(url); rc.location.hash = url; }, pushState() { this.pushed++; } };
    vm.createContext(rc);
    vm.runInContext(lgSubs + '\nvar PAGES = { matchday: { subs: [{ id: "home" }, { id: "gameweek" }] }, team: { subs: [{ id: "overview" }, { id: "lineup" }] }, league: { subs: LG_SUBS, alias: ' + lgAlias + ' }, stats: __stats }, LAST = {};\n'
      + pick(MAIN, 'export const MOVED = ', ';\n').replace(/^export /, '') + pick(MAIN, 'export function parse(', '\n}\n').replace(/^export /, '')
      + '\nfunction settle(r, mod) {\n' + block + '\n}\n'
      + 'this.__visit = h => { location.hash = h; history.replaced.length = 0; const r = parse(); const mod = PAGES[r.page]; settle(r, mod); LAST[r.page] = r.sub; return r.page + "/" + r.sub + " at " + location.hash + (history.replaced.length ? " (replaced)" : ""); };\n'
      + 'this.__last = v => { if (v === undefined) return JSON.stringify(LAST); LAST = v; };', rc);
    const visit = rc.__visit;
    check('S0 the router\'s settling block is where this test reads it (main.js render)', block.length > 200 && /mod\.settle && raw\.length === 1 && location\.hash !== canon/.test(block) && page.settle === true);
    const direct = ids.map(id => visit('#/stats/' + id));
    check('S7 a link opens its tab: #/stats/<group> is that group, at that address, nothing replaced', direct.join() === ids.map(id => 'stats/' + id + ' at #/stats/' + id).join(), direct.join(' ; '));
    rc.__last({});
    const first = visit('#/stats');
    rc.__last({ stats: 'scoring' });
    const kept = visit('#/stats');
    rc.__last({ stats: 'points' });
    const keptOld = visit('#/stats');
    rc.__last({ stats: 'gone' });
    const keptBad = visit('#/stats');
    check('S8 plain #/stats opens the first tab when nothing is remembered and the remembered one when one is (an old or a bad remembered name included), and settles on that tab\'s address in place', first === 'stats/results at #/stats/results (replaced)' && kept === 'stats/scoring at #/stats/scoring (replaced)' && keptOld === 'stats/scoring at #/stats/scoring (replaced)' && keptBad === 'stats/results at #/stats/results (replaced)', [first, kept, keptOld, keptBad].join(' ; '));
    /* the walk a manager makes: the bottom bar, two tabs, then Back twice and Forward (the browser restores each entry's address) */
    rc.__last({});
    const walk = [visit('#/stats'), visit('#/stats/positions'), visit('#/stats/decisions'), visit('#/stats/positions'), visit('#/stats/results'), visit('#/stats/positions')];
    check('S9 Back and Forward walk the tabs: each entry\'s address names its own tab, so the tab on show is the entry\'s and never the last one remembered', walk.join(' ; ') === 'stats/results at #/stats/results (replaced) ; stats/positions at #/stats/positions ; stats/decisions at #/stats/decisions ; stats/positions at #/stats/positions ; stats/results at #/stats/results ; stats/positions at #/stats/positions' && rc.history.pushed === 0, walk.join(' ; '));
    const OLD = { overview: 'results', home: 'results', luck: 'results', results: 'results', points: 'scoring', finishing: 'scoring', lineups: 'decisions', moves: 'decisions' };
    rc.__last({ stats: 'positions' });
    const old = Object.keys(OLD).map(k => k + ' -> ' + visit('#/stats/' + k));
    check('S10 every old Stats address still lands, on the group that holds its numbers now, at that group\'s address (Overview, home and Luck on Results, Points and Finishing on Scoring, Lineups and Moves on Decisions)', old.join() === Object.keys(OLD).map(k => k + ' -> stats/' + OLD[k] + ' at #/stats/' + OLD[k] + (k === OLD[k] ? '' : ' (replaced)')).join(), old.join(' ; '));
    rc.__last({ stats: 'decisions' });
    const moved = visit('#/league/stats'), bad = visit('#/stats/nonsense'), deep = visit('#/stats/scoring/extra');
    check('S11 League > Stats\' old address lands on the remembered tab, a name that is no tab on the first, both at their tab\'s address', moved === 'stats/decisions at #/stats/decisions (replaced)' && bad === 'stats/results at #/stats/results (replaced)' && /^stats\/scoring at #\/stats\/scoring/.test(deep), [moved, bad, deep].join(' ; '));
    rc.__last({ league: 'derbies' });
    const lg = visit('#/league'), lg2 = visit('#/league/moves'), tm = visit('#/team');
    check('S12 only Stats asks for it: League\'s and My team\'s plain addresses stay as they are (remembered tab, nothing replaced), League\'s old Moves still lands on Transfers', lg === 'league/derbies at #/league' && lg2 === 'league/transfers at #/league/transfers (replaced)' && tm === 'team/overview at #/team', [lg, lg2, tm].join(' ; '));
    check('S13 the bottom bar\'s Stats is the plain address (the remembered tab), and the lit tab\'s own tap adds no entry: it parses to the tab on show', /\['stats', 'Stats', '#\/stats'\]/.test(rd('src/ui.js')) && (() => { rc.__last({ stats: 'scoring' }); return vm.runInContext('(() => { const r = parse("#/stats"); return r.page + "/" + r.sub; })()', rc) === 'stats/scoring'; })());
  }
  check('S14 a stat sheet keeps its own history entry over the tab\'s address (pushState with no address), so closing it leaves the tab it was opened from', /if \(!opt\.noHistory\) history\.pushState\(\{ sheet: STACK\.length \}, ''\);/.test(MAIN) && /export function closeSheet\(\) \{ if \(STACK\.length\) history\.back\(\); \}/.test(MAIN));

  /* ---------- R: Chromium on a built demo ---------- */
  let pw = null; try { pw = require('playwright'); } catch (e) { }
  const DIR = process.env.MW_DEMO_DIR;
  if (!pw || !DIR || !fs.existsSync(path.join(DIR || '.', 'index.html'))) console.log('--- R skipped: ' + (!pw ? 'Playwright is not installed here' : 'MW_DEMO_DIR names no built demo') + ' (a browser pass, not in the gate)');
  else await browserChecks(pw, DIR, teams);

  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

async function browserChecks(pw, dir, teams) {
  console.log('--- R Chromium on the built demo at ' + dir);
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
  const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  let browser;
  try { browser = await pw.chromium.launch(); } catch (e) { console.log('--- R skipped: Chromium did not launch (' + String(e.message).split('\n')[0].slice(0, 80) + ')'); srv.close(); return; }
  try {
    const open = async (team, w, h) => {
      const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await c.route(u => !u.href.startsWith(base), r => r.abort());   /* no other host in a test */
      await c.addInitScript(t => { try { if (!localStorage.getItem('emt-intro')) { localStorage.setItem('emt-myteam', t); localStorage.setItem('emt-intro', '1'); } } catch (e) { } }, team);
      const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
      return p;
    };
    const st = p => p.evaluate(() => ({ hash: location.hash, lit: [...document.querySelectorAll('.sx-tabs .on')].map(b => b.getAttribute('data-sx-tab')).join(), shown: [...document.querySelectorAll('[data-sx-grp]')].filter(x => !x.hidden).map(x => x.getAttribute('data-sx-grp')).join(), sheet: !!document.querySelector('.sheet'), page: document.body.dataset.page }));
    const is = (s, g) => s.hash === '#/stats/' + g && s.lit === g && s.shown === g && s.page === 'stats';
    const p = await open(teams[0], 390, 844);
    await p.goto(base + 'index.html#/matchday/home'); await p.waitForSelector('#app .nav', { timeout: 20000 }); await p.waitForTimeout(600);
    const step = async f => { await f(); await p.waitForTimeout(450); return st(p); };
    const a = await step(() => p.tap('.nav a[href="#/stats"]'));
    const b = await step(() => p.tap('[data-sx-tab="scoring"]'));
    const len = await p.evaluate(() => history.length);
    const b2 = await step(() => p.tap('[data-sx-tab="scoring"]'));
    const len2 = await p.evaluate(() => history.length);
    const c = await step(() => p.tap('[data-sx-tab="decisions"]'));
    const d = await step(() => p.goBack()), e = await step(() => p.goBack()), f = await step(() => p.goForward());
    check('R1 the bottom bar opens Results at its own address; a tap opens a tab at its address; the lit tab\'s tap adds no entry', is(a, 'results') && is(b, 'scoring') && is(b2, 'scoring') && len2 === len && is(c, 'decisions'), JSON.stringify([a, b, b2, c]));
    check('R2 Back walks the tabs back (Decisions, Scoring, Results) and Forward walks them again', is(d, 'scoring') && is(e, 'results') && is(f, 'scoring'), JSON.stringify([d, e, f]));
    const s1 = await step(async () => { await p.tap('[data-open="stat:goals"]'); await p.waitForSelector('.sheet.in', { timeout: 8000 }); });
    const s2 = await step(() => p.tap('.sheet [data-sx-go="next"]'));
    const s3 = await step(async () => { await p.evaluate(() => window.MW.closeSheet()); await p.waitForTimeout(500); });
    const s4 = await step(() => p.goBack());
    check('R3 a stat sheet opened from Scoring, moved to its next stat and closed leaves Scoring on show at its address; Back then goes to the tab before', s1.sheet && is(s1, 'scoring') && s2.sheet && is(s2, 'scoring') && !s3.sheet && is(s3, 'scoring') && is(s4, 'results'), JSON.stringify([s1, s2, s3, s4]));
    await step(() => p.tap('[data-sx-tab="positions"]'));
    const away = await step(() => p.tap('.nav a[href="#/league"]'));
    const again = await step(() => p.tap('.nav a[href="#/stats"]'));
    await p.reload(); await p.waitForSelector('#app .nav', { timeout: 20000 }); await p.waitForTimeout(600);
    const re = await st(p);
    check('R4 back from another page, the bottom bar opens the tab last on show (Positions); a reload keeps it', away.page === 'league' && is(again, 'positions') && is(re, 'positions'), JSON.stringify([away, again, re]));
    const olds = [];
    for (const [h, g] of [['#/stats/points', 'scoring'], ['#/stats/moves', 'decisions'], ['#/stats/home', 'results'], ['#/league/stats', 'results'], ['#/stats/nonsense', 'results']]) { const s = await step(() => p.evaluate(x => { location.hash = x; }, h)); if (!is(s, g)) olds.push(h + ' -> ' + JSON.stringify(s)); }
    check('R5 old addresses land on their group, at its address', olds.length === 0, olds.join(' ; '));
    const cold = await open(teams[0], 390, 844);
    await cold.goto(base + 'index.html#/stats/decisions'); await cold.waitForSelector('#app .nav', { timeout: 20000 }); await cold.waitForTimeout(600);
    check('R6 a link opened cold lands on its tab', is(await st(cold), 'decisions'), JSON.stringify(await st(cold)));
    check('R7 no script error on the walk', p.errs.length === 0 && cold.errs.length === 0, p.errs.concat(cold.errs).join(' | '));
    await p.context().close(); await cold.context().close();
    /* Lineup: every manager, both widths; a bench call's figures against the cards in the page */
    let calls = 0; const off = [];
    for (const [w, h] of [[390, 844], [360, 780]]) {
      for (const t of teams) {
        const q = await open(t, w, h);
        await q.goto(base + 'index.html#/team/lineup'); await q.waitForSelector('#app .nav', { timeout: 20000 }); await q.waitForTimeout(500);
        const r = await q.evaluate(() => {
          const pre = window.MW.UI.weekState() === 'pre';
          const fig = (root, name) => { const c = [...root.querySelectorAll('.plate.mini')].find(x => (x.querySelector('.nm') || {}).textContent === name); const b = c && c.querySelector('.pts.proj b'); return b ? b.textContent : null; };
          const rows = [...document.querySelectorAll('.tm-tdb')].map(a => {
            const name = a.querySelector('.k-row-i > b').childNodes[0].textContent, sub = a.querySelector('.k-row-i > .t-meta').textContent.replace(/\u00a0/g, ' ');
            const m = /^(.*) starts (?:in goal|in defence|in midfield|up front), proj (\d+\.\d)$/.exec(sub) || [];
            const f = a.querySelector('.k-row-f').getBoundingClientRect(), first = document.querySelector('.tm-todo-s .k-row .k-row-f'), f0 = first ? first.getBoundingClientRect() : f;
            return { name, a: a.querySelector('.k-row-f b').textContent, out: m[1], b: m[2], bench: fig(document.querySelector('.tm-bench'), name), pitch: fig(document.querySelector('.tm-pitch'), m[1]), href: a.getAttribute('href'), target: a.target, rel: a.rel, cut: a.scrollWidth > a.clientWidth + 0.5, right: Math.abs(f.right - f0.right) < 0.6, lines: Math.round(a.querySelector('.k-row-i > .t-meta').getBoundingClientRect().height / 17.55) };
          });
          return { pre, rows, wide: document.documentElement.scrollWidth > innerWidth + 0.5, foot: (document.querySelector('.tm-todo-s .k-box-f a') || {}).href || '' };
        });
        r.rows.forEach(x => { calls++; if (x.a !== x.bench || x.b !== x.pitch || x.href !== DRAFT_TEAM || x.target !== '_blank' || !/noopener/.test(x.rel) || x.cut || !x.right) off.push(w + ' ' + t + ': ' + JSON.stringify(x)); });
        if (r.wide || (r.rows.length > 0) !== (r.foot === DRAFT_TEAM) || (!r.pre && r.rows.length) || q.errs.length) off.push(w + ' ' + t + ': wide ' + r.wide + ', foot ' + r.foot + ', errors ' + q.errs.join('|'));
        await q.context().close();
      }
    }
    check('R8 Lineup for every manager at 390 and 360: each bench call\'s two figures are the bench card\'s and the pitch card\'s, it links out in a new tab, its figure sits in the To do column, nothing is cut and the page is no wider than the phone (' + calls + ' rows read)', off.length === 0, off.join(' ; '));
  } finally { await browser.close(); srv.close(); }
}
