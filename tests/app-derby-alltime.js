// League > Derbies, the biggest win of all time (Parker, 6 Dec 2026: "Shouldn't the biggest wins in the Derbies be all
// time? Not just this year. Also Baha has the joint highest ever."). Each rivalry's biggest win now counts the earlier
// seasons in the HISTORY files (src/alltime.js pastMeetings, matched by manager code as the series is) as well as this
// season's finished meetings; an earlier season's win carries its season ("2025/26 GW8", this season's "GW8"); a shared
// biggest win says "Joint" and lists every win, the newest first, one line each. Since 8 Dec 2026 (Parker: "The season
// records thing is being repeated there, but it's so far down it's probably not going to show up. I think it should
// probably be at the top of derbies") the page opens with this season's records (the highest and lowest score, the
// biggest and the closest win, finished gameweeks only), in place of the Derby records box, whose two lines All-time's
// Records already holds; the Table tab no longer carries them. The real
// engine (core.gen.js under a LEAGUE header and a HISTORY header, as the builds load it) runs in a vm with the League
// modules on top. Plain Node.
//   node tests/app-derby-alltime.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const ROOT = __dirname + '/../', MW = ROOT + 'fplgg/tools/matchweek/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const HT = require(MW + 'tools/history.js'), LG = require(MW + 'tools/league.js');
const clone = o => JSON.parse(JSON.stringify(o));
const strip = src => src.replace(/^import [^\n]*\n/gm, '').replace(/^export (function|const|let|async function)/gm, '$1').replace(/^export \{[^}]*\};?\s*$/gm, '');
const DASH = /[–—]/, HOLE = /NaN|undefined|null/;
const txt = h => h.replace(/<[^>]+>/g, '');

/* ---------- a crafted league: four teams, three named rivalries, two earlier seasons ---------- */
const team = (mgr, first, ini, short, col) => ({ mgr, first, ini, short, col, xi: 1000, lo: 800, hi: 1200 });
const CFG = {
  name: 'Four', teams: { 'Alpha Athletic': team('Ann Able', 'Ann', 'AA', 'Alpha', '#3366cc'), 'Beta Rovers': team('Ben Bold', 'Ben', 'BB', 'Beta', '#cc3333'), 'Gamma Town': team('Cat Cole', 'Cat', 'CC', 'Gamma', '#33aa55'), 'Delta United': team('Dan Dale', 'Dan', 'DD', 'Delta', '#aa8833') },
  aliases: {}, derbies: { 'AA|BB': 'The Alphabet Derby', 'AA|CC': 'The Third Derby', 'CC|DD': 'The Corner Derby' }, seeded: {},
  periods: [['Autumn', 1, 19], ['Spring', 20, 38]], pot: { buyin: 30, first: 60, second: 30, third: 10, half: 10, motm: 5 },
};
const TN = { AA: 'Alpha Athletic', BB: 'Beta Rovers', CC: 'Gamma Town', DD: 'Delta United' };
/* the earlier seasons, keyed by code: AA went by another name in 2024/25, EE has left the league, DD is new this season
   (so every pair with DD has no history) */
const HIST = [
  { season: '2025/26', teams: { AA: 'Alpha Athletic', BB: 'Beta Rovers', CC: 'Gamma Town', EE: 'Echo FC' }, fixtures: [
    [2, 'CC', 61, 36, 'AA'],    /* Cat by 25: the middle of AA|CC's three-way joint */
    [8, 'BB', 72, 46, 'AA'],    /* Ben 72, the older half of the joint highest derby score */
    [10, 'CC', 84, 20, 'BB'],   /* the biggest win and highest score of all, in an unnamed pair: never a derby record */
    [11, 'EE', 95, 5, 'CC'],    /* a manager who has left: never anyone's derby */
  ] },
  { season: '2024/25', teams: { AA: 'Old Alpha', BB: 'Beta Rovers', CC: 'Gamma Town', EE: 'Echo FC' }, fixtures: [
    [3, 'AA', 70, 30, 'BB'],    /* Ann by 40: AA|BB's biggest win, bigger than any this season; the older half of the joint biggest derby win */
    [4, 'AA', 60, 35, 'CC'],    /* Ann by 25: the oldest of AA|CC's joint */
    [5, 'CC', 40, 40, 'AA'],    /* a draw */
    [6, 'EE', 90, 10, 'AA'],    /* the leaver again */
    [7, 'CC', 55, 50, 'BB'],    /* Cat by 5 (BB|CC) */
    [9, 'BB', 50, 45, 'AA'],    /* Ben by 5 */
  ] },
];
/* the series the builds check (league.json seeded = the history's head-to-heads, tools/history.js): the current pairs */
const seedOf = hist => { const all = HT.h2h(hist), out = {}; Object.keys(all).forEach(k => { if (k.split('|').every(c => c in TN)) out[k] = all[k]; }); return out; };
/* this season: GW1 to GW4 finished, GW5 under way (a 99-0 that has not finished must not count), GW6 to come */
const F = (g, h, hp, ap, a, done = true) => ({ GW: String(g), Home: TN[h], 'Home pts': String(hp), Away: TN[a], 'Away pts': String(ap), Finished: done ? 'TRUE' : 'FALSE' });
const FX = [
  F(1, 'AA', 50, 40, 'BB'), F(1, 'CC', 30, 30, 'DD'),
  F(2, 'AA', 45, 20, 'CC'), F(2, 'BB', 41, 40, 'DD'),
  F(3, 'AA', 33, 33, 'DD'), F(3, 'BB', 47, 47, 'CC'),
  F(4, 'BB', 52, 50, 'AA'), F(4, 'DD', 72, 32, 'CC'),
  F(5, 'CC', 99, 0, 'AA', false), F(5, 'DD', 0, 0, 'BB', false),
  F(6, 'AA', 0, 0, 'BB', false), F(6, 'CC', 0, 0, 'DD', false),
];

/* ---------- the engine and the League modules ---------- */
const DATA = rd('src/pages/league/data.js'), DERB = rd('src/pages/league/derbies.js'), ALLT = rd('src/alltime.js');
function engine(opt = {}) {
  const cfg = clone(opt.cfg || CFG), hist = opt.history === undefined ? clone(HIST) : opt.history;
  if (!opt.cfg) cfg.seeded = seedOf(hist || []);
  const ctx = { window: {}, document: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { search: '', hash: '' }, navigator: {}, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, fetch: () => new Promise(() => {}), Intl, URLSearchParams, performance: { now: () => 0 } };
  ctx.window = ctx; vm.createContext(ctx);
  /* the builds' order: LEAGUE, then HISTORY (none at all when the test says so), then the engine */
  vm.runInContext(LG.header(cfg) + (hist ? HT.header(hist) : '') + rd('core.gen.js') + '\n;this.__t = { D, TEAMS, SEED, series, FIRSTOF };', ctx);
  const T = ctx.__t;
  Object.assign(T.D, { fx: clone(opt.fx || FX), gw: opt.gw || 5, gwsDone: (opt.gw || 5) - 1, provOver: false, dlPassed: false, mw: [] });
  ctx.LOADED_AT = 1000;
  /* what a card's this-week and next lines need, held still: no deadline dates, an even chance */
  ctx.gwDeadline = () => null; ctx.hpWin = () => ({ h: 0.5, d: 0, a: 0.5 }); ctx.mpxWinPct = () => ({ h: 50, d: 0, a: 50 });
  ctx.UI = {
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    first: t => T.FIRSTOF(t), short: t => t, you: () => TN.AA, crest: (t, px) => '<i class="cr" data-t="' + t + '" data-px="' + px + '"></i>', icon: n => '<svg data-icon="' + n + '"></svg>',
    sh: (t, o = {}) => '<div class="sh"><h2>' + t + '</h2>' + (o.aside ? '<span class="aside">' + o.aside + '</span>' : '') + '</div>', week: () => ({ mode: 'pre' }), day: () => 'Sat',
  };
  Object.assign(ctx.UI, require('./fixtures/num.js'));   /* the app's own number helpers (ui.js, 19 Dec 2026) */
  /* src/alltime.js in its own scope (it has its own memo store), then data.js and derbies.js together (as the bundle has them) */
  vm.runInContext('var pastMeetings = (function () {\n' + strip(ALLT) + '\nreturn pastMeetings; })();', ctx);
  const tap = "const tap = (team, label) => ' data-open=\"manager:' + UI.esc(team) + '\" role=\"button\" tabindex=\"0\" aria-label=\"' + UI.esc(label) + '\"';\n";
  ctx.K = vm.runInContext(require('./fixtures/kit-box.js')(), ctx);   /* the kit's box and lane (wave 11) */
  vm.runInContext('this.__L = (function () {\n' + strip(DATA) + '\n' + tap + strip(DERB) + '\nreturn { derbies, records, derbiesPage, seasonRecords }; })();', ctx);
  return Object.assign(ctx.__L, { T, ctx });
}
const pair = (rows, x, y) => rows.find(r => [TEAMS_INI(r.a), TEAMS_INI(r.b)].sort().join('|') === [x, y].sort().join('|'));
let TEAMS_INI = t => (CFG.teams[t] || {}).ini;
const cardOf = (page, nm) => { const i = page.indexOf('<h3 class="t-sec">' + nm + '</h3>'); if (i < 0) return ''; const s = page.lastIndexOf('<article', i); return page.slice(s, page.indexOf('</article>', i)); };
const cardFor = (page, a, b) => page.split('<article').slice(1).find(c => c.includes('data-t="' + TN[a] + '"') && c.includes('data-t="' + TN[b] + '"')) || '';

/* ---------- A the helper ---------- */
console.log('--- A src/alltime.js pastMeetings');
let E = engine();
const pm = E.ctx.pastMeetings;
check('A1 a pair\'s meetings in the earlier seasons, either order of the codes, the oldest season first, as the file has them', JSON.stringify(pm('AA', 'BB')) === JSON.stringify([{ season: '2024/25', gw: 3, a: 'AA', as: 70, bs: 30, b: 'BB' }, { season: '2024/25', gw: 9, a: 'BB', as: 50, bs: 45, b: 'AA' }, { season: '2025/26', gw: 8, a: 'BB', as: 72, bs: 46, b: 'AA' }]) && JSON.stringify(pm('BB', 'AA')) === JSON.stringify(pm('AA', 'BB')), JSON.stringify(pm('AA', 'BB')));
check('A2 a new manager\'s pairs and a leaver\'s are nobody\'s: DD has no history, EE meets no current manager in a derby', pm('CC', 'DD').length === 0 && pm('AA', 'DD').length === 0 && pm('AA', 'EE').length === 1 && pm('ZZ', 'AA').length === 0);
check('A3 no HISTORY global, or an empty one: no earlier meetings', engine({ history: null }).ctx.pastMeetings('AA', 'BB').length === 0 && engine({ history: [] }).ctx.pastMeetings('AA', 'BB').length === 0);

/* ---------- D the data ---------- */
console.log('--- D derbies(): the biggest win of all time');
let rows = E.derbies();
const AB = pair(rows, 'AA', 'BB'), AC = pair(rows, 'AA', 'CC'), CD = pair(rows, 'CC', 'DD'), AD = pair(rows, 'AA', 'DD'), BD = pair(rows, 'BB', 'DD'), BC = pair(rows, 'BB', 'CC');
const bw = r => r.big && r.big.wins.map(w => TEAMS_INI(w.w) + ' ' + w.ws + '-' + w.ls + ' ' + (w.cur ? 'now' : w.season) + ' GW' + w.g).join(', ');
check('D1 an earlier season\'s bigger win is the biggest (AA|BB: Ann by 40 in 2024/25 GW3 over this season\'s 10), and it is not joint', AB.big.m === 40 && !AB.big.joint && bw(AB) === 'AA 70-30 2024/25 GW3', bw(AB));
check('D2 a win shared across three seasons is joint, every one listed, the newest first (this season, 2025/26, 2024/25)', AC.big.m === 25 && AC.big.joint && bw(AC) === 'AA 45-20 now GW2, CC 61-36 2025/26 GW2, AA 60-35 2024/25 GW4', bw(AC));
check('D3 a pair with no history: this season\'s own (CC|DD, Dan by 40 in GW4)', CD.big.m === 40 && !CD.big.joint && bw(CD) === 'DD 72-32 now GW4' && CD.ever.length === 2, bw(CD));
check('D4 a pair that has only drawn: no biggest win, its one meeting counted (AA|DD)', AD.big === null && AD.ever.length === 1);
check('D5 an unfinished meeting never counts (GW5\'s 99-0 and 0-0): AA|CC and BB|DD read only finished games', AC.ever.every(m => m.g !== 5 || !m.cur) && !AC.big.wins.some(w => w.ws === 99) && bw(BD) === 'BB 41-40 now GW2', bw(BD));
check('D6 the unnamed BB|CC: its 2025/26 84-20 is its own biggest win (the card shows it) with the season', bw(BC) === 'CC 84-20 2025/26 GW10');
/* the series: SEED (the history's head-to-heads) plus this season's finished meetings, equal to HISTORY plus this season */
const ser = {}; HIST.forEach(h => h.fixtures.forEach(([g, a, as, bs, b]) => { if (!(a in TN) || !(b in TN)) return; const k = [a, b].sort().join('|'), r = ser[k] || (ser[k] = { [a]: 0, [b]: 0, d: 0 }); if (as === bs) r.d++; else r[as > bs ? a : b]++; }));
FX.filter(f => f.Finished === 'TRUE').forEach(f => { const a = TEAMS_INI(f.Home), b = TEAMS_INI(f.Away), as = +f['Home pts'], bs = +f['Away pts'], k = [a, b].sort().join('|'), r = ser[k] || (ser[k] = { [a]: 0, [b]: 0, d: 0 }); r[a] = r[a] || 0; r[b] = r[b] || 0; if (as === bs) r.d++; else r[as > bs ? a : b]++; });
check('D7 the all-time series (SEED plus this season) equals HISTORY plus this season for every pair', rows.length === 6 && rows.every(r => { const k = [TEAMS_INI(r.a), TEAMS_INI(r.b)].sort().join('|'), s = ser[k] || {}; return r.aw === (s[TEAMS_INI(r.a)] || 0) && r.bw === (s[TEAMS_INI(r.b)] || 0) && r.dr === (s.d || 0); }), rows.map(r => TEAMS_INI(r.a) + TEAMS_INI(r.b) + ' ' + r.aw + '-' + r.bw + '-' + r.dr).join(' '));
check('D8 and the engine\'s series line says the same (AA|BB: Ann 2 wins, Ben 3)', E.T.series(TN.AA, TN.BB) === 'Ben leads 3-2' && ((AB.a === TN.AA && AB.aw === 2 && AB.bw === 3) || (AB.a === TN.BB && AB.aw === 3 && AB.bw === 2)), E.T.series(TN.AA, TN.BB));
check('D9 matched by manager code: AA was "Old Alpha" in 2024/25 and its wins there still count', AB.big.wins[0].w === TN.AA && AC.big.wins[2].w === TN.AA && AC.big.wins[2].season === '2024/25');

console.log('--- R records(): this season\'s records, the top of the page since 8 Dec 2026');
/* worked out here from the fixture list: finished games only, every holder of a shared record */
const seasonOf = fx => { const fin = fx.filter(f => f.Finished === 'TRUE'), sc = [], wins = [];
  fin.forEach(f => { const h = +f['Home pts'], a = +f['Away pts'], g = +f.GW; sc.push({ t: f.Home, v: h, g }, { t: f.Away, v: a, g }); if (h !== a) wins.push({ t: h > a ? f.Home : f.Away, m: Math.abs(h - a), g }); });
  const top = (l, pick) => { if (!l.length) return null; const v = pick(...l.map(x => x.v != null ? x.v : x.m)); return { v, who: l.filter(x => (x.v != null ? x.v : x.m) === v) }; };
  return { hi: top(sc, Math.max), lo: top(sc, Math.min), big: top(wins, Math.max), close: top(wins, Math.min) }; };
const R = E.records(), W = seasonOf(FX);
const same = (r, w) => r && w && r.v === w.v && r.who.map(x => x.t + ' GW' + x.g).sort().join() === w.who.map(x => x.t + ' GW' + x.g).sort().join();
check('R1 the season\'s records are the finished games\' own: the highest and lowest score, the biggest and the closest win, every holder of each', same(R.hi, W.hi) && same(R.lo, W.lo) && same(R.big, W.big) && same(R.close, W.close), JSON.stringify(R));
check('R2 an unfinished game never counts (GW5\'s 99-0 is no record, its 0 no lowest score)', R.hi.v !== 99 && !R.lo.who.some(x => x.g === 5) && !R.big.who.some(x => x.g === 5));
check('R3 an earlier season never counts: this season\'s records ignore HISTORY (the same with or without it)', JSON.stringify(engine({ history: [] }).records()) === JSON.stringify(R));
const E3 = engine({ history: [], fx: FX.map(f => Object.assign({}, f, { Finished: 'FALSE' })) });
check('R4 before a finished game there are no records and no box', E3.records().hi === null && E3.seasonRecords() === '' && E3.derbiesPage().indexOf('<section class="k-box lg-derbies"') === 0);

/* ---------- P the page ---------- */
console.log('--- P League > Derbies');
const page = E.derbiesPage();
const ab = cardFor(page, 'AA', 'BB'), ac = cardFor(page, 'AA', 'CC'), cd = cardFor(page, 'CC', 'DD'), ad = cardFor(page, 'AA', 'DD'), bc = cardFor(page, 'BB', 'CC');
check('P1 an earlier season\'s win reads with its season: "Ann by 40, 70-30 in 2024/25 GW3"', ab.includes('<span class="m"><em>Biggest win</em>Ann by 40, <span class="n">70-30</span> in 2024/25 GW3</span>'), (ab.match(/<em>Biggest win<\/em>[^]*?<\/span><\/span>/) || [''])[0]);
check('P2 this season\'s reads with the gameweek alone: "Dan by 40, 72-32 in GW4"', cd.includes('<span class="m"><em>Biggest win</em>Dan by 40, <span class="n">72-32</span> in GW4</span>'));
const jt = (ac.match(/<span class="m jt">[^]*?<\/span><\/span>(?=<\/div>|<span class="m)/) || [''])[0];
check('P3 a shared one is one Biggest win row (the hands-on review, 8 Dec 2026: "JOINT" over "BIGGEST WIN" read as two rows) and gives each win a line of its own, the newest first', /^<span class="m jt"><em>Biggest win<\/em><span class="l">/.test(jt) && !/Joint/.test(ac) && (jt.match(/<span class="l">/g) || []).length === 3
  && jt.indexOf('Ann by 25, <span class="n">45-20</span> in GW2</span>') < jt.indexOf('Cat by 25, <span class="n">61-36</span> in 2025/26 GW2</span>') && jt.indexOf('Cat by 25') < jt.indexOf('Ann by 25, <span class="n">60-35</span> in 2024/25 GW4</span>') && jt.indexOf('Ann by 25, <span class="n">45-20') > 0, txt(jt));
check('P4 only drawn: "none yet, all square"; an unnamed pair\'s card shows its own all-time biggest win', ad.includes('<em>Biggest win</em>none yet, all square') && bc.includes('<em>Biggest win</em>Cat by 64, <span class="n">84-20</span> in 2025/26 GW10'));
const E4 = engine({ history: [], fx: FX.slice(0, 2).concat(FX.slice(2).map(f => Object.assign({}, f, { Finished: 'FALSE' }))), gw: 2 }), p4 = E4.derbiesPage();
check('P5 a pair that has never met has no biggest-win line and is a first meeting, no series figure (no history, only GW1 played: AA|CC)', !cardFor(p4, 'AA', 'CC').includes('Biggest win') && cardFor(p4, 'AA', 'CC').includes('First ever meeting') && !/class="t-fig rec"/.test(cardFor(p4, 'AA', 'CC')) && cardFor(p4, 'AA', 'BB').includes('<em>Biggest win</em>Ann by 10, <span class="n">50-40</span> in GW1'));
check('P6 the page opens with this season\'s records, once, in a bounded box before the rivalries (8 Dec 2026); no Derby records box', page.indexOf('<section class="k-box lg-recs" id="lg-recs"><header class="k-box-h"><h2 class="t-sec">Season records</h2></header>') === 0 && page.indexOf('<h2 class="t-sec">Named rivalries</h2>') > page.indexOf('</section>') && (page.match(/Season records<\/h2>/g) || []).length === 1 && !/Derby records|lg-drec/.test(page));
const recs = (page.match(/<section class="k-box lg-recs"[^]*?<\/section>/) || [''])[0];
const recRow = lab => (recs.match(new RegExp('<div class="k-row k-lane lg-rec"[^>]*><span class="k-row-i"><b class="t-lab">' + lab + '</b>[^]*?</div>')) || [''])[0];
const figOf = lab => (/<span class="k-row-f"><b class="t-fig">([^<]*)<\/b>/.exec(recRow(lab)) || [])[1];
check('P7 four rows in order, each the record\'s name with its figure on the kit\'s zones: the highest score, the lowest, the biggest win (+margin), the closest (+margin)', ['Highest score', 'Lowest score', 'Biggest win', 'Closest win'].every((l, i, a) => recRow(l) && (!i || recs.indexOf('>' + a[i - 1] + '<') < recs.indexOf('>' + l + '<')))
  && figOf('Highest score') === String(W.hi.v) && figOf('Lowest score') === String(W.lo.v) && figOf('Biggest win') === '+' + W.big.v && figOf('Closest win') === '+' + W.close.v, txt(recs));
check('P8 a line per holder under the record, his crest and first name; a win with its score and opponent ("Dan · 72-32 v Cat, GW4")', recRow('Biggest win').includes('<span class="lg-hw"><i class="cr" data-t="Delta United" data-px="16"></i><span>Dan · <span class="n">72-32</span> v Cat, GW4</span></span>') && recRow('Highest score').includes('<span>Dan · GW4</span>'), txt(recRow('Biggest win')));
check('P9 finished gameweeks only, said once in the box\'s foot', /<footer class="k-box-f t-meta">Finished gameweeks only\.<\/footer><\/section>$/.test(recs));
/* wave 11 (the audit: "7-3" three times on a card): the series is said once, as the row's figure, in the row's order */
const serOf = c => (/<b class="t-fig rec">([^]*?)<\/b>/.exec(c) || [])[1] || '';
check('P9b the series once per rivalry: the figure in the row\'s order (the left manager\'s wins first), no "leads" line and no series bar', [ab, ac, cd, ad, bc].every(c => (c.match(/class="t-fig rec"/g) || []).length === 1 && !/ leads|Series level|class="srb"|class="srl/.test(c.replace(/aria-label="[^"]*"/g, ''))) && (() => { const r = pair(E.derbies(), 'AA', 'BB'), want = r.aw + '-' + r.bw; return serOf(ab).replace(/<[^>]+>/g, '') === want; })(), serOf(ab));
check('P10 no prose in Barlow: the figures alone take t-fig, every line under them and every card line is Archivo (no t-fig or t-sfig in a meta line)', !/<span class="(?:t-meta w|m|m jt|l|lg-hw)">[^]*?t-s?fig/.test(page.replace(/<b class="t-fig">[^<]*<\/b>/g, '').replace(/<b class="t-fig rec">[^]*?<\/b>/g, '')) && (recs.match(/class="t-fig"/g) || []).length === 4);
check('P11 no en or em dash, no NaN, undefined or null, the all-time note at the foot names what is all time (the series and the biggest wins)', !DASH.test(page) && !HOLE.test(page) && /<p class="lg-cap t-meta">All-time series and biggest wins include the league’s earlier seasons\.<\/p>$/.test(page), (page.match(/.{20}(NaN|undefined|null|[–—]).{20}/) || [''])[0]);
const E5 = engine({ history: null }), p5 = E5.derbiesPage();
check('P12 without a HISTORY global the page is this season\'s alone and still whole (AA|BB: Ann by 10 in GW1), the records box first', cardFor(p5, 'AA', 'BB').includes('<em>Biggest win</em>Ann by 10, <span class="n">50-40</span> in GW1') && !HOLE.test(p5) && p5.indexOf('lg-recs') > 0 && p5.indexOf('lg-recs') < p5.indexOf('lg-derbies'));

/* ---------- C the stylesheet ---------- */
console.log('--- C the stylesheet');
const CSS = rd('src/css/40-league.css');
check('C1 a shared biggest win stacks its lines beside the label, one each (wave 11: the label floats in its column on the wins\' own 19 px lines, so each of its lines is on a win\'s baseline); the season records\' holders a line each, the crest centred; the Derby records\' rules gone with the box', /main\.lgx \.lg-derby \.meta \.m\.jt em\{float:left;width:96px;margin:0 0 0 -104px;line-height:19px\}/.test(CSS) && /main\.lgx \.lg-derby \.meta \.m\.jt \.l\{display:block;line-height:19px\}/.test(CSS) && /\.lg-rec \.k-row-i > \.t-meta,\.at-rec \.k-row-i > \.t-meta\{display:flex;flex-direction:column;gap:2px\}/.test(CSS) && /\.lg-hw \.cr\{flex:none;align-self:center\}/.test(CSS) && !/lg-drec/.test(CSS));
const RESJ = rd('src/pages/league/results.js'), OVJ = rd('src/pages/league/overview.js');
check('C3 the Table tab no longer carries the season records (results() is the gameweeks alone, and the scores grid in a league with no MOTM tab, wave 12; the Table\'s per-gameweek "Top score" line stays), and nothing reads derbyRecords', /export function results\(\) \{\n[^\n]*\n  return gwCards\(\)( \+ \(HAS_MOTM \? '' : gridCard\(\)\);[^\n]*|;)\n\}/.test(RESJ) && !/Season records|records\(\)|recordTiles/.test(RESJ) && /top = 'Top score <span class="n">' \+ UI\.int\(G\.top\[g\]\) \+ '<\/span> · '/.test(RESJ) && /return tableBlock\(\) \+ allPlayBlock\(\) \+ \(resultsHtml \|\| ''\) \+ poolBlock\(\)/.test(OVJ) && !/derbyRecords/.test(DATA + DERB));
check('C2 the derbies data imports the helper, and the page no longer reads this season alone for the biggest win', /import \{ pastMeetings \} from '\.\.\/\.\.\/alltime\.js';/.test(DATA) && /const ever = pastMeetings\(x, y\)/.test(DATA) && !/played\.forEach\(f => \{\n\s+const h = num\(f\['Home pts'\]\), a = num\(f\['Away pts'\]\); if \(h === a\) return;/.test(DATA));

/* ---------- X the league's own files: history/2025-26.json with league.json ---------- */
console.log('--- X the league\'s files');
const cfg = LG.load(), H = HT.load();
TEAMS_INI = t => (cfg.teams[t] || {}).ini;
const tOf = c => Object.keys(cfg.teams).find(t => cfg.teams[t].ini === c), firstOf = c => cfg.teams[tOf(c)].first;
check('X1 league.json seeded equals the history\'s head-to-heads, every pair (the series the cards show agrees with HISTORY)', HT.problems(H, cfg.seeded).length === 0 && JSON.stringify(HT.h2h(H)) === JSON.stringify(Object.fromEntries(Object.keys(HT.h2h(H)).map(k => [k, cfg.seeded[k]]))), HT.problems(H, cfg.seeded).join('; '));
const X = engine({ cfg, history: H, fx: [], gw: 1 }), XR = X.derbies();
/* each named rivalry's top margin in 2025/26, worked out here from the file */
const fileTop = (x, y) => { let top = 0, at = []; H.forEach(h => h.fixtures.forEach(([g, a, as, bs, b]) => { if (!([a, b].sort().join('|') === [x, y].sort().join('|')) || as === bs) return; const m = Math.abs(as - bs); if (m > top) { top = m; at = []; } if (m === top) at.push(g); })); return { top, at }; };
check('X2 before this season\'s first result, every named rivalry\'s biggest win is its 2025/26 one, from the file', XR.filter(r => r.nm).every(r => { const f = fileTop(TEAMS_INI(r.a), TEAMS_INI(r.b)); return f.top ? r.big && r.big.m === f.top && r.big.wins.every(w => w.season === '2025/26' && f.at.includes(w.g)) : r.big === null; }) && XR.filter(r => r.nm && r.big).length >= 9);
check('X3 before this season\'s first result there are no season records, and the page opens with the rivalries', X.seasonRecords() === '' && X.derbiesPage().indexOf('<section class="k-box lg-derbies"') === 0);
/* Parker's claim (6 Dec 2026): this season's GW10 result in Red Card Ranked Invitational (BK 84-27 JS, finished); his records
   are this season's records now, at the top of the page */
const BKJS = [{ GW: '10', Home: tOf('BK'), 'Home pts': '84', Away: tOf('JS'), 'Away pts': '27', Finished: 'TRUE' }];
const Y = engine({ cfg, history: H, fx: BKJS, gw: 11 }), yp = Y.derbiesPage(), yr = (yp.match(/<section class="k-box lg-recs"[^]*?<\/section>/) || [''])[0];
check('X4 with BK 84-27 JS (GW10) in, the season records at the top name Baha: the highest score 84 and the biggest win +57, Jacob the lowest 27', firstOf('BK') === 'Baha' && yp.indexOf('<section class="k-box lg-recs"') === 0
  && /<b class="t-lab">Highest score<\/b><span class="t-meta"><span class="lg-hw">[^]*?<span>Baha · GW10<\/span><\/span><\/span><\/span><span class="k-row-f"><b class="t-fig">84<\/b>/.test(yr) && /<b class="t-lab">Biggest win<\/b>[^]*?Baha · <span class="n">84-27<\/span> v Jacob, GW10[^]*?<b class="t-fig">\+57<\/b>/.test(yr) && /<span>Jacob · GW10<\/span>[^]*?<b class="t-fig">27<\/b>/.test(yr), txt(yr));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
