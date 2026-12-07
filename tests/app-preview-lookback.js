// The preview's look back (7 Dec 2026, Parker: "The preview for the next week can talk through a few aspects of the
// week before"): the preview facts the app posts (src/feed/showfacts.js computeFacts, the Facts bot's too) carry
// lastWeek, the latest finished gameweek in a few aspects, every figure the app's own and worked again here from the
// demo's tabs. Plain Node, no network: the engine (core.gen.js under the demo's LEAGUE header) and the real feed modules
// in a vm on the demo's frozen tabs before GW14's deadline (tests/fixtures/matchday-states.js).
//   F  the facts: lastWeek is GW13, its results are the H2H tab's, the star man the best of either XI, the hauls, each
//      side's projection at the deadline (Predictions over the XI picked), the top and bottom score, who beat and who
//      missed his projection the most, a loser's bench, the table's moves; nothing NaN, null where nothing is known
//   E  the edges: no finished gameweek, no look back; the facts fit the post's size cap
//   node tests/app-preview-lookback.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(rd('core.gen.js'), MAP);
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const num = v => +v || 0;

function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ')
    .replace(/^export \{([^}]*)\};?/gm, (m, list) => { list.split(',').map(x => x.trim()).filter(Boolean).forEach(nm => out.push(nm)); return ''; });
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const STUB = { 'data/tabs.js': { DEMO: false, PREVIEW: false } };
async function boot(state) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TABS.managers.rows[0].Team };
  const doc = { createElement: () => ({}), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => ({}), addEventListener() { }, activeElement: null };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: doc, localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file);
    const req = p => load(path.posix.normalize(path.posix.join(dir, p)));
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req);
    return mods[file];
  };
  return { SF: load('feed/showfacts.js'), FA: load('feed/facts.js'), g: x => vm.runInContext(x, ctx) };
}

(async () => {
  const st = S.pre(TABS), A = await boot(st), { SF, g } = A;
  const D = g('D'), TEAMS = Object.keys(g('TEAMS')), FIRST = g('FIRSTOF');
  const F = SF.computeFacts(), W = F.lastWeek, gw = D.gw - 1;
  console.log('--- F the facts: preview of GW' + D.gw + ', looking back at GW' + gw);
  check('F1 the preview facts carry lastWeek: the gameweek before this one, every one of its fixtures', !!W && W.gw === gw && W.results.length === D.fx.filter(f => num(f.GW) === gw).length);
  const fx = D.fx.filter(f => num(f.GW) === gw);
  check('F2 each result is the H2H tab\'s: the teams, the score, the derby name', fx.every(f => W.results.some(r => r.home === f.Home && r.away === f.Away && r.hs === num(f['Home pts']) && r.as === num(f['Away pts']) && r.derby === (g('derbyName')(f.Home, f.Away) || null))));
  /* the star man and the hauls from the GW Log's XI (the eleven that counted: an auto-sub's player in, his starter out) */
  const xiOf = (t, score) => { const s0 = SF.sideAt(t, gw, score); return s0.xi.filter(p => p.sub !== 'out'); };
  const badStar = [];
  W.results.forEach(r => {
    const xi = xiOf(r.home, r.hs).map(p => Object.assign({ mgr: FIRST(r.home) }, p)).concat(xiOf(r.away, r.as).map(p => Object.assign({ mgr: FIRST(r.away) }, p)));
    const best = Math.max(...xi.map(p => p.pts));
    if (!r.star || r.star.pts !== best || !xi.some(p => p.name === r.star.name && p.mgr === r.star.mgr && p.pts === best)) badStar.push(r.home + ' v ' + r.away);
    const sumH = xiOf(r.home, r.hs).reduce((s0, p) => s0 + p.pts, 0), sumA = xiOf(r.away, r.as).reduce((s0, p) => s0 + p.pts, 0);
    if (sumH !== r.hs || sumA !== r.as) badStar.push(r.home + ' v ' + r.away + ' XI ' + sumH + '-' + sumA + ' v ' + r.hs + '-' + r.as);
    const hauls = xi.filter(p => p.pts >= 10).length;
    if (r.hauls.length !== hauls || r.hauls.some(h => h.pts < 10)) badStar.push(r.home + ' v ' + r.away + ' hauls');
  });
  check('F3 the star man of each result is the best of either eleven that counted, by his points; the hauls are the 10-pointers; each eleven adds up to its score', badStar.length === 0, badStar.join(' | '));
  /* each side's projection at that deadline: Predictions (D.predByGw) over the XI picked in the GW Log */
  const pred = D.predByGw[gw] || {}, projBy = t => { const xi = D.gl.filter(r => num(r.GW) === gw && r.Team === t && r.Started === 'XI'); let n = 0; const s0 = xi.reduce((a, r) => { const v = pred[String(r.Code)]; if (v != null && v !== '') n++; return a + (+v || 0); }, 0); return n ? Math.round(s0 * 10) / 10 : null; };
  const badP = W.results.filter(r => r.proj.home !== projBy(r.home) || r.proj.away !== projBy(r.away));
  check('F4 each side\'s projection is what Predictions gave the XI he picked for that week, one decimal (null without the week\'s block)', badP.length === 0 && W.results.some(r => r.proj.home !== null), badP.map(r => r.home + ' ' + r.proj.home + ' v ' + projBy(r.home)).join(' | '));
  const all = [].concat(...W.results.map(r => [{ t: r.home, p: r.hs, j: r.proj.home }, { t: r.away, p: r.as, j: r.proj.away }]));
  const hi = Math.max(...all.map(x => x.p)), lo = Math.min(...all.map(x => x.p));
  check('F5 the week\'s top and bottom score, with the manager', W.top.pts === hi && W.bottom.pts === lo && all.some(x => x.t === W.top.team && x.p === hi) && W.top.mgr === FIRST(W.top.team) && all.some(x => x.t === W.bottom.team && x.p === lo));
  const by = all.filter(x => x.j !== null).map(x => Object.assign(x, { by: Math.round((x.p - x.j) * 10) / 10 }));
  const most = Math.max(...by.map(x => x.by)), least = Math.min(...by.map(x => x.by));
  check('F6 who beat his projection by the most and who fell furthest short, by score less projection', (most > 0 ? W.beat && W.beat.by === most && by.some(x => x.t === W.beat.team && x.by === most) && W.beat.pts - W.beat.proj === W.beat.by || Math.abs(W.beat.pts - W.beat.proj - W.beat.by) < 0.051 : W.beat === null)
    && (least < 0 ? W.missed && W.missed.by === least && by.some(x => x.t === W.missed.team && x.by === least) : W.missed === null), JSON.stringify([W.beat, W.missed]));
  /* a loser's bench, from the GW Log: 10 or more, and only when the XI there adds up to the score */
  const benchWant = [];
  W.results.forEach(r => {
    if (r.hs === r.as) return;
    const lose = r.hs < r.as ? r.home : r.away, score = Math.min(r.hs, r.as), rows = D.gl.filter(x => num(x.GW) === gw && x.Team === lose);
    const xi = rows.filter(x => x.Started === 'XI').reduce((s0, x) => s0 + num(x['GW pts']), 0), bench = rows.filter(x => x.Started === 'BEN').reduce((s0, x) => s0 + num(x['GW pts']), 0);
    if (xi === score && bench >= 10) benchWant.push(lose + ' ' + bench);
  });
  check('F7 a side that lost with 10 or more points on its bench (the GW Log\'s XI adding up to the score), the total and its best player', W.bench.map(b => b.team + ' ' + b.bench).sort().join() === benchWant.sort().join() && W.bench.every(b => b.top && b.top.pts > 0 && b.mgr === FIRST(b.team)), W.bench.map(b => b.team + ' ' + b.bench).join() + ' v ' + benchWant.join());
  const a = g('posAfter')(gw - 1), b = g('posAfter')(gw), movedWant = TEAMS.filter(t => a[t] !== b[t]);
  check('F8 the table\'s moves over the week: every manager whose place changed, from and to, as posAfter has them', W.moved.length === movedWant.length && W.moved.every(m => a[m.team] === m.from && b[m.team] === m.to && m.mgr === FIRST(m.team)), JSON.stringify(W.moved));
  const txt = JSON.stringify(W);
  check('F9 nothing unworked: no NaN, no undefined, every figure a whole number or one decimal', !/NaN|undefined|Infinity/.test(txt) && (txt.match(/-?\d+\.\d+/g) || []).every(x => /^-?\d+\.\d$/.test(x)));
  console.log('--- E the edges');
  check('E1 no finished gameweek to look back on: lastWeek is null (GW0, or a week with a fixture still open)', SF.lastWeekFacts(0) === null && SF.lastWeekFacts(D.gw) === null);
  check('E2 the whole preview, look back included, fits the post\'s cap (60,000 characters)', JSON.stringify(F).length < 60000, JSON.stringify(F).length + ' characters');
  const SRC = rd('src/feed/showfacts.js');
  check('E3 the source: computeFacts adds lastWeek from lastWeekFacts(D.gw - 1), and the size guard drops it before giving up', /res\.lastWeek = lastWeekFacts\(D\.gw - 1\);/.test(SRC) && /if \(body\.length > CAP && facts\.lastWeek\) \{ delete facts\.lastWeek;/.test(SRC));
  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
