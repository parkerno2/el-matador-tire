// League parity with the FPL app (the FPL-parity push, 4 Dec 2026): League > Transfers (Moves until 8 Dec 2026, Parker:
// "I think moves is great but I would probably have it be transfers instead"; #/league/moves still lands there; the league's waivers, free-agent
// signings and trades by gameweek, newest first, a trade shown as both sides) and the Draft board (the optional Draft
// Board tab, an empty state without it), the anonymous app-open counter (once per session, never without the web
// app's address, never on the demo or offline; wave 11: with the team the phone follows) and the commissioner's App opens
// in the menu (nobody else's; wave 11: per manager and gameweek).
// League > Players (every player, sortable by any column; My team > Players from wave 6) went in wave 8 (6 Dec 2026,
// Parker: "Players should not be in My team"): its sections here went with it, and the wiring checks that it is gone.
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
    authPost: req => { authPosts.push(req); return Promise.resolve(opt.usageReply || { ok: true, rows: [{ gw: 7, opens: 31 }, { gw: 9, opens: 12 }, { gw: 8, opens: 40 }], teams: [{ gw: 9, team: 'Alpha FC', opens: 7 }, { gw: 9, team: 'Gamma Town', opens: 3 }, { gw: 8, team: 'Beta United', opens: 9 }] }); },
    /* the kit's bounded box and crest lane (src/kit.js), as the menu's App opens box uses them (wave 11) */
    box: o => '<section class="k-box ' + (o.cls || '') + '"><header class="k-box-h"><h2 class="t-sec">' + o.title + '</h2>' + (o.aside ? '<span class="k-box-s t-meta">' + o.aside + '</span>' : '') + '</header><div class="k-box-b">' + o.body + '</div></section>',
    lane: t => (TEAMS[t] ? '#' + t.length.toString(16).padStart(6, '0') : ''),
    isCommishTeam: () => !!(opt.auth && opt.commish && opt.auth.team === opt.commish),
    readTab: name => { ctx.__reads.push(name); return opt.board instanceof Error ? Promise.reject(opt.board) : Promise.resolve(opt.board || []); },
    __reads: [],
    document: { body: { dataset: { page: 'league', sub: 'players' } } },
  };
  ctx.window = ctx; ctx.MW = { render: () => { ctx.__renders = (ctx.__renders || 0) + 1; } }; ctx.window.MW = ctx.MW;
  ctx.UI = {
    say: (a) => a, clean: () => false, esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    you: () => (opt.you === undefined ? 'Alpha FC' : opt.you), short: t => String(t).split(' ')[0], first: t => 'M' + String(t).split(' ')[0], club: c => ({ ARS: 'Arsenal', LIV: 'Liverpool', MCI: 'Man City' }[c] || c),
    crest: (t, px) => (TEAMS[t] ? '<i class="cr" data-t="' + t + '" data-px="' + px + '"></i>' : ''), face: (p, px) => '<span class="fc-i" data-c="' + ((p && p.Code) || '') + '"></span>',
    icon: (n, px) => '<svg data-icon="' + n + '" width="' + px + '"></svg>', day: d => d.toISOString().slice(0, 10),
    player: c => plr.find(p => String(p.Code) === String(c)) || null,
    sh: (t, o = {}) => '<div class="sh"><h2>' + t + '</h2>' + (o.aside ? '<span class="aside">' + o.aside + '</span>' : '') + '</div>', empty: (t, s) => '<div class="empty"><b>' + t + '</b>' + (s || '') + '</div>',
  };
  vm.createContext(ctx);
  ctx.K = vm.runInContext(require('./fixtures/kit-box.js')(), ctx);   /* the kit's box, section and lane (wave 11) */
  /* each module in its own scope (they share names such as esc), its exports put on the context */
  const load = (f, names) => vm.runInContext('(function () {\n' + strip(rd(f)) + '\n;Object.assign(globalThis, { ' + names + ' });\n})();', ctx);
  load('src/pages/league/moves.js', 'names, isTrade, result, moveRows, codeFor, tradeOther, moveRow, DB, BOARD_COLS, boardOf, draftWanted, draftBoard, holderOf, keptOf, movesPage, mountMoves');
  load('src/usage.js', 'HIT_KEY, countOpen, U, usageWanted, usageHTML');
  ctx.__posts = posts; ctx.__authPosts = authPosts; ctx.__session = session; ctx.__store = store;
  return ctx;
}
const st = (o = {}) => Object.assign({ range: 'season', per90: false, pos: 'ALL', club: '', avail: 'all', min: 0, sort: 'pts', dir: -1, n: 50, q: '' }, o);
const row = (rows, code) => rows.find(r => r.code === code);
const tick = () => new Promise(r => setImmediate(r));

(async () => {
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
check('M3 a trade shows both sides: each club with what it received, each side in its own crest lane (wave 11)', /<b class="t-lab">Trade<\/b>/.test(T) && count(T, /class="side k-lane"/g) === 2 && /data-open="manager:Alpha FC"[\s\S]*?<span class="in"><i class="chip good">IN<\/i><span class="pn" data-open="player:3">Midfield<\/span>, <span class="pn" data-open="player:5">Bench<\/span><\/span>[\s\S]*?data-open="manager:Beta United"[\s\S]*?<span class="in"><i class="chip good">IN<\/i><span class="pn" data-open="player:4">Striker<\/span>/.test(T), T.slice(0, 400));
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
check('M8 a waiver: the team, the type, the result in words (no dash from the data), the day, in and out', /Waiver · <span class="loss-c">Denied, invalid<\/span> · 2026-10-08/.test(T) && /class="lg-mv no k-lane"/.test(T) && /<i class="chip good">IN<\/i><span class="pn" data-open="player:4">Striker<\/span>/.test(T) && !DASH.test(T));
check('M9 result(): raw codes and dashes never reach the screen; accepted and processed are good, offered is pending', M.result('xx').main === 'Denied' && M.result('Denied \u2013 drop gone').main === 'Denied, drop gone' && M.result('Processed').ok && M.result('Offered').pend && !M.result('Withdrawn').ok);
check('M10 a name two players share goes to the one the team had (GW Log), else the one it owns', (() => { const Ed = engine({ plr: PLR.concat([{ Code: '77', Player: 'Midfield', Pos: 'MID', Club: 'LIV', Owner: 'Gamma Town' }]), gl: [{ GW: '3', Team: 'Beta United', Player: 'Midfield', Code: '3' }] }); return Ed.codeFor('Midfield', 'Beta United') === '3' && Ed.codeFor('Midfield', 'Gamma Town') === '77' && Ed.codeFor('Midfield', '') === ''; })());
let Hm = M.movesPage([]);
check('M11 the page: no Transfers or Draft switch before there is a board (the first-impression pass, 7 Dec 2026), a bounded box a gameweek newest first (wave 11), the count with the trades, the followed team marked', !/lg-mvsw/.test(Hm) && Hm.indexOf('<h2 class="t-sec">Gameweek 9</h2>') > 0 && Hm.indexOf('<h2 class="t-sec">Gameweek 9</h2>') < Hm.indexOf('<h2 class="t-sec">Gameweek 8</h2>') && /<span class="n">4<\/span> transfers, <span class="n">1<\/span> trade/.test(Hm) && /class="lg-mv you k-lane"/.test(Hm) && !HOLE.test(Hm.replace(/data-[a-z0-9]+="[^"]*"/g, '')) && !DASH.test(Hm));
check('M12 no transfers, an empty state', /<h2 class="t-sec">Transfers<\/h2>[^]*No transfers yet/.test(engine({ tx: [] }).movesPage([])));
/* 8 Dec 2026: Moves is Transfers everywhere a person reads it: the section, each gameweek's count, the empty state */
const T8 = engine({ tx: TX.slice(0, 1), gl: GL }).movesPage([]);
check('M14 Transfers, not Moves, in what the page says: the section head, a gameweek\'s count ("1 transfer"), and no "move" left in its words', /<div class="k-sec"><h2 class="t-sec">Transfers<\/h2><span class="k-sec-s t-meta"><span class="n">1<\/span> transfer<\/span><\/div>/.test(T8) && /<h2 class="t-sec">Gameweek 7<\/h2><span class="k-box-s t-meta"><span class="n">1<\/span> transfer<\/span>/.test(Hm.replace(/[^]*(?=<h2 class="t-sec">Gameweek 7)/, '')) && !/\bmoves?\b/i.test(Hm.replace(/<[^>]+>/g, ' ').replace(/Transfers net/g, '')) && !/>Moves</.test(T8), Hm.replace(/<[^>]+>/g, ' ').match(/.{30}\bmoves?\b.{30}/i));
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
Bd.document.body.dataset.sub = 'transfers';
check('B1 boardOf: no rows, no board; another sheet\'s rows (gviz answers an unknown tab with the first sheet) are refused', Bd.boardOf([]).length === 0 && Bd.boardOf(null).length === 0 && Bd.boardOf([{ Rank: '1', Team: 'Alpha FC', Manager: 'X', Grade: 'A' }]).length === 0 && Bd.BOARD_COLS.join() === 'Round,Pick,Team,Player');
check('B2 boardOf: the picks in order', Bd.boardOf(BOARD).map(r => r.overall + ' ' + r.player).join('; ') === '1 Midfield; 2 Striker; 3 Keeper');
let Hd = Bd.movesPage(['draft']);
check('B3 the board is read once it is opened, through the engine\'s tab reader, and says it is loading meanwhile', Bd.__reads.join() === 'Draft Board' && /Loading the draft board/.test(Hd) && /<a href="#\/league\/transfers\/draft" class="on" aria-current="page">Draft<\/a>/.test(Hd));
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
check('B8 the board: every round, every pick in order, the picking club, the player opening his sheet, yours marked', /<span class="n">2<\/span> rounds, <span class="n">3<\/span> picks/.test(Hd) && Hd.indexOf('<h2 class="t-sec">Round 1</h2>') > 0 && Hd.indexOf('<h2 class="t-sec">Round 1</h2>') < Hd.indexOf('<h2 class="t-sec">Round 2</h2>') && Hd.indexOf('>Midfield<') < Hd.indexOf('>Striker<') && /data-open="player:3"/.test(Hd) && /data-open="player:4"/.test(Hd) && count(Hd, /<div class="r k-lane you"/g) === 1 && !HOLE.test(Hd.replace(/data-[a-z0-9]+="[^"]*"/g, '')));
/* picks kept (Parker, 22 Dec 2026: "when you go and look at the draft, how many players from the original draft everyone
   still has"): a pick is kept while the player is in the squad of the team that drafted him */
{
  const B2 = BOARD.concat([
    { Overall: '4', Round: '2', Pick: '2', Team: 'Alpha FC', Player: 'Back', Pos: 'DEF', Club: 'LIV' },
    { Overall: '5', Round: '3', Pick: '1', Team: 'Alpha FC', Player: 'Bench', Pos: 'MID', Club: 'LIV' },
    { Overall: '6', Round: '3', Pick: '2', Team: 'Beta United', Player: 'Nobody Known', Pos: 'DEF', Club: 'MCI' },
    { Overall: '7', Round: '4', Pick: '1', Team: 'Somebody Else', Player: 'Stranger', Pos: 'DEF', Club: 'MCI' },
  ]);
  const code = n => String((PLR.find(p => p.Player === n) || {}).Code || '');
  /* Alpha drafted Midfield, Back and Bench: Midfield is still his, Back is at Beta now, Bench is nobody's. Beta drafted
     Striker, Keeper and a name the Players tab does not know: Striker and Keeper are still his, and the unknown name is
     found on his squad by name and position */
  const RO = [
    { Team: 'Alpha FC', Player: 'Midfield', Pos: 'MID', Code: code('Midfield') },
    { Team: 'Beta United', Player: 'Back', Pos: 'DEF', Code: code('Back') },
    { Team: 'Beta United', Player: 'Striker', Pos: 'FWD', Code: code('Striker') },
    { Team: 'Beta United', Player: 'Keeper', Pos: 'GKP', Code: code('Keeper') },
    { Team: 'Beta United', Player: 'Nobody Known', Pos: 'DEF', Code: '9999' },
  ];
  const Bk = engine({ board: B2, ro: RO });
  Bk.movesPage(['draft']); await tick(); await tick();
  const rows = Bk.DB.rows, ks = Bk.keptOf(rows), H = Bk.movesPage(['draft']);
  check('K1 keptOf: a line a drafting team of the league, its picks in draft order each kept or not; most kept first; a team the league does not have is left out', ks.length === 2 && ks[0].team === 'Beta United' && ks[0].kept === 3 && ks[0].picks.join() === 'true,true,true' && ks[1].team === 'Alpha FC' && ks[1].kept === 1 && ks[1].picks.join() === 'true,false,false', JSON.stringify(ks));
  check('K2 who holds a pick now: his squad by the player\'s code; by name and position when the board\'s name fits no code; nobody for a free agent', Bk.holderOf(rows[0]) === 'Alpha FC' && Bk.holderOf(rows.find(r => r.player === 'Back')) === 'Beta United' && Bk.holderOf(rows.find(r => r.player === 'Bench')) === '' && Bk.holderOf(rows.find(r => r.player === 'Nobody Known')) === 'Beta United');
  const box = (H.match(/<section class="k-box lg-dkb">[^]*?<\/section>/) || [''])[0], rowOf = t => (box.match(new RegExp('<div class="lg-dk k-lane[^"]*"[^>]*data-open="manager:' + t + '"[^]*?</div>')) || [''])[0];
  check('K3 the box stands above the board: "Draft picks kept" with the league\'s total, a row a manager, most kept first, yours marked, a row opening the manager', H.indexOf('lg-dkb') > 0 && H.indexOf('lg-dkb') < H.indexOf('<h2 class="t-sec">Draft</h2>') && /<h2 class="t-sec">Draft picks kept<\/h2><span class="k-box-s t-meta"><span class="n">4<\/span> of <span class="n">6<\/span><\/span>/.test(box) && count(box, /class="lg-dk k-lane/g) === 2 && box.indexOf('manager:Beta United') < box.indexOf('manager:Alpha FC') && /class="lg-dk k-lane you"/.test(rowOf('Alpha FC')) && !/ you"/.test(rowOf('Beta United')), box.slice(0, 500));
  check('K4 a row: the manager\'s first name, a pip a pick in draft order (lit while kept), the count, and the same said aloud', /<b class="t-lab nm">MAlpha<\/b><span class="pips" aria-hidden="true"><i class="on"><\/i><i><\/i><i><\/i><\/span>/.test(rowOf('Alpha FC')) && /<span class="fg"><b class="t-sfig">1<\/b><span class="t-meta">of 3<\/span><\/span>/.test(rowOf('Alpha FC')) && /aria-label="MAlpha, 1 of 3 draft picks still in the squad"/.test(rowOf('Alpha FC')) && /<i class="on"><\/i><i class="on"><\/i><i class="on"><\/i>/.test(rowOf('Beta United')) && /<b class="t-sfig">3<\/b><span class="t-meta">of 3<\/span>/.test(rowOf('Beta United')), rowOf('Alpha FC'));
  const pick = n => (H.match(new RegExp('<div class="r k-lane[^"]*"[^>]*>(?:(?!<div class="r k-lane)[^])*?<b class="t-lab">' + n + '</b>[^]*?</div>')) || [''])[0];
  check('K5 on the board a pick that has left reads quieter and says where he is now (the manager\'s first name, or free agent), aloud too; a pick still there is as it was', /class="r k-lane you gone"/.test(pick('Back')) && /LIV · DEF · now MBeta<\/span>/.test(pick('Back')) && /aria-label="Pick 4, Back, Alpha FC, now with MBeta"/.test(pick('Back')) && /class="r k-lane you gone"/.test(pick('Bench')) && /LIV · MID · free agent<\/span>/.test(pick('Bench')) && /now a free agent"/.test(pick('Bench')) && /class="r k-lane you"/.test(pick('Midfield')) && /<span class="t-meta">ARS · MID<\/span>/.test(pick('Midfield')) && !/gone/.test(pick('Striker')) && !/gone|now /.test(pick('Stranger')), [pick('Back'), pick('Bench'), pick('Midfield')].join('\n').slice(0, 900));
  const Bn = engine({ board: B2, ro: [] });
  Bn.movesPage(['draft']); await tick(); await tick();
  const Hn = Bn.movesPage(['draft']);
  check('K6 before the squads are in nothing is claimed: no box, no pick marked as gone', Bn.keptOf(Bn.DB.rows).length === 0 && !/lg-dkb/.test(Hn) && !/ gone"/.test(Hn) && /<span class="n">4<\/span> rounds, <span class="n">7<\/span> picks/.test(Hn));
  const CSS = rd('src/css/40-league.css');
  check('K7 the styles: a pip lit in the manager\'s own colour, an unlit one a recessed well, the count on one baseline, a gone pick\'s name in the one grey; no raw colour', /\.lg-dk \.pips i\.on\{background:var\(--mc,var\(--bar-lead\)\);box-shadow:none\}/.test(CSS) && /\.lg-dk \.pips i\{[^}]*background:var\(--raised\);box-shadow:var\(--el-in\)\}/.test(CSS) && /\.lg-dk \.fg\{display:inline-flex;align-items:baseline;/.test(CSS) && /\.lg-dr \.r\.gone \.nm b\{color:var\(--tx2\)\}/.test(CSS) && !/#[0-9a-fA-F]{3,6}/.test((CSS.match(/\/\* Draft picks kept[^]*?\.lg-dk \.fg\{[^}]*\}/) || ['#000'])[0]));
}
/* the switch shows only once there is a board to show: Transfers reads it, and a board that lands brings the switch */
const Bs = engine({ board: BOARD }); Bs.document.body.dataset.sub = 'transfers';
const s0 = Bs.movesPage([]); await tick(); await tick(); const s1 = Bs.movesPage([]);
const Be = engine({ board: [] }); Be.movesPage([]); await tick(); await tick();
check('B10 Transfers reads the board when it opens; the Transfers or Draft switch shows once a board has landed, never for an empty one, and an old link to the draft keeps it to go back', Bs.__reads.join() === 'Draft Board' && !/lg-mvsw/.test(s0) && /<nav class="seg" aria-label="Transfers or the draft"><a href="#\/league\/transfers" class="on" aria-current="page">Transfers<\/a><a href="#\/league\/transfers\/draft">Draft<\/a>/.test(s1) && Bs.__renders >= 1 && !/lg-mvsw/.test(Be.movesPage([])) && /<a href="#\/league\/transfers\/draft" class="on" aria-current="page">Draft<\/a>/.test(Be.movesPage(['draft'])));
check('B11 the empty board speaks the league\'s words, not the sheet\'s', /once FPL Draft\u2019s board is in/.test(Be.movesPage(['draft'])) && !/league sheet/.test(rd('src/pages/league/moves.js')));
const Bdemo = engine({ demo: true, board: BOARD });
check('B9 the demo (its snapshot has no board): the empty board, and no request for a file that is not there', /No draft board yet/.test(Bdemo.movesPage(['draft'])) && Bdemo.__reads.length === 0);

/* ---------- U the app-open counter ---------- */
console.log('--- U the app-open counter');
let Uc = engine();
/* wave 11 (Parker, 7 Dec 2026: per-manager app opens, for the commissioner): the hit carries the team this phone follows */
check('U1 the first call posts one hit: the action, the gameweek and the team this phone follows, nothing else', Uc.countOpen() === true && Uc.__posts.length === 1 && JSON.stringify(Uc.__posts[0].body) === '{"action":"hit","gw":9,"team":"Alpha FC"}' && Uc.__posts[0].url === 'https://script.example/exec' && Uc.__posts[0].o.method === 'POST');
check('U9 no team picked on this phone, or a team not in the league: the hit carries the gameweek alone', (() => { const a = engine({ you: '' }), b = engine({ you: 'Nobody FC' }); a.countOpen(); b.countOpen(); return JSON.stringify(a.__posts[0].body) === '{"action":"hit","gw":9}' && JSON.stringify(b.__posts[0].body) === '{"action":"hit","gw":9}'; })());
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
/* wave 11: the box is a table, a manager a row in his crest lane, the latest gameweeks a column each (newest first), his
   opens in each as served; a gameweek with no count per team (before v3.38) shows "-", never a made-up 0; then All */
const rowOf = (h, first) => { const m = new RegExp('<b class="t-lab">' + first + '</b></span>((?:<b class="t-cell[^"]*">[^<]*</b>)+)</div>').exec(h); return m ? [...m[1].matchAll(/>([^<]*)<\/b>/g)].map(x => x[1]).join(',') : ''; };
check('C4 then the menu box: App opens per manager and gameweek, the newest gameweek first, the figures as served, then All', drew === 1 && /<h2 class="t-sec">App opens<\/h2><span class="k-box-s t-meta">commissioner only<\/span>/.test(Hu)
  && /<span class="t-th">GW9<\/span><span class="t-th">GW8<\/span><span class="t-th">GW7<\/span>/.test(Hu) && rowOf(Hu, 'MAlpha') === '7,0,-' && rowOf(Hu, 'MBeta') === '0,9,-' && rowOf(Hu, 'MGamma') === '3,0,-'
  && /<div class="mn-or tot"[^>]*><span class="t-meta">All opens<\/span><b class="t-cell">12<\/b><b class="t-cell">40<\/b><b class="t-cell">31<\/b><\/div>/.test(Hu) && /<div class="mn-or k-lane you" style="--n:3;--mc:#[0-9a-f]{6}">/.test(Hu), Hu.slice(0, 400));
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
check('W1 League has Transfers after the MOTM race (MOTM race since 7 Dec 2026; Transfers, once Moves, since 8 Dec 2026; Parker, 6 Dec 2026: Manager of the Month its own tab, the results under the table, #/league/results on the Table); Players (My team\'s since wave 6) went in wave 8, its module with it, and #/league/players lands on My team > Season', /\{ id: 'overview', label: 'Table' \}, \{ id: 'motm', label: 'MOTM race' \}, \{ id: 'transfers', label: 'Transfers' \}/.test(LEAGUE) && !/label: 'Results'/.test(LEAGUE) && !/label: 'Moves'/.test(LEAGUE) && /alias: \{ money: 'overview', results: 'overview', moves: 'transfers' \}/.test(LEAGUE) && /case 'motm': body = motmPage\(scoresGrid\(\)\); break;/.test(LEAGUE) && /default: body = overview\(results\(\)\);/.test(LEAGUE) && /if \(sub === 'overview' \|\| sub === 'motm'\) mountResults\(root\);/.test(LEAGUE) && !/playersPage/.test(LEAGUE) && /case 'transfers': body = movesPage\(args\); break;/.test(LEAGUE) && /if \(sub === 'transfers'\) mountMoves\(root\);/.test(LEAGUE) && /b\.sub === 'transfers' && window\.MW/.test(rd('src/pages/league/moves.js')) && /b\.sub !== 'transfers'\) return;/.test(rd('src/pages/league/moves.js'))
  && !/playersPage|mountPlayers|players\.js/.test(TEAMJS) && !fs.existsSync(MW + 'src/pages/team/players.js') && /'league\/players': \['team', 'season'\]/.test(MAIN));
check('W2 main.js counts the open once the data (and so the web app\'s address) has loaded', /import \{ countOpen \} from '\.\/usage\.js';/.test(MAIN) && /loadData\(quiet\)\.then\(\(\) => \{ BUSY = false; flushErrors\(\); render\(\{ keepScroll: true \}\); showIntro\(FRESH\); countOpen\(\);/.test(MAIN));
check('W3 the menu holds the commissioner\'s card and asks for it when it opens', /import \{ usageHTML, usageWanted \} from '\.\.\/usage\.js';/.test(MENU) && /'<div data-usage>' \+ usageHTML\(\) \+ '<\/div>'/.test(MENU) && /usageWanted\(\(\) => \{ const u = el\.querySelector\('\[data-usage\]'\); if \(u\) u\.innerHTML = usageHTML\(\); \}\);/.test(MENU));
check('W4 the tab reader keeps each tab\'s columns and the GW Stats rows as read (SEEN)', /export const SEEN = \{\};/.test(TABS) && /SEEN\[name\] = \{ cols: \(cols \|\| \[\]\)\.map\(String\), rows: name === 'GW Stats' \? rows : null \};/.test(TABS));
check('W5 the Draft Board tab is read by the engine\'s tab reader, not added to the guarded list (TABS) the Supabase function and the parity report mirror', /readTab\('Draft Board'\)/.test(rd('src/pages/league/moves.js')) && !/'Draft Board'/.test(TABS));
check('W6 the Players table\'s styles went with it (wave 8): no .lg-pl, .lg-sel or .lg-plctl rule left; Moves keeps its Show all button', !/\.lg-pl[ .{,:]|\.lg-sel|\.lg-plctl|\.lg-plc\b/.test(LCSS + rd('src/css/30-team.css')) && /\.lg-plmore\{/.test(LCSS));
check('W7 the contrast audit and the gallery walk My team\'s Season (in place of Players, wave 8), Transfers and the Draft board (at their new addresses, 8 Dec 2026), and League\'s MOTM race (wave 11)', ["for (const s of ['transfers', 'transfers/draft']) { await go('#/league/' + s); await scan('league ' + s); }", "for (const s of ['squad', 'season', 'fixtures'])", "await go('#/league/motm'); await scan('league motm');"].every(x => AUD.includes(x) && GAL.includes(x)));
const src = ['src/pages/league/moves.js', 'src/usage.js'].map(rd).join('\n');
check('W9 no em or en dash and no emoji in the new modules', !DASH.test(src) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(src));
check('W10 the hit carries no token or device id (wave 11: the team it follows, for the commissioner\'s opens per team)', !/action: 'hit'[^}]*(token|device|id:)/.test(rd('src/usage.js')) && /if \(team && typeof TEAMS !== 'undefined' && TEAMS\[team\]\) hit\.team = team;/.test(rd('src/usage.js')));
check('W11 the menu\'s Privacy line and foot say the commissioner can see the opens per team', /for which team \(the team this phone follows\), and the commissioner can see the opens per team\./.test(MENU) && /App opens are counted per gameweek and team; only the commissioner sees them\./.test(MENU));
/* the router, run (main.js parse and the canonical address render() settles on) with League's own sub-pages and aliases:
   #/league/transfers is the page, and the old #/league/moves (and its draft) still land on it, in place (8 Dec 2026) */
{
  const pick = (src, start, end) => { const a = src.indexOf(start); return src.slice(a, src.indexOf(end, a) + end.length); };
  const subsSrc = pick(LEAGUE, 'const SUBS = ', '];'), aliasSrc = /alias: (\{[^}]*\})/.exec(LEAGUE)[1];
  const rc = { location: { hash: '' }, decodeURIComponent, encodeURIComponent };
  vm.createContext(rc);
  vm.runInContext(subsSrc + '\nvar PAGES = { matchday: { subs: [{ id: "home" }] }, league: { subs: SUBS, alias: ' + aliasSrc + ' } }, LAST = {};\n'
    + pick(MAIN, 'export const MOVED = ', ';\n').replace(/^export /, '') + pick(MAIN, 'export function parse(', '\n}\n').replace(/^export /, '')
    + '\nthis.__go = h => { const r = parse(h); const canon = "#/" + r.page + (r.sub ? "/" + r.sub : "") + (r.args.length ? "/" + r.args.map(encodeURIComponent).join("/") : ""); return r.sub + "|" + r.args.join("/") + "|" + canon; };', rc);
  const go = rc.__go;
  check('W12 #/league/transfers opens Transfers; the old #/league/moves and #/league/moves/draft land on Transfers and its draft, at the new address', go('#/league/transfers') === 'transfers||#/league/transfers' && go('#/league/moves') === 'transfers||#/league/transfers' && go('#/league/moves/draft') === 'transfers|draft|#/league/transfers/draft' && go('#/league/transfers/draft') === 'transfers|draft|#/league/transfers/draft' && go('#/league/derbies') === 'derbies||#/league/derbies', ['#/league/moves', '#/league/moves/draft'].map(go).join(' ; '));
  check('W13 and render() replaces the old address with the new one (no extra history entry): a part that is no sub-page is settled in place', /if \(location\.hash !== canon && \(r\.moved \|\| !raw\.length \|\| !PAGES\[raw\[0\]\] \|\| \(raw\[1\] && !\(mod\.subs \|\| \[\]\)\.some\(s => s\.id === raw\[1\]\)\)\)\) history\.replaceState\(history\.state, '', canon\);/.test(MAIN));
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
process.exit(fails ? 1 : 0);
})();
