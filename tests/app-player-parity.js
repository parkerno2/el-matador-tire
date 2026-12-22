// The player sheet's FPL-app parity (Parker, 4 Dec 2026: "the full fixture history and the upcoming fixtures for
// individual players", and the stats the FPL app shows): src/sheets/player-parity.js and its wiring in
// src/sheets/player.js. Covers every fixture still to play to GW38 (doubles, blanks, the kick-off, FPL's difficulty) in
// the Overview's Upcoming list (6 Dec 2026: it replaced the next five and the All fixtures fold); GW Stats' Explain column (the parser, the labels, an unknown identifier, the sum
// check, a double); the match row's stat line with and without the new columns (I, C, T, ICT, Explain); the season
// totals (ICT moved to its own tab, app-player-ict.js); the History tab's states (no web app, loading, empty, seasons, a failed request, the cache) with the post
// stubbed; the engine's GW Stats rows carrying the new columns, in core.gen.js and src-prod/base.js alike.
// Plain Node, the modules run in a vm.   node tests/app-player-parity.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const PAR = rd('src/sheets/player-parity.js'), PLAYER = rd('src/sheets/player.js'), CSS = rd('src/css/60-sheets.css');
const CORE = rd('core.gen.js'), BASE = rd('src-prod/base.js'), UIJS = rd('src/ui.js');
function lift(src, name) {
  const i = src.search(new RegExp('^(export )?(function ' + name + '\\(|const ' + name + ' ?=)', 'm')); if (i < 0) throw new Error('no ' + name);
  const start = src.slice(i).startsWith('export ') ? i + 7 : i;
  if (src.slice(start).startsWith('const')) return src.slice(start, src.indexOf('\n', start) + 1);
  let depth = 0, j = src.indexOf('{', start);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(start, j + 1) + '\n';
}
const count = (h, re) => (h.match(re) || []).length;

/* ---------- the stub engine and the module in a vm ---------- */
const esc = (0, eval)('(' + lift(UIJS, 'esc').replace(/^const esc = /, '').replace(/;\s*$/, '') + ')');
const UI = { say: (a) => a, clean: () => false, esc, empty: (t, s) => '<div class="empty"><b>' + esc(t) + '</b>' + (s ? esc(s) : '') + '</div>', sh: (t, o = {}) => '<div class="sh"><h2>' + esc(t) + '</h2>' + (o.aside ? '<span class="aside">' + o.aside + '</span>' : '') + '</div>', dayFull: d => 'DAY(' + d.toISOString().slice(0, 16) + ')', icon: n => '<svg data-i="' + n + '"/>' };
Object.assign(UI, require('./fixtures/num.js'));   /* the app's own number helpers (ui.js, 19 Dec 2026) */
const K = { /* wave 11: sheets/kit.js box, the bounded box */ box: (t, b, o = {}) => '<section class="k-box' + (o.hero ? ' hero' : '') + '"><header class="k-box-h"><h2 class="t-sec">' + t + '</h2>' + (o.aside ? '<span class="k-box-s t-meta">' + o.aside + '</span>' : '') + '</header><div class="k-box-b">' + b + '</div></section>', cb: (c, px) => '[' + c + ']', kickoff: f => (f['Kickoff (UTC)'] ? new Date(String(f['Kickoff (UTC)']).replace(/^'/, '')) : null), clubName: c => ({ ARS: 'Arsenal', TOT: 'Spurs', CHE: 'Chelsea', LIV: 'Liverpool', MCI: 'Man City', NEW: 'Newcastle' }[c] || c), FDRWORD: { 1: 'easy', 2: 'easy', 3: 'medium', 4: 'hard', 5: 'very hard' }, plural: (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's')), ord: n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'), f1: v => (Math.round(v * 10) / 10).toFixed(1) };
const STR = { ARS: [4, 5], TOT: [2, 3], CHE: [4, 4], LIV: [4, 4], MCI: [4, 5], NEW: [3, 3], BOU: [3, 3], FUL: [2, 3] };
function parityCtx(extra) {
  const ctx = Object.assign({
    console, JSON, String, Number, Math, Object, Array, Set, Map, RegExp, Promise, isNaN, parseFloat, Error, setTimeout,
    Date: Object.assign(function (...a) { return new Date(...a); }, { now: () => ctx.__now }), __now: 1e12,
    UI, K, D: { gw: 13, cf: [], api: '' },
    num: v => { const n = parseFloat(typeof v === 'string' ? v.replace(/,/g, '') : v); return isNaN(n) ? 0 : n; },
    fin: v => v === true || v === 'TRUE',
    fdrOf: (club, f) => { const opp = f.Home === club ? f.Away : f.Home, s = STR[opp]; return s ? (f.Home === club ? s[0] : s[1]) : 3; },
  }, extra || {});
  vm.createContext(ctx);
  const src = PAR.replace(/^import .*$/gm, '').replace(/^export (function|const|let)/gm, '$1');
  const names = ['LAST_GW', 'upcoming', 'fdrChip', 'upcomingBlock', 'EXPLAIN', 'explainLabel', 'parseExplain', 'explainAddsUp', 'explainHTML', 'mlOpen', 'statItems', 'chips', 'statLine', 'seasonIct', 'totalsExtra', 'cleanSeasons', 'pastFetch', 'pastReset', 'historyHTML', 'historyPanel'];
  vm.runInContext(src + '\n;this.__p = { ' + names.join(', ') + ' };', ctx);
  return ctx;
}
/* a club's season: one fixture a gameweek from GW1 to GW38, kick-offs a week apart */
const fx = (GW, Home, Away, ko, o = {}) => Object.assign({ GW: String(GW), Home, Away, 'Kickoff (UTC)': ko === null ? '' : "'" + (ko || new Date(Date.UTC(2026, 7, 22 + 7 * (GW - 1), 15)).toISOString()), Finished: 'FALSE', Started: 'FALSE', 'Home goals': '', 'Away goals': '', Mins: '0' }, o);
const OPPS = ['TOT', 'CHE', 'LIV', 'MCI', 'NEW', 'BOU', 'FUL'];
function season(club) {
  const out = [];
  for (let g = 1; g <= 38; g++) { const o = OPPS[g % OPPS.length], home = g % 2 === 0; out.push(fx(g, home ? club : o, home ? o : club, undefined, g < 13 ? { Finished: 'TRUE', Started: 'TRUE', 'Home goals': '1', 'Away goals': '0', Mins: '90' } : {})); }
  return out;
}

(async () => {
  console.log('--- F every fixture to GW38');
  {
    const ctx = parityCtx(), P = ctx.__p;
    ctx.D.cf = season('ARS').concat([fx(13, 'NEW', 'BOU'), fx(39, 'ARS', 'TOT')]);
    let rows = P.upcoming('ARS');
    check('F1 GW13 not yet played: the list runs from GW13 to GW38, one row a gameweek, the last GW38', rows.length === 26 && rows[0].g === 13 && rows[rows.length - 1].g === 38 && rows.every((r, i) => r.g === 13 + i), rows.map(r => r.g).join(','));
    check('F2 a fixture numbered past GW38 is not in the list', !rows.some(r => r.g > 38));
    ctx.D.cf.find(f => f.GW === '13' && (f.Home === 'ARS' || f.Away === 'ARS')).Finished = 'TRUE';
    rows = P.upcoming('ARS');
    check('F3 his GW13 match over: the list starts at GW14 and has 25 rows', rows.length === 25 && rows[0].g === 14);
    /* GW16 blank (the match moved to GW17, a double), GW20 kick-off not set */
    const f16 = ctx.D.cf.find(f => f.GW === '16' && (f.Home === 'ARS' || f.Away === 'ARS'));
    f16.GW = '17'; f16['Kickoff (UTC)'] = "'2026-12-30T19:45:00Z";
    ctx.D.cf.find(f => f.GW === '20' && (f.Home === 'ARS' || f.Away === 'ARS'))['Kickoff (UTC)'] = '';
    rows = P.upcoming('ARS');
    const r16 = rows.find(r => r.g === 16), r17 = rows.find(r => r.g === 17);
    check('F4 a blank gameweek is a row of its own with no fixture', r16 && r16.blank && !r16.dbl && r16.fs.length === 0);
    check('F5 a double has both fixtures, in kick-off order, marked double (at MCI, then LIV moved in from GW16)', r17 && r17.dbl && r17.fs.length === 2 && r17.fs[0].ko < r17.fs[1].ko && r17.fs[0].opp === 'MCI' && r17.fs[1].opp === 'LIV' && r17.fs[1].home === true, r17 && r17.fs.map(z => z.opp + (z.home ? 'H' : 'A')).join(' '));
    check('F6 the count of matches is unchanged by the move (25 from GW14)', rows.reduce((s, r) => s + r.fs.length, 0) === 25);
    const r14 = rows.find(r => r.g === 14);
    const r15 = rows.find(r => r.g === 15), r24 = rows.find(r => r.g === 24);
    check('F7 opponent, home or away and FPL difficulty per fixture: hosting TOT is their first figure (2), at CHE their second (4)', r14.fs[0].opp === 'TOT' && r14.fs[0].home === true && r14.fs[0].n === 2 && r15.fs[0].opp === 'CHE' && r15.fs[0].home === false && r15.fs[0].n === 4, JSON.stringify(r14.fs[0]));
    check('F8 at MCI reads 5, hosting them 4', r17.fs[0].n === 5 && r24.fs[0].opp === 'MCI' && r24.fs[0].home && r24.fs[0].n === 4);
    const x = { code: '1001', club: 'ARS' };
    let h = P.upcomingBlock(x);
    check('F9 Upcoming: the section and one card, the column heads GW, Opponent and Difficulty, the whole list unfolded (no fold, nothing hidden)', /^<section class="k-box"><header class="k-box-h"><h2 class="t-sec">Upcoming<\/h2><\/header><div class="k-box-b"><div class="ps-ups"><div class="ps-up hd"><span>GW<\/span><span>Opponent<\/span><span>Difficulty<\/span><\/div>/.test(h) && !/data-ps-fold|hidden|ps-fold|All fixtures/.test(h), h.slice(0, 260));
    check('F10 one row per fixture (25 from GW14) and one per blank gameweek, GW14 to GW38, no GW13', count(h, /<div class="ps-up">/g) === 25 && count(h, /<div class="ps-up none">/g) === 1 && /<span class="gw">GW14<\/span>/.test(h) && /<span class="gw">GW38<\/span>/.test(h) && !/GW13</.test(h));
    check('F11 the blank is one quiet No match row; the double is two rows, each with its gameweek', h.indexOf('<div class="ps-up none"><span class="gw">GW16</span><span class="t"><span class="d">No match</span></span></div>') > -1 && count(h, /<div class="ps-up"><span class="gw">GW17<\/span>/g) === 2 && h.indexOf('<span class="gw">GW17</span>[MCI]') < h.indexOf('<span class="gw">GW17</span>[LIV]'));
    check('F12 a fixture row: the gameweek, the crest, the club name with (H) or (A), the day and kick-off under it, the solid difficulty chip', h.indexOf('<div class="ps-up"><span class="gw">GW14</span>[TOT]<span class="t"><span class="nm"><b>Spurs</b> <span class="ha">(H)</span></span><span class="d">DAY(2026-11-21T15:00)</span></span><span class="ps-fdr f2" title="Difficulty 2 of 5, easy"><b class="n">2</b></span></div>') > -1 && h.indexOf('<b>Man City</b> <span class="ha">(A)</span></span><span class="d">DAY(2026-12-12T15:00)</span></span><span class="ps-fdr f5" title="Difficulty 5 of 5, very hard"><b class="n">5</b></span>') > -1, h.slice(h.indexOf('GW14'), h.indexOf('GW14') + 400));
    check('F13 a kick-off not set reads TBC', /<span class="gw">GW20<\/span>\[[A-Z]{3}\]<span class="t"><span class="nm"><b>[^<]+<\/b> <span class="ha">\([HA]\)<\/span><\/span><span class="d">TBC<\/span>/.test(h));
    check('F14 the chip carries the difficulty as its class (f1 to f5: the CSS fills 1 and 2 green, 3 amber, 4 and 5 red), the figure in the numeric font', [1, 2, 3, 4, 5].map(n => P.fdrChip(n)).join('') === [1, 2, 3, 4, 5].map(n => '<span class="ps-fdr f' + n + '" title="Difficulty ' + n + ' of 5, ' + K.FDRWORD[n] + '"><b class="n">' + n + '</b></span>').join(''));
    check('F15 the rows in gameweek order, the next match first (GW14), a double in kick-off order', (() => { const gs = [...h.matchAll(/<span class="gw">GW(\d+)<\/span>/g)].map(m => +m[1]); return gs.length === 26 && gs[0] === 14 && gs.every((g, i) => !i || gs[i - 1] <= g) && h.indexOf('DAY(2026-11-21T15:00)') < h.indexOf('DAY(2026-11-28T15:00)'); })());
    /* a double this gameweek with one match over: only the one still to play is upcoming */
    ctx.D.cf = season('ARS'); ctx.D.cf.push(fx(13, 'LIV', 'ARS', '2026-11-18T19:45:00Z', { Finished: 'TRUE', Started: 'TRUE', 'Home goals': '3', 'Away goals': '1', Mins: '90' }));
    rows = P.upcoming('ARS');
    h = P.upcomingBlock(x);
    check('F16 a double this gameweek with one match over: GW13 stays with the match still to play, the finished one is not upcoming (no FT, no score)', rows[0].g === 13 && rows[0].fs.length === 1 && rows[0].fs[0].opp !== 'LIV' && count(h, /<span class="gw">GW13<\/span>/g) === 1 && !/FT|Liverpool/.test(h.slice(0, h.indexOf('GW14'))), rows[0].fs.map(z => z.opp).join(' '));
    ctx.D.cf = season('ARS').map(f => Object.assign({}, f, { Finished: 'TRUE', Started: 'TRUE' })); ctx.D.gw = 38;
    check('F17 the season over (GW38 played): no section at all', P.upcomingBlock(x) === '' && P.upcoming('ARS').length === 0);
    ctx.D.gw = 13;
    ctx.D.cf = season('ARS'); ctx.D.cf.find(f => f.GW === '13' && (f.Home === 'ARS' || f.Away === 'ARS')).GW = '';
    check('F18 a blank in the current gameweek is the first row', P.upcoming('ARS')[0].g === 13 && P.upcoming('ARS')[0].blank);
    const live = season('ARS'); Object.assign(live.find(f => f.GW === '13' && (f.Home === 'ARS' || f.Away === 'ARS')), { Started: 'TRUE', Mins: '63', 'Home goals': '2', 'Away goals': '0' }); ctx.D.cf = live;
    rows = P.upcoming('ARS'); h = P.upcomingBlock(x);
    check('F19 a match being played is not upcoming: the list starts at the next gameweek, no minute and no score', rows[0].g === 14 && !rows.some(r => r.blank) && !/63’|live|FT/.test(h) && !/\b2-0\b|\b0-2\b/.test(h.replace(/DAY\([^)]*\)/g, '')) && /^<section class="k-box"><header class="k-box-h"><h2 class="t-sec">Upcoming/.test(h));
    check('F20 a gameweek whose only match has kicked off is left out, never shown as No match', !/No match/.test(h) && !/GW13</.test(h));
  }

  console.log('--- E the points breakdown (Explain)');
  {
    const P = parityCtx().__p;
    const E = P.parseExplain('minutes:90:2,goals_scored:1:4,bonus:3:3;minutes:20:1');
    check('E1 the contract\'s example: two fixtures, items in order with value and points, the sum 10', E && E.fx.length === 2 && E.fx[0].length === 3 && E.fx[1].length === 1 && E.sum === 10 && JSON.stringify(E.fx[0][1]) === '{"id":"goals_scored","label":"Goals scored","v":1,"pts":4}', JSON.stringify(E));
    const LAB = { minutes: 'Minutes played', goals_scored: 'Goals scored', assists: 'Assists', clean_sheets: 'Clean sheet', goals_conceded: 'Goals conceded', own_goals: 'Own goals', penalties_saved: 'Penalties saved', penalties_missed: 'Penalties missed', yellow_cards: 'Yellow card', red_cards: 'Red card', saves: 'Saves', bonus: 'Bonus', defensive_contribution: 'Defensive contribution' };
    check('E2 every identifier the brief names has its plain label', Object.keys(LAB).every(k => P.explainLabel(k) === LAB[k]) && Object.keys(LAB).length === 13, Object.keys(LAB).filter(k => P.explainLabel(k) !== LAB[k]).join(','));
    check('E3 an unknown identifier reads from its name, never raw: mng_underdog_win, recoveries, a_new_stat, ODD-Case', P.explainLabel('mng_underdog_win') === 'Manager underdog win' && P.explainLabel('recoveries') === 'Recoveries' && P.explainLabel('a_new_stat') === 'A new stat' && P.explainLabel('ODD_Case') === 'Odd case' && P.explainLabel('') === 'Other' && !/_/.test(P.explainLabel('x_y_z')));
    check('E4 an identifier that looks like a method name is still read as words (constructor, toString)', P.explainLabel('constructor') === 'Constructor' && P.explainLabel('tostring') === 'Tostring');
    check('E5 blank, absent or nothing in shape: null (the row is not expandable)', P.parseExplain('') === null && P.parseExplain(undefined) === null && P.parseExplain(null) === null && P.parseExplain('  ') === null && P.parseExplain('nonsense') === null && P.parseExplain(';;') === null);
    const bad = P.parseExplain('minutes:90:2,goals_scored:x:4,saves:3:1');
    check('E6 an item out of shape is left out (and the sum check then catches it)', bad && bad.fx[0].length === 2 && bad.sum === 3 && !P.explainAddsUp(bad, 7));
    check('E7 negative points and spaces around the parts are read', JSON.stringify(P.parseExplain(' yellow_cards : 1 : -1 , goals_conceded:2:-1 ')) === '{"fx":[[{"id":"yellow_cards","label":"Yellow card","v":1,"pts":-1},{"id":"goals_conceded","label":"Goals conceded","v":2,"pts":-1}]],"sum":-2}');
    const one = P.explainHTML({ Pts: 9, Explain: 'minutes:90:2,goals_scored:1:4,bonus:3:3' });
    check('E8 one fixture: a header (VALUE, PTS), one row per item (label, value, signed points), the total as Total', one === '<div class="ps-bd hd"><span></span><b>VALUE</b><b>PTS</b></div><div class="ps-bd"><span>Minutes played</span><b class="n v">90</b><b class="n">+2</b></div><div class="ps-bd"><span>Goals scored</span><b class="n v">1</b><b class="n">+4</b></div><div class="ps-bd"><span>Bonus</span><b class="n v">3</b><b class="n">+3</b></div><div class="ps-bd tot"><span>Total</span><b></b><b class="n">9</b></div>', one);
    const two = P.explainHTML({ Pts: 10, Explain: 'minutes:90:2,goals_scored:1:4,bonus:3:3;minutes:20:1' });
    check('E9 a double: a header per fixture (Match 1, Match 2) over its items, one total that adds up', /<div class="ps-bd fxh"><span>Match 1<\/span><\/div><div class="ps-bd"><span>Minutes played<\/span><b class="n v">90<\/b>.*<div class="ps-bd fxh"><span>Match 2<\/span><\/div><div class="ps-bd"><span>Minutes played<\/span><b class="n v">20<\/b><b class="n">\+1<\/b><\/div><div class="ps-bd tot"><span>Total<\/span><b><\/b><b class="n">10<\/b><\/div>$/.test(two) && count(two, /class="ps-bd"><span>/g) === 4, two);
    const off = P.explainHTML({ Pts: 11, Explain: 'minutes:90:2,goals_scored:1:4,bonus:3:3;minutes:20:1' });
    check('E10 the items do not add up: their sum beside FPL\'s total (FPL total 11), never an invented line', /<div class="ps-bd off"><span>Breakdown<\/span><b><\/b><b class="n">10<\/b><\/div><div class="ps-bd tot"><span>FPL total<\/span><b><\/b><b class="n">11<\/b><\/div>$/.test(off) && count(off, /class="ps-bd"><span>/g) === 4 && !/Other|Adjust/.test(off), off.slice(-220));
    const unk = P.explainHTML({ Pts: 3, Explain: 'minutes:25:1,mng_underdog_win:1:2' });
    check('E11 an unknown identifier in the rows: its readable label, the raw identifier nowhere', /<span>Manager underdog win<\/span><b class="n v">1<\/b><b class="n">\+2<\/b>/.test(unk) && !/mng_|_win/.test(unk) && /<span>Total<\/span>/.test(unk));
    check('E12 a lost point reads with the minus sign, zero without a sign', /<b class="n">−1<\/b>/.test(P.explainHTML({ Pts: 1, Explain: 'minutes:90:2,yellow_cards:1:-1,saves:2:0' })) && /<span>Saves<\/span><b class="n v">2<\/b><b class="n">0<\/b>/.test(P.explainHTML({ Pts: 1, Explain: 'minutes:90:2,yellow_cards:1:-1,saves:2:0' })));
    check('E13 no Explain, or one with nothing to read: no breakdown at all', P.explainHTML({ Pts: 6 }) === '' && P.explainHTML({ Pts: 6, Explain: '' }) === '' && P.explainHTML(null) === '');
    check('E14 a label is escaped', P.explainLabel('a<b') === 'A b' && !/<b>Adjust/.test(P.explainHTML({ Pts: 1, Explain: 'x:1:1' })));
    P.mlOpen('77', 5, true); P.mlOpen('77', '6', true); P.mlOpen('77', 6, false);
    check('E15 the open match rows are kept per player and gameweek', P.mlOpen('77', 5) === true && P.mlOpen(' 77', '5') === true && P.mlOpen('77', 6) === false && P.mlOpen('78', 5) === false);
  }

  console.log('--- M the match row and the season totals');
  {
    const ctx = parityCtx(), P = ctx.__p;
    const row = (o) => Object.assign({ GW: 5, Code: '9', Club: 'ARS', Mins: 90, Pts: 9, G: 1, A: 0, CS: 1, GC: 0, OG: 0, PS: 0, PM: 0, YC: 0, RC: 0, Saves: 0, Bonus: 3, BPS: 34, DefCon: 11, xG: 0.71, xA: 0.05, xGC: 0.4, I: null, C: null, T: null, ICT: null, Explain: '' }, o);
    const it = P.statItems(row({ I: 40.2, C: 12.1, T: 33, ICT: 8.5 }), 'MID');
    check('M1 with the new columns: BPS, xG, xA, ICT and DefCon for an outfield player', JSON.stringify(it) === '[["BPS","34"],["xG","0.71"],["xA","0.05"],["ICT","8.5"],["DefCon","11"]]', JSON.stringify(it));
    check('M2 without them (old data, the demo): BPS, xG, xA and DefCon, no ICT', JSON.stringify(P.statItems(row({}), 'DEF')) === '[["BPS","34"],["xG","0.71"],["xA","0.05"],["DefCon","11"]]');
    check('M3 a goalkeeper: saves in place of DefCon', JSON.stringify(P.statItems(row({ Saves: 5, xG: 0, xA: 0, ICT: 4 }), 'GKP')) === '[["BPS","34"],["xG","0.00"],["xA","0.00"],["ICT","4.0"],["Saves","5"]]');
    check('M4 a game he did not play: no stat line', P.statLine(row({ Mins: 0 }), 'MID') === '' && P.statItems(null, 'MID').length === 0);
    check('M5 the line is chips of a label and a number in the numeric font', P.statLine(row({}), 'FWD') === '<div class="l3"><span class="ps-st">BPS <b class="n">34</b></span><span class="ps-st">xG <b class="n">0.71</b></span><span class="ps-st">xA <b class="n">0.05</b></span><span class="ps-st">DefCon <b class="n">11</b></span></div>');
    /* the rows the Matches tab draws, through player.js's own functions */
    const pctx = Object.assign({ console, Math, String, Object, Number, JSON, RegExp, Array, PP: P, K: Object.assign({}, K, { res: (r, sc) => '<span class="sk-res ' + r.toLowerCase() + '">' + r + ' ' + sc + '</span>', pc: (v, o) => '<span class="sk-pc">' + v + '</span>' }), UI, esc, num: ctx.num, fin: ctx.fin, xpOf: r => 2.5, fxStarted: () => true, fxFinished: () => true }, {});
    pctx.D = { gw: 6, cf: [fx(4, 'ARS', 'TOT', '2026-09-12T14:00:00Z', { Finished: 'TRUE', Started: 'TRUE', 'Home goals': '2', 'Away goals': '0', Mins: '90' }), fx(5, 'CHE', 'ARS', '2026-09-19T14:00:00Z', { Finished: 'TRUE', Started: 'TRUE', 'Home goals': '1', 'Away goals': '1', Mins: '90' }), fx(5, 'ARS', 'LIV', '2026-09-23T19:00:00Z', { Finished: 'TRUE', Started: 'TRUE', 'Home goals': '0', 'Away goals': '0', Mins: '90' }), fx(6, 'ARS', 'NEW', '2026-09-26T14:00:00Z', { Finished: 'TRUE', Started: 'TRUE', 'Home goals': '3', 'Away goals': '0', Mins: '90' })],
      gwsByGw: { 4: { 9: row({ GW: 4, Pts: 2, G: 0, Bonus: 0, Mins: 60, Explain: '' }) }, 5: { 9: row({ GW: 5, Pts: 10, Explain: 'minutes:90:2,goals_scored:1:5,bonus:3:3;minutes:0:0', ICT: 7.25, I: 30, C: 20, T: 22 }) }, 6: { 9: row({ GW: 6, Pts: 0, Mins: 0, G: 0, Bonus: 0, BPS: 0, xG: 0, xA: 0, DefCon: 0, Explain: '' }) } } };
    pctx.gwFixtures = (club, g) => pctx.D.cf.filter(f => +f.GW === g && (f.Home === club || f.Away === club)).sort((a, b) => K.kickoff(a) - K.kickoff(b));
    vm.createContext(pctx);
    vm.runInContext(['BALL', 'ASSIST', 'histRows', 'events', 'matchesPanel'].map(n => lift(PLAYER, n)).join('') + ';this.__m = { histRows, events, matchesPanel };', pctx);
    const x = { code: '9', club: 'ARS', pos: 'MID', prow: null };
    let h = pctx.__m.matchesPanel(x);
    const rowOf = g => { const i = h.indexOf('<div class="ps-ml'); const parts = h.split(/(?=<div class="ps-ml[ "])/); return parts.find(p => p.indexOf('>GW' + g + '<') > -1 || p.indexOf('>GW' + g + '<svg') > -1) || ''; };
    const g5 = rowOf(5), g4 = rowOf(4), g6 = rowOf(6);
    check('M6 a row with Explain is a button that opens: data-ps-ml, role, tabindex, aria-expanded false, a chevron, the breakdown hidden after it', /^<div class="ps-ml tap" data-ps-ml="5" role="button" tabindex="0" aria-expanded="false"><span class="gw sub">GW5<svg data-i="chev"\/><\/span>/.test(g5) && /<div class="ps-mlx" hidden><div class="ps-bd hd">/.test(g5) && /<span>Match 2<\/span>/.test(g5), g5.slice(0, 200));
    check('M7 a row without Explain is not: no data-ps-ml, no role, no chevron, no breakdown', /^<div class="ps-ml"><span class="gw sub">GW4<\/span>/.test(g4) && !/ps-mlx|data-ps-ml|role=/.test(g4), g4.slice(0, 120));
    check('M8 the stat line on a played row: BPS, xG, xA, ICT when the row has it, DefCon; no ICT on the row without it', /<div class="l3"><span class="ps-st">BPS <b class="n">34<\/b><\/span><span class="ps-st">xG <b class="n">0\.71<\/b><\/span><span class="ps-st">xA <b class="n">0\.05<\/b><\/span><span class="ps-st">ICT <b class="n">7\.3<\/b><\/span><span class="ps-st">DefCon <b class="n">11<\/b><\/span><\/div><\/div><div class="ps-mlx"/.test(g5) && /<div class="l3">/.test(g4) && !/ICT/.test(g4), g5.slice(g5.indexOf('l3') - 20, g5.indexOf('l3') + 400));
    check('M9 a game he did not play: no stat line, the row still there', g6 && !/l3/.test(g6) && /GW6/.test(g6));
    check('M10 the old saves chip is gone from the events (the stat line carries saves for a goalkeeper)', !/ saves<\/span>/.test(pctx.__m.events(row({ Saves: 6 }), 'GKP')) && !/Saves >= 3/.test(PLAYER));
    P.mlOpen('9', 5, true);
    h = pctx.__m.matchesPanel(x);
    check('M11 an open row draws open after a refresh (aria-expanded true, class open, the breakdown shown)', /<div class="ps-ml tap open" data-ps-ml="5" role="button" tabindex="0" aria-expanded="true">/.test(h) && /<div class="ps-mlx"><div class="ps-bd hd">/.test(h));
    const tot = h.slice(h.indexOf('Season totals'));
    const cells = [...tot.matchAll(/<div( class="[^"]*")?><b class="n">([^<]*)<\/b><span>([^<]*)<\/span><\/div>/g)].map(m => m[3] + '=' + m[2]);
    check('M12 the season totals add bonus, BPS, xG and xA to points, xP, goals, assists, minutes, clean sheets and conceded', cells.join('|') === 'points=12|xP=7.5|bonus=3|BPS=68|goals=1|assists=0|xG=1.42|xA=0.10|minutes=150|clean sheets=3|conceded=0', cells.join('|'));
    check('M13 no ICT in the totals when only some games carry it (a sum over part of the season is not a season total)', !/ICT|influence/.test(tot));
    const gk = pctx.__m.matchesPanel({ code: '9', club: 'ARS', pos: 'GKP', prow: { ICT: '85.4', I: '40.1', C: '5', T: '', 'ICT rank': '12' } });
    const gt = gk.slice(gk.indexOf('Season totals'));
    check('M14 a goalkeeper\'s totals add saves; ICT is not repeated in the totals even when the Players tab has it (it lives on the ICT tab, 6 Dec 2026)', /<span>saves<\/span><\/div><\/div><\/div><\/section>$/.test(gt) && !/ICT|influence|creativity|threat|ict0/.test(gt), gt.slice(-260));
    check('M15 seasonIct from the rows when every game he played carries ICT (I, C, T each only when all do)', JSON.stringify(P.seasonIct([{ r: { Mins: 90, ICT: 5.5, I: 2, C: 1, T: 2.5 } }, { r: { Mins: 0, ICT: null } }, { r: { Mins: 30, ICT: 1.5, I: 1, C: null, T: 0.5 } }], null)) === '{"ict":7,"i":3,"c":null,"t":3,"rank":null}');
    check('M16 seasonIct: nothing played or a played game without ICT is null; a Players tab rank of 0 is no rank', P.seasonIct([], null) === null && P.seasonIct([{ r: { Mins: 90, ICT: 5 } }, { r: { Mins: 90, ICT: null } }], {}) === null && P.seasonIct([], { ICT: '10', 'ICT rank': '0' }).rank === null);
  }

  console.log('--- H the History tab (previous seasons, POST {action: "past"})');
  {
    const posts = [];
    let reply = () => Promise.resolve({ ok: true, code: 4321, seasons: [] });
    const ctx = parityCtx({ authPost: req => { posts.push(JSON.parse(JSON.stringify(req))); return reply(req); } }), P = ctx.__p;
    const tick = () => new Promise(r => setTimeout(r, 0));
    let e = P.pastFetch('4321');
    check('H1 no web app (D.api blank, the demo): unavailable, said plainly, and no request', e.st === 'off' && posts.length === 0 && /<b>Previous seasons unavailable<\/b>/.test(P.historyHTML(e)) && !/\d/.test(P.historyHTML(e).replace('height:12px', '')));
    { const c2 = parityCtx({}); c2.D.api = 'https://script.example/exec'; check('H2 a web app address but no authPost in the engine: unavailable too', c2.__p.pastFetch('1').st === 'off'); }
    ctx.D.api = 'https://script.example/exec';
    let release; reply = () => new Promise(r => { release = r; });
    e = P.pastFetch('4321'); await tick();
    check('H3 the request: one post of {action: "past", code} with the code as a number', posts.length === 1 && JSON.stringify(posts[0]) === '{"action":"past","code":4321}', JSON.stringify(posts));
    check('H4 while it is out: Loading previous seasons, and asking again sends nothing (one request per player)', e.st === 'wait' && /<div class="ps-wait" role="status">Loading previous seasons<\/div>/.test(P.historyHTML(e)) && P.pastFetch('4321') === e && posts.length === 1);
    let done = 0; P.historyPanel({ code: '4321' }, () => done++);
    release({ ok: true, code: 4321, seasons: [
      { season: '2023/24', pts: '120', mins: 2100, starts: 24, g: 4, a: 6, cs: 7, gc: 25, xg: '3.40', xa: '5.1', bonus: 9, bps: 400, ict: 150.25 },
      { season: '2025/26', pts: 186, mins: 3060, starts: 34, g: 12, a: 8, cs: 10, gc: 30, xg: 10.21, xa: 6.4, bonus: 20, bps: 640, ict: 210.3 },
      { season: '2019/20', pts: 61, mins: 900, starts: '', g: 2, a: 1, cs: 2, gc: 11, xg: 0, xa: 0, bonus: 3, bps: 150 },
      { pts: 5 } ] });
    await tick(); await tick();
    check('H5 the answer lands: state ok, the panel told once it settled', e.st === 'ok' && done === 1);
    const h = P.historyHTML(e);
    const order = [...h.matchAll(/<b class="n se">([^<]+)<\/b>/g)].map(m => m[1]);
    check('H6 the seasons newest first, a row without a season left out, the count in the header', order.join(',') === '2025/26,2023/24,2019/20' && /<h2 class="t-sec">Previous seasons<\/h2><span class="k-box-s t-meta">3 seasons<\/span>/.test(h), order.join(','));
    check('H7 a season row: points, minutes, goals, assists, clean sheets in columns; starts, conceded, xG, xA, bonus, BPS, ICT under them', h.indexOf('<div class="ps-pr"><b class="n se">2025/26</b><b class="n">186</b><b class="n">3060</b><b class="n">12</b><b class="n">8</b><b class="n">10</b><div class="l2"><span class="ps-st">starts <b class="n">34</b></span><span class="ps-st">conceded <b class="n">30</b></span><span class="ps-st">xG <b class="n">10.21</b></span><span class="ps-st">xA <b class="n">6.40</b></span><span class="ps-st">bonus <b class="n">20</b></span><span class="ps-st">BPS <b class="n">640</b></span><span class="ps-st">ICT <b class="n">210.3</b></span></div></div>') > -1, h.slice(h.indexOf('2025/26') - 40, h.indexOf('2025/26') + 600));
    const old = h.slice(h.indexOf('2019/20'));
    check('H8 strings from the web app read as numbers; a season before xG (both 0) shows no xG or xA; a missing field is left out', /<b class="n">120<\/b>/.test(h) && /xG <b class="n">3\.40<\/b>/.test(h) && !/xG|xA|starts|ICT/.test(old) && /bonus <b class="n">3<\/b>/.test(old), old.slice(0, 300));
    check('H9 the header row names the columns', /<div class="ps-pr hd"><span>Season<\/span><b>PTS<\/b><b>MINS<\/b><b>G<\/b><b>A<\/b><b>CS<\/b><\/div>/.test(h));
    check('H10 cached for the session: the same player again sends nothing and draws at once', P.pastFetch('4321').st === 'ok' && posts.length === 1 && P.historyPanel({ code: '4321' }) === h);
    reply = () => Promise.resolve({ ok: true, code: 555, seasons: [] });
    const e2 = P.pastFetch(555); await tick(); await tick();
    check('H11 another player is his own request; an empty answer reads No previous Premier League seasons', posts.length === 2 && e2.st === 'ok' && /<b>No previous Premier League seasons<\/b>/.test(P.historyHTML(e2)) && !/ps-pr/.test(P.historyHTML(e2)));
    reply = () => Promise.reject(new Error('Failed to fetch'));
    const e3 = P.pastFetch('600'); await tick(); await tick();
    const eh = P.historyHTML(e3);
    check('H12 a failed request: said plainly with a Try again button, no number', e3.st === 'err' && /<b>Couldn’t load previous seasons<\/b><button type="button" class="btn ghost ps-retry" data-ps-past>Try again<\/button>/.test(eh) && !/\d/.test(eh.replace(/height:12px/, '')));
    check('H13 a failure is not asked again by a redraw within the minute (no loop)', P.pastFetch('600') === e3 && posts.length === 3);
    reply = () => Promise.resolve({ ok: true, code: 600, seasons: [{ season: '2024/25', pts: 1 }] });
    const e4 = P.pastFetch('600', true); await tick(); await tick();
    check('H14 Try again asks once more and draws the answer', posts.length === 4 && e4.st === 'ok' && /2024\/25/.test(P.historyHTML(e4)));
    reply = () => Promise.reject(new Error('x'));
    const e5 = P.pastFetch('700'); await tick(); await tick();
    ctx.__now += 30e3; P.pastFetch('700'); await tick();
    const at30 = posts.length;
    ctx.__now += 31e3; P.pastFetch('700'); await tick();
    check('H15 a failure is asked again after a minute (a reopened sheet, a live refresh), not before', e5.st === 'err' && at30 === 5 && posts.length === 6, at30 + ' ' + posts.length);
    reply = () => Promise.resolve({ ok: false, error: 'unknown action' });
    const e6 = P.pastFetch('800'); await tick(); await tick();
    reply = () => Promise.resolve({ ok: true, code: 1, seasons: [{ season: '2025/26', pts: 99 }] });
    const e7 = P.pastFetch('801'); await tick(); await tick();
    reply = () => Promise.resolve({ ok: true, code: 802 });
    const e8 = P.pastFetch('802'); await tick(); await tick();
    check('H16 a reply that is not the contract (ok false, another player\'s code, no seasons) is a failure, never shown as his', e6.st === 'err' && e7.st === 'err' && e8.st === 'err' && !/99/.test(P.historyHTML(e7)));
    check('H17 cleanSeasons: numbers or null, newest first', JSON.stringify(P.cleanSeasons([{ season: '2020/21', pts: '7', xg: '' }, { season: '2021/22', mins: 'x' }, null, 5])) === '[{"season":"2021/22","pts":null,"mins":null,"starts":null,"g":null,"a":null,"cs":null,"gc":null,"xg":null,"xa":null,"bonus":null,"bps":null,"ict":null},{"season":"2020/21","pts":7,"mins":null,"starts":null,"g":null,"a":null,"cs":null,"gc":null,"xg":null,"xa":null,"bonus":null,"bps":null,"ict":null}]');
    const blank = P.historyHTML({ st: 'ok', seasons: P.cleanSeasons([{ season: '2022/23' }]) });
    check('H18 a season with no figures shows a hyphen in each column, never a made-up zero', /<b class="n se">2022\/23<\/b>(<b class="n">-<\/b>){5}<\/div>/.test(blank), blank.slice(-200));
  }

  console.log('--- W the wiring in player.js, the CSS, the engine');
  check('W1 the tabs: Overview, Matches, History, ICT (ICT took the Ratings tab\'s place, 6 Dec 2026; still four, a fifth measured 372 px in a 360 px sheet)', /K\.tabs\(\[\['overview', 'Overview'\], \['matches', 'Matches'\], \['history', 'History'\], \['ict', 'ICT'\]\], 'overview'\)/.test(PLAYER) && /K\.panel\('matches', null\) \+ K\.panel\('history', null\) \+ K\.panel\('ict', null\)/.test(PLAYER) && !/'ratings'|ratingsPanel/.test(PLAYER));
  check('W2 the Overview: Season, the ICT card, Form, this match and the gameweek, Upcoming, More; the next five and the All fixtures fold are gone', /K\.panel\('overview', seasonCard\(x\) \+ ictBlock\(x\) \+ formBlock\(x\) \+ thisMatch\(x\) \+ gwBlock\(x\) \+ PP\.upcomingBlock\(x\) \+ moreBlock\(x\), true\)/.test(PLAYER) && !/nextFiveBlock|Next five|allFixtures|ps-n5|ps-allfx/.test(PLAYER + PAR));
  check('W3 the History tab is lazy and asks once; its answer is drawn into the panel; Try again asks again', /history: \(\) => PP\.historyPanel\(x\(\), \(\) => past\(\)\)/.test(PLAYER) && /if \(e\.target\.closest\('\[data-ps-past\]'\)\) \{ past\(true\); return; \}/.test(PLAYER) && /if \(p && p\.dataset\.done && y\) p\.innerHTML = PP\.historyPanel\(y, \(\) => past\(\), retry\);/.test(PLAYER));
  check('W4 a match row opens on a tap, Enter or Space; the state is kept per player; wired once per sheet by a property (BUGS #36)', /if \(!el\.__psPar\) \{\s*el\.__psPar = 1;/.test(PLAYER) && /PP\.mlOpen\(arg, row\.getAttribute\('data-ps-ml'\), on\);/.test(PLAYER) && /if \(e\.key !== 'Enter' && e\.key !== ' '\) return;/.test(PLAYER) && !/el\.dataset\.psPar/.test(PLAYER));
  check('W5 nothing left of the All fixtures fold: no open state kept, no handler for it', !/fxOpen|FXOPEN|ps-allfx/.test(PLAYER + PAR));
  check('W6 the match log draws the stat line, the breakdown and the season totals from player-parity.js', /PP\.statLine\(r, x\.pos\)/.test(PLAYER) && /const bd = PP\.explainHTML\(r\), open = !!bd && PP\.mlOpen\(x\.code, g\);/.test(PLAYER) && /const X = PP\.totalsExtra\(rows, x\.pos\);/.test(PLAYER));
  check('W7 the CSS: the stat line spans the text columns, chips wrap, the breakdown sits on the darker bar, the Upcoming and season rows', /\.ps-ml \.l3\{grid-column:3\/-1;display:flex;flex-wrap:wrap/.test(CSS) && /\.ps-st b\{font-size:13px;color:var\(--num2\)\}/.test(CSS) && /\.ps-mlx\{[^}]*background:var\(--bar\)/.test(CSS) && !/\.ps-tot \.ict0|\.ps-flf|\.ps-allfx|\.ps-n5/.test(CSS) && /\.ps-up\{display:grid;grid-template-columns:40px 28px minmax\(0,1fr\) 76px;[^}]*align-items:baseline;[^}]*min-height:54px/.test(CSS) && /\.ps-pr\{display:grid;grid-template-columns:minmax\(0,1fr\) 40px 46px 26px 26px 26px/.test(CSS));
  check('W8 the difficulty chip is solid (1 and 2 green, 3 amber, 4 red with a dark figure; 5 a deeper red with a white one, Parker 6 Dec 2026), centred in its column; no purple on a number; its fill and figure the one difficulty scheme\'s tokens (wave 11b, 02-components.css: .ps-fdr f1 to f5 beside the grids\' .fd-e to .fd-x)', /\.ps-fdr\{[^}]*align-self:center;justify-self:center;[^}]*background:var\(--fdb\);color:var\(--fdt\)\}/.test(CSS) && /\.fd-e,\.ps-fdr\.f1,\.ps-fdr\.f2\{--fdb:var\(--win-fill\);--fdt:var\(--on-status\)\}\n\.fd-n,\.ps-fdr\.f3\{--fdb:var\(--doubt-fill\);--fdt:var\(--on-status\)\}\n\.fd-h,\.ps-fdr\.f4\{--fdb:var\(--loss-fill\);--fdt:var\(--on-status\)\}\n\.fd-x,\.ps-fdr\.f5\{--fdb:var\(--fdr5\);--fdt:var\(--fdr5-tx\)\}/.test(rd('src/css/02-components.css')) && /--fdr5:#A3263F;--fdr5-tx:#FFFFFF/.test(rd('src/css/02-components.css')) && !/--sk-fdr5|\.ps-fdr\.f[1-5]\{/.test(CSS) && !/\.ps-(st|fdr|pr|up|mlx|ib|iw|it|ig)[^{]*\{[^}]*--p[0-9]{3}/.test(CSS));
  check('W9 no text under 11 px in the new rules', !/\.ps-(st|fdr|pr|up|ups|ib|iw|iwc|it|ig|rl|mlx|wait)[^{]*\{[^}]*font(-size)?:[^;}]*\b([0-9]|10)(\.\d+)?px/.test(CSS));
  check('W10 no em or en dash and no emoji in the new module or the new copy', !/[—–]/.test(PAR) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(PAR + PLAYER));
  check('W11 the audit and the gallery open the Matches, History and ICT tabs on the owned player\'s sheet (Upcoming is on the Overview, unfolded)', /\['matches', 'history', 'ict'\]/.test(fs.readFileSync(MW + '../contrast/audit.js', 'utf8')) && !/ps-allfx/.test(fs.readFileSync(MW + '../contrast/audit.js', 'utf8') + fs.readFileSync(MW + '../gallery/gallery.js', 'utf8')) && /key: 'history'/.test(fs.readFileSync(MW + '../gallery/gallery.js', 'utf8')) && /key: 'ict', label: 'ICT'/.test(fs.readFileSync(MW + '../gallery/gallery.js', 'utf8')));
  {
    const block = src => { const m = /\n {4}D\.gwsByGw=\{\};\(gws\|\|\[\]\)\.forEach\(r=>\{\n[\s\S]*?\};\}\);\n/.exec(src); return m ? m[0] : ''; };
    check('E1 core.gen.js and src-prod/base.js read the GW Stats rows alike', block(CORE) && block(CORE) === block(BASE));
    const ctx = { D: {}, Object, String, Number, isNaN, parseFloat, console };
    vm.createContext(ctx);
    vm.runInContext(lift(CORE, 'num') + "const fin=v=>v===true||v==='TRUE';\nfunction load(gws){" + block(CORE) + '}\nthis.__load = load;', ctx);
    ctx.__load([
      { GW: '5', Code: '9', Mins: '90', Pts: '10', xG: '0.71', BPS: '34', DefCon: '11', I: '30.2', C: '12', T: '22', ICT: '6.4', Explain: ' minutes:90:2,goals_scored:1:4 ' },
      { GW: '5', Code: '10', Mins: '0', Pts: '0', I: '', C: '', T: '', ICT: '', Explain: '' },
      { GW: '5', Code: '11', Mins: '45', Pts: '1' },
    ]);
    const a = ctx.D.gwsByGw[5]['9'], b = ctx.D.gwsByGw[5]['10'], c = ctx.D.gwsByGw[5]['11'];
    check('E2 a row with the new columns: I, C, T and ICT as numbers, Explain trimmed', a.I === 30.2 && a.C === 12 && a.T === 22 && a.ICT === 6.4 && a.Explain === 'minutes:90:2,goals_scored:1:4' && a.BPS === 34 && a.DefCon === 11);
    check('E3 a blank cell is null (hidden), never 0; old data without the columns is null and an empty Explain', b.ICT === null && b.I === null && b.Explain === '' && c.ICT === null && c.T === null && c.Explain === '' && c.Mins === 45);
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
