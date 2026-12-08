// ICT on the player sheet and in the card rating (Parker, 6 Dec 2026, on his iPhone: "Instead of the FIFA stats it should
// be like ICT index ... We need to amplify that more"; "the ratings could probably be closer tied to ICT, we should scale
// it proportionally"; the next five "doesn't seem to be centered ... just have it be the entire thing").
//   - The engine (core.gen.js and src-prod/base.js alike): baseOvr is the old rating (the FC27-based OVR where the league
//     keeps it, else the house rating); ovrParts places his season ICT among his position's players with ICT_MIN minutes
//     or more and reads the place off the same players' base ratings (quantile mapping, ties at their middle); ovrOf
//     blends the two, ICT_W of the base, the ICT share growing with his minutes up to ICT_FULL; a keeper keeps his base
//     (ICT_GKP false); one table per data load.
//   - player-parity.js: the position ranks (ties share the higher place), the Overview's ICT card, the ICT tab's season
//     and gameweek tables, a live week's ICT left out until it is final, Upcoming's solid difficulty chip.
//   - player.js: the ICT tab in place of the Ratings tab, the card rating's line, the Form row in five equal columns.
//   - menu.js: How it works says how the card is made, with the engine's own figures.
//   - The demo's tabs through the engine: the invariants of the blend on real data (the scale and the order kept).
// Plain Node, the modules run in a vm.   node tests/app-player-ict.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek') + '/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const L = require(MW + 'tools/league.js');
const CORE = rd('core.gen.js'), BASE = rd('src-prod/base.js'), PAR = rd('src/sheets/player-parity.js'), PLAYER = rd('src/sheets/player.js');
const MENU = rd('src/sheets/menu.js'), CSS = rd('src/css/60-sheets.css'), UIJS = rd('src/ui.js');
function lift(src, name) {
  const i = src.search(new RegExp('^(export )?(function ' + name + '\\(|const ' + name + ' ?=)', 'm')); if (i < 0) throw new Error('no ' + name);
  const start = src.slice(i).startsWith('export ') ? i + 7 : i;
  if (src.slice(start).startsWith('const')) return src.slice(start, src.indexOf('\n', start) + 1);
  let depth = 0, j = src.indexOf('{', start);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(start, j + 1) + '\n';
}
const count = (h, re) => (h.match(re) || []).length;

/* ---------- the engine ---------- */
function engine(config) {
  const ctx = { window: {}, document: {}, localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, location: { search: '', hash: '' }, navigator: {}, console: { log() { }, warn() { }, error() { } }, setTimeout: () => 0, clearTimeout() { }, fetch: () => new Promise(() => { }), Intl, URLSearchParams, performance: { now: () => 0 }, Date, Math, JSON, Object, Array, String, Number, Set, Map, Promise, RegExp, Error, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(L.header(config) + CORE + '\n;this.__t = { HOUSE, ICT_W, ICT_MIN, ICT_FULL, ICT_GKP, baseOvr, ovrParts, ovrOf, dynOvr, formDelta, houseOvr, ictTable: () => ictTable(), D };', ctx);
  const t = ctx.__t; t.D.gwsByGw = {}; t.D.gwsCur = {}; t.D.gw = 1; return t;
}
const cfg = L.load();
console.log('--- E the engine: the card rating tied to ICT');
{
  const E = engine(Object.assign({}, cfg, { ratings: 'house' }));
  check('E1 the named constants: the base weighs 0.5, ICT counts from 270 minutes, its full share from 900, keepers keep the base', E.ICT_W === 0.5 && E.ICT_MIN === 270 && E.ICT_FULL === 900 && E.ICT_GKP === false && E.HOUSE === true);
  /* ten midfielders with 900+ minutes, projections 100 down to 10 (so the house bases run from 94 down), ICT in the opposite order */
  const mid = Array.from({ length: 10 }, (_, i) => ({ Code: 'm' + i, Player: 'm' + i, Pos: 'MID', Proj: String(100 - 10 * i), Mins: '1000', ICT: String(10 + 10 * i) }));
  E.D.plr = mid.slice(); E.D.ro = [];
  const bases = mid.map(q => E.baseOvr(q)), sorted = bases.slice().sort((a, b) => a - b);
  const parts = mid.map(q => E.ovrParts(q));
  check('E2 the quantile mapping: the k-th best ICT takes the k-th best base rating of the same players (ICT and projection in opposite order here, so the ICT ratings are the bases reversed)', parts.every((p, i) => p.ict === sorted[i]), JSON.stringify(parts.map(p => p.ict)) + ' v ' + JSON.stringify(sorted));
  check('E3 the blend at full share: round(0.5 base + 0.5 ICT rating); the best ICT gets the best base on the scale, the worst the worst', mid.every((q, i) => E.ovrOf(q) === Math.round(0.5 * bases[i] + 0.5 * parts[i].ict)) && parts[9].ict === Math.max(...bases) && parts[0].ict === Math.min(...bases) && parts.every(p => p.w === 0.5));
  check('E4 the scale is kept: every ICT rating is one of the position\'s own base ratings (or between two), never outside them', parts.every(p => p.ict >= Math.min(...bases) && p.ict <= Math.max(...bases)));
  /* ties at their middle */
  E.D.plr = mid.map((q, i) => Object.assign({}, q, { ICT: i < 2 ? '5' : q.ICT }));
  const t0 = E.ovrParts(E.D.plr[0]).ict, t1 = E.ovrParts(E.D.plr[1]).ict;
  check('E5 two equal ICTs share the middle of their places (the 1st and 2nd lowest share the mean of the two lowest bases)', t0 === t1 && t0 === (sorted[0] + sorted[1]) / 2, t0 + ' ' + t1);
  /* the minutes: the threshold and the share */
  E.D.plr = mid.map((q, i) => Object.assign({}, q, { Mins: i === 3 ? '269' : i === 4 ? '450' : i === 5 ? '270' : '1000' }));
  const p3 = E.ovrParts(E.D.plr[3]), p4 = E.ovrParts(E.D.plr[4]), p5 = E.ovrParts(E.D.plr[5]);
  check('E6 under ICT_MIN minutes (269) ICT does not count: the card is the base alone, and he is not in the position\'s pool', p3.ict === null && p3.w === 1 && E.ovrOf(E.D.plr[3]) === E.baseOvr(E.D.plr[3]) && Object.keys(E.ictTable()).length === 9);
  check('E7 the ICT share grows with his minutes: 450 of 900 is a quarter ICT (base 0.75), 270 is 0.15 ICT, 900 and more is half', Math.abs(p4.w - 0.75) < 1e-9 && Math.abs(p5.w - 0.85) < 1e-9 && E.ovrParts(E.D.plr[0]).w === 0.5 && E.ovrOf(E.D.plr[4]) === Math.round(0.75 * p4.base + 0.25 * p4.ict));
  /* keepers, no ICT, no code */
  const gk = Array.from({ length: 5 }, (_, i) => ({ Code: 'g' + i, Player: 'g' + i, Pos: 'GKP', Proj: String(150 - 10 * i), Mins: '1200', ICT: String(20 + 5 * i) }));
  E.D.plr = mid.concat(gk);
  check('E8 a keeper keeps his base (a keeper\'s ICT is mostly saves: the busiest keepers on the weakest sides rank first)', gk.every(q => E.ovrParts(q).ict === null && E.ovrOf(q) === E.baseOvr(q)) && !Object.keys(E.ictTable()).some(k => /^g/.test(k)));
  E.D.plr = mid.map(q => Object.assign({}, q, { ICT: '' }));
  check('E9 no ICT in the data (an older Players tab): every card is the base, as before', mid.every(q => E.ovrOf(q) === E.baseOvr(q)) && Object.keys(E.ictTable()).length === 0);
  E.D.plr = mid.slice();
  check('E10 a row without a code (a test row, a pseudo player) is the base', E.ovrOf({ Pos: 'MID', 'Proj pts': 100 }) === E.baseOvr({ Pos: 'MID', 'Proj pts': 100 }));
  /* one table per data load */
  const T1 = E.ictTable(); E.ovrOf(mid[2]); E.ovrOf(mid[5]);
  const same = E.ictTable() === T1;
  E.D.plr = mid.slice();
  check('E11 one table per data load: every card reads the same table, a new Players tab (a refresh) builds a new one', same && E.ictTable() !== T1);
  /* "ea": the Rosters OVR is the base, in the card and in the position's scale */
  const EA = engine(cfg);
  EA.D.plr = mid.slice(); EA.D.ro = [{ Code: 'm9', Player: 'm9', Pos: 'MID', 'Proj pts': '10', OVR: '99', Team: 'x' }];
  const pr = EA.ovrParts(EA.D.ro[0]), pr0 = EA.ovrParts(mid[0]);
  check('E12 "ea": a rostered player\'s FC27-based OVR (99) is his base and is in his position\'s scale: the best ICT (his) maps to it; the free agents\' bases are the house rating', EA.HOUSE === false && pr.base === 99 && pr.ict === 99 && EA.ovrOf(EA.D.ro[0]) === 99 && pr0.base === EA.houseOvr(mid[0]), JSON.stringify(pr));
  check('E13 form still moves the card around the blended rating (dynOvr = ovrOf + formDelta)', E.dynOvr(mid[0]) === E.ovrOf(mid[0]) + E.formDelta(mid[0]));
  const block = s => { const a = s.indexOf('/* house rating (ROADMAP C3'), b = s.indexOf('function tierOf(p){'); return a > 0 && b > a ? s.slice(a, b) : null; };
  check('E14 core.gen.js and src-prod/base.js carry the same rating block (baseOvr, the ICT table, ovrParts, ovrOf)', block(CORE) && block(CORE) === block(BASE) && /function baseOvr\(p\)\{/.test(block(CORE)) && /const ICT_W=0\.5,ICT_MIN=270,ICT_FULL=900,ICT_GKP=false;/.test(block(CORE)) && /function ovrParts\(p\)\{/.test(block(CORE)));
}

console.log('--- D the demo\'s tabs through the engine (house ratings)');
{
  const S = require('./fixtures/matchday-states.js');
  const tabs = S.read(path.join(ROOT, 'site/public/demo/data'));
  const E = engine(Object.assign({}, cfg, { ratings: 'house' }));
  E.D.plr = tabs.players.rows; E.D.ro = tabs.rosters.rows;
  const num = v => +v || 0, rows = E.D.plr;
  const elig = rows.filter(q => q.ICT !== '' && num(q.Mins) >= 270 && q.Pos !== 'GKP');
  const T = E.ictTable();
  check('D1 an ICT rating for exactly the outfield players with 270 minutes or more', Object.keys(T).length === elig.length && elig.every(q => T[String(q.Code)]), Object.keys(T).length + ' of ' + elig.length);
  const ok = rows.every(q => { const o = E.ovrOf(q); return o >= 62 && o <= 96; });
  check('D2 every card stays on the house scale (62 to 96)', ok);
  const mono = ['DEF', 'MID', 'FWD'].every(pos => { const a = elig.filter(q => q.Pos === pos).sort((x, y) => num(x.ICT) - num(y.ICT)); return a.every((q, i) => !i || T[String(q.Code)].r >= T[String(a[i - 1].Code)].r - 1e-9); });
  check('D3 within a position a higher ICT never gets a lower ICT rating', mono);
  const best = ['DEF', 'MID', 'FWD'].every(pos => { const a = elig.filter(q => q.Pos === pos); const top = a.reduce((m, q) => (num(q.ICT) > num(m.ICT) ? q : m)); return T[String(top.Code)].r === Math.max(...a.map(q => E.baseOvr(q))); });
  check('D4 the best ICT of each position takes the best base rating among the same players', best);
  const t0 = Date.now(); for (let k = 0; k < 20; k++) rows.forEach(q => E.ovrOf(q)); const ms = Date.now() - t0;
  check('D5 cheap: 20 passes of ovrOf over every player of the Players tab in well under a second', ms < 1000, ms + ' ms');
}

/* ---------- player-parity.js in a vm ---------- */
const esc = (0, eval)('(' + lift(UIJS, 'esc').replace(/^const esc = /, '').replace(/;\s*$/, '') + ')');
const UI = { say: (a) => a, clean: () => false, esc, empty: (t, s) => '<div class="empty"><b>' + esc(t) + '</b>' + (s ? esc(s) : '') + '</div>', sh: (t, o = {}) => '<div class="sh"><h2>' + esc(t) + '</h2>' + (o.aside ? '<span class="aside">' + o.aside + '</span>' : '') + '</div>', dayFull: d => 'DAY', icon: n => '<svg/>' };
const ord = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const MEMO = new Map();
const K = { /* wave 11: sheets/kit.js box, the bounded box */ box: (t, b, o = {}) => '<section class="k-box' + (o.hero ? ' hero' : '') + '"><header class="k-box-h"><h2 class="t-sec">' + t + '</h2>' + (o.aside ? '<span class="k-box-s t-meta">' + o.aside + '</span>' : '') + '</header><div class="k-box-b">' + b + '</div></section>', cb: c => '[' + c + ']', kickoff: () => null, clubName: c => c, FDRWORD: { 1: 'easy', 2: 'easy', 3: 'medium', 4: 'hard', 5: 'very hard' }, plural: (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's')), ord, f1: v => (Math.round(v * 10) / 10).toFixed(1), POSPL: { GKP: 'Goalkeepers', DEF: 'Defenders', MID: 'Midfielders', FWD: 'Forwards' }, memo: (k, fn) => { if (!MEMO.has(k)) MEMO.set(k, fn()); return MEMO.get(k); } };
function parityCtx(D) {
  MEMO.clear();
  const ctx = { console, JSON, String, Number, Math, Object, Array, Set, Map, RegExp, Promise, isNaN, parseFloat, Error, setTimeout, Date, UI, K, D,
    num: v => { const n = parseFloat(typeof v === 'string' ? v.replace(/,/g, '') : v); return isNaN(n) ? 0 : n; }, fin: v => v === true || v === 'TRUE', fdrOf: () => 3 };
  vm.createContext(ctx);
  vm.runInContext(PAR.replace(/^import .*$/gm, '').replace(/^export (function|const|let)/gm, '$1') + '\n;this.__p = { posRank, placeText, ictOf, ictCard, ictSeasonHTML, ictWeeks, ictGamesHTML, ictFinal, statItems, fdrChip, ICTK };', ctx);
  return ctx.__p;
}
/* a pool of midfielders: m1 the subject (ICT 80, I 300, C 200, T 300), m2 above him on ICT and level on influence, m3 level on ICT, m4 below, m5 no minutes */
const plr = [
  { Code: 'm1', Pos: 'MID', Mins: '900', I: '300', C: '200', T: '300', ICT: '80', 'ICT rank': '12' },
  { Code: 'm2', Pos: 'MID', Mins: '1000', I: '300', C: '400', T: '500', ICT: '120', 'ICT rank': '3' },
  { Code: 'm3', Pos: 'MID', Mins: '800', I: '100', C: '100', T: '600', ICT: '80', 'ICT rank': '12' },
  { Code: 'm4', Pos: 'MID', Mins: '700', I: '50', C: '50', T: '50', ICT: '15', 'ICT rank': '300' },
  { Code: 'm5', Pos: 'MID', Mins: '0', I: '0', C: '0', T: '0', ICT: '0', 'ICT rank': '600' },
  { Code: 'd1', Pos: 'DEF', Mins: '900', I: '900', C: '900', T: '900', ICT: '270', 'ICT rank': '1' },
];
const row = (g, o) => Object.assign({ GW: g, Code: 'm1', Club: 'ARS', Mins: 90, Pts: 5, Final: true, I: 10, C: 5, T: 6, ICT: 2.1 }, o);
const D0 = () => ({ gw: 14, plr, cf: [], gwsByGw: { 9: { m1: row(9, { ICT: 3.4 }) }, 10: { m1: row(10, { Mins: 0, ICT: 0, I: 0, C: 0, T: 0 }) }, 11: { m1: row(11, { ICT: 8.8, I: 40, C: 20, T: 28 }) }, 12: { m1: row(12, { ICT: 5 }) }, 13: { m1: row(13, { ICT: 6.6 }) }, 14: { m1: row(14, { ICT: 0, I: 0, C: 0, T: 0, Final: false }) } } });
const subj = { code: 'm1', pos: 'MID', club: 'ARS', prow: plr[0] };
console.log('--- P player-parity.js: ranks, the ICT card, the ICT tab');
{
  const P = parityCtx(D0());
  check('P1 posRank: 1 plus the players above him, a tie shares the higher place, null without a value', P.posRank(80, [120, 80, 80, 15]) === 2 && P.posRank(120, [120, 80]) === 1 && P.posRank(15, [120, 80, 80, 15]) === 4 && P.posRank(null, [1]) === null && P.posRank(5, []) === null);
  check('P1b a shared place reads "=2nd" (25 keepers on 0.0 threat do not each read 2nd as if alone), a place of his own "4th"', P.placeText(2, 80, [120, 80, 80, 15]) === '=2nd' && P.placeText(4, 15, [120, 80, 80, 15]) === '4th' && P.placeText(null, 1, [1]) === '');
  const S = P.ictOf(subj, []);
  check('P2 ictOf: the Players tab\'s season figures, FPL\'s rank, the minutes and his places among the midfielders who have played (4, not 5: m5 has no minutes; ties share the higher place)', S.ict === 80 && S.i === 300 && S.rank === 12 && S.mins === 900 && S.n === 4 && S.rk.ict === 2 && S.rk.i === 1 && S.rk.c === 2 && S.rk.t === 3 && S.max.t === 600, JSON.stringify(S.rk));
  const apps = [9, 10, 11, 12, 13, 14].map(g => ({ g, r: D0().gwsByGw[g].m1 }));
  const h = P.ictCard(subj, apps);
  check('P3 the card: the section ICT index, three cells (the index, FPL rank, MID rank) in three equal columns', /^<section class="k-box"><header class="k-box-h"><h2 class="t-sec">ICT index<\/h2><\/header><div class="k-box-b"><div class="ps-ict"><div class="ps-cells ps-ict3" style="grid-template-columns:repeat\(3,minmax\(0,1fr\)\)"><div class="ps-cell"><b class="n">80\.0<\/b><span>ICT index<\/span><\/div><div class="ps-cell"><b class="n">12th<\/b><span>FPL rank<\/span><\/div><div class="ps-cell"><b class="n">=2nd<\/b><span>MID rank<\/span><\/div><\/div>/.test(h), h.slice(0, 400));
  check('P4 influence, creativity and threat: the value, a bar against the best of his position, his place', h.indexOf('<div class="ps-ib"><span>Influence</span><b class="n">300.0</b><i><u style="width:100%"></u></i><em class="n">=1st</em></div>') > -1 && h.indexOf('<div class="ps-ib"><span>Creativity</span><b class="n">200.0</b><i><u style="width:50%"></u></i><em class="n">2nd</em></div>') > -1 && h.indexOf('<div class="ps-ib"><span>Threat</span><b class="n">300.0</b><i><u style="width:50%"></u></i><em class="n">3rd</em></div>') > -1);
  check('P5 the last five final gameweeks (the live week, ICT 0 until final, left out): GW9 to GW13, a missed game says DNP, five equal columns', /<span class="k">Last five<\/span><div class="ps-iws">/.test(h) && count(h, /<div class="ps-iwc"/g) === 5 && /<span class="sub">GW9<\/span><b class="n">3\.4<\/b>/.test(h) && /<span class="sub">GW10<\/span><span class="dnp">DNP<\/span>/.test(h) && /<span class="sub">GW13<\/span><b class="n">6\.6<\/b>/.test(h) && !/GW14/.test(h));
  check('P6 fewer than five: the first starts further in, so the latest is always in the last column', /<div class="ps-iwc" style="grid-column-start:4"><span class="sub">GW12/.test(P.ictCard(subj, apps.slice(3))));
  check('P7 hidden cleanly: no ICT in the data (no Players column, rows without ICT), or no minutes yet, draws nothing', P.ictCard({ code: 'x', pos: 'MID', prow: { Mins: '900' } }, [{ g: 1, r: { Mins: 90, ICT: null } }]) === '' && P.ictCard({ code: 'm5', pos: 'MID', prow: plr[4] }, []) === '');
  check('P8 a Players tab without the rank: two cells, no FPL rank', /repeat\(2,minmax/.test(P.ictCard({ code: 'm1', pos: 'MID', prow: Object.assign({}, plr[0], { 'ICT rank': '' }) }, apps)) && !/FPL rank/.test(P.ictCard({ code: 'm1', pos: 'MID', prow: Object.assign({}, plr[0], { 'ICT rank': '' }) }, apps)));
  const t = P.ictSeasonHTML(subj, []);
  check('P9 the tab\'s season table: Total, Per 90, MID rank; ICT index first as the row\'s label, then influence, creativity, threat', /<h2 class="t-sec">Season<\/h2><span class="k-box-s t-meta">900 minutes<\/span>/.test(t) && /<div class="ps-it hd"><span><\/span><b>Total<\/b><b>Per 90<\/b><b>MID rank<\/b><\/div><div class="ps-it top"><span>ICT index<\/span><b class="n">80\.0<\/b><b class="n">8\.0<\/b><b class="n">=2nd<\/b><\/div><div class="ps-it"><span>Influence<\/span><b class="n">300\.0<\/b><b class="n">30\.0<\/b><b class="n">=1st<\/b><\/div>/.test(t), t.slice(0, 500));
  check('P10 under the table: how many players the places are among, and FPL\'s rank, a line each', /<div class="foot"><span>Ranked among the 4 midfielders who have played<\/span><span>FPL rank <b class="n">12th<\/b><\/span><\/div>/.test(t));
  check('P11 per 90 only from 90 minutes', /<b class="n">-<\/b>/.test(P.ictSeasonHTML({ code: 'm9', pos: 'MID', prow: { Mins: '45', ICT: '3', I: '1', C: '1', T: '1' } }, [])));
  const w = P.ictWeeks('m1');
  check('P12 the gameweeks he played with final ICT, newest first: GW13, 12, 11, 9 (GW10 he missed, GW14 is not final)', w.map(x => x.g).join(',') === '13,12,11,9');
  const gh = P.ictGamesHTML(subj);
  check('P13 the gameweek table: GW, the opponent, I, C, T and ICT, the index in white', /<h2 class="t-sec">By gameweek<\/h2><span class="k-box-s t-meta">4 gameweeks<\/span>/.test(gh) && /<div class="ps-ig hd"><span>GW<\/span><span><\/span><b>I<\/b><b>C<\/b><b>T<\/b><b>ICT<\/b><\/div>/.test(gh) && /<div class="ps-ig"><span class="gw">GW11<\/span><span class="bd"><\/span><b class="n">40\.0<\/b><b class="n">20\.0<\/b><b class="n">28\.0<\/b><b class="n ict">8\.8<\/b><\/div>/.test(gh) && count(gh, /<div class="ps-ig">/g) === 4);
  check('P14 the match log\'s stat line leaves a live week\'s ICT out (it reads 0 until FPL makes the gameweek final)', !P.statItems(row(14, { Final: false, ICT: 0 }), 'MID').some(([l]) => l === 'ICT') && P.statItems(row(13, {}), 'MID').some(([l, v]) => l === 'ICT' && v === '2.1') && P.ictFinal({ ICT: 3 }) && !P.ictFinal({ ICT: 3, Final: false }) && !P.ictFinal({ ICT: null }));
  check('P15 Upcoming\'s difficulty chip: solid, its class the difficulty', P.fdrChip(4) === '<span class="ps-fdr f4" title="Difficulty 4 of 5, hard"><b class="n">4</b></span>');
}

console.log('--- S player.js: the ICT tab, the card rating line, the Form row');
{
  const mk = over => {
    const ctx = Object.assign({ console, Math, String, Object, Number, JSON, RegExp, Array, K: Object.assign({}, K, { pc: (v, o) => '<span class="sk-pc' + (o.dnp ? ' z' : '') + '">' + v + '</span>' }), UI, esc, HOUSE: true,
      num: v => +v || 0, dynOvr: () => 85, formDelta: () => 2, ovrOf: () => 83, ovrParts: () => ({ base: 80, ict: 86.4, w: 0.5 }), ICT_MIN: 270, ICT_FULL: 900, ICT_GKP: false,
      D: { gw: 6, cf: [], gwsByGw: {} }, gwFixtures: () => [{ Home: 'ARS', Away: 'TOT' }], fxFinished: () => true }, over || {});
    vm.createContext(ctx);
    vm.runInContext(['ratingLine', 'oppOf', 'apps', 'formBlock'].map(n => lift(PLAYER, n)).join('') + ';this.__s = { ratingLine, formBlock };', ctx);
    return ctx.__s;
  };
  const x = { code: '1', pos: 'MID', p: { Code: '1', Pos: 'MID', OVR: '' }, prow: { Mins: '1000' } };
  check('S1 the line with ICT counted, half and half: the card, the base and its source, the ICT rating, the form', mk().ratingLine(x) === 'The card’s <b class="n">85</b> is his base rating 80 (projected points) and his ICT rating 86 weighed half and half, plus 2 for form.', mk().ratingLine(x));
  check('S2 the ICT share still growing: the split in figures and when it becomes half and half; minus for form; FC 27 named only where the league keeps the OVR', mk({ HOUSE: false, ovrParts: () => ({ base: 88, ict: 70, w: 0.8 }), formDelta: () => -1 }).ratingLine(Object.assign({}, x, { p: { Pos: 'MID', OVR: '88' } })) === 'The card’s <b class="n">85</b> is his base rating 88 (FC 27) and his ICT rating 70 weighed 80 to 20 (half and half from 900 minutes), minus 1 for form.');
  check('S3 a keeper: the base alone, and why', mk({ ovrParts: () => ({ base: 90, ict: null, w: 1 }), formDelta: () => 0, dynOvr: () => 90 }).ratingLine(Object.assign({}, x, { pos: 'GKP' })) === 'The card’s <b class="n">90</b> is his base rating 90 (projected points), with no change for form; a keeper’s ICT does not count.');
  check('S4 under the minutes: the base alone, and from when ICT counts', /; his ICT counts from 270 minutes\.$/.test(mk({ ovrParts: () => ({ base: 70, ict: null, w: 1 }) }).ratingLine(Object.assign({}, x, { prow: { Mins: '120' } }))));
  check('S5 the ICT tab: the season table, the gameweeks, In this league (kept), then the card rating line; the Ratings tab, FC 27\'s attributes and the tier text are gone', /return \(body \|\| '<div style="height:12px"><\/div>' \+ UI\.empty\('No ICT yet', ''\)\)\n\s*\+ league \+ K\.box\('Card rating', '<div class="pad ps-rl">' \+ ratingLine\(x\) \+ '<\/div>'\);/.test(PLAYER) && /const body = PP\.ictSeasonHTML\(x, histRows\(x\.code\)\) \+ PP\.ictGamesHTML\(x\);/.test(PLAYER) && /league = K\.box\('In this league'/.test(PLAYER) && !/tierText|RCOL|houseWhy|DIV', 'HAN'/.test(PLAYER) && /ict: \(\) => ictTab\(x\(\)\)/.test(PLAYER));
  const D = { gw: 14, cf: [], gwsByGw: {} };
  [10, 11, 12, 13, 14].forEach(g => { D.gwsByGw[g] = { 1: { Pts: g === 12 ? 0 : 6, Mins: g === 12 ? 0 : 90, Club: 'ARS' } }; });
  const f = mk({ D }).formBlock(x);
  check('S6 the Form row: five columns, each a chip, the crests and the gameweek; a game he missed says DNP on its own line (no "GW12 · DNP")', count(f, /<div class="ps-fm">/g) === 5 && /<span class="sub">GW12<\/span><span class="dnp">DNP<\/span><\/div>/.test(f) && !/ · DNP/.test(f));
  const D3 = { gw: 14, cf: [], gwsByGw: { 13: { 1: { Pts: 3, Mins: 90, Club: 'ARS' } }, 14: { 1: { Pts: 3, Mins: 90, Club: 'ARS' } } } };
  check('S7 fewer than five: the first starts in column 4, so the latest is always on the right', /<div class="ps-fm" style="grid-column-start:4">/.test(mk({ D: D3 }).formBlock(x)));
  check('S8 the CSS: the Form row is a grid of five equal columns, each column centres its chip, crests and gameweek', /\.ps-fms\{display:grid;grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/.test(CSS) && /\.ps-fm\{display:flex;flex-direction:column;align-items:center;[^}]*text-align:center\}/.test(CSS) && /\.ps-fm \.op\{display:flex;justify-content:center/.test(CSS) && /\.ps-iws\{display:grid;grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/.test(CSS));
  check('S9 the CSS: an Upcoming row is 54 px on one baseline (the gameweek and the name), crest and chip centred; the chip fills 1 and 2 green, 3 amber, 4 and 5 red, from the one difficulty scheme\'s tokens (wave 11b)', /\.ps-up\{[^}]*align-items:baseline;[^}]*min-height:54px/.test(CSS) && /\.ps-up \.sk-cb\{align-self:center\}/.test(CSS) && /\.ps-fdr\{[^}]*align-self:center;justify-self:center;[^}]*background:var\(--fdb\);color:var\(--fdt\)\}/.test(CSS) && /\.ps-up \.gw\{font:600 17px\/1\.1 var\(--f-num\)/.test(CSS) && /\.ps-up \.nm\{font:600 15px\/1\.25 var\(--f-ui\)/.test(CSS));   /* the label 15/600 since design D (7 Dec 2026) */
}

console.log('--- C the copy');
{
  check('C1 How it works says how the card is made, with the engine\'s figures (the weight, the minutes, the keepers) and points to the ICT tab', /function ratingWords\(\)/.test(MENU) && /' with his ICT index, placed on the same scale by his rank within his position: ICT counts from ' \+ min \+ ' minutes and takes its full share from ' \+ full \+ ' minutes'/.test(MENU) && /Each player’s ICT tab shows how his card is made\./.test(MENU) && !/FC 27’s attributes sit on each player’s Ratings tab/.test(MENU));
  const ctx = { HOUSE: true, ICT_W: 0.5, ICT_MIN: 270, ICT_FULL: 900, ICT_GKP: false, Math }; vm.createContext(ctx);
  vm.runInContext(lift(MENU, 'ratingWords') + ';this.__w = ratingWords;', ctx);
  check('C2 the words on house ratings (the demo): the base from projected points, half and half, 270 and 900 minutes, keepers keep the base', ctx.__w() === 'Every player carries a base rating from his projected points, ranked within his position. The card weighs it half and half with his ICT index, placed on the same scale by his rank within his position: ICT counts from 270 minutes and takes its full share from 900 minutes, and a keeper keeps his base.', ctx.__w());
  const NEW = [lift(PAR, 'upcomingBlock'), lift(PAR, 'ictCard'), lift(PAR, 'ictSeasonHTML'), lift(PAR, 'ictGamesHTML'), lift(PLAYER, 'ratingLine'), lift(PLAYER, 'ictTab'), lift(MENU, 'ratingWords')].join('\n');
  check('C3 no em or en dash and no emoji in the new strings', !/[—–]/.test(NEW) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(NEW));
}

{ /* BUGS #57 (6 Dec 2026, Parker said yes): In this league prints the percentile as a share of the league, never a place
     read the wrong way round; since 8 Dec 2026 (Parker's review) a group under 50 gets a real place, 1st the best
     (tests/app-numbers14.js), and the share stays for a larger group */
  const m = /export const shareW = (pc => [^;]+);/.exec(PLAYER), share = m ? eval(m[1]) : null;
  check('P57 In this league reads the percentile as a share for a group of 50 or more, never a place: top 10% at the 90th, bottom 30% at the 30th, top 1% at the 100th, bottom 1% at 0, in the meta face', !!share && share(90) === 'Top 10%' && share(30) === 'Bottom 30%' && share(100) === 'Top 1%' && share(0) === 'Bottom 1%' && share(50) === 'Top 50%' && !/<em>' \+ K\.ord\(pc\) \+ '<\/em>/.test(PLAYER) && /\.ps-lp em\{font:600 13px\/1\.35 var\(--f-ui\);color:var\(--tx2\);white-space:nowrap\}/.test(rd('src/css/60-sheets.css')), m && m[1]);
}
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
