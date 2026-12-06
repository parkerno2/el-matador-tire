// League parity with the FPL app (the FPL-parity push, 4 Dec 2026): League > Players (every player, sortable by any
// column, filtered by position, club, availability and minutes, over the season or the last 6 or 4 gameweeks played,
// totals or per 90; I, C, T and ICT only when the data has them), League > Moves (the league's waivers, free-agent
// signings and trades by gameweek, newest first, a trade shown as both sides) and the Draft board (the optional Draft
// Board tab, an empty state without it), the anonymous app-open counter (once per session, never without the web
// app's address, never on the demo or offline) and the commissioner's App opens in the menu (nobody else's).
// Plain Node: the modules run in a vm on a stub engine and a small fixture.
//   node tests/app-league-parity.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const ROOT = __dirname + '/../', MW = ROOT + 'fplgg/tools/matchweek/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const strip = src => src.replace(/^import [^\n]*\n/gm, '').replace(/^export (function|const|let|async function)/gm, '$1').replace(/^export \{[^}]*\};?\s*$/gm, '');
const HOLE = /NaN|undefined|null/, DASH = /[\u2013\u2014]/;
const near = (a, b) => a != null && b != null && Math.abs(a - b) < 1e-9;
const count = (h, re) => (h.match(re) || []).length;

/* ---------- the fixture: three clubs of the league, six players, gameweeks 1 to 8 played, 9 not kicked off ---------- */
const TEAMS = { 'Alpha FC': {}, 'Beta United': {}, 'Gamma Town': {} };
const PLR = [
  { Code: '1', Player: 'Keeper', Pos: 'GKP', Club: 'ARS', Owner: 'Alpha FC', Status: 'a', Form: '4.0' },
  { Code: '2', Player: 'Back', Pos: 'DEF', Club: 'LIV', Owner: 'FREE', Status: 'd', News: '75% chance of playing', Form: '2.5' },
  { Code: '3', Player: 'Midfield', Pos: 'MID', Club: 'ARS', Owner: 'Beta United', Status: 'a', Form: '6.0' },
  { Code: '4', Player: 'Striker', Pos: 'FWD', Club: 'MCI', Owner: 'Alpha FC', Status: 'a', Form: '7.5' },
  { Code: '5', Player: 'Bench', Pos: 'MID', Club: 'LIV', Owner: 'FREE', Status: 'i', Form: '0.0' },
  { Code: '6', Player: 'Cameo', Pos: 'FWD', Club: 'MCI', Owner: 'FREE', Status: 'a', Form: '1.0' },
];
/* one gameweek's line for a player: deterministic, different every week, nothing for Bench, one cameo minute for Cameo in GW8 */
function line(code, g) {
  const c = +code;
  if (c === 5) return null;
  if (c === 6) return g === 8 ? { Mins: 1, Pts: 5, G: 1, A: 0, CS: 0, Saves: 0, Bonus: 0, BPS: 20, DefCon: 0, xG: 0.4, xA: 0, Starts: 0 } : { Mins: 0, Pts: 0, G: 0, A: 0, CS: 0, Saves: 0, Bonus: 0, BPS: 0, DefCon: 0, xG: 0, xA: 0, Starts: 0 };
  const mins = c === 2 && g <= 3 ? 0 : 90 - (g % 3) * 10;
  return { Mins: mins, Pts: mins ? (c * 2 + g) % 13 : 0, G: mins ? (c + g) % 3 === 0 ? 1 : 0 : 0, A: mins ? (c * g) % 4 === 1 ? 1 : 0 : 0, CS: mins && c <= 2 && g % 2 ? 1 : 0, Saves: c === 1 ? g % 5 : 0,
    Bonus: mins ? (c + g) % 4 : 0, BPS: mins ? 10 + c * 3 + g : 0, DefCon: c === 2 ? g + 3 : c === 3 ? g % 4 : 0, xG: mins ? +((c * 0.07 + g * 0.01).toFixed(2)) : 0, xA: mins ? +((c * 0.05 + (g % 2) * 0.03).toFixed(2)) : 0, Starts: mins ? 1 : 0 };
}
/* GW Stats as the engine normalises it (D.gwsByGw), and as read (rows by name, with I, C, T and ICT when asked) */
function gwStats(gws) {
  const by = {}, rows = [];
  gws.forEach(g => {
    by[g] = {};
    PLR.forEach(p => {
      const l = g === 9 ? { Mins: 0, Pts: 0, G: 0, A: 0, CS: 0, Saves: 0, Bonus: 0, BPS: 0, DefCon: 0, xG: 0, xA: 0, Starts: 0 } : line(p.Code, g);
      if (!l) return;
      by[g][p.Code] = Object.assign({ Code: p.Code, GW: g, Player: p.Player, Pos: p.Pos, Club: p.Club, Owner: p.Owner, GC: 0, OG: 0, PS: 0, PM: 0, YC: 0, RC: 0, xGC: 0, Final: true }, l);
      const c = +p.Code;
      rows.push({ GW: String(g), Code: p.Code, Mins: String(l.Mins), I: String(l.Mins ? c * 2 + g : 0), C: String(l.Mins ? c + g : 0), T: String(l.Mins ? g : 0), ICT: String(l.Mins ? ((c * 3 + g * 3) / 10).toFixed(1) : 0) });
    });
  });
  return { by, rows };
}
const GWS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const sumOf = (code, gws, k) => gws.reduce((s, g) => { const l = g === 9 ? null : line(code, g); return s + (l ? l[k] : 0); }, 0);

function engine(opt = {}) {
  const G = gwStats(GWS), store = {}, session = opt.session || {};
  const plr = (opt.plr || PLR).map(p => Object.assign({}, p));
  const posts = [], authPosts = [];
  const ctx = {
    console, JSON, String, Date, Math, Number, Object, Array, Set, Map, RegExp, Boolean, isNaN, parseFloat, parseInt, Error, Promise, setTimeout,
    TEAMS, LOADED_AT: 1000, DEMO: !!opt.demo, PREVIEW: !!opt.preview,
    D: { gw: 9, plr, gwsByGw: G.by, api: opt.api === undefined ? 'https://script.example/exec' : opt.api, tx: opt.tx || [], gl: opt.gl || [], ro: opt.ro || [] },
    SEEN: opt.seen ? opt.seen(G) : {},
    num: v => +v || 0, fin: v => String(v).toUpperCase() === 'TRUE', dt: s => (s ? new Date(s) : null),
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: opt.noSession ? undefined : { getItem: k => (k in session ? session[k] : null), setItem: (k, v) => { session[k] = String(v); } },
    navigator: { onLine: opt.offline ? false : true },
    fetch: (url, o) => { posts.push({ url, body: JSON.parse(o.body), o }); return opt.fetchFails ? Promise.reject(new Error('Failed to fetch')) : Promise.resolve({ ok: true }); },
    authRead: () => opt.auth || null,
    authBuildReq: (action, fields) => Object.assign({ action }, fields || {}),
    authPost: req => { authPosts.push(req); return Promise.resolve(opt.usageReply || { ok: true, rows: [{ gw: 7, opens: 31 }, { gw: 9, opens: 12 }, { gw: 8, opens: 40 }] }); },
    isCommishTeam: () => !!(opt.auth && opt.commish && opt.auth.team === opt.commish),
    readTab: name => { ctx.__reads.push(name); return opt.board instanceof Error ? Promise.reject(opt.board) : Promise.resolve(opt.board || []); },
    __reads: [],
    document: { body: { dataset: { page: 'league', sub: 'players' } } },
  };
  ctx.window = ctx; ctx.MW = { render: () => { ctx.__renders = (ctx.__renders || 0) + 1; } }; ctx.window.MW = ctx.MW;
  ctx.UI = {
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    you: () => (opt.you === undefined ? 'Alpha FC' : opt.you), short: t => String(t).split(' ')[0], first: t => 'M' + String(t).split(' ')[0], club: c => ({ ARS: 'Arsenal', LIV: 'Liverpool', MCI: 'Man City' }[c] || c),
    crest: (t, px) => (TEAMS[t] ? '<i class="cr" data-t="' + t + '" data-px="' + px + '"></i>' : ''), face: (p, px) => '<span class="fc-i" data-c="' + ((p && p.Code) || '') + '"></span>',
    icon: (n, px) => '<svg data-icon="' + n + '" width="' + px + '"></svg>', day: d => d.toISOString().slice(0, 10),
    player: c => plr.find(p => String(p.Code) === String(c)) || null,
    sh: (t, o = {}) => '<div class="sh"><h2>' + t + '</h2>' + (o.aside ? '<span class="aside">' + o.aside + '</span>' : '') + '</div>', empty: (t, s) => '<div class="empty"><b>' + t + '</b>' + (s || '') + '</div>',
  };
  vm.createContext(ctx);
  /* each module in its own scope (they share names such as esc), its exports put on the context */
  const load = (f, names) => vm.runInContext('(function () {\n' + strip(rd(f)) + '\n;Object.assign(globalThis, { ' + names + ' });\n})();', ctx);
  load('src/pages/team/players.js', 'PL, COLS, RANGES, POSS, AVAIL, MINS, save, plrHas, gwsHas, activeCols, playedGws, rangeGws, rangeLabel, rangeStats, value, fmt, plRows, sortKey, playersPage, setSort, setPer90, mountPlayers');
  load('src/pages/league/moves.js', 'names, isTrade, result, moveRows, codeFor, tradeOther, moveRow, DB, BOARD_COLS, boardOf, draftWanted, draftBoard, movesPage, mountMoves');
  load('src/usage.js', 'HIT_KEY, countOpen, U, usageWanted, usageHTML');
  ctx.__posts = posts; ctx.__authPosts = authPosts; ctx.__session = session; ctx.__store = store;
  return ctx;
}
const st = (o = {}) => Object.assign({ range: 'season', per90: false, pos: 'ALL', club: '', avail: 'all', min: 0, sort: 'pts', dir: -1, n: 50, q: '' }, o);
const row = (rows, code) => rows.find(r => r.code === code);
const tick = () => new Promise(r => setImmediate(r));

(async () => {
/* ---------- R the ranges ---------- */
console.log('--- R the ranges');
let E = engine();
check('R1 the gameweeks played are 1 to 8: GW9 has no minute yet and is left out', E.playedGws().join() === '1,2,3,4,5,6,7,8', E.playedGws().join());
check('R2 Season is every played gameweek, Last 6 the last six, Last 4 the last four, each labelled', E.rangeGws('season').join() === '1,2,3,4,5,6,7,8' && E.rangeGws('l6').join() === '3,4,5,6,7,8' && E.rangeGws('l4').join() === '5,6,7,8'
  && E.rangeLabel(E.rangeGws('season')) === 'GW1-8' && E.rangeLabel(E.rangeGws('l6')) === 'GW3-8' && E.rangeLabel(E.rangeGws('l4')) === 'GW5-8' && E.rangeLabel([4]) === 'GW4' && E.rangeLabel([]) === '');
const all8 = [1, 2, 3, 4, 5, 6, 7, 8], l6 = [3, 4, 5, 6, 7, 8], l4 = [5, 6, 7, 8];
const keys = [['pts', 'Pts'], ['mins', 'Mins'], ['starts', 'Starts'], ['g', 'G'], ['a', 'A'], ['xg', 'xG'], ['xa', 'xA'], ['bps', 'BPS'], ['bonus', 'Bonus'], ['defcon', 'DefCon'], ['cs', 'CS'], ['saves', 'Saves']];
const sumsOk = (range, gws) => ['1', '2', '3', '4', '6'].every(c => { const s = E.rangeStats(range).by[c]; return keys.every(([k, f]) => near(s[k], sumOf(c, gws, f))); });
check('R3 Season sums every figure over GW1 to GW8, per player', sumsOk('season', all8));
check('R4 Last 6 sums GW3 to GW8 and Last 4 GW5 to GW8, per player', sumsOk('l6', l6) && sumsOk('l4', l4));
check('R5 a player without a GW Stats row (Bench) sums to zero and still lists', !E.rangeStats('season').by['5'] && row(E.plRows(st()), '5') && row(E.plRows(st()), '5').v.pts === 0);
let R = E.plRows(st());
check('R6 the rows carry the range\'s figures: points, minutes, starts, xGI as xG plus xA, form as the Players tab has it', near(row(R, '3').v.pts, sumOf('3', all8, 'Pts')) && near(row(R, '3').v.mins, sumOf('3', all8, 'Mins')) && near(row(R, '3').v.starts, sumOf('3', all8, 'Starts'))
  && near(row(R, '3').v.xgi, sumOf('3', all8, 'xG') + sumOf('3', all8, 'xA')) && row(R, '3').v.form === 6 && row(R, '4').v.form === 7.5);
R = E.plRows(st({ range: 'l4' }));
check('R7 Last 4 changes the figures, form stays FPL\'s own', near(row(R, '4').v.pts, sumOf('4', l4, 'Pts')) && row(R, '4').v.pts !== sumOf('4', all8, 'Pts') && row(R, '4').v.form === 7.5);

/* ---------- P per 90 ---------- */
console.log('--- P per 90');
R = E.plRows(st({ per90: true }));
const m3 = sumOf('3', all8, 'Mins');
check('P1 per 90 is the total times 90 over the minutes, for points, goals, xG, xGI, BPS, bonus, DefCon, clean sheets and saves', near(row(R, '3').v.pts, sumOf('3', all8, 'Pts') * 90 / m3) && near(row(R, '3').v.g, sumOf('3', all8, 'G') * 90 / m3)
  && near(row(R, '3').v.xg, sumOf('3', all8, 'xG') * 90 / m3) && near(row(R, '3').v.xgi, (sumOf('3', all8, 'xG') + sumOf('3', all8, 'xA')) * 90 / m3) && near(row(R, '3').v.bps, sumOf('3', all8, 'BPS') * 90 / m3)
  && near(row(R, '2').v.defcon, sumOf('2', all8, 'DefCon') * 90 / sumOf('2', all8, 'Mins')) && near(row(R, '1').v.saves, sumOf('1', all8, 'Saves') * 90 / sumOf('1', all8, 'Mins')) && near(row(R, '1').v.cs, sumOf('1', all8, 'CS') * 90 / sumOf('1', all8, 'Mins')));
check('P2 minutes, starts and form are never per 90', row(R, '3').v.mins === m3 && row(R, '3').v.starts === sumOf('3', all8, 'Starts') && row(R, '3').v.form === 6);
check('P3 a player without a minute has no per-90 figure (shown as a dash), never a division by zero', row(R, '5').v.pts === null && E.fmt(E.COLS[0], null, st({ per90: true })) === '-');
check('P4 the cameo: 5 points in 1 minute is 450 per 90, exactly', near(row(R, '6').v.pts, 450));
check('P5 figures print with their decimals: points whole as a total and one place per 90, xG two places, ICT one', E.fmt(E.COLS[0], 37, st()) === '37' && E.fmt(E.COLS[0], 4.444, st({ per90: true })) === '4.4' && E.fmt(E.COLS.find(c => c.k === 'xg'), 1.234, st()) === '1.23' && E.fmt(E.COLS.find(c => c.k === 'ict'), 12.34, st()) === '12.3' && E.fmt(E.COLS.find(c => c.k === 'mins'), 450, st({ per90: true })) === '450');
E.PL.min = 0; E.setPer90(true);
check('P6 turning per 90 on raises the minimum to 90 minutes (a cameo is not 450 a game), and it stays when lowered after', E.PL.per90 === true && E.PL.min === 90 && (() => { E.PL.min = 1; E.setPer90(true); return E.PL.min === 90; })() && (() => { E.PL.min = 180; E.setPer90(true); return E.PL.min === 180; })());
E.setPer90(false); E.PL.min = 0;

/* ---------- S sorting ---------- */
console.log('--- S sorting');
const order = rows => rows.map(r => r.code).join();
const ptsS = c => sumOf(c, all8, 'Pts');
R = E.plRows(st());
check('S1 the default is points, highest first', R.every((r, i) => !i || R[i - 1].v.pts >= r.v.pts) && R[0].v.pts === Math.max(...PLR.map(p => ptsS(p.Code))), order(R));
check('S2 any column sorts: minutes, xG, BPS, DefCon, saves, each highest first', ['mins', 'xg', 'bps', 'defcon', 'saves'].every(k => { const r = E.plRows(st({ sort: k })); return r.every((x, i) => !i || r[i - 1].v[k] >= x.v[k]); }));
check('S3 the direction flips: lowest first', (() => { const r = E.plRows(st({ sort: 'mins', dir: 1 })); return r.every((x, i) => !i || r[i - 1].v.mins <= x.v.mins); })());
check('S4 the name sorts A to Z, and back', order(E.plRows(st({ sort: 'name', dir: 1 }))) === '2,5,6,1,3,4' && order(E.plRows(st({ sort: 'name', dir: -1 }))) === '4,3,1,6,5,2');
check('S5 ties break on points, then the name', (() => { const r = E.plRows(st({ sort: 'saves' })); const zero = r.filter(x => x.v.saves === 0); return zero.every((x, i) => !i || zero[i - 1].pts > x.pts || (zero[i - 1].pts === x.pts && zero[i - 1].p.Player <= x.p.Player)); })());
check('S6 per 90, a player without a minute sorts last both ways', (() => { const a = E.plRows(st({ per90: true })), b = E.plRows(st({ per90: true, dir: 1 })); return a[a.length - 1].code === '5' && b[b.length - 1].code === '5'; })());
E.PL.sort = 'pts'; E.PL.dir = -1;
E.setSort('pts'); const d1 = E.PL.dir; E.setSort('mins'); const s2 = [E.PL.sort, E.PL.dir]; E.setSort('name'); const s3 = [E.PL.sort, E.PL.dir];
check('S7 tapping the sorted header flips it; a new column starts highest first, the name A to Z', d1 === 1 && s2.join() === 'mins,-1' && s3.join() === 'name,1');
check('S8 a sort on a column this range does not show falls back to points', E.sortKey(st({ sort: 'ict' }), E.activeCols('season')) === 'pts' && order(E.plRows(st({ sort: 'ict' }))) === order(E.plRows(st())));

/* ---------- F filters ---------- */
console.log('--- F filters');
const codes = o => E.plRows(st(o)).map(r => r.code).sort().join();
check('F1 position', codes({ pos: 'FWD' }) === '4,6' && codes({ pos: 'GKP' }) === '1' && codes({ pos: 'MID' }) === '3,5');
check('F2 club', codes({ club: 'ARS' }) === '1,3' && codes({ club: 'MCI' }) === '4,6');
check('F3 availability: free agents are the players no club of the league owns, owned the rest (wave 6: My squad went, the Squad tab is yours)', codes({ avail: 'free' }) === '2,5,6' && codes({ avail: 'owned' }) === '1,3,4' && codes({ avail: 'all' }) === '1,2,3,4,5,6');
check('F4 minimum minutes over the range', codes({ min: 1 }) === '1,2,3,4,6' && codes({ min: 90 }) === '1,2,3,4' && codes({ min: 600 }) === '1,3,4' && codes({ min: 300, range: 'l4' }) === '1,2,3,4');
check('F5 filters combine', codes({ pos: 'FWD', avail: 'free' }) === '6' && codes({ club: 'LIV', min: 1 }) === '2');
const Enone = engine({ you: null });
check('F6 availability is one pill row, All / Free agents / Owned (My team > Players, wave 6); a kept "My squad" from before reads as All', /data-plav="all"[^>]*>All<\/button><button type="button" data-plav="free"[^>]*>Free agents<\/button><button type="button" data-plav="owned"[^>]*>Owned<\/button>/.test(E.playersPage()) && !/value="mine"|>My squad</.test(E.playersPage()) && (() => { Enone.PL.avail = 'mine'; Enone.playersPage(); return Enone.PL.avail === 'all'; })());
check('F7 the search box (from the old Transfers list) narrows the table by name', codes({ q: 'stri' }) === '4' && codes({ q: 'ba' }) === '2' && codes({ q: '' }) === '1,2,3,4,5,6' && /id="tm-plq"/.test(E.playersPage()));

/* ---------- I, C, T and ICT only when the data has them ---------- */
console.log('--- I the ICT columns');
const ictOf = cols => cols.filter(c => ['i', 'c', 't', 'ict'].includes(c.k)).map(c => c.l).join();
check('I1 the demo\'s data (no I, C, T or ICT in either tab): the four columns are hidden in every range, and no header names them', ictOf(E.activeCols('season')) === '' && ictOf(E.activeCols('l6')) === '' && !/>ICT<|>I<\/button>|aria-label="Sort by influence"/.test(E.playersPage()));
check('I2 the other columns are all there: Pts, Mins, Starts, Form, G, A, xG, xA, xGI, BPS, Bonus, DefCon, CS, Saves', E.activeCols('season').map(c => c.l).join() === 'Pts,Mins,Starts,Form,G,A,xG,xA,xGI,BPS,Bonus,DefCon,CS,Saves');
const withP = PLR.map(p => Object.assign({}, p, { I: String(+p.Code * 10), C: String(+p.Code * 5), T: String(+p.Code * 2), ICT: String((+p.Code * 1.7).toFixed(1)) }));
const Ep = engine({ plr: withP, seen: () => ({ Players: { cols: Object.keys(withP[0]), rows: null } }) });
check('I3 the Players tab\'s season totals only: the columns show for the season, read from the tab, and hide for the last weeks', ictOf(Ep.activeCols('season')) === 'I,C,T,ICT' && ictOf(Ep.activeCols('l4')) === '' && row(Ep.plRows(st()), '3').v.i === 30 && near(row(Ep.plRows(st()), '3').v.ict, 5.1) && /aria-label="Sort by ICT index"/.test(Ep.playersPage()));
const Eg = engine({ seen: G => ({ 'GW Stats': { cols: ['GW', 'Code', 'Mins', 'I', 'C', 'T', 'ICT'], rows: G.rows } }) });
const ictSum = (c, gws, k) => gws.reduce((s, g) => { const l = line(c, g); if (!l || !l.Mins) return s; const n = +c; return s + (k === 'I' ? n * 2 + g : k === 'C' ? n + g : k === 'T' ? g : +((n * 3 + g * 3) / 10).toFixed(1)); }, 0);
check('I4 GW Stats per gameweek: the columns show in every range, summed over the range', ictOf(Eg.activeCols('l4')) === 'I,C,T,ICT' && near(row(Eg.plRows(st({ range: 'l4' })), '4').v.i, ictSum('4', l4, 'I')) && near(row(Eg.plRows(st({ range: 'l6' })), '3').v.c, ictSum('3', l6, 'C')) && near(row(Eg.plRows(st()), '3').v.ict, ictSum('3', all8, 'ICT')));
check('I5 per 90 applies to them as to the rest', near(row(Eg.plRows(st({ per90: true, range: 'l4' })), '4').v.t, ictSum('4', l4, 'T') * 90 / sumOf('4', l4, 'Mins')));
const Eb = engine({ plr: withP, seen: G => ({ Players: { cols: Object.keys(withP[0]), rows: null }, 'GW Stats': { cols: ['GW', 'Code', 'Mins', 'I', 'C', 'T', 'ICT'], rows: G.rows } }) });
check('I6 both tabs: the season reads the Players tab\'s totals (FPL\'s own), the last weeks the gameweeks', row(Eb.plRows(st()), '3').v.i === 30 && near(row(Eb.plRows(st({ range: 'l6' })), '3').v.i, ictSum('3', l6, 'I')));
const noForm = PLR.map(p => { const o = Object.assign({}, p); delete o.Form; return o; });
check('I7 a Players tab without Form hides the Form column', !engine({ plr: noForm }).activeCols('season').some(c => c.k === 'form'));

/* ---------- H the page ---------- */
console.log('--- H the page');
E.PL.range = 'season'; E.PL.per90 = false; E.PL.pos = 'ALL'; E.PL.club = ''; E.PL.avail = 'all'; E.PL.min = 0; E.PL.sort = 'pts'; E.PL.dir = -1;
let H = E.playersPage();
check('H1 one table in a sideways-scrolling region, the name column held in place (class nm), a sortable header per column', /class="card lg-pl"><div class="sc" tabindex="0" role="region" aria-label="Players, scrolls sideways">/.test(H) && count(H, /<th scope="row" class="nm">/g) === 6 && count(H, /data-plsort="/g) === 15 && /<th scope="col" class=" on" aria-sort="descending"><button type="button" data-plsort="pts"/.test(H));
check('H2 every row opens the player sheet, the row and the name alike', PLR.every(p => H.includes('<tr data-open="player:' + p.Code + '"') && H.includes('<button type="button" data-open="player:' + p.Code + '"')));
check('H3 the controls: Season, Last 6, Last 4; Total, Per 90; the positions; availability, club and minutes', ['data-plrange="season"', 'data-plrange="l6"', 'data-plrange="l4"', 'data-pl90="tot"', 'data-pl90="p90"', 'data-plpos="GKP"', 'data-plpos="FWD"', 'data-plav', 'data-plclub', 'data-plmin', '>Free agents<', '>Owned<', '>Arsenal<', '>90+ min<'].every(x => H.includes(x)));
check('H4 the range is named in the header, the count above the table', /<h2>Players<\/h2><span class="aside">GW1-8<\/span>/.test(H) && /<p class="lg-plc"><span class="n">6<\/span> players<\/p>/.test(H));
check('H5 the followed team\'s players are marked, a free agent says so', count(H, /<tr data-open="player:\d+" tabindex="-1" class="you">/g) === 2 && /· Free<\/span>/.test(H));
check('H6 nothing unworked or dashed in the page: no NaN, undefined or null, no em or en dash', !HOLE.test(H.replace(/data-[a-z0-9]+="[^"]*"/g, '')) && !DASH.test(H));
E.PL.pos = 'GKP'; E.PL.club = 'MCI';
check('H7 filters that match nobody say so', /Nobody fits all of that/.test(E.playersPage()));
E.PL.pos = 'ALL'; E.PL.club = 'XXX';
check('H7b a kept club that is not in the data any more is dropped, not left filtering on nothing', count(E.playersPage(), /<tr data-open/g) === 6 && E.PL.club === '');
const Ebig = engine({ plr: Array.from({ length: 130 }, (_, i) => ({ Code: String(1000 + i), Player: 'P' + i, Pos: 'MID', Club: 'ARS', Owner: 'FREE', Status: 'a', Form: '1.0' })) });
check('H8 fifty rows at a time, with a button for the next fifty', count(Ebig.playersPage(), /<tr data-open/g) === 50 && /data-plmore>Show 50 more</.test(Ebig.playersPage()) && (() => { Ebig.PL.n = 100; return count(Ebig.playersPage(), /<tr data-open/g) === 100 && /Show 30 more/.test(Ebig.playersPage()); })());
check('H9 no player data, an empty state', /No players yet/.test(engine({ plr: [] }).playersPage()));
check('H10 per 90 says so in the count line and the header labels', (() => { E.PL.per90 = true; E.PL.min = 90; const h = E.playersPage(); E.PL.per90 = false; E.PL.min = 0; return /per 90 minutes/.test(h) && /aria-label="Sort by points per 90"/.test(h) && /aria-label="Sort by minutes"/.test(h); })());

/* ---------- M the moves ---------- */
console.log('--- M the moves');
const TX = [
  { GW: '7', Team: 'Beta United', In: 'Back', Out: 'Bench', Type: 'Waiver', Result: 'Accepted', 'When (UTC)': '2026-10-01T10:00:00Z' },
  { GW: '8', Team: 'Alpha FC', In: 'Cameo', Out: 'Keeper', Type: 'Free agent', Result: 'Accepted', 'When (UTC)': '2026-10-09T09:00:00Z' },
  { GW: '8', Team: 'Gamma Town', In: 'Striker', Out: 'Back', Type: 'Waiver', Result: 'Denied \u2014 invalid', 'When (UTC)': '2026-10-08T10:00:00Z' },
  { GW: '9', Team: 'Alpha FC', In: 'Midfield, Bench', Out: 'Striker', Type: 'Trade', Result: 'Accepted', 'When (UTC)': '2026-10-15T10:00:00Z' },
];
const GL = [
  { GW: '8', Team: 'Beta United', Player: 'Midfield', Code: '3' }, { GW: '8', Team: 'Beta United', Player: 'Bench', Code: '5' }, { GW: '8', Team: 'Alpha FC', Player: 'Striker', Code: '4' },
  { GW: '7', Team: 'Gamma Town', Player: 'Midfield', Code: '3' },
];
let M = engine({ tx: TX, gl: GL, ro: [{ Team: 'Beta United', Player: 'Striker' }, { Team: 'Alpha FC', Player: 'Midfield' }] });
check('M1 newest first: the gameweek, then the time within it', M.moveRows().map(t => t.GW + ' ' + t.Team).join('; ') === '9 Alpha FC; 8 Alpha FC; 8 Gamma Town; 7 Beta United');
check('M2 a trade\'s other club is whose squad held what the proposer received in the gameweek before (GW Log)', M.tradeOther(TX[3]) === 'Beta United');
let T = M.moveRow(TX[3], 'Alpha FC');
check('M3 a trade shows both sides: each club with what it received', /<b>Trade<\/b>/.test(T) && count(T, /class="side"/g) === 2 && /data-open="manager:Alpha FC"[\s\S]*?<span class="in"><i class="chip good">IN<\/i><span class="pn" data-open="player:3">Midfield<\/span>, <span class="pn" data-open="player:5">Bench<\/span><\/span>[\s\S]*?data-open="manager:Beta United"[\s\S]*?<span class="in"><i class="chip good">IN<\/i><span class="pn" data-open="player:4">Striker<\/span>/.test(T), T.slice(0, 400));
check('M4 "Trade" is said once, the day beside it; an accepted move does not say Accepted (the consistency pass, 5 Dec 2026)', count(T, /Trade/g) === 1 && /<span class="sub">2026-10-15<\/span>/.test(T) && !/Accepted/.test(T));
const M2 = engine({ tx: TX, gl: [], ro: [{ Team: 'Beta United', Player: 'Striker' }] });
check('M5 without the GW Log, the other club is who holds what the proposer gave (an accepted trade)', M2.tradeOther(TX[3]) === 'Beta United');
const rejected = Object.assign({}, TX[3], { Result: 'Rejected' });
const M3 = engine({ tx: [rejected], gl: [], ro: [{ Team: 'Beta United', Player: 'Midfield' }, { Team: 'Beta United', Player: 'Bench' }] });
check('M6 a trade that did not go through: the other club still holds what was asked for; the row reads quieter', M3.tradeOther(rejected) === 'Beta United' && /class="lg-mv no you tr"/.test(M3.moveRow(rejected, 'Alpha FC')) && /<span class="loss-c">Rejected<\/span>/.test(M3.moveRow(rejected, 'Alpha FC')));
const M4 = engine({ tx: [TX[3]], gl: [], ro: [] });
T = M4.moveRow(TX[3], 'Gamma Town');
check('M7 when nobody can be named for the other side, the proposer\'s row says what came in and what went out', M4.tradeOther(TX[3]) === null && /<span class="in"><i class="chip good">IN<\/i>/.test(T) && /<span class="out"><i class="chip bad">OUT<\/i>/.test(T) && !/class="side"/.test(T));
T = M.moveRow(TX[2], 'Alpha FC');
check('M8 a waiver: the team, the type, the result in words (no dash from the data), the day, in and out', /Waiver · <span class="loss-c">Denied, invalid<\/span> · 2026-10-08/.test(T) && /class="lg-mv no"/.test(T) && /<i class="chip good">IN<\/i><span class="pn" data-open="player:4">Striker<\/span>/.test(T) && !DASH.test(T));
check('M9 result(): raw codes and dashes never reach the screen; accepted and processed are good, offered is pending', M.result('xx').main === 'Denied' && M.result('Denied \u2013 drop gone').main === 'Denied, drop gone' && M.result('Processed').ok && M.result('Offered').pend && !M.result('Withdrawn').ok);
check('M10 a name two players share goes to the one the team had (GW Log), else the one it owns', (() => { const Ed = engine({ plr: PLR.concat([{ Code: '77', Player: 'Midfield', Pos: 'MID', Club: 'LIV', Owner: 'Gamma Town' }]), gl: [{ GW: '3', Team: 'Beta United', Player: 'Midfield', Code: '3' }] }); return Ed.codeFor('Midfield', 'Beta United') === '3' && Ed.codeFor('Midfield', 'Gamma Town') === '77' && Ed.codeFor('Midfield', '') === ''; })());
let Hm = M.movesPage([]);
check('M11 the page: Moves on, gameweek headings newest first, the count with the trades, the followed team marked', /<a href="#\/league\/moves" class="on" aria-current="page">Moves<\/a><a href="#\/league\/moves\/draft">Draft<\/a>/.test(Hm) && Hm.indexOf('Gameweek <span class="n">9</span>') < Hm.indexOf('Gameweek <span class="n">8</span>') && /4 moves, 1 trade/.test(Hm) && /class="lg-mv you"/.test(Hm) && !HOLE.test(Hm.replace(/data-[a-z0-9]+="[^"]*"/g, '')) && !DASH.test(Hm));
check('M12 no moves, an empty state', /No moves yet/.test(engine({ tx: [] }).movesPage([])));
const many = Array.from({ length: 55 }, (_, i) => ({ GW: String(1 + (i % 9)), Team: 'Alpha FC', In: 'Back', Out: 'Bench', Type: 'Free agent', Result: 'Accepted', 'When (UTC)': '2026-09-0' + (1 + (i % 9)) + 'T10:00:00Z' }));
check('M13 forty moves at a time, then Show all', (() => { const e = engine({ tx: many }); const h = e.movesPage([]); return count(h, /<div class="lg-mv[ "]/g) === 40 && /data-mvall>Show all 55</.test(h); })());

/* ---------- B the draft board ---------- */
console.log('--- B the draft board');
const BOARD = [
  { Overall: '2', Round: '1', Pick: '2', Team: 'Beta United', Player: 'Striker', Pos: 'FWD', Club: 'MCI', 'FPL rank': '3' },
  { Overall: '1', Round: '1', Pick: '1', Team: 'Alpha FC', Player: 'Midfield', Pos: 'MID', Club: 'ARS', 'FPL rank': '1' },
  { Overall: '3', Round: '2', Pick: '1', Team: 'Beta United', Player: 'Keeper', Pos: 'GKP', Club: 'ARS', 'FPL rank': '40' },
];
let Bd = engine({ board: [] });
Bd.document.body.dataset.sub = 'moves';
check('B1 boardOf: no rows, no board; another sheet\'s rows (gviz answers an unknown tab with the first sheet) are refused', Bd.boardOf([]).length === 0 && Bd.boardOf(null).length === 0 && Bd.boardOf([{ Rank: '1', Team: 'Alpha FC', Manager: 'X', Grade: 'A' }]).length === 0 && Bd.BOARD_COLS.join() === 'Round,Pick,Team,Player');
check('B2 boardOf: the picks in order', Bd.boardOf(BOARD).map(r => r.overall + ' ' + r.player).join('; ') === '1 Midfield; 2 Striker; 3 Keeper');
let Hd = Bd.movesPage(['draft']);
check('B3 the board is read once it is opened, through the engine\'s tab reader, and says it is loading meanwhile', Bd.__reads.join() === 'Draft Board' && /Loading the draft board/.test(Hd) && /<a href="#\/league\/moves\/draft" class="on" aria-current="page">Draft<\/a>/.test(Hd));
await tick(); await tick();
Hd = Bd.movesPage(['draft']);
check('B4 a missing or empty Draft Board tab is an empty state, and the page was redrawn when the read landed', /No draft board yet/.test(Hd) && Bd.__renders >= 1);
check('B5 an empty board is asked again only after a minute', Bd.draftWanted() === false && Bd.__reads.length === 1 && (() => { Bd.DB.at -= 61e3; return Bd.draftWanted() === true && Bd.__reads.length === 2; })());
const Bf = engine({ board: new Error('Draft Board timed out') });
Bf.movesPage(['draft']); await tick(); await tick();
check('B6 a failed read is the empty state too, never an error', /No draft board yet/.test(Bf.movesPage(['draft'])));
const Bg = engine({ board: [{ Rank: '1', Team: 'Alpha FC', Manager: 'X', Grade: 'A' }] });
Bg.movesPage(['draft']); await tick(); await tick();
check('B7 the first sheet answered for a missing tab: the empty state, none of its rows', /No draft board yet/.test(Bg.movesPage(['draft'])) && !/Grade/.test(Bg.movesPage(['draft'])));
const Bo = engine({ board: BOARD });
Bo.movesPage(['draft']); await tick(); await tick();
Hd = Bo.movesPage(['draft']);
check('B8 the board: every round, every pick in order, the picking club, the player opening his sheet, yours marked', /2 rounds, 3 picks/.test(Hd) && Hd.indexOf('Round <span class="n">1</span>') < Hd.indexOf('Round <span class="n">2</span>') && Hd.indexOf('>Midfield<') < Hd.indexOf('>Striker<') && /data-open="player:3"/.test(Hd) && /data-open="player:4"/.test(Hd) && count(Hd, /<div class="r you"/g) === 1 && !HOLE.test(Hd.replace(/data-[a-z0-9]+="[^"]*"/g, '')));
const Bdemo = engine({ demo: true, board: BOARD });
check('B9 the demo (its snapshot has no board): the empty board, and no request for a file that is not there', /No draft board yet/.test(Bdemo.movesPage(['draft'])) && Bdemo.__reads.length === 0);

/* ---------- U the app-open counter ---------- */
console.log('--- U the app-open counter');
let Uc = engine();
check('U1 the first call posts one hit: the action and the gameweek, nothing else', Uc.countOpen() === true && Uc.__posts.length === 1 && JSON.stringify(Uc.__posts[0].body) === '{"action":"hit","gw":9}' && Uc.__posts[0].url === 'https://script.example/exec' && Uc.__posts[0].o.method === 'POST');
check('U2 once per app open: a redraw, a tab switch or a refresh never counts again', Uc.countOpen() === false && Uc.countOpen() === false && Uc.__posts.length === 1);
const sess = {}; const Ua = engine({ session: sess }); Ua.countOpen();
const Ub = engine({ session: sess });
check('U3 the guard lives in sessionStorage: the same session in a fresh page load does not count again', sess[Ua.HIT_KEY] === '9' && Ub.countOpen() === false && Ub.__posts.length === 0);
check('U4 never without the web app\'s address (the demo has none)', (() => { const e = engine({ api: '' }); return e.countOpen() === false && e.__posts.length === 0 && !Object.keys(e.__session).length; })());
check('U5 never on the demo or the preview build', (() => { const a = engine({ demo: true }), b = engine({ preview: true }); return a.countOpen() === false && b.countOpen() === false && !a.__posts.length && !b.__posts.length; })());
check('U6 never offline, and an offline open still counts once the phone is back online in the same session', (() => { const s = {}; const e = engine({ offline: true, session: s }); const r1 = e.countOpen(); e.navigator.onLine = true; const r2 = e.countOpen(); return r1 === false && r2 === true && e.__posts.length === 1; })());
check('U7 a failed post is silent', (() => { const e = engine({ fetchFails: true }); let ok = true; try { ok = e.countOpen() === true; } catch (x) { ok = false; } return ok; })());
check('U8 without sessionStorage it still counts once per page load', (() => { const e = engine({ noSession: true }); return e.countOpen() === true && e.countOpen() === false && e.__posts.length === 1; })());

/* ---------- C the commissioner's App opens ---------- */
console.log('--- C the commissioner gate');
const COMMISH = 'Alpha FC';
let C = engine({ auth: { team: 'Beta United', token: 't-beta' }, commish: COMMISH });
check('C1 another manager signed in: nothing is asked and nothing shows', C.usageWanted() === false && C.__authPosts.length === 0 && C.usageHTML() === '');
C = engine({ auth: null, commish: COMMISH });
check('C2 nobody signed in (following the commissioner\'s team is not enough): nothing', C.usageWanted() === false && C.__authPosts.length === 0 && C.usageHTML() === '');
C = engine({ auth: { team: COMMISH, token: 't-alpha' }, commish: COMMISH });
let drew = 0;
check('C3 the commissioner signed in: one usage request with his sign-in', C.usageWanted(() => { drew++; }) === true && C.__authPosts.length === 1 && JSON.stringify(C.__authPosts[0]) === '{"action":"usage","team":"Alpha FC","token":"t-alpha"}');
await tick(); await tick();
let Hu = C.usageHTML();
check('C4 then the menu card: App opens per gameweek, newest first, the figures as served', drew === 1 && /<h2>App opens<\/h2>/.test(Hu) && Hu.indexOf('Gameweek <span class="n">9</span>') < Hu.indexOf('Gameweek <span class="n">8</span>') && Hu.indexOf('Gameweek <span class="n">8</span>') < Hu.indexOf('Gameweek <span class="n">7</span>') && /<b class="n">40<\/b>/.test(Hu) && /<b class="n">12<\/b>/.test(Hu) && /<b class="n">31<\/b>/.test(Hu));
check('C5 asked at most once a minute', C.usageWanted() === false && C.__authPosts.length === 1);
const Cno = engine({ auth: { team: COMMISH, token: 't-alpha' }, commish: COMMISH, usageReply: { ok: false, error: 'commissioner only' } });
Cno.usageWanted(); await tick(); await tick();
check('C6 the web app says no: nothing shows', Cno.usageHTML() === '');
check('C7 signed out afterwards: the card goes', (() => { C.authRead = () => null; return C.usageHTML() === ''; })());
const Cd = engine({ auth: { team: COMMISH, token: 't-alpha' }, commish: COMMISH, demo: true });
check('C8 never on the demo', Cd.usageWanted() === false && Cd.__authPosts.length === 0);

/* ---------- W the wiring ---------- */
console.log('--- W the wiring');
const LEAGUE = rd('src/pages/league.js'), MAIN = rd('src/main.js'), MENU = rd('src/sheets/menu.js'), TABS = rd('src/data/tabs.js');
const STATS = rd('src/css/65-stats.css'), LCSS = rd('src/css/40-league.css');
const AUD = fs.readFileSync(ROOT + 'fplgg/tools/contrast/audit.js', 'utf8'), GAL = fs.readFileSync(ROOT + 'fplgg/tools/gallery/gallery.js', 'utf8');
const TEAMJS = rd('src/pages/team.js');
check('W1 League has Moves after MOTM (Parker, 6 Dec 2026: Manager of the Month its own tab, the results under the table, #/league/results on the Table); Players is My team\'s since wave 6 (rendered and mounted there, #/league/players lands on it)', /\{ id: 'overview', label: 'Table' \}, \{ id: 'motm', label: 'MOTM' \}, \{ id: 'moves', label: 'Moves' \}/.test(LEAGUE) && !/label: 'Results'/.test(LEAGUE) && /alias: \{ money: 'overview', results: 'overview' \}/.test(LEAGUE) && /case 'motm': body = motmPage\(scoresGrid\(\)\); break;/.test(LEAGUE) && /default: body = overview\(results\(\)\);/.test(LEAGUE) && /if \(sub === 'overview' \|\| sub === 'motm'\) mountResults\(root\);/.test(LEAGUE) && !/playersPage/.test(LEAGUE) && /case 'moves': body = movesPage\(args\); break;/.test(LEAGUE) && /if \(sub === 'moves'\) mountMoves\(root\);/.test(LEAGUE)
  && /players: t => claimCard\(\) \+ playersPage\(\) \+ yourMoves\(t\)/.test(TEAMJS) && /if \(sub === 'players'\) mountPlayers\(root\);/.test(TEAMJS) && /'league\/players': \['team', 'players'\]/.test(MAIN));
check('W2 main.js counts the open once the data (and so the web app\'s address) has loaded', /import \{ countOpen \} from '\.\/usage\.js';/.test(MAIN) && /loadData\(quiet\)\.then\(\(\) => \{ BUSY = false; flushErrors\(\); render\(\{ keepScroll: true \}\); showIntro\(FRESH\); countOpen\(\);/.test(MAIN));
check('W3 the menu holds the commissioner\'s card and asks for it when it opens', /import \{ usageHTML, usageWanted \} from '\.\.\/usage\.js';/.test(MENU) && /'<div data-usage>' \+ usageHTML\(\) \+ '<\/div>'/.test(MENU) && /usageWanted\(\(\) => \{ const u = el\.querySelector\('\[data-usage\]'\); if \(u\) u\.innerHTML = usageHTML\(\); \}\);/.test(MENU));
check('W4 the tab reader keeps each tab\'s columns and the GW Stats rows as read (SEEN)', /export const SEEN = \{\};/.test(TABS) && /SEEN\[name\] = \{ cols: \(cols \|\| \[\]\)\.map\(String\), rows: name === 'GW Stats' \? rows : null \};/.test(TABS));
check('W5 the Draft Board tab is read by the engine\'s tab reader, not added to the guarded list (TABS) the Supabase function and the parity report mirror', /readTab\('Draft Board'\)/.test(rd('src/pages/league/moves.js')) && !/'Draft Board'/.test(TABS));
check('W6 Players reads in My team on the palette\'s own surfaces (the 65-stats.css scope is handed back under a palette in any case)', /html\[data-pal\] main\.lgx-stats,html\[data-pal\] main\.lgx-players(?:,html\[data-pal\] \.md-stats)?\{--base:inherit/.test(rd('src/css/03-palettes.css')) && /class="card lg-pl"/.test(E.playersPage()));
check('W7 the contrast audit and the gallery walk Players (in My team), Moves and the Draft board', ["for (const s of ['moves', 'moves/draft']) { await go('#/league/' + s); await scan('league ' + s); }", "for (const s of ['squad', 'players', 'fixtures'])"].every(x => AUD.includes(x) && GAL.includes(x)));
const block = LCSS.slice(LCSS.indexOf('League › Players (4 Dec 2026)'));
check('W8 the new styles: no type under 11 px, no purple on a figure, the name column sticky, names never broken inside a word', !/font-size:(?:[0-9]|10(?:\.\d+)?)px|font:[^;}]*\b(?:[0-9]|10(?:\.\d+)?)px/.test(block) && !/--p[0-9]{3}[^;]*;?[^}]*\}/.test(block.replace(/outline:2px solid var\(--p300\)/g, '')) && /\.lg-pl \.nm\{position:sticky;left:0/.test(block) && /word-break:keep-all/.test(block));
const src = ['src/pages/team/players.js', 'src/pages/league/moves.js', 'src/usage.js'].map(rd).join('\n');
check('W9 no em or en dash and no emoji in the new modules', !DASH.test(src) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src));
check('W11 My team > Players, your moves, shows a trade as League > Moves does (both sides, every name whole)', /import \{ moveRow, isTrade \} from '\.\.\/league\/moves\.js';/.test(rd('src/pages/team/transfers.js')) && /function txRow\(t\) \{\n  if \(isTrade\(t\)\) return moveRow\(t, UI\.you\(\)\);/.test(rd('src/pages/team/transfers.js')));
check('W10 the hit carries no team, token or device id', !/action: 'hit'[^}]*(team|token|device|id:)/.test(rd('src/usage.js')));

console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
process.exit(fails ? 1 : 0);
})();
