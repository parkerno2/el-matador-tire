// Who the player is (7 Dec 2026; Parker: "I think it should take into account who the player is. Palmer has 200+ points
// in two of his last three seasons and he's an All-Star on the team ... Same thing with Saliba being a rotational
// player: he's rehabbing, I don't think he's a rotation player"; then, the same day: Returning "disappears once they
// have started 3 of the last 5", "Back from a ban" after a red card, FPL's doubt chip before Returning, and one
// suggestion a player of yours). Two judgements, plain Node, no network:
//   C the code: the Returning rule and the scout's rules written down with their numbers, Returning on every screen
//     that shows a role (the RoleTag, To do, the player sheet), styled like Rotation, never like Injured;
//   R src/data/form.js's Returning on a stub engine, every case worked by hand below (it holds from the return until
//     3 starts in his club's last 5, for good once reached, and for under 6 of his club's matches since the return; a
//     ban; a 75% doubt that stays Doubt and carries the line);
//   F the same on a frozen cut of the demo's tabs at GW14 (tests/fixtures/roles-gw14.json): Saliba Returning, Porro (a
//     Starter since 8 Dec 2026: GW12 without a minute is an absence, not a benching) and Tzolis done with it, Gyokeres and Kroupi.Jr past the 6, Saka and Joao Pedro Injured, Palmer a Starter, four
//     rotation players still Rotation, every label the rule changes, with the label the window alone gives
//     (ROLE.absence above any run turns Returning off), and Porro with GW14 final;
//   S src/data/claims.js's rule 7 (the one he would replace stands no higher) and its pairs, one to one (each free
//     agent and each player of yours once), on a stub league, by hand;
//   E the whole engine on the committed demo tabs: every Transfer scout pair obeys rules 1 and 7, no proven player in
//     the side is ever the one, the player sheet draws a Returning player's tag and line, and Porro at GW14 final.
//   node tests/app-players9.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const FORM = rd('src/data/form.js'), CLAIMS = rd('src/data/claims.js'), KIT = rd('src/kit.js'), HOME = rd('src/pages/matchday/home.js'), SHEET = rd('src/sheets/player.js'), WORTH = rd('src/pages/team/worth.js');
const SCSS = rd('src/css/60-sheets.css');
const DASH = /[\u2013\u2014]/, EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const AP = '’';

/* ---------- C the code ---------- */
console.log('--- C the code');
check('C1 form.js: Returning is a role key and label, its thresholds in ROLE (an absence of 2 matches, 3 starts in his club\'s last 5 to end it, 6 matches since the return at most, the 3 matches before, the top 20 at his position, a doubt at 75%); no minutes run',
  /ROLE_KEYS = \['starter', 'rotation', 'fringe', 'returning', 'injured', 'doubt', 'suspended', 'unavailable'\]/.test(FORM) && /returning: 'Returning'/.test(FORM)
  && /absence: 2, back: \[3, 5\], lasts: 6, before: 3, posRank: 20, minChance: 75 \}/.test(FORM) && !/ROLE\.(full|run)\b/.test(FORM));
check('C2 form.js\'s header writes the rule down with its numbers and the data behind the 20', ['Returning (Parker, 7 Dec 2026', '"disappears once they have started 3 of the last 5"', 'ROLE.absence (2)', 'ROLE.back (3 of his club\'s last 5)', 'Only starts from his return on count', 'over for good', 'No minutes are asked of a start', 'ROLE.lasts (6)', 'the normal roles apply', 'ROLE.before, 3', '"Back from a ban"', '"Back from a ban: 1 start since"', 'FPL\'s flag comes first', 'after\n          FPL\'s doubt chip', 'ROLE.posRank (20)', '56 of the 66 top-20s', 'ROLE.recent (3)', 'ROLE.minChance (75%)', '"Back from 12 games out: 1 start since"', 'posRank(code) ->'].every(s => FORM.includes(s)));
check('C3 claims.js: rule 7 and its numbers (out long term past 2 gameweeks, who he is at twice the rank, the season to one decimal over half the minutes), and the pairs one to one, each free agent taking his best remaining target', /outGws: 2, rankX: 2, minsX: 2 \}/.test(CLAIMS) && !/C\.also|CLAIM\.also|also: 2/.test(CLAIMS) && ['list: pairs, one to one', 'a free agent can be claimed once', 'each takes his best remaining target', 'the gap\'s best pair'].every(x => CLAIMS.includes(x))
  && ['7. Behind him on standing too', 'CLAIM.outGws (2)', 'ROLE.posRank (20)', 'CLAIM.rankX (2)', '1 / CLAIM.minsX (half)', 'Palmer 4th, Eze 42nd', 'A free agent who replaces nobody'].every(s => CLAIMS.includes(s)));
check('C4 the RoleTag: RETURNING in the warn tone, the same chip as ROTATION (not an alarm: never the bad tone of OUT)', /if \(role\.key === 'returning'\) return 'RETURNING';/.test(KIT) && /rotation: 'chip warn', returning: 'chip warn'/.test(KIT));
/* wave 11: the rank moved to matchday/model.js (doubts(): To do for My team, the Doubts row of a matchup card's More) */
check('C5 To do and the Doubts row rank Returning with Rotation, after an injury, a doubt and Fringe', /const RANK = \{ injured: 0, suspended: 0, unavailable: 0, doubt: 1, fringe: 2, rotation: 3, returning: 3 \};/.test(rd('src/pages/matchday/model.js')) && /return M\.doubts\(m\.tl\.players\);/.test(HOME));
check('C6 the player sheet: the role under the chips for Rotation, Returning and Fringe (the RoleTag and its line), none for a starter; a 75% doubt back from an absence shows FPL\'s doubt chip, then RETURNING and its line; its style is layout only and untouched', /const ROLE_NOTE = \['rotation', 'returning', 'fringe'\];/.test(SHEET) && /factChips\(x\) \+ roleNote\(x\.code\) \+ '<\/div>'/.test(SHEET) && /\+ banner\(x\)\n/.test(SHEET)
  && /if \(r && r\.key === 'doubt' && r\.returning\) return '<div class="ps-role">' \+ roleTag\(r\) \+ roleTag\(\{ key: 'returning', label: 'Returning', why: r\.returning\.why \}\) \+ '<span class="t-meta">' \+ esc\(r\.returning\.why\) \+ '<\/span><\/div>';/.test(SHEET)
  && /<div class="ps-role">' \+ roleTag\(r\) \+ '<span class="t-meta">' \+ esc\(r\.why\) \+ '<\/span><\/div>'/.test(SHEET) && /\.ps-role\{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:4px 8px;margin:10px 0 8px\}/.test(SCSS) && !/\.ps-ban \+ \.ps-role/.test(SCSS) && !/\.ps-role[^{]*\{[^}]*(#|rgb|white-space:nowrap|overflow:hidden|ellipsis)/.test(SCSS));
check('C7 the scout says why: out long term in FPL\'s words, out of the side in his role\'s line, else both totals and the season; a row is keyed by its pair', /if \(o\.why === 'out'\) return o\.long\.words;/.test(WORTH) && /if \(o\.why === 'fringe'\) return low\(o\.roleWhy\);/.test(WORTH) && /fact\('Standing', stand\)/.test(WORTH) && /'Draft rank: ' \+ esc\(c\.name\) \+ ' ' \+ rankW\(c\.rank\) \+ ', ' \+ esc\(o\.name\) \+ ' ' \+ rankW\(o\.rank\)/.test(WORTH)
  && /export const pairKey = c => c\.code \+ '-' \+ c\.out\.code;/.test(WORTH) && /const key = pairKey\(c\), open = OPEN\.has\(key\), id = 'tm-cx-' \+ esc\(key\);/.test(WORTH) && /data-sc-more="' \+ esc\(key\)/.test(WORTH) && !/Also: /.test(WORTH));
check('C8 no em or en dash and no emoji in the changed modules, the sheet\'s new style or this test', ![FORM, CLAIMS, KIT, HOME, SHEET, WORTH, SCSS.slice(SCSS.indexOf('.ps-role') - 200, SCSS.indexOf('.ps-role') + 300), fs.readFileSync(__filename, 'utf8')].some(s => DASH.test(s) || EMOJI.test(s)));

/* ---------- the stub engine: form.js in a vm on hand-made tabs ---------- */
const FORM_EXPORTS = ['playerForm', 'playerRole', 'posRank', 'ROLE', 'ROLE_KEYS'];
const formCode = () => '(function(){' + FORM.replace(/^export (function|const|let) /gm, '$1 ') + '\nreturn {' + FORM_EXPORTS.join(',') + '};})()';
const CLUBS = { ARS: 'Arsenal', CHE: 'Chelsea', LIV: 'Liverpool', MCI: 'Man City', TOT: 'Spurs', NEW: 'Newcastle', CRY: 'Crystal Palace', EVE: 'Everton', BRE: 'Brentford', BOU: 'Bournemouth' };
const stub = vm.createContext({ console, Math, JSON, Set, Map, Object, Array, String, Number, RegExp, Error, Infinity, NaN, isNaN, parseFloat,
  D: {}, num: v => { const n = parseFloat(typeof v === 'string' ? v.replace(/,/g, '') : v); return isNaN(n) ? 0 : n; }, fin: v => v === true || v === 'TRUE', clubName: c => CLUBS[c] || c });
const F = vm.runInContext(formCode(), stub);
const fx = (GW, Home, Away, done) => ({ GW: String(GW), Home, Away, Started: done ? 'TRUE' : 'FALSE', Finished: done ? 'TRUE' : 'FALSE' });
const season = (clubs, upto) => { const out = []; for (let g = 1; g <= upto; g++) clubs.forEach((c, i) => out.push(fx(g, c, 'OPP' + i, true))); return out; };
/* GW Stats rows from a pattern, oldest first: S started and 90 minutes, s started and 45, b off the bench for 20, . a row
   with no minutes, _ no row */
const MINS = { S: [90, 1], s: [45, 1], b: [20, 0], '.': [0, 0] };
const rowsOf = (code, club, pat) => { const out = []; [...pat].forEach((ch, i) => { if (ch === '_') return; out.push({ Code: code, GW: String(i + 1), Club: club, Mins: MINS[ch][0], Starts: MINS[ch][1], Pts: ch === '.' ? 0 : 2 }); }); return out; };
function load(gw, cf, plr, rows) {
  const g = {}; rows.flat().forEach(r => { (g[r.GW] = g[r.GW] || {})[r.Code] = r; });
  stub.D = { gw, cf, gwsByGw: g, plr, ro: [], fx: [] };
}
const P = (Code, Pos, rank, Status = 'a', News = '', Club = 'ARS') => ({ Code, Player: 'P' + Code, Pos, Club, Status, News, 'Draft rank': String(rank), 'Season pts': '10' });

/* ---------- R Returning by hand ---------- */
console.log('--- R Returning on a stub engine, by hand');
/* Arsenal, GW1 to GW13 all finished, so the window reads GW8 to GW13 and its recent part GW11 to GW13. Positions: the
   cases are defenders; 18 more defenders ranked 1 to 18 sit above them in FPL Draft's ranking, so a case ranked 19 is
   19th at his position (only the 18 rank above him) and one ranked 300 is 28th (the 18 and the nine cases ranked 19
   above him): outside the top 20. "Over" below: he has started 3 of his club's last 5 matches since his return (only
   starts from the return on count), so Returning ends there for good and his window says his role; "past the 6": 6
   of Arsenal's matches since his return (that week included), and the normal roles apply. */
{
  const fill = []; for (let i = 1; i <= 18; i++) fill.push(P('f' + i, 'DEF', i));
  const cases = [
    /* code, pattern GW1..13, rank, status, news, the role, its line (what decides it) */
    ['1', '............S', 19, 'a', '', 'returning', 'Back from 12 games out: 1 start since'],                         /* the whole season so far, then a start: who he is (19th) holds it */
    ['2', '.SS.s..bbSS.s', 300, 'a', '', 'starter', 'Started 3 of Arsenal' + AP + 's last 6, 2 sub appearances'],        /* Porro's weeks: back GW8 after GW6 and 7 out; starts GW10, 11 and 13 are 3 of GW9 to 13: over; GW12 without a minute is an absence (8 Dec 2026), so his last 3 appearances are starts */
    ['3', '............S', 300, 'a', '', 'fringe', 'Started 1 of Arsenal' + AP + 's last 6'],                          /* the same weeks, nothing before and outside the top 20: his window says Fringe */
    ['4', 'SSSSSSSSSS.bS', 19, 'a', '', 'starter', 'Started 4 of Arsenal' + AP + 's last 6, 1 sub appearance'],           /* one week out is a rest, not an absence for Returning, and never a benching (8 Dec 2026): 4 starts in 5 appearances, 2 of his last 3 */
    ['5', 'SSSSSSSSSSS..', 19, 'a', '', 'starter', 'Started 4 of Arsenal' + AP + 's last 6'],                           /* out now (GW12 and 13): not back yet; the two weeks without a minute are absences, not benchings (8 Dec 2026) */
    ['6', 'S..SSbSbSbbSb', 19, 'a', '', 'rotation', 'Started 2 of Arsenal' + AP + 's last 6, 4 sub appearances'],        /* back GW4: GW4, 5 and 7 are 3 of GW3 to 7, over at GW7 (and past the 6 since GW9) */
    ['7', 'SSSS....bSSSS', 19, 'a', '', 'starter', 'Started 4 of Arsenal' + AP + 's last 6, 1 sub appearance'],          /* back GW9: GW10, 11 and 12 started: over */
    ['8', 'SSSS....sssss', 300, 'a', '', 'starter', 'Started 5 of Arsenal' + AP + 's last 6'],                          /* three starts of 45 (GW9 to 11): over, no minutes asked of a start */
    ['9', 'SSSS....SSbbb', 19, 'a', '', 'rotation', 'Started 2 of Arsenal' + AP + 's last 6, 3 sub appearances'],        /* never 3 starts in 5, but dropped: no start in the last 3 since his return */
    ['10', 'SSSSSSSSSS..b', 300, 'a', '', 'returning', 'Back from 2 games out: 1 sub appearance since'],               /* just back: one match since is too few to call him dropped */
    ['11', '............S', 19, 'd', 'Knock - 75% chance of playing', 'doubt', 'Knock - 75% chance of playing'],     /* FPL's flag first: Doubt 75%, the Returning line carried for the sheet */
    ['12', '............S', 19, 'd', 'Knock - 50% chance of playing', 'doubt', 'Knock - 50% chance of playing'],
    ['13', '............S', 19, 'i', 'Knee injury - Expected back 20 Dec', 'injured', 'Knee injury - Expected back 20 Dec'],
    ['14', 'SSSSS..bSbbSb', 300, 'a', '', 'rotation', 'Started 2 of Arsenal' + AP + 's last 6, 4 sub appearances'],     /* back GW8, never 3 starts in 5, not dropped: past the 6 at GW13 (R3b: Returning at GW12) */
    ['15', 'SSSSSSSSS...S', 300, 'a', '', 'returning', 'Back from a ban: 1 start since'],                               /* sent off in GW9, out GW10 to 12: a ban */
    ['16', 'SSSSSSSSSS..S', 300, 'a', '', 'returning', 'Back from 2 games out: 1 start since'],                         /* GW9 to 13 hold 3 starts, but GW9 and 10 came before the absence: 1 since his return */
    ['17', 'SS..SbbSbbSbb', 300, 'a', '', 'rotation', 'Started 2 of Arsenal' + AP + 's last 6, 4 sub appearances'],     /* back GW5, 9 matches ago, 3 starts and 6 sub appearances: Gyokeres's case, past the 6 */
  ];
  const rows = cases.map(c => rowsOf(c[0], 'ARS', c[1]));
  rows[cases.findIndex(c => c[0] === '15')].find(r => r.GW === '9').RC = 1;   /* the red card */
  const plr = fill.concat(cases.map(c => P(c[0], 'DEF', c[2], c[3], c[4])));
  load(13, season(['ARS'], 13), plr, rows);
  cases.forEach(([code, pat, rank, st, news, key, why]) => { const r = F.playerRole(code); check('R1 ' + pat + ' (rank ' + rank + (st !== 'a' ? ', ' + st : '') + ') is ' + key + ': "' + why + '"', r && r.key === key && r.why === why, JSON.stringify(r && { key: r.key, why: r.why })); });
  const r1 = F.playerRole('1'), r11 = F.playerRole('11');
  check('R2 the label is Returning and the counts say why: out GW1 to 12 (12 matches), back GW13, 1 start, nothing before, 19th at his position, no red card', r1.label === 'Returning' && r1.chance === null && JSON.stringify(r1.counts.back) === JSON.stringify({ out: 12, gw: 13, from: 1, starts: 1, subs: 0, matches: 1, before: { matches: 0, starts: 0 }, rank: 19, ban: false }) && r1.counts.matches === 6 && r1.counts.gws.join() === '8,9,10,11,12,13', JSON.stringify(r1.counts));
  check('R4 FPL\'s flag first: a doubt at 75% back from an absence is Doubt 75% (DOUBT 75% on every chip) and carries the Returning line for the sheet; at 50% he carries none', r11.key === 'doubt' && r11.label === 'Doubt 75%' && r11.chance === 75 && r11.counts === null && r11.returning && r11.returning.why === 'Back from 12 games out: 1 start since' && r11.returning.back.out === 12 && !F.playerRole('12').returning, JSON.stringify(r11));
  const r15 = F.playerRole('15');
  check('R4b a red card in the week before the absence makes it a ban: Returning, "Back from a ban", the 3 matches out still counted', r15.label === 'Returning' && r15.counts.back.ban === true && r15.counts.back.out === 3 && r15.counts.back.from === 10 && r1.counts.back.ban === false && F.playerRole('16').counts.back.ban === false);
  check('R5 posRank: 1 plus the players at his position FPL ranked above him (19 for rank 19 behind the 18; 28 for rank 300 behind the 18 and the nine cases ranked 19)', F.posRank('1') === 19 && F.posRank('2') === 28 && F.posRank('f1') === 1 && F.posRank('nobody') === null, F.posRank('1') + ' ' + F.posRank('2'));
  const keep = F.ROLE.recent; F.ROLE.recent = 0;
  const r9 = F.playerRole('9'); F.ROLE.recent = keep;
  check('R6 ROLE.recent = 0 turns the dropped guard off with the recent part: GW9 to 13 SSbbb reads Returning, 2 starts and 3 sub appearances since', r9.key === 'returning' && r9.why === 'Back from 4 games out: 2 starts, 3 sub appearances since', JSON.stringify(r9));
  F.ROLE.absence = 99;
  const off = cases.map(c => F.playerRole(c[0]).key).join(); F.ROLE.absence = 2;
  check('R7 ROLE.absence above any run turns Returning off: every case gets its window\'s role (1 and 3 fringe; 6, 9, 14 and 17 rotation; 10, 15 and 16 starters, their weeks without a minute absences, not benchings: 8 Dec 2026)', off === 'fringe,starter,fringe,starter,starter,rotation,starter,starter,rotation,starter,doubt,doubt,injured,rotation,starter,starter,rotation', off);
  /* Porro's weeks a week earlier: at GW12 his starts since the return in GW8 to 12 are GW10 and 11, two: Returning */
  load(12, season(['ARS'], 12), plr, rows);
  const p12 = F.playerRole('2');
  check('R3 Porro\'s weeks at GW12: Returning, out GW6 and 7 (2), back GW8, since then 2 starts (GW10, 11) and 2 sub appearances (GW8, 9) in 5 matches, 2 starts in the 3 before (GW3, GW5), 28th at his position; GW13\'s start is the third in 5 and ends it (R1)', p12.key === 'returning' && p12.why === 'Back from 2 games out: 2 starts, 2 sub appearances since' && JSON.stringify(p12.counts.back) === JSON.stringify({ out: 2, gw: 8, from: 6, starts: 2, subs: 2, matches: 5, before: { matches: 3, starts: 2 }, rank: 28, ban: false }), JSON.stringify(p12 && p12.counts && p12.counts.back));
  const c14 = F.playerRole('14');
  check('R3b the 6 by hand: case 14 back GW8 from GW6 and 7 out is Returning at GW12, 5 matches since (2 starts, 3 sub appearances); at GW13 the sixth ends it (R1)', c14.key === 'returning' && c14.why === 'Back from 2 games out: 2 starts, 3 sub appearances since' && c14.counts.back.matches === 5, JSON.stringify(c14 && c14.why));
  /* the 20th and the 21st at his position: only fill players above them */
  load(13, season(['ARS'], 13), fill.concat([P('a', 'DEF', 19), P('b', 'DEF', 20), P('c', 'DEF', 21), P('d', 'DEF', 22)]), [rowsOf('b', 'ARS', '............S'), rowsOf('d', 'ARS', '............S')]);
  check('R8 the top 20 is a hard line: 20th at his position is Returning, 21st (rank 22, behind the 18, a and b... and c) is not', F.posRank('b') === 20 && F.playerRole('b').key === 'returning' && F.posRank('d') === 22 && F.playerRole('d').key === 'fringe', F.posRank('b') + ' ' + F.posRank('d'));
  /* a double gameweek in the absence counts both matches */
  load(9, season(['LIV'], 9).concat([fx(5, 'LIV', 'DBL', true)]), [P('e', 'MID', 300, 'a', '', 'LIV')], [rowsOf('e', 'LIV', 'SSSS..bSs')]);
  const re = F.playerRole('e');
  check('R9 a double in the absence counts its two matches: GW5 (two) and GW6 out is "Back from 3 games out", the 3 before all started', re.key === 'returning' && re.why === 'Back from 3 games out: 2 starts, 1 sub appearance since' && re.counts.back.out === 3, JSON.stringify(re && re.why));
  /* a double after the return: back GW7 from GW5 and 6 out, off the bench GW7 and 8, started GW9, then both matches of
     GW10's double. The last 5 at GW10 are GW7 to 10 (the double two): 3 starts, over, and the window says Starter; as
     a single start it is 2 and he stays Returning */
  const dbl = rowsOf('g', 'LIV', 'SSSS..bbS').concat([{ Code: 'g', GW: '10', Club: 'LIV', Mins: 180, Starts: 2, Pts: 4 }]);
  load(10, season(['LIV'], 10).concat([fx(10, 'LIV', 'DBL', true)]), [P('g', 'MID', 300, 'a', '', 'LIV')], [dbl]);
  const rg = F.playerRole('g');
  load(10, season(['LIV'], 10), [P('g', 'MID', 300, 'a', '', 'LIV')], [dbl.map(r => r.GW === '10' ? Object.assign({}, r, { Mins: 90, Starts: 1 }) : r)]);
  const rs = F.playerRole('g');
  check('R10 a double after the return counts both starts: 3 in GW7 to 10 (5 matches) is over, "Started Liverpool' + AP + 's last 3"; the same weeks with a single start stay Returning, 2 starts and 2 sub appearances since', rg.key === 'starter' && rg.why === 'Started Liverpool' + AP + 's last 3' && rs.key === 'returning' && rs.why === 'Back from 2 games out: 2 starts, 2 sub appearances since', JSON.stringify([rg && rg.why, rs && rs.why]));
}

/* ---------- F the frozen demo at GW14 ---------- */
console.log('--- F the demo\'s tabs at GW14, frozen');
{
  const X = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/roles-gw14.json'), 'utf8'));
  const plr = X.players.concat(X.ranks.map(([Code, Pos, r]) => ({ Code, Player: '', Pos, Club: '', Status: 'a', News: '', 'Draft rank': String(r) })));
  const rows = X.gws.map(([GW, Code, Club, Mins, Starts, Pts, RC]) => ({ GW: String(GW), Code, Club, Mins, Starts, Pts, RC }));
  load(X.gw, X.cf.map(([GW, Home, Away, done]) => fx(GW, Home, Away, !!done)), plr, [rows]);
  const by = name => X.players.find(p => p.Player === name && p.Pos !== 'GKP').Code;
  const role = name => F.playerRole(by(name));
  const want = {
    Saliba: ['Returning', 'Back from 12 games out: 1 start since'],
    /* Porro: done with Returning at GW13, and GW12 without a minute is an absence (8 Dec 2026): his last 3 appearances
       (GW10, 11 and 13) are starts, so his window says Starter */
    'Pedro Porro': ['Starter', 'Started 3 of Spurs' + AP + ' last 6, 2 sub appearances'],
    Tzolis: ['Rotation', 'Started 3 of Arsenal' + AP + 's last 6, 2 sub appearances'],
    Saka: ['Injured', 'Thigh injury - Expected back 20 Dec'],
    'João Pedro': ['Injured', 'Thigh injury - Unknown return date'],
    Palmer: ['Starter', 'Started 6 of Chelsea' + AP + 's last 6'],
    'Gyökeres': ['Rotation', 'Started 2 of Arsenal' + AP + 's last 6, 4 sub appearances'],
    'Kroupi.Jr': ['Rotation', 'Started 2 of Bournemouth' + AP + 's last 6, 4 sub appearances'],
    Wissa: ['Rotation', 'Started 1 of Newcastle' + AP + 's last 6, 5 sub appearances'],
    Hincapie: ['Rotation', 'Started 1 of Arsenal' + AP + 's last 6, 3 sub appearances'],
    Foden: ['Rotation', 'Started 1 of Man City' + AP + 's last 6, 4 sub appearances'],
  };
  Object.keys(want).forEach(n => { const r = role(n); check('F1 ' + n + ': ' + want[n][0] + ', "' + want[n][1] + '"', r && r.label === want[n][0] && r.why === want[n][1], JSON.stringify(r && [r.label, r.why])); });
  /* the starts behind it, read from the cut: a player's starts in his club's GW g-4 to g, from his return on */
  const starts = (n, from, to) => rows.filter(r => r.Code === by(n) && +r.GW >= from && +r.GW <= to && r.Starts > 0).map(r => +r.GW).join(',');
  /* the matches since a return, Returning off (ROLE.absence above any run is not needed here: the cap alone) */
  const keepL = F.ROLE.lasts; F.ROLE.lasts = 99; const gy = role('Gyökeres'), kr = role('Kroupi.Jr'); F.ROLE.lasts = keepL;
  check('F2 why: Porro (back GW8) started GW10, 11 and 13, 3 of Spurs\' last 5 at GW13: over; Gyokeres (back GW3, 11 matches) and Kroupi.Jr (back GW8, 7) never reached 3 starts in 5 but are past the 6; Wissa never out two weeks running, Hincapie neither starting before nor top 20 (22nd), Foden back in GW7 and dropped since (no start in his last 3)',
    starts('Pedro Porro', 9, 13) === '10,11,13' && gy.counts.back.gw === 3 && gy.counts.back.matches === 11 && kr.counts.back.matches === 7 && F.posRank(by('Hincapie')) === 22 && !role('Wissa').counts.back && role('Foden').counts.back === undefined, JSON.stringify([starts('Pedro Porro', 9, 13), gy.counts.back && gy.counts.back.matches, kr.counts.back && kr.counts.back.matches]));
  /* every owned player whose label the rule changes (the 120 of the demo's eight squads at GW14; E3 checks the list is
     all of them), with the label his window alone gives */
  /* their window's label read the absence's weeks as matches without a minute, so it is Starter for the five who started
     every match they played since (8 Dec 2026: an absence is never a benching) */
  const moved = [['Saliba', 'Fringe', 'Back from 12 games out: 1 start since'], ['Semenyo', 'Fringe', 'Back from 5 games out: 1 start, 1 sub appearance since'],
    ['Mateta', 'Starter', 'Back from a ban: 2 starts since'], ['White', 'Starter', 'Back from 4 games out: 1 start since'],
    ['Grealish', 'Starter', 'Back from 3 games out: 2 starts, 1 sub appearance since'], ['Cherki', 'Rotation', 'Back from 2 games out: 1 sub appearance since'],
    ['Thiago', 'Starter', 'Back from a ban: 1 start since'], ['Rúben', 'Starter', 'Back from 2 games out: 1 start since']];
  const bad = [];
  moved.forEach(([n, was, why]) => {
    const now = role(n); F.ROLE.absence = 99; const old = F.playerRole(by(n)); F.ROLE.absence = 2;
    if (now.label !== 'Returning' || now.why !== why || old.label !== was) bad.push(n + ': ' + old.label + ' -> ' + now.label + ' (' + now.why + ')');
    console.log('INFO ' + n + ': ' + old.label + ' (' + old.why + ') -> Returning (' + now.why + ')');
  });
  check('F3 the eight owned players the rule moves, each from its window\'s label to Returning with its line (2 from Fringe, 1 from Rotation, 5 from Starter; Mateta sent off in GW9 and Thiago in GW10, the week before: a ban)', !bad.length, bad.join(' | '));
  /* GW14 final as tests/fixtures/matchday-states.js has it: every club's match played, each player's latest finished
     line replayed (Porro's GW13: a start, 45 minutes, 1 point). Over since GW13, his window says Starter */
  X.cf.forEach(f => { if (f[0] === 14) f[3] = 1; });
  const g13 = rows.find(r => r.Code === by('Pedro Porro') && r.GW === '13');
  load(X.gw, X.cf.map(([GW, Home, Away, done]) => fx(GW, Home, Away, !!done)), plr, [rows.filter(r => !(r.Code === by('Pedro Porro') && r.GW === '14')).concat([Object.assign({}, g13, { GW: '14' })])]);
  const pf = role('Pedro Porro');
  check('F4 GW14 final, Porro\'s GW13 line replayed: Starter, "Started 4 of Spurs' + AP + ' last 6, 1 sub appearance"', pf.label === 'Starter' && pf.why === 'Started 4 of Spurs' + AP + ' last 6, 1 sub appearance', JSON.stringify(pf && [pf.label, pf.why]));
}

/* ---------- S rule 7 on a stub league, by hand ---------- */
console.log('--- S the scout\'s rule 7 on a stub league, by hand');
/* Six gameweeks played, GW7's deadline passed (a claim is for GW7 on). Two clubs a week, AAA v BBB; FPL's difficulty 3
   everywhere. The deadlines: GW7 12 Dec, GW8 19 Dec, GW9 26 Dec, GW10 29 Dec, GW11 1 Jan, GW12 5 Jan.
   The free agent Hot, MID AAA, Draft rank 42: points 2 2 6 6 6 6 with 90 minutes and a start each week, so 24 over the
   last four, 6.0 a game there, 28 / 6 = 4.67 (4.7) a game this season over 540 minutes; score 6 + 0.67 + 0 + 0 = 6.67.
   Hot2, MID BBB, rank 300: 2 2 5 5 5 5, 20 over four, 24 / 6 = 4.0 a season, 540 minutes; score 5 + 0.5 = 5.5.
   Each team holds the midfielders named (points a week, minutes 90 and a start unless said). Their places among the
   midfielders: 12 fillers rank 1 to 12; the six ranked 19 (Pal, Inj, Soon, Late, Inj2, Ban) are 13th; Edge (21) 19th;
   Over and Over2 (22) 20th; those ranked 300 far outside the top 20. Forwards: 20 fillers rank 1 to 20, so Deep (21)
   is 21st, and HotF, a forward with Hot's figures and rank 42, is the free agent he meets.
     T1  Pal   rank 19: 1 a week (4 over four, 1.0 a game); who he is holds him (2 x 19 = 38 <= 42): Hot lists nobody
     T2  Edge  rank 21: 1 a week; 2 x 21 = 42 <= 42 still holds: nobody
     T3  Over  rank 22: 2 x 22 = 44 is not twice as high as Hot's 42, so his season decides: 1.0 to 4.7: "In for Over,
               24 pts to 4 in the last 4 gameweeks, 4.7 a game to 1.0 this season"; Hot2 (rank 300) he is twice as high
               as, and 20th: held, so Hot2 replaces nobody here
     T4  Inj   rank 19, injured, "Hamstring injury - Unknown return date", 6 6 6 6 then no rows: "injured, unknown return"
     T5  Soon  rank 19, injured, back 20 Dec: misses GW7 and GW8 only, so who he is holds him: nobody
     T6  Late  rank 19, injured, back 16 Jan (next year): misses GW7 to GW12, six: "injured, back 16 Jan"
     T7  Fri   rank 300, 8 a week for three weeks then no minutes: Fringe ("No minutes in AAA's last 3") though his 8.0
               a game is above Hot's: "In for Fri, no minutes in AAA's last 3"
     T8  Sea   rank 300, 5 a week (5.0 a game over 540 minutes): his season holds him: nobody
     T9  Thin  rank 300, minutes only in GW4 and GW5 (6 points each): 6.0 a game but 180 minutes, under half Hot's 540:
               "In for Thin, 24 pts to 12 in the last 4 gameweeks, 540 minutes to 180 this season"
     T10 Tie   rank 300, 4 5 5 5 5 4 = 28 / 6 = 4.67: 4.7 to 4.7 at one decimal holds him: nobody
     T11 Inj2 (as Inj), Fri2 (as Fri), Over2 (as Over): one to one, Hot (the better score) takes his best target, Inj2
               (out long term comes first), Hot2 his best remaining, Fri2 (out of the side); Over2 (held against Hot2:
               20th and twice as high as his 300) is left with nobody and not listed
     T12 Ban   rank 19, suspended until 13 Dec (misses GW7 only): who he is holds him: nobody
     T13 Deep  FWD rank 21, twice as high as HotF's 42 but 21st among the forwards: not proven, so his season decides
               (1.0 to 4.7): HotF is the one for him
     T14 Low (1 a week, 4 over four) and Low2 (2 a week, 8 over four), both rank 300: Hot and Hot2 fit both. One to
               one: Hot takes Low (the fewer points), Hot2 his best remaining, Low2 */
function stubLeague() {
  const MID = 'MID', plr = [], ro = [], gws = {}, TEAMS = {};
  for (let i = 1; i <= 12; i++) plr.push({ Code: 'f' + i, Player: 'F' + i, Pos: MID, Club: 'BBB', Owner: 'FREE', Status: 'u', News: 'Gone', 'Draft rank': String(i), 'Season pts': '0' });
  for (let i = 1; i <= 20; i++) plr.push({ Code: 'w' + i, Player: 'W' + i, Pos: 'FWD', Club: 'BBB', Owner: 'FREE', Status: 'u', News: 'Gone', 'Draft rank': String(i), 'Season pts': '0' });
  const add = (code, name, rank, pts, o = {}) => {
    const pos = o.pos || MID;
    plr.push({ Code: code, Player: name, Pos: pos, Club: o.club || 'AAA', Owner: o.team || 'FREE', Status: o.status || 'a', News: o.news || '', 'Draft rank': String(rank), 'Season pts': String(pts.reduce((s, v) => s + v, 0)) });
    if (o.team) { TEAMS[o.team] = {}; ro.push({ Team: o.team, Player: name, Code: code, Pos: pos, Club: o.club || 'AAA', Status: o.status || 'a' }); }
    pts.forEach((p, i) => { const mins = o.mins ? o.mins[i] : 90; if (mins == null) return; (gws[i + 1] = gws[i + 1] || {})[code] = { Code: code, GW: String(i + 1), Club: o.club || 'AAA', Pts: p, Mins: mins, Starts: mins >= 60 ? 1 : 0, xG: 0, xA: 0 }; });
  };
  const all = v => [v, v, v, v, v, v];
  add('h1', 'Hot', 42, [2, 2, 6, 6, 6, 6]); add('h2', 'Hot2', 300, [2, 2, 5, 5, 5, 5], { club: 'BBB' });
  add('1', 'Pal', 19, all(1), { team: 'T1' }); add('2', 'Edge', 21, all(1), { team: 'T2' }); add('3', 'Over', 22, all(1), { team: 'T3' });
  add('4', 'Inj', 19, [6, 6, 6, 6, 0, 0], { team: 'T4', status: 'i', news: 'Hamstring injury - Unknown return date', mins: [90, 90, 90, 90, null, null] });
  add('5', 'Soon', 19, [6, 6, 6, 6, 0, 0], { team: 'T5', status: 'i', news: 'Knee injury - Expected back 20 Dec', mins: [90, 90, 90, 90, null, null] });
  add('6', 'Late', 19, [6, 6, 6, 6, 0, 0], { team: 'T6', status: 'i', news: 'Knee injury - Expected back 16 Jan', mins: [90, 90, 90, 90, null, null] });
  add('7', 'Fri', 300, [8, 8, 8, 0, 0, 0], { team: 'T7', mins: [90, 90, 90, 0, 0, 0] });
  add('8', 'Sea', 300, all(5), { team: 'T8' });
  add('9', 'Thin', 300, [0, 0, 0, 6, 6, 0], { team: 'T9', mins: [0, 0, 0, 90, 90, 0] });
  add('10', 'Tie', 300, [4, 5, 5, 5, 5, 4], { team: 'T10' });
  add('11', 'Inj2', 19, [6, 6, 6, 6, 0, 0], { team: 'T11', status: 'i', news: 'Hamstring injury - Unknown return date', mins: [90, 90, 90, 90, null, null] });
  add('12', 'Fri2', 300, [8, 8, 8, 0, 0, 0], { team: 'T11', mins: [90, 90, 90, 0, 0, 0] });
  add('13', 'Over2', 22, all(1), { team: 'T11' });
  add('14', 'Ban', 19, all(1), { team: 'T12', status: 's', news: 'Suspended until 13 Dec' });
  add('hf', 'HotF', 42, [2, 2, 6, 6, 6, 6], { pos: 'FWD' }); add('15', 'Deep', 21, all(1), { team: 'T13', pos: 'FWD' });
  add('16', 'Low', 300, all(1), { team: 'T14' }); add('17', 'Low2', 300, all(2), { team: 'T14' });
  const cf = [], mw = [], DL = { 1: '2026-10-01', 2: '2026-10-08', 3: '2026-10-15', 4: '2026-10-22', 5: '2026-10-29', 6: '2026-11-05', 7: '2026-12-12T13:30:00Z', 8: '2026-12-19T11:00:00Z', 9: '2026-12-26T11:00:00Z', 10: '2026-12-29T18:00:00Z', 11: '2027-01-01T18:30:00Z', 12: '2027-01-05T18:00:00Z' };
  for (let g = 1; g <= 12; g++) { const done = g <= 6 ? 'TRUE' : 'FALSE'; cf.push({ GW: String(g), Home: g % 2 ? 'AAA' : 'BBB', Away: g % 2 ? 'BBB' : 'AAA', Finished: done, Started: done }); mw.push({ GW: String(g), 'Deadline (UTC)': DL[g], Finished: done }); }
  const ctx = vm.createContext({ console, Math, JSON, Object, Array, String, Number, RegExp, Set, Map, Error, isNaN, parseFloat, Infinity, Date,
    num: v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; }, fin: v => String(v).toUpperCase() === 'TRUE', clubName: c => c,
    fdrOf: () => 3, FDRLAB: { 1: 'Easy', 2: 'Easy', 3: 'Medium', 4: 'Hard', 5: 'Very hard' },
    TEAMS, D: { gw: 6, dlPassed: true, cf, mw, fx: [], gl: [], gwsByGw: gws, plr, ro, tx: [] } });
  /* the three modules as the bundle holds them: each its own scope, the imports resolved by path */
  const mods = {};
  const modFn = src => { const out = []; const s = src.replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list + '} = __req("' + p + '");').replace(/^export (function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; }); return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + '};})'; };
  const ld = f => mods[f] || (mods[f] = vm.runInContext(modFn(rd('src/data/' + f)), ctx)(p => ld(p.replace('./', ''))));
  return ld('claims.js');
}
{
  const C = stubLeague();
  const line = t => C.claims(t).list.map(c => c.name + '>' + c.out.name + ':' + c.out.why).join(',');
  check('S1 who he is: a top 20 player ranked at least twice as high as the free agent is never the one, however poor his season (T1 rank 19, T2 rank 21: 2 x 21 = 42 is twice Hot\'s 42); Hot lists nobody there', line('T1') === '' && line('T2') === '' && C.claims('T1').pool === 0, line('T1') + ' | ' + line('T2'));
  check('S2 not twice as high (Over, rank 22 to Hot\'s 42), his season decides: he is Hot\'s one, 4.7 a game to 1.0; against Hot2 (rank 300) who he is holds him (2 x 22 = 44 <= 300, 20th), so Hot2 is not listed', line('T3') === 'Hot>Over:season' && C.squadOf('T3')[0].posRank === 20, line('T3') + ' ' + C.squadOf('T3')[0].posRank);
  check('S2b twice as high but outside the top 20 at his position (Deep, 21st forward, rank 21 to HotF\'s 42): not proven, his season decides', line('T13') === 'HotF>Deep:season' && C.squadOf('T13')[0].posRank === 21, line('T13'));
  const t4 = C.claims('T4').list[0], t6 = C.claims('T6').list[0];
  check('S3 out long term is the natural one: no return date ("injured, unknown return"), or back after more than 2 gameweeks ("injured, back 16 Jan": GW7 to 12, six, in the next year)', t4 && t4.out.why === 'out' && t4.out.long.words === 'injured, unknown return' && t4.out.long.miss === null && t6 && t6.out.why === 'out' && t6.out.long.words === 'injured, back 16 Jan' && t6.out.long.miss === 6, JSON.stringify([t4 && t4.out.long, t6 && t6.out.long]));
  check('S4 due back within 2 gameweeks is not out long term (Soon: back 20 Dec misses GW7 and GW8; Ban: suspended until 13 Dec misses GW7), and who he is holds both', line('T5') === '' && line('T12') === '' && C.longOut({ Status: 'i', News: 'Knee injury - Expected back 20 Dec' }) === null && C.longOut({ Status: 's', News: 'Suspended until 13 Dec' }) === null && (C.longOut({ Status: 'i', News: 'Knee injury - Expected back 27 Dec' }) || {}).miss === 3);
  const t7 = C.claims('T7').list[0];
  check('S5 out of the side (Fringe) is the natural one, whatever his points a game (8.0 over three weeks): his role\'s line is the reason', t7 && t7.out.why === 'fringe' && t7.out.roleWhy === 'No minutes in AAA' + AP + 's last 3', JSON.stringify(t7 && t7.out));
  check('S6 a better season holds him (Sea, 5.0 a game to Hot\'s 4.7 over as many minutes); a tie to one decimal holds him too (Tie, 4.67 and 4.67)', line('T8') === '' && line('T10') === '', line('T8') + ' | ' + line('T10'));
  const t9 = C.claims('T9').list[0];
  check('S7 a season of too few minutes does not hold him: Thin\'s 6.0 a game over 180 minutes, under half Hot\'s 540', t9 && t9.out.name === 'Thin' && t9.out.why === 'season' && t9.out.mins === 180 && t9.mins === 540 && t9.out.ppg === 6, JSON.stringify(t9 && t9.out));
  check('S8 one to one: Hot takes his best target, Inj2 (out long term first), Hot2 his best remaining, Fri2 (out of the side); Over2 has no free agent left and is not listed', line('T11') === 'Hot>Inj2:out,Hot2>Fri2:fringe', line('T11'));
  const t14 = C.claims('T14').list;
  check('S10 each free agent once and each of yours once: Hot takes Low (the fewer points), Hot2 Low2, by score', line('T14') === 'Hot>Low:season,Hot2>Low2:season' && t14[0].score > t14[1].score, line('T14'));
  check('S9 the free agents\' standing is carried: Hot\'s Draft rank 42 and 540 minutes; yours: rank, place at the position, season points a game, minutes, role', (() => { const h = C.claims('T3').list[0], o = h.out; return h.rank === 42 && h.mins === 540 && o.rank === 22 && o.posRank === 20 && o.ppg === 1 && o.apps === 6 && o.mins === 540 && o.role === 'starter'; })());
}

/* ---------- E the whole engine on the demo tabs ---------- */
const S = require('./fixtures/matchday-states.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(rd('core.gen.js'), MAP);
const DATA = path.join(ROOT, 'site/public/demo/data');
const TABS = S.read(DATA), TAKEN = new Date(JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')).taken);
const fileOf = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const STUB = {
  'feed/index.js': { jiveTodo: () => [], jiveCall: () => null, buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  'feed/render.js': { mediaHTML: () => '' }, 'feed/articles.js': { allArticles: () => [], isCommishTeam: () => false }, 'feed/voices.js': { pic: () => '', avatar: () => '', VOICES: {} },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'feed/gwarticles.js': { newest: () => null, linesHTML: () => '', gwArticles: () => '' },
  'data/tabs.js': { DEMO: false, PREVIEW: false, SEEN: {}, HOUSE: true }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
};
async function boot(state) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const ctx = vm.createContext({ console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {}, insertAdjacentHTML() { } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() { } },
    localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, navigator: {}, location: { search: '', hash: '' } });
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = n => { const t = state.tabs[fileOf(n)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file);
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(p => load(path.posix.normalize(path.posix.join(dir, p))));
    return mods[file];
  };
  return { load, D: vm.runInContext('D', ctx), TEAMS: vm.runInContext('TEAMS', ctx) };
}
(async () => {
  console.log('--- E the engine on the demo tabs');
  for (const [label, state] of [['as taken', { tabs: TABS, now: TAKEN }], ['before the deadline', S.pre(TABS)], ['GW14 final', S.final(TABS)]]) {
    const A = await boot(state), C = A.load('data/claims.js'), FM = A.load('data/form.js'), D = A.D, teams = Object.keys(A.TEAMS);
    const bad = [], lists = [];
    /* rules 6 and 7 for a free agent c against a player of yours m, written out again from squadOf's row */
    const heldBy = (c, m) => m.posRank != null && m.posRank <= 20 && m.rank && (!c.rank || 2 * m.rank <= c.rank);
    const fitsHim = (c, m) => m.pos === c.pos && m.pts4 < c.pts4 && (!!m.long || m.role === 'fringe' || (!heldBy(c, m) && !(Math.round(m.ppg * 10) >= Math.round(c.seasonPpg * 10) && 2 * m.mins >= c.mins)));
    const pool = C.pool();
    teams.forEach(t => {
      const R = C.claims(t), mine = C.squadOf(t);
      lists.push(t + ': ' + (R.list.map(c => c.name + ' for ' + c.out.name + ' (' + c.out.why + ')').join(', ') || 'none'));
      R.list.forEach(c => {
        const o = c.out, m = mine.find(x => x.code === o.code), err = s => bad.push(t + ' ' + c.name + ' for ' + o.name + ': ' + s);
        if (!m || m.pos !== c.pos || !(m.pts4 < c.pts4)) return err('not outscored at his position');
        const held = heldBy(c, m);
        if (o.why === 'out') { const p = D.plr.find(x => String(x.Code) === o.code); if (!/^[isun]$/.test(String(p.Status))) err('out long term but FPL has him ' + p.Status); }
        else if (o.why === 'fringe') { if (FM.playerRole(o.code).key !== 'fringe') err('not Fringe'); }
        else if (o.why === 'season') { if (held) err('who he is holds him'); if (Math.round(m.ppg * 10) >= Math.round(c.seasonPpg * 10) && 2 * m.mins >= c.mins) err('his season holds him'); }
        else err('no reason');
        /* never a proven player in the side: top 20 at his position, twice the rank, in the side and not out long term */
        if (held && o.why !== 'out' && o.why !== 'fringe') err('a proven player in the side');
        /* the pair passes every rule, and the player of yours is the free agent's best target nobody above him took:
           every one of yours he fits who comes first in rule 7's order is in a pair above him */
        const i = pool.findIndex(x => x.code === c.code);
        if (i < 0 || !fitsHim(c, m)) err('not in the pool, or does not fit him');
        const KO = { out: 0, fringe: 1, season: 2 }, kind = x => x.long ? 'out' : x.role === 'fringe' ? 'fringe' : 'season';
        const before = (a, b) => KO[kind(a)] - KO[kind(b)] || a.pts4 - b.pts4 || a.ppg - b.ppg || (a.code < b.code ? -1 : 1);
        const above = R.list.slice(0, R.list.indexOf(c)).map(x => x.out.code);
        if (R.list.indexOf(c) < 4 && mine.some(x => x.code !== m.code && fitsHim(c, x) && before(x, m) < 0 && !above.includes(x.code))) err('not his best remaining target');
      });
      /* one pair a player of yours, at most five, by the free agent's score (the gap's pair may close the list) */
      if (R.list.some(c => !c.out)) bad.push(t + ': a free agent with no replacement');
      if (new Set(R.list.map(c => c.out.code)).size !== R.list.length) bad.push(t + ': a player of yours named twice');
      if (new Set(R.list.map(c => c.code)).size !== R.list.length) bad.push(t + ': a free agent named twice');
      if (R.list.some((c, i) => i && c.score > R.list[i - 1].score && !(c.gap && i === R.list.length - 1))) bad.push(t + ': not by score');
    });
    check('E1 ' + label + ': every Transfer scout pair on all 8 teams passes every rule (rule 7: outscored at his position, and out long term, out of the side, or held by neither who he is nor his season), the free agent\'s best remaining target; no proven player in the side is the one; one to one (no free agent and none of yours twice), at most five, by score', !bad.length, bad.slice(0, 3).join(' | '));
    lists.forEach(l => console.log('INFO ' + label + ' ' + l));
    const sheet = A.load('sheets/player.js'), K = A.load('kit.js');
    if (label === 'as taken') {
      /* the data behind ROLE.posRank (form.js's header): of the players with 3 or more appearances, the share who started
         two thirds of them, by their place at their position in FPL Draft's ranking */
      const band = (a, b) => { let n = 0, k = 0; D.plr.forEach(p => { const r = FM.posRank(p.Code); if (r == null || r < a || r > b) return; const g = FM.playerForm(p.Code, 38).gws.filter(x => x.played); if (g.length < 3) return; n++; if (3 * g.filter(x => x.starts > 0).length >= 2 * g.length) k++; }); return k + ' of ' + n + ' (' + Math.round(100 * k / (n || 1)) + '%)'; };
      console.log('INFO started two thirds of their appearances, by place at their position: top 20 ' + band(1, 20) + ', 21 to 30 ' + band(21, 30) + ', 41 to 60 ' + band(41, 60));
      /* the player sheet and the RoleTag on a Returning player of the demo */
      const ret = D.ro.map(r => ({ r, role: FM.playerRole(r.Code) })).filter(o => o.role && o.role.key === 'returning');
      const html = ret.map(o => sheet.roleNote(o.r.Code));
      check('E2 the player sheet draws every Returning player\'s RoleTag (RETURNING, the warn chip) and his line under the chips (' + ret.length + ' owned Returning)', ret.length > 0 && html.every((h, i) => h === '<div class="ps-role"><span class="k-rt chip warn" title="Returning: ' + ret[i].role.why + '">RETURNING</span><span class="t-meta">' + ret[i].role.why + '</span></div>'), html[0]);
      const st = D.ro.find(r => (FM.playerRole(r.Code) || {}).key === 'starter'), inj = D.ro.find(r => (FM.playerRole(r.Code) || {}).key === 'injured');
      check('E3 no role line for a starter (the default) or an injured player (FPL\'s banner says it); every owned Returning player of the demo as taken carries a "Back from" line (the exact list is F3\'s, on the frozen cut: the demo itself moves on every day): ' + ret.map(o => o.r.Player).join(', '), sheet.roleNote(st.Code) === '' && sheet.roleNote(inj.Code) === '' && ret.length > 0 && ret.every(o => /^Back from /.test(o.role.why)));
      check('E4 the RoleTag of a Returning player is the Rotation chip\'s tone, with the role\'s line as its title', K.roleTag(ret[0].role) === '<span class="k-rt chip warn" title="Returning: ' + ret[0].role.why + '">RETURNING</span>' && K.roleWord(ret[0].role) === 'RETURNING');
    }
    if (label === 'GW14 final') {
      /* Porro with GW14 final (the fixture replays his GW13 line: a start, 45 minutes) */
      const porro = D.plr.find(p => p.Player === 'Pedro Porro'), pr = FM.playerRole(porro.Code);
      console.log('INFO GW14 final: Pedro Porro ' + pr.label + ' | ' + pr.why);
      /* exact only on the GW14 snapshot it was worked out on: the demo's data moves on every day (F2 keeps Porro's case on the frozen cut) */
      if (D.gw === 14) check('E5 GW14 final: Porro is a Starter, "Started 4 of Spurs' + AP + ' last 6, 1 sub appearance" (Returning over since GW13\'s start, his third of Spurs\' last 5 since his return)', pr.key === 'starter' && pr.why === 'Started 4 of Spurs' + AP + ' last 6, 1 sub appearance', JSON.stringify([pr.label, pr.why]));
      else console.log('INFO E5 not run: the demo is at GW' + D.gw + ', not the GW14 it was worked out on');
      /* FPL's doubt chip before Returning: every doubt at 75% or more back from an absence */
      const dr = D.plr.map(p => ({ p, r: FM.playerRole(p.Code) })).filter(o => o.r && o.r.returning);
      const okD = dr.every(({ p, r }) => r.key === 'doubt' && r.chance >= 75 && K.roleWord(r) === 'DOUBT ' + r.chance + '%'
        && sheet.roleNote(p.Code) === '<div class="ps-role"><span class="k-rt chip warn" title="Doubt ' + r.chance + '%: ' + r.why + '">DOUBT ' + r.chance + '%</span><span class="k-rt chip warn" title="Returning: ' + r.returning.why + '">RETURNING</span><span class="t-meta">' + r.returning.why + '</span></div>');
      check('E6 FPL\'s doubt chip before Returning: a 75% doubt back from an absence is DOUBT 75% on every chip, and his sheet shows DOUBT 75%, then RETURNING and his line (' + dr.map(o => o.p.Player + ': ' + o.r.returning.why).join('; ') + ')', okD, dr.length ? sheet.roleNote(dr[0].p.Code) : 'none in this snapshot');   /* the rule itself is R's, on the stub: the demo may have no such doubt on a given day */
    }
  }
  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
