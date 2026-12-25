// My team, wave 8 (6 Dec 2026; Parker: "Players should not be in My team. I just tried to find my own results so far
// this season and I couldn't find it", and free agents that are "underrated, trending up, a valuable add to your team").
// Four parts, plain Node, no network:
//   C the code: the five tabs (Overview, Lineup, Squad, Season, Fixtures), no Players tab and no module of it, the old
//     addresses (#/team/players and #/league/players land on Season, #/team/transfers on Squad's Worth a claim, the
//     router run in a vm), the claim window in Overview's To do, src/data/claims.js pure and documented, Season's
//     numbers from src/data/insights.js only, the new styles on tokens with no purple and nothing under 11 px;
//   U src/data/claims.js on a stub league of two, every figure worked by hand below: the rules (owned, injured,
//     doubtful under 75% or without a percentage, suspended, unavailable, flat, not starting, too few games, too few
//     points), the score and its order, at most five, the reason line, the gap and its tag, the gap's last place;
//   E the whole engine on the committed demo tabs, the list recomputed from the raw rows by a second method, for every
//     manager: the same players in the same order, every one free, available, starting and trending, each with the
//     replacement rule 7 allows (7 Dec 2026: he stands no higher; its own cases are in tests/app-players9.js); the gap
//     is the position furthest below the league average by insights.positions();
//   S the screens drawn in a vm on the demo, in three states (as taken, before the deadline, a finished gameweek
//     with its GW Log): Season's every number equals insights' (record and place, points for and rank, all-play and
//     rank, Luck the same figure League > Table shows for him, results newest first, highs and lows, each manager,
//     points by position and by source, who scored, transfers), a result row opens its matchup (this gameweek's Matchup
//     page, an earlier one's past matchup page since wave 14), Worth a claim draws claims() and its tags, nothing reads NaN, undefined or null.
//   node tests/app-team8.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const exists = f => fs.existsSync(path.join(MW, f));
const TEAMJS = rd('src/pages/team.js'), MAIN = rd('src/main.js'), CLAIMS = rd('src/data/claims.js'), SEASON = rd('src/pages/team/season.js'), WORTH = rd('src/pages/team/worth.js');
const OVER = rd('src/pages/team/overview.js'), CSS = rd('src/css/30-team.css'), LCSS = rd('src/css/40-league.css');
const DASH = /[\u2013\u2014]/, EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const text = h => String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ (aria-label|title|onerror)="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const near = (a, b, e = 0.005) => Math.abs(a - b) <= e;
const MINUS = '\u2212';
const NUMV = require('./fixtures/num.js').val;   /* a figure as the app writes it, read back (below zero: the minus sign; ui.js, 19 Dec 2026) */
const signed1 = v => (v > 0 ? '+' : v < 0 ? MINUS : '') + Math.abs(v).toFixed(1);

/* ---------- C the code ---------- */
console.log('--- C the code');
check('C1 My team has five tabs: Overview, Lineup, Squad, Season, Fixtures (Season in place of Players)', /const SUBS = \[\{ id: 'overview', label: 'Overview' \}, \{ id: 'lineup', label: 'Lineup' \}, \{ id: 'squad', label: 'Squad' \}, \{ id: 'season', label: 'Season' \}, \{ id: 'fixtures', label: 'Fixtures' \}\];/.test(TEAMJS));
/* wave 11 (the audit: the scout ~2,200 pt down): before the deadline the Transfer scout leads Squad, the hero; after it
   the squad leads and the scout follows */
check('C2 no Players tab: its module and Transfers\' are gone, nothing imports or mounts them; Squad draws the Transfer scout first (the hero) before the deadline and after the squad once it has passed', !exists('src/pages/team/players.js') && !exists('src/pages/team/transfers.js') && !/players\.js|transfers\.js|mountPlayers|playersPage|label: 'Players'/.test(TEAMJS) && /squad: t => \(D\.dlPassed \? squadPage\(t\) \+ worthBlock\(t\) : worthBlock\(t, \{ hero: true \}\) \+ squadPage\(t\)\)/.test(TEAMJS) && /season: seasonPage/.test(TEAMJS));
check('C3 the Players table\'s styles went too (40-league.css and 30-team.css), the old Season page\'s purple bars with them', !/\.lg-pl[ .{,:]|\.lg-plctl|\.lg-sel\b/.test(LCSS + CSS) && !/--p[0-9]{3}/.test(CSS.slice(CSS.indexOf('/* ---------- Fixtures'))) && !/tm-x(?:b|c|leg)\b/.test(CSS));
check('C4 the old addresses: #/team/players is Season\'s alias; League > Players lands on Season and Transfers on Squad\'s Worth a claim (MOVED, a third part is the page\'s argument)', /alias: \{ players: 'season' \}/.test(TEAMJS) && /'league\/players': \['team', 'season'\]/.test(MAIN) && /'team\/transfers': \['team', 'squad', 'claims'\]/.test(MAIN) && /if \(to\) parts\.splice\(0, 2, \.\.\.to\);/.test(MAIN));
/* the router itself, in a vm: MOVED and parse() as main.js has them */
{
  const a = MAIN.indexOf('export const MOVED'), b = MAIN.indexOf('\n}\n', MAIN.indexOf('export function parse')) + 2;
  const code = MAIN.slice(a, b).replace(/^export /gm, '');
  const team = { subs: ['overview', 'lineup', 'squad', 'season', 'fixtures'].map(id => ({ id })), alias: { players: 'season' } };
  const ctx = { LAST: {}, PAGES: { matchday: { subs: [{ id: 'home' }] }, team, league: { subs: [{ id: 'overview' }, { id: 'motm' }, { id: 'moves' }] }, stats: { subs: [] } }, decodeURIComponent, location: { hash: '' } };
  vm.createContext(ctx); vm.runInContext(code + '\nthis.parse = parse;', ctx);
  const p = h => { const r = ctx.parse(h); return r.page + '/' + r.sub + (r.args.length ? '/' + r.args.join('/') : '') + (r.moved ? ' moved' : ''); };
  check('C5 the router: #/team/players and #/league/players land on My team > Season, #/team/transfers on Squad with claims, #/team/season stays', p('#/team/players') === 'team/season' && p('#/league/players') === 'team/season moved' && p('#/team/transfers') === 'team/squad/claims moved' && p('#/team/season') === 'team/season' && p('#/league/stats') === 'stats/ moved', [p('#/team/players'), p('#/league/players'), p('#/team/transfers'), p('#/team/season')].join(', '));
}
check('C6 #/team/squad/claims scrolls the Transfer scout into view once the page has settled (its box carries the id; wave 11: its head says free agents, with how many)', /if \(sub === 'squad' && args && args\[0\] === 'claims'\) setTimeout\(/.test(TEAMJS) && /K\.box\(\{ title: 'Transfer scout', aside: n \? n \+ ' free agent' \+ \(n === 1 \? '' : 's'\) : 'free agents', id: 'tm-claims',/.test(WORTH));
/* wave 11 (the audit: two To do cards, two top targets from two lists, the deadline twice): one box, the claim window
   always, the top target the scout's alone, Jive's jobs without his waiver line or his free agent */
check('C7 Overview\'s To do is one box: the claim window always, the top target from the scout alone (it opens his case there), Jive\'s jobs without his waiver line or free agent; no deadline in it', /export function todoBlock\(team\)/.test(OVER) && !/claimCard|tm-claim\b|tm-jh|From Jive Tidlsey/.test(OVER) && /if \(\(b = t\.closest\('\[data-scout\]'\)\)\) \{ scoutOpen\.add\(b\.getAttribute\('data-scout'\)\); return; \}/.test(TEAMJS) && /const JOBS = \{ xi: 1, bench: 1, call: 1 \};/.test(OVER) && /const body = windowRow\(\) \+ \(c \? targetRow\(c\) : ''\) \+ jobs\.map\(jobRow\)\.join\(''\);/.test(OVER) && !/dayTime|gwDeadline|Deadline /.test(OVER));
const bareC = CLAIMS.replace(/\/\*[\s\S]*?\*\//g, '');
check('C8 claims.js imports form.js and insights.js only, and touches no DOM or storage', (CLAIMS.match(/^import .*$/gm) || []).join('|') === "import { playerForm, playerRole, posRank, ROLE } from './form.js';|import { positions, POS } from './insights.js';" && !/document\.|window\.|localStorage|innerHTML/.test(bareC));
check('C9 claims.js documents its contract, its five rules and its score', ['claims(team) -> { list: [C], gap: G | null, pool }', 'THE RULES', '1. A free agent', '2. Available', '3. Secure minutes', '4. Trending up', '5. Worth the claim', 'score = ppg + (ppg - seasonPpg) / 2 + 2 x (xgi - seasonXgi) + (3 - fdr)'].every(s => CLAIMS.includes(s)));
check('C10 Season reads its numbers from insights alone: no engine sum of its own', /import \* as I from '\.\.\/\.\.\/data\/insights\.js';/.test(SEASON) && !/luckAgg|schedLuck|tsxCalc|xiPtsMap|benchByGw|effPtsOf|mpxRecord|resFixtures/.test(SEASON) && ['I.results()', 'I.tables()', 'I.sources()', 'I.positions()', 'I.players()', 'I.moves()'].every(s => SEASON.includes(s)));
check('C11 Luck is League > Table\'s: the same name, the same signed figure (the minus sign), and its one-line definition', /export const luckTxt = v => UI\.sgn\(v, 1\);/.test(SEASON) && require('./fixtures/num.js').sgn(-1.14, 1) === '\u22121.1' && require('./fixtures/num.js').sgn(1.2, 1) === '+1.2' && require('./fixtures/num.js').sgn(0, 1) === '0.0' && /cell\('Luck', luckTxt\(X\.luck\.sched\)/.test(SEASON) && /Luck is table points minus all-play points: what the fixture list has given or taken\./.test(SEASON) && /lk = X\.luck\.sched/.test(rd('src/pages/league/overview.js')));
check('C12 the section heads are the kit\'s (.t-sec): no UI.sh left in My team', !/UI\.sh\(/.test(['team.js', 'team/overview.js', 'team/squad.js', 'team/lineup.js', 'team/fixtures.js', 'team/season.js', 'team/worth.js'].map(f => rd('src/pages/' + f)).join('\n')));
check('C13 Season and Worth a claim write the five text roles', ['t-sec', 't-lab', 't-meta', 't-fig', 't-sfig'].every(c => (SEASON + WORTH + rd('src/kit.js')).includes('class="' + c) || (SEASON + WORTH).includes(c)) && /class="t-fig/.test(SEASON) && /class="t-sfig/.test(SEASON) && /t-lab/.test(WORTH) && /t-meta/.test(WORTH));
const W8 = CSS.slice(CSS.indexOf('/* ===== wave 8'));
const w8bare = W8.replace(/\/\*[\s\S]*?\*\//g, '');
const small = []; w8bare.replace(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px/g, (m, v) => { if (+v < 11) small.push(m); });
/* design D (7 Dec 2026): the average is a notch above the bar, never a line across its end */
/* wave 11 (the audit: the tick floated 2 to 3 pt above its bar): the average sits on the bar, across it */
check('C14 the wave 8 and 11 styles: tokens only (no hex, no rgb), no purple, nothing under 11 px; a bar is you in --bar-you in a recessed track with the average as a tick across it, a loss of points --loss', W8.length > 500 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(w8bare) && !/--p[0-9]{3}|--acc\b/.test(w8bare) && !small.length && /\.tm-pvb i\{[^}]*background:var\(--bar-you\)/.test(W8) && /\.tm-pvb\{[^}]*box-shadow:var\(--e-in\)/.test(W8) && /\.tm-pvb u\{[^}]*top:-3px;height:12px;[^}]*background:var\(--tx2\)/.test(W8) && /\.tm-pvb\.neg i\{background:var\(--loss\)\}/.test(W8), small.join());
/* design D (7 Dec 2026): a result row is two lines (the result, then your top scorer). Wave 11 (the audit: 70 pt v D's
   51): 52 px; the gameweek, its v or at, the crest, the name and the score on one baseline, the score on the name's
   line box (so it does not push the row open), the chip lifted onto the figures' ink; your top scorer across the row */
check('C15 a result row at D\'s 52 px: the gameweek, v or at, crest, name and score on the first line\'s baseline (the score on the name\'s line box), the chip on the figures\' ink, your top scorer the second line across the row; a manager row\'s name sets its 48 px', /\.tm-rw\{display:grid;grid-template-columns:44px 22px 24px minmax\(0,1fr\) auto 20px;[^}]*align-items:baseline;[^}]*min-height:52px;padding:4px 14px 4px 16px;/.test(W8) && /\.tm-rw > \.tm-rwl\{grid-column:1 \/ 3;grid-row:1;display:flex;align-items:baseline\}/.test(W8) && /\.tm-rw > \.cr\{grid-column:3;grid-row:1;align-self:center/.test(W8) && /\.tm-rw > \.tm-rwf\{grid-column:5;grid-row:1;/.test(W8) && /\.tm-rw > \.tm-rwf \.t-fig\{line-height:20px\}/.test(W8) && /\.tm-rw > \.k-rd\{grid-column:6;grid-row:1;align-self:baseline;position:relative;top:var\(--rd-drop,-6px\)\}/.test(W8) && /\.tm-rw > \.tm-rwt\{grid-column:1 \/ -1;grid-row:2;/.test(W8) && /\.tm-vsn\{line-height:48px\}/.test(W8) && /\.tm-vs > \.cr\{align-self:center/.test(W8));
check('C16 no em or en dash and no emoji in the new and changed modules, their stylesheet or this test', ![CLAIMS, SEASON, WORTH, TEAMJS, OVER, W8, fs.readFileSync(__filename, 'utf8')].some(s => DASH.test(s) || EMOJI.test(s)));
check('C17 the contrast audit and the gallery walk Season in place of Players', ['fplgg/tools/contrast/audit.js', 'fplgg/tools/gallery/gallery.js'].every(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes("for (const s of ['squad', 'season', 'fixtures'])")));
/* wave 11: Home's To do list moved to the top of Lineup, before the deadline only; the Plates' figures read */
check('C18 Lineup opens on To do before the deadline only: your XI\'s starters who are not plain starters (playerRole), not yet kicked off, worst first then the biggest projection', /if \(UI\.weekState\(\) !== 'pre'\) return \[\];/.test(rd('src/pages/team/lineup.js')) && /\.filter\(o => o\.role && o\.role\.key !== 'starter'\)/.test(rd('src/pages/team/lineup.js')) && /\.sort\(\(a, b\) => RANK\[a\.role\.key\] - RANK\[b\.role\.key\] \|\| \(b\.e \|\| 0\) - \(a\.e \|\| 0\)\)/.test(rd('src/pages/team/lineup.js')) && /return todoStrip\(team\) \+ toolbar\(team, L\)/.test(rd('src/pages/team/lineup.js')));
check('C19 the Plates on My team keep their art, their figures read: the bubble\'s figure 15 px or more, no 4.9 px stamp, each name sized to its card from its length (--nl) and never cut', /\.tm-pitch \.fc\.mini \.pts i,\.tm-bench \.fc\.mini \.pts i\{display:none\}/.test(CSS) && /\.tm-pitch \.fc\.mini \.pts b,\.tm-bench \.fc\.mini \.pts b\{font-size:max\(15px,19cqw\)/.test(CSS) && /font-size:min\(11\.5px,16\.5cqw,calc\(132cqw \/ var\(--nl,10\)\)\)/.test(CSS) && /\.replace\(' class="nm', nl\)/.test(rd('src/pages/team/bits.js')));

/* ---------- the module loader (an ES module as a function body; imports resolved by path) ---------- */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, nm) => { out.push(nm); return k + ' ' + nm; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(nm => 'get ' + nm + '(){return ' + nm + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
function loader(ctx, stub = {}) {
  const mods = {};
  const load = file => {
    if (stub[file]) return stub[file];
    if (mods[file]) return mods[file];
    const dir = path.posix.dirname(file);
    mods[file] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(p => load(path.posix.normalize(path.posix.join(dir, p))));
    return mods[file];
  };
  return load;
}

/* ---------- U a stub league of two, by hand ---------- */
console.log('--- U the rules on a stub league, every figure by hand');
/* Two league teams, T1 and T2, six gameweeks played (all finished), the deadline of GW7 passed, so a claim is for GW7 on.
   Clubs AAA v BBB and CCC v DDD every week. FPL's difficulty of the next three (GW7 to 9): AAA 2 2 2 (easy), BBB 4 4 5
   (4.33, hard), CCC 3 3 3 and DDD 3 3 3 (medium).
   The players (points GW1..6; 90 minutes and a start in each unless said; xG plus xA 0 a game unless said):
     Ace  MID AAA  2 2 8 8 8 8, xG 0.3 xA 0.1 every game: ppg 8 over 4, season 36/6 = 6, xGI 0.4 both,
          score 8 + 1 + 0 + (3 - 2) = 10
     Cee  MID CCC  0 0 6 6 6 6: 6, season 4, score 6 + 1 + 0 + 0 = 7
     Hal  MID CCC  3 3 6 6 6 6, xG 0.5 in GW3..6 only: 6, season 5, xGI 0.5 v 2/6 x 90 / 90 = 0.333,
          score 6 + 0.5 + 0.333 + 0 = 6.83
     Dot  MID DDD  2 2 6 6 6 6, doubtful 75%: 6, season 28/6 = 4.667, score 6 + 0.667 = 6.67 (listed, with its chance)
     Fox  MID AAA  2 2 5 5 5 5: 5, season 4, score 5 + 0.5 + 1 = 6.5
     Bee  MID BBB  3 3 7 7 7 7: 7, season 34/6 = 5.667, score 7 + 0.667 - 1.333 = 6.33
     Dee  MID CCC  5 5 6 6 6 6: 6, season 34/6, score 6 + 0.167 = 6.17
     Eve  DEF DDD  1 1 5 5 5 5: 5, season 22/6 = 3.667, score 5 + 0.667 = 5.67
     Gus  FWD BBB  0 0 4 4 4 4: 4, season 16/6 = 2.667, score 4 + 0.667 - 1.333 = 3.33
   and the ten the rules keep out: Own (Ace's figures, in T1's Rosters), Hurt (injured), Half (doubtful 50%), Vague
   (doubtful, no percentage), Ban (suspended), Gone (unavailable), Flat (6 every week: not above his season), Sub
   (one start in the last three, 30-minute cameos), Two (no minutes in GW3 and 4: two games of the last four), Low
   (1 1 3 3 3 3: 3 a game, under 4).
   The pool is nine: Ace 10, Cee 7, Hal 6.83, Dot 6.67, Fox 6.5, Bee 6.33, Dee 6.17, Eve 5.67, Gus 3.33.
   The pairs, one to one (7 Dec: each free agent and each player of yours once): down the free agents by score, each
   takes his best remaining target in rule 7's order (the fewer points first, then the code). T1's midfielders Wk1,
   Wk3 and Wk4 (4 over four each) and Wk2 (8): Ace takes Wk1, Cee Wk3, Hal Wk4, Dot Wk2, and Fox, Bee and Dee have
   nobody left; Eve takes Wd1 (the only defender); Gus Wf1. Six pairs, the five best none a forward, so Gus>Wf1 takes
   the last place: Ace>Wk1, Cee>Wk3, Hal>Wk4, Dot>Wk2, Gus>Wf1. T2's Vm goes to Ace, Vm2 (Draft rank 20, first among
   the ranked midfielders) to Cee: who he is holds him against Ace (Draft rank 200, more than twice his) and the five
   without a rank, not against Cee (30), and his 2.0 a game is under Cee's 4.0; Vd to Eve (Vf's 40 nobody beats):
   Ace, Cee, Eve.
   GW Log (each week the same): T1 GK 2, DEF 10, MID 12, FWD 2; T2 GK 2, DEF 8, MID 10, FWD 10. The league average a
   week: GK 2, DEF 9, MID 11, FWD 6. T1 is 4 a week (24) under at forward: its gap; T2 1 a week (6) under in defence. */
function stubWorld() {
  const TEAMS = { T1: {}, T2: {} };
  const cf = [], fx = [], gl = [], gws = {}, plr = [], ro = [];
  for (let g = 1; g <= 9; g++) {
    const done = g <= 6 ? 'TRUE' : 'FALSE';
    cf.push({ GW: String(g), Home: g % 2 ? 'AAA' : 'BBB', Away: g % 2 ? 'BBB' : 'AAA', Finished: done, Started: done });
    cf.push({ GW: String(g), Home: g % 2 ? 'CCC' : 'DDD', Away: g % 2 ? 'DDD' : 'CCC', Finished: done, Started: done });
    if (g <= 6) {
      fx.push({ GW: String(g), Home: 'T1', Away: 'T2', 'Home pts': '26', 'Away pts': '30', Finished: 'TRUE' });
      const row = (t, pos, pts, i) => ({ GW: String(g), Team: t, Player: t + pos + i, Code: t + pos + i, Pos: pos, 'GW pts': String(pts), 'GW mins': '90', Started: 'XI' });
      [['T1', [2, 10, 12, 2]], ['T2', [2, 8, 10, 10]]].forEach(([t, v]) => ['GKP', 'DEF', 'MID', 'FWD'].forEach((pos, i) => gl.push(row(t, pos, v[i], 1))));
    }
  }
  const add = (code, name, pos, club, pts, o = {}) => {
    plr.push({ Code: code, Player: name, Pos: pos, Club: club, Owner: o.owner || 'FREE', Status: o.status || 'a', News: o.news || '', 'Draft rank': o.rank ? String(o.rank) : '', 'Season pts': String(pts.reduce((s, v) => s + v, 0)) });
    if (o.owner) ro.push({ Team: o.owner, Player: name, Code: code, Pos: pos, Club: club, Status: 'a' });
    pts.forEach((p, i) => {
      const g = i + 1, mins = o.mins ? o.mins[i] : 90; if (mins === 0) return;
      (gws[g] = gws[g] || {})[code] = { Code: code, GW: String(g), Club: club, Pts: p, Mins: mins, Starts: o.starts ? o.starts[i] : 1, xG: o.xg ? o.xg[i] : 0, xA: o.xa ? o.xa[i] : 0 };
    });
  };
  const all = v => [v, v, v, v, v, v];
  add('1', 'Ace', 'MID', 'AAA', [2, 2, 8, 8, 8, 8], { xg: all(0.3), xa: all(0.1), rank: 200 });
  add('2', 'Cee', 'MID', 'CCC', [0, 0, 6, 6, 6, 6], { rank: 30 });
  add('3', 'Hal', 'MID', 'CCC', [3, 3, 6, 6, 6, 6], { xg: [0, 0, 0.5, 0.5, 0.5, 0.5] });
  add('4', 'Dot', 'MID', 'DDD', [2, 2, 6, 6, 6, 6], { status: 'd', news: 'Knock - 75% chance of playing' });
  add('5', 'Fox', 'MID', 'AAA', [2, 2, 5, 5, 5, 5]);
  add('6', 'Bee', 'MID', 'BBB', [3, 3, 7, 7, 7, 7]);
  add('7', 'Dee', 'MID', 'CCC', [5, 5, 6, 6, 6, 6]);
  add('8', 'Eve', 'DEF', 'DDD', [1, 1, 5, 5, 5, 5]);
  add('9', 'Gus', 'FWD', 'BBB', [0, 0, 4, 4, 4, 4]);
  add('20', 'Own', 'MID', 'AAA', [2, 2, 8, 8, 8, 8], { owner: 'T1' });
  add('21', 'Hurt', 'MID', 'AAA', [2, 2, 8, 8, 8, 8], { status: 'i', news: 'Knee injury' });
  add('22', 'Half', 'MID', 'AAA', [2, 2, 8, 8, 8, 8], { status: 'd', news: 'Knock - 50% chance of playing' });
  add('23', 'Vague', 'MID', 'AAA', [2, 2, 8, 8, 8, 8], { status: 'd', news: 'Knock' });
  add('24', 'Ban', 'MID', 'AAA', [2, 2, 8, 8, 8, 8], { status: 's', news: 'Suspended until 1 Jan' });
  add('25', 'Gone', 'MID', 'AAA', [2, 2, 8, 8, 8, 8], { status: 'u', news: 'Joined another club' });
  add('26', 'Flat', 'MID', 'AAA', all(6));
  add('27', 'Sub', 'MID', 'AAA', [2, 2, 9, 9, 9, 9], { mins: [90, 90, 90, 30, 30, 90], starts: [1, 1, 1, 0, 0, 1] });
  add('28', 'Two', 'MID', 'AAA', [2, 2, 0, 0, 10, 10], { mins: [90, 90, 0, 0, 90, 90] });
  add('29', 'Low', 'MID', 'AAA', [1, 1, 3, 3, 3, 3]);
  /* the teams' own players the scout compares against (wave 8, 7 Dec: upgrades only, each with a replacement), points
     over the last four: T1 Wk1 MID 4, Wk2 MID 8, Wd1 DEF 4, Wf1 FWD 4 (and Own 32, which nobody beats: Ace's 32 is not
     more); T2 Vm MID 12, Vd DEF 8, Vf FWD 40 (Gus's 16 beats no forward of T2's) */
  add('40', 'Wk1', 'MID', 'CCC', all(1), { owner: 'T1' }); add('41', 'Wk2', 'MID', 'CCC', all(2), { owner: 'T1' });
  add('42', 'Wd1', 'DEF', 'CCC', all(1), { owner: 'T1' }); add('43', 'Wf1', 'FWD', 'CCC', all(1), { owner: 'T1' });
  add('44', 'Vm', 'MID', 'DDD', all(3), { owner: 'T2' }); add('45', 'Vd', 'DEF', 'DDD', all(2), { owner: 'T2' }); add('46', 'Vf', 'FWD', 'DDD', all(10), { owner: 'T2' });
  /* the pairs one to one (7 Dec): two more midfielders for T1 (six pairs, so the gap's forward takes the fifth
     place) and for T2 a midfielder whom the best free agent cannot take */
  add('47', 'Wk3', 'MID', 'CCC', all(1), { owner: 'T1' }); add('48', 'Wk4', 'MID', 'CCC', all(1), { owner: 'T1' });
  add('49', 'Vm2', 'MID', 'DDD', all(2), { owner: 'T2', rank: 20 });
  const FDR = { AAA: [2, 2, 2], BBB: [4, 4, 5], CCC: [3, 3, 3], DDD: [3, 3, 3] };
  const ctx = { console, Math, JSON, Object, Array, String, Number, RegExp, Set, Map, Error, isNaN, parseFloat, Infinity,
    num: v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; }, fin: v => String(v).toUpperCase() === 'TRUE', clubName: c => c,
    fdrOf: (club, f) => FDR[club][+f.GW - 7], FDRLAB: { 1: 'Easy', 2: 'Easy', 3: 'Medium', 4: 'Hard', 5: 'Very hard' },
    TEAMS, D: { gw: 6, dlPassed: true, cf, fx, gl, gwsByGw: gws, plr, ro, tx: [] } };
  vm.createContext(ctx);
  return loader(ctx)('data/claims.js');
}
{
  const C = stubWorld(), r1 = C.claims('T1'), r2 = C.claims('T2');
  const names = l => l.map(c => c.name).join(',');
  const pool = ['Ace', 'Cee', 'Hal', 'Dot', 'Fox', 'Bee', 'Dee', 'Eve', 'Gus'];
  check('U1 the pool is the nine who pass every rule (the ten that fail are kept out: owned, injured, doubtful 50% or without a percentage, suspended, unavailable, flat, not starting, two games of four, three a game); for T2 eight, Gus beating none of its forwards (rule 6)', r1.pool === 9 && r2.pool === 8, r1.pool + ' ' + r2.pool);
  check('U2 only free agents: Own (in T1\'s Rosters) is never listed, for either team', !/Own/.test(names(r1.list) + names(r2.list)));
  check('U3 only the available: no injured, suspended or unavailable player, no doubt under 75% or without a percentage; a 75% doubt passes with its chance (in the pool, the fourth best)', !/Hurt|Half|Vague|Ban|Gone/.test(names(r1.list) + names(r2.list)) && C.pool().some(c => c.name === 'Dot' && c.status === 'd' && c.chance === 75) && C.pool()[3].name === 'Dot');
  check('U4 only the trending and the starting: not Flat (no rise), Sub (one start in three), Two (two games of four), Low (3 a game)', !/Flat|Sub|Two|Low/.test(names(r1.list) + names(r2.list)));
  check('U5 at most five pairs, the free agent\'s score highest first: T1 Ace, Cee, Hal, Dot, then Gus for its forward gap (six pairs, none of the five best a forward; Fox, Bee and Dee have nobody left)', r1.list.length === 5 && names(r1.list) === 'Ace,Cee,Hal,Dot,Gus', names(r1.list));
  check('U6 the gap: T1 is 24 under the league at forward, T2 6 under in defence; T2\'s pairs Ace, Cee and Eve', r1.gap && r1.gap.pos === 'FWD' && r1.gap.d === -24 && r2.gap && r2.gap.pos === 'DEF' && r2.gap.d === -6 && names(r2.list) === 'Ace,Cee,Eve', JSON.stringify([r1.gap, r2.gap, names(r2.list)]));
  check('U7 the tag: "fills your gap" on the gap\'s position only (Gus for T1, Eve for T2)', r1.list.filter(c => c.gap).map(c => c.name).join() === 'Gus' && r2.list.filter(c => c.gap).map(c => c.name).join() === 'Eve');
  const ace = r1.list[0], hal = C.pool().find(c => c.name === 'Hal'), gus = r1.list.find(c => c.name === 'Gus');
  check('U8 Ace by hand: 8 a game over 4, 6 for the season, xGI 0.4 both, 3 starts of 3, next 3 at 2, score 10', ace.ppg === 8 && ace.n === 4 && ace.seasonPpg === 6 && ace.seasonN === 6 && near(ace.xgi, 0.4) && near(ace.seasonXgi, 0.4) && ace.starts === 3 && ace.matches === 3 && ace.next.map(x => x.fdr).join() === '2,2,2' && ace.next.map(x => x.gw).join() === '7,8,9' && ace.fdr === 2 && ace.score === 10, JSON.stringify(ace));
  check('U9 Hal by hand: the chances count, 2 x (0.5 - 0.333): score 6.83', near(hal.xgi, 0.5) && near(hal.seasonXgi, 0.33) && hal.score === 6.83, JSON.stringify(hal));
  check('U10 Gus by hand: a hard run takes off 1.33: score 3.33, next 3 hard', gus.score === 3.33 && near(gus.fdr, 4.33) && /next 3 hard$/.test(gus.why), JSON.stringify(gus));
  check('U11 the reason in one short line, the starts as counted (Parker, 7 Dec: never "starts every week"): "8.0 a game over 4, started all 6, next 3 easy"', ace.why === '8.0 a game over 4, started all 6, next 3 easy' && r1.list.find(c => c.name === 'Cee').why === '6.0 a game over 4, started all 6, next 3 medium' && ace.startsBefore === 3 && ace.matchesBefore === 3, ace.why);
  const SW = C.startsWords, sw = (a, b, c, d) => SW({ starts: a, matches: b, startsBefore: c, matchesBefore: d });
  check('U14 the starts words: all of them, the last three with the rest beside them, a miss, no earlier weeks', sw(3, 3, 10, 10) === 'started all 13' && sw(3, 3, 2, 10) === 'started the last 3 (2 of 10 before)' && sw(2, 3, 9, 10) === 'started 2 of the last 3 (9 of 10 before)' && sw(3, 3, 0, 0) === 'started the last 3' && sw(4, 4, 1, 9) === 'started the last 4 (1 of 9 before)', [sw(3, 3, 10, 10), sw(3, 3, 2, 10), sw(2, 3, 9, 10), sw(3, 3, 0, 0)].join(' | '));
  const outs = r => r.list.map(c => c.name + '>' + c.out.name).join();
  check('U15 the pairs one to one: each free agent his best remaining target, each of yours once (T1 Ace>Wk1, Cee>Wk3 (Wk1 taken), Hal>Wk4, Dot>Wk2, Gus>Wf1; T2 Ace>Vm, Cee>Vm2, Eve>Vd)', outs(r1) === 'Ace>Wk1,Cee>Wk3,Hal>Wk4,Dot>Wk2,Gus>Wf1' && outs(r2) === 'Ace>Vm,Cee>Vm2,Eve>Vd' && r1.list[0].pts4 === 32 && r1.list[0].out.pts4 === 4 && r1.list[0].out.m4 === 4, outs(r1) + ' | ' + outs(r2));
  const vm2 = r2.list.find(c => c.out.name === 'Vm2');
  check('U16 a target the best free agent cannot take: Vm2 (Draft rank 20, first at his position) is held by who he is against Ace (rank 200) and the five without a rank, so Ace takes Vm and Cee (rank 30, score 7) Vm2', vm2 && vm2.name === 'Cee' && vm2.out.why === 'season' && vm2.out.posRank === 1 && vm2.rank === 30 && r2.list[0].rank === 200, JSON.stringify(vm2 && vm2.out));
  const order = r1.list.map(c => c.score);
  check('U12 the order is the score\'s, highest first, the gap\'s pair last (T1: 10, 7, 6.83, 6.67, 3.33)', order.join() === '10,7,6.83,6.67,3.33', order.join());
  check('U13 a team outside the league has no gap and no tag', C.claims('Nobody').gap === null && C.claims('Nobody').list.every(c => !c.gap));
}

/* ---------- E and S the engine on the demo ---------- */
const S = require('./fixtures/matchday-states.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + names.substituteCode(rd('core.gen.js'), MAP);   /* today's look (the rights-clean switch off); the clean mode is tests/app-clean.js (wave 12) */
const DATA = path.join(ROOT, 'site/public/demo/data');
const TABS = S.read(DATA), TAKEN = new Date(JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8')).taken);
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const STUB = {
  'feed/index.js': { jiveTodo: () => [], jiveCall: () => null, buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  'feed/render.js': { mediaHTML: () => '' }, 'feed/articles.js': { allArticles: () => [], isCommishTeam: () => false }, 'feed/voices.js': { pic: () => '', avatar: () => '', VOICES: {} },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'feed/gwarticles.js': { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
  'data/tabs.js': { DEMO: false, PREVIEW: false, SEEN: {} }, 'usage.js': { usageHTML: () => '', usageWanted: () => false },
};
async function boot(state, me) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': me || '' };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw', dataset: {}, insertAdjacentHTML() { } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() { } },   /* insertAdjacentHTML: sheets/kit.js puts the Plates' gradients in (wave 11b: Overview draws the manager sheet's boxes) */
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const load = loader(ctx, STUB);
  const M = {};
  ['ui.js', 'data/insights.js', 'data/claims.js', 'data/form.js', 'pages/team.js', 'pages/team/season.js', 'pages/team/worth.js', 'pages/team/overview.js', 'pages/league/overview.js'].forEach(f => { M[f.replace(/\.js$/, '')] = load(f); });
  return { M, ctx, store, D: vm.runInContext('D', ctx), g: x => vm.runInContext(x, ctx) };
}
/* a finished gameweek: the final state with its GW Log written from the rosters (as Code.gs logs it at full time) */
function finalLogged(src) {
  const F = S.final(src), tabs = F.tabs;
  const log = tabs['gw-log'];
  tabs.rosters.rows.forEach(r => log.rows.push({ GW: String(F.gw), Team: r.Team, Player: r.Player, Code: r.Code, Pos: r.Pos, Club: r.Club, 'GW pts': r['GW pts'] || '0', 'GW mins': r['GW mins'] || '0', Started: r['GW XI'] === 'XI' ? 'XI' : 'BEN', TOTW: '', 'Logged (UTC)': '' }));
  return F;
}

/* the list recomputed from the raw rows by a second method: the club's finished gameweeks from Club Fixtures, the
   player's lines from GW Stats, the owners from Rosters, the status and chance from Players */
function claimsByHand(A, team) {
  const { D, g } = A, num = g('num'), fin = g('fin'), TEAMS = g('TEAMS'), fdrOf = g('fdrOf');
  const owned = new Set(D.ro.filter(r => TEAMS[r.Team]).map(r => String(r.Code)));
  const byClubGw = {}; D.cf.forEach(f => { const k = num(f.GW); [f.Home, f.Away].forEach(c => { const o = byClubGw[c + '|' + k] || (byClubGw[c + '|' + k] = { n: 0, done: 0 }); o.n++; if (fin(f.Finished)) o.done++; }); });
  const rows = c => { const out = {}; Object.keys(D.gwsByGw).forEach(k => { const r = D.gwsByGw[k][c]; if (r) out[num(k)] = r; }); return out; };
  const weeksOf = p => {
    const c = String(p.Code), R = rows(c), gwsR = Object.keys(R).map(Number).sort((a, b) => a - b);
    let lastOther = 0; gwsR.forEach(k => { if (R[k].Club && R[k].Club !== p.Club) lastOther = k; });
    const clubAt = k => { if (R[k] && R[k].Club) return R[k].Club; if (lastOther && k <= lastOther) { let cl = ''; gwsR.forEach(x => { if (x <= k && R[x].Club) cl = R[x].Club; }); return cl || R[gwsR[0]].Club; } return p.Club; };
    const weeks = [];
    for (let k = 1; k <= D.gw; k++) { const cl = clubAt(k), o = byClubGw[cl + '|' + k]; if (o && o.done === o.n) weeks.push({ k, matches: o.n, r: R[k] || null }); }
    return weeks;
  };
  const sum4 = ws => ws.slice(-4).reduce((s, w) => s + (w.r ? num(w.r.Pts) : 0), 0);
  /* rule 7 by hand (7 Dec 2026): the place at his position by Draft rank, the season's points a game over the weeks he
     played and its minutes, out long term from his News against the Matchweeks' deadlines, Fringe from form.js */
  const prank = p => { const r = num(p['Draft rank']); return r > 0 ? 1 + D.plr.filter(q => q.Pos === p.Pos && num(q['Draft rank']) > 0 && num(q['Draft rank']) < r).length : null; };
  const seasonOf = ws => { const pl = ws.filter(w => w.r && num(w.r.Mins) > 0); return { ppg: pl.length ? Math.round(pl.reduce((s, w) => s + num(w.r.Pts), 0) / pl.length * 100) / 100 : 0, mins: ws.reduce((s, w) => s + (w.r ? num(w.r.Mins) : 0), 0) }; };
  const MO = 'JanFebMarAprMayJunJulAugSepOctNovDec';
  const g0 = D.dlPassed ? D.gw + 1 : D.gw, dl = k => { const w = D.mw.find(x => num(x.GW) === k); return w ? Date.parse(w['Deadline (UTC)']) : null; };
  const longOf = p => {
    const st = String(p.Status || 'a').toLowerCase(); if (!/^[isun]$/.test(st)) return false;
    const m = /(?:back|until) (\d+) ([A-Z][a-z]{2})/.exec(p.News || ''); if (!m) return true;
    const ref = dl(g0), y = new Date(ref).getUTCFullYear(); let t = Date.UTC(y, MO.indexOf(m[2]) / 3, +m[1]); if (t < ref - 120 * 864e5) t = Date.UTC(y + 1, MO.indexOf(m[2]) / 3, +m[1]);
    let miss = 0; for (let k = g0; dl(k) != null && dl(k) < t; k++) miss++;
    return miss > 2;
  };
  const role = A.M['data/form'].playerRole;
  /* your fifteen by hand: the last four weeks' points, the season's points, and the standing rule 7 reads */
  const mine = D.ro.filter(r => r.Team === team).map(r => D.plr.find(p => String(p.Code) === String(r.Code))).filter(Boolean)
    .map(p => { const ws = weeksOf(p), so = seasonOf(ws), rl = role(p.Code); return { code: String(p.Code), pos: p.Pos, pts4: sum4(ws), season: num(p['Season pts']), rank: num(p['Draft rank']) || null, prank: prank(p), ppg: so.ppg, mins: so.mins, long: longOf(p), fringe: !!rl && rl.key === 'fringe' }; });
  /* the one he may replace: out long term, else Fringe, else neither who he is (top 20 at his position and at most half
     the free agent's rank) nor his season (as many points a game to one decimal over half the minutes) holds him */
  const why = (c, m) => m.long ? 'out' : m.fringe ? 'fringe' : (m.prank && m.prank <= 20 && m.rank && (!c.rank || 2 * m.rank <= c.rank)) || (Math.round(m.ppg * 10) >= Math.round(c.sppg * 10) && 2 * m.mins >= c.mins) ? null : 'season';
  const KO = { out: 0, fringe: 1, season: 2 };
  const pool = [];
  D.plr.forEach(p => {
    const c = String(p.Code); if (owned.has(c) || TEAMS[p.Owner] || !p.Player) return;
    const st = String(p.Status || 'a').toLowerCase(), m = /(\d{1,3})\s*% chance/i.exec(p.News || '');
    if (!(st === 'a' || (st === 'd' && m && +m[1] >= 75))) return;
    const R = rows(c), gwsR = Object.keys(R).map(Number).sort((a, b) => a - b);
    /* the club he was at each week: his row's, else the nearest earlier row's, else his club now (form.js's trail) */
    let lastOther = 0; gwsR.forEach(k => { if (R[k].Club && R[k].Club !== p.Club) lastOther = k; });
    const clubAt = k => { if (R[k] && R[k].Club) return R[k].Club; if (lastOther && k <= lastOther) { let cl = ''; gwsR.forEach(x => { if (x <= k && R[x].Club) cl = R[x].Club; }); return cl || R[gwsR[0]].Club; } return p.Club; };
    const weeks = [];
    for (let k = 1; k <= D.gw; k++) { const cl = clubAt(k), o = byClubGw[cl + '|' + k]; if (o && o.done === o.n) weeks.push({ k, matches: o.n, r: R[k] || null }); }
    const l3 = weeks.slice(-3), l4 = weeks.slice(-4);
    const starts = l3.reduce((s, w) => s + Math.min(w.r ? num(w.r.Starts) : 0, w.matches), 0), matches = l3.reduce((s, w) => s + w.matches, 0);
    if (starts < 2 || matches - starts > 1) return;
    const played = ws => ws.filter(w => w.r && num(w.r.Mins) > 0);
    const rp = played(l4), sp = played(weeks); if (rp.length < 3) return;
    const ppg = rp.reduce((s, w) => s + num(w.r.Pts), 0) / rp.length, sppg = sp.reduce((s, w) => s + num(w.r.Pts), 0) / sp.length;
    if (!(ppg > sppg) || ppg < 4) return;
    const x90 = ws => { const pl = played(ws), mins = pl.reduce((s, w) => s + num(w.r.Mins), 0); return mins ? pl.reduce((s, w) => s + num(w.r.xG) + num(w.r.xA), 0) / mins * 90 : 0; };
    const g0 = D.dlPassed ? D.gw + 1 : D.gw;
    const next = D.cf.filter(f => num(f.GW) >= g0 && !fin(f.Finished) && (f.Home === p.Club || f.Away === p.Club)).map((f, i) => ({ f, i })).sort((a, b) => num(a.f.GW) - num(b.f.GW) || a.i - b.i).slice(0, 3).map(x => fdrOf(p.Club, x.f));
    const fdr = next.length ? next.reduce((s, v) => s + v, 0) / next.length : 3;
    const score = Math.round((ppg + (ppg - sppg) / 2 + 2 * (x90(l4) - x90(weeks)) + (3 - fdr)) * 100) / 100;
    const pts4 = sum4(weeks), so = seasonOf(weeks), me = { rank: num(p['Draft rank']) || null, sppg: Math.round(sppg * 100) / 100, mins: so.mins };
    const beat = mine.filter(x => x.pos === p.Pos && x.pts4 < pts4).map(x => Object.assign({}, x, { why: why(me, x) })).filter(x => x.why)
      .sort((a, b) => KO[a.why] - KO[b.why] || a.pts4 - b.pts4 || a.ppg - b.ppg || (a.code < b.code ? -1 : 1));
    if (!beat.length) return;   /* rules 6 and 7: an upgrade on one of yours at his position, who stands no higher */
    pool.push({ code: c, pos: p.Pos, score, ppg: Math.round(ppg * 100) / 100, season: Math.round(sppg * 100) / 100 * sp.length, pts4, beat });
  });
  pool.sort((a, b) => b.score - a.score || b.ppg - a.ppg || b.season - a.season || (a.code < b.code ? -1 : 1));
  return pool;
}

(async () => {
  console.log('--- E the engine on the demo: the list by a second method');
  const A0 = await boot({ tabs: TABS, now: TAKEN }, '');
  const teams = Object.keys(A0.g('TEAMS')), C0 = A0.M['data/claims'], I0 = A0.M['data/insights'];
  check('E0 the demo loads: 8 teams, gameweek ' + A0.D.gw, teams.length === 8 && A0.D.gw >= 1);
  const P0 = I0.positions();
  let bad = [], sizes = [], tagged = 0;
  teams.forEach(t => {
    const R = C0.claims(t), hand = claimsByHand(A0, t);
    /* the gap by hand: the most negative of yours minus the average, by insights.positions() */
    let gp = null; ['GKP', 'DEF', 'MID', 'FWD'].forEach(k => { const d = P0.teams[t].v[k] - P0.avg[k]; if (d < 0 && (!gp || d < gp.d)) gp = { pos: k, d }; });
    /* one to one: down the free agents by score, each takes the first of his (rule 7's order) nobody above has taken */
    const taken = new Set(), pairs = [];
    hand.forEach(c => { const o = c.beat.find(m => !taken.has(m.code)); if (o) { taken.add(o.code); pairs.push(Object.assign({}, c, { o })); } });
    let want = pairs.slice(0, 5);
    if (gp && want.length === 5 && !want.some(c => c.pos === gp.pos)) { const f = pairs.find(c => c.pos === gp.pos); if (f) want = want.slice(0, 4).concat(f); }
    const got = R.list.map(c => c.code + ' ' + c.score).join(), exp = want.map(c => c.code + ' ' + c.score).join();
    if (got !== exp) bad.push(t + ': ' + got + ' v ' + exp);
    if (R.pool !== hand.length) bad.push(t + ' pool ' + R.pool + ' v ' + hand.length);
    if ((R.gap ? R.gap.pos : null) !== (gp ? gp.pos : null)) bad.push(t + ' gap ' + JSON.stringify(R.gap) + ' v ' + JSON.stringify(gp));
    if (R.list.some(c => c.gap !== (!!gp && c.pos === gp.pos))) bad.push(t + ' tags');
    const outs = want.map(c => c.o.code); if (R.list.map(c => c.out && c.out.code).join() !== outs.join()) bad.push(t + ' outs ' + R.list.map(c => c.out && c.out.code).join() + ' v ' + outs.join());
    if (R.list.some(c => !(c.out.pos === c.pos && c.out.pts4 < c.pts4))) bad.push(t + ' an out not beaten at his position');
    if (new Set(R.list.map(c => c.out.code)).size !== R.list.length || new Set(R.list.map(c => c.code)).size !== R.list.length) bad.push(t + ' a player named twice');
    sizes.push(R.list.length); tagged += R.list.filter(c => c.gap).length;
  });
  check('E1 every manager\'s list is the second method\'s: the pairs one to one (each free agent his best remaining target), the same scores and order, the same pool (upgrades only), the same gap, tags and players of yours (each at his position, outscored over the last four), no free agent and none of yours twice (' + sizes.join(' ') + ' listed, ' + tagged + ' tagged)', bad.length === 0, bad.slice(0, 3).join(' | '));
  const anyList = C0.claims(teams[0]).list;
  check('E2 at most five, and the demo has some: every one free (no Rosters row of a league team), available (a, or d at 75% or more), with a reason line', sizes.every(n => n <= 5) && sizes.some(n => n > 0) && teams.every(t => C0.claims(t).list.every(c => {
    const p = A0.D.plr.find(x => String(x.Code) === c.code), ro = A0.D.ro.find(r => String(r.Code) === c.code && A0.g('TEAMS')[r.Team]);
    const st = String(p.Status || 'a').toLowerCase(), m = /(\d+)% chance/.exec(p.News || '');
    return !ro && (st === 'a' || (st === 'd' && m && +m[1] >= 75)) && /^\d+\.\d a game over \d, (started all \d+|started (the last \d+|\d+ of the last \d+)( \(\d+ of \d+ before\))?)(, next \d (easy|medium|hard|very hard))?$/.test(c.why) && !/every week/.test(c.why);
  })), JSON.stringify(anyList[0] || {}));

  console.log('--- S the screens on the demo');
  for (const [label, state] of [['as taken', { tabs: TABS, now: TAKEN }], ['before the deadline', S.pre(TABS)], ['a finished gameweek, logged', finalLogged(TABS)]]) {
    const A = await boot(state, teams[0]), { M, D, store } = A, I = M['data/insights'], C = M['data/claims'];
    const page = M['pages/team'].default, LG = M['pages/league/overview'], season = M['pages/team/season'];
    const TB = I.tables(), RS = I.results(), ORD = A.g('ORD');
    console.log('  ' + label + ': GW' + D.gw + ', finished ' + RS.gws.join(','));
    const apHtml = LG.allPlayBlock();
    let badS = [], badW = [], holes = [];
    for (const t of teams) {
      store['emt-myteam'] = t;
      const h = page.render('season', []), tx = text(h), R = RS.teams[t], X = TB.teams[t];
      if (/\bNaN\b|\bundefined\b|\bnull\b|Infinity|\[object/.test(tx) || DASH.test(tx)) holes.push('season ' + t);
      const err = m => badS.push(t + ': ' + m);
      /* the tabs, Season on */
      if (!/>Overview<\/a><a href="#\/team\/lineup">Lineup<\/a><a href="#\/team\/squad">Squad<\/a><a href="#\/team\/season" class="on" aria-current="page">Season<\/a><a href="#\/team\/fixtures">Fixtures<\/a>/.test(h) || />Players</.test(h)) err('tabs');
      /* the summary: four cells */
      const cell = k => { const m = new RegExp('<span class="t-sec">' + k + '</span><span class="tm-scf"><b class="t-fig">([^<]*)</b>(?:<span class="t-sfig">([^<]*)</span>)?').exec(h); return m ? [m[1], m[2] || ''] : null; };
      const rec = o => o.w + '-' + o.d + '-' + o.l;
      if (String(cell('Record')) !== String([rec(R), ORD(X.real.rank)])) err('record ' + cell('Record'));
      if (String(cell('Points for')) !== String([String(R.pf), ORD(R.pfRank)])) err('points for ' + cell('Points for'));
      if (String(cell('All-play')) !== String([rec(X.ap), ORD(X.ap.rank)])) err('all-play ' + cell('All-play'));
      /* Luck: insights' figure, and the one League > Table draws on his row */
      const lk = (cell('Luck') || [])[0], lgRow = new RegExp('data-open="manager:' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>[\\s\\S]*?<span class="t-sfig lk[^"]*">([^<]*)</span></div>').exec(apHtml);
      if (lk !== signed1(X.luck.sched) || !lgRow || lgRow[1] !== lk) err('luck ' + lk + ' v ' + (lgRow && lgRow[1]) + ' v ' + signed1(X.luck.sched));
      /* no row of its own for Luck's definition since 7 Dec 2026 (Parker: "Don't waste an entire bottom card on luck") */
      if (/Luck is table points minus all-play points/.test(h) || /tm-sdef[^>]*>Luck/.test(h)) err('luck line');
      /* results: newest first, both scores, the result's circle, where a row goes */
      /* design D (7 Dec 2026): the opponent's colour tab, and the losing score regular weight (.lost) */
      const rows = [...h.matchAll(/<(a|button) class="tm-rw" ([^>]*?)(?: style="--mc:#[0-9A-Fa-f]{6}")? aria-label="[^"]*"><span class="tm-rwl"><span class="t-sfig tm-rwg">GW(\d+)<\/span>[\s\S]*?<b class="t-fig(?: lost)?(?: neg)?">(\u2212?\d+)<\/b><b class="t-fig tm-rwd">-<\/b><b class="t-fig(?: lost)?(?: neg)?">(\u2212?\d+)<\/b><\/span><i class="k-rd ([wdl])"/g)];
      const want = R.weeks.slice().reverse();
      if (rows.length !== want.length || rows.some((m, i) => +m[3] !== want[i].gw || NUMV(m[4]) !== want[i].me || NUMV(m[5]) !== want[i].op || m[6] !== want[i].res.toLowerCase())) err('results ' + rows.length + ' v ' + want.length);
      rows.forEach((m, i) => {
        const w = want[i]; if (!w) return;
        /* wave 14: an earlier week's result opens its past matchup page (#/matchday/matchup/<gw>/<i>), this week's the Matchup page */
        const i0 = D.fx.filter(f => +f.GW === w.gw).findIndex(f => f.Home === t || f.Away === t);
        const to = 'href="#/matchday/matchup/' + (w.gw === D.gw ? '' : w.gw + '/') + i0 + '"';
        if (m[2] !== to) err('row GW' + w.gw + ' opens ' + m[2]);
      });
      /* highs and lows */
      const hl = k => { const m = new RegExp('<b class="t-lab">' + k + '</b><b class="t-fig">([^<]*)</b>').exec(h); return m ? m[1] : null; };
      if (NUMV(hl('Highest score')) !== R.hi.me || NUMV(hl('Lowest score')) !== R.lo.me || (R.bigWin && hl('Biggest win') !== '+' + R.bigWin.margin) || (R.bigLoss && hl('Heaviest defeat') !== MINUS + Math.abs(R.bigLoss.margin)) || hl('Close games') !== rec(R.close)) err('highs');
      /* against each manager, in the table's order */
      const vs = [...h.matchAll(/class="tm-vs" data-open="manager:([^"]+)"[\s\S]*?<span class="n">(\d+)-(\d+)<\/span><\/span><b class="t-sfig tm-vsr">([^<]+)<\/b>/g)].map(m => [m[1].replace(/&amp;/g, '&'), +m[2], +m[3], m[4]]);
      const vsWant = TB.order.real.filter(o => o !== t && R.h2h[o]).map(o => [o, R.h2h[o].pf, R.h2h[o].pa, rec(R.h2h[o])]);
      if (JSON.stringify(vs) !== JSON.stringify(vsWant)) err('against ' + JSON.stringify(vs).slice(0, 80));
      /* your points v the league: the four positions and FPL's six, yours, the average, your rank */
      const pv = [...h.matchAll(/<div class="tm-pv" role="img" aria-label="([^:]+): (\u2212?\d+) points, league average (\u2212?[\d.]+), (\d+\w\w)">/g)].map(m => [m[1], NUMV(m[2]), NUMV(m[3]), m[4]]);
      const PO = I.positions(), SO = I.sources(), lab = {}; SO.cats.forEach(([k, l]) => { lab[k] = l; });
      const pvWant = [['GK', 'GKP'], ['DEF', 'DEF'], ['MID', 'MID'], ['FWD', 'FWD']].map(([l, k]) => [l, PO.teams[t].v[k], Math.round(PO.avg[k] * 10) / 10, ORD(PO.teams[t].rank[k])])
        .concat(season.SRC_SHOWN.map(k => [lab[k], SO.teams[t].v[k], Math.round(SO.avg[k] * 10) / 10, ORD(SO.teams[t].rank[k])]));
      if (JSON.stringify(pv) !== JSON.stringify(pvWant)) err('points v the league ' + JSON.stringify(pv).slice(0, 120));
      if (!/<a class="k-box-a" href="#\/stats">See the league/.test(h)) err('see the league');
      /* wave 11: Who scored for you says its figure is the points in your XI (Squad's figure is the season's) */
      if (/tm-whos/.test(h) && !/<h2 class="t-sec">Who scored for you<\/h2><span class="k-box-s t-meta">points in your XI<\/span>/.test(h)) err('who scored: no label');
      /* who scored for you: the top five by their XI points */
      const who = [...h.matchAll(/<div class="tm-who" data-open="player:([^"]+)"[\s\S]*?<b class="t-fig">([^<]+)<\/b><\/div>/g)].map(m => m[1] + ' ' + m[2]);
      const whoWant = (I.players().teams[t] || []).slice(0, 5).map(p => p.code + ' ' + (p.pts < 0 ? MINUS + -p.pts : p.pts));
      if (who.join() !== whoWant.join()) err('who scored ' + who.join());
      /* your transfers: the net, then each move best first */
      const MV = I.moves(), T = MV.teams[t], mine = MV.list.filter(m => m.team === t);
      if (mine.length) {
        const sg = v => (v > 0 ? '+' + v : v < 0 ? MINUS + -v : '0');
        const net = /<div class="tm-mvh"><span class="tm-scf"><b class="t-fig tm-mvn[^"]*">([^<]+)<\/b>/.exec(h);
        const each = [...h.matchAll(/<div class="tm-mv" role="group" aria-label="[^"]*">[\s\S]*?(?:<b class="t-fig tm-mvn[^"]*">([^<]+)<\/b>)?<\/span><span class="t-meta">/g)].map(m => m[1] || 'pending');
        const eachWant = mine.filter(m => !m.pending).sort((a, b) => b.net - a.net || b.gw - a.gw).map(m => sg(m.net)).concat(mine.filter(m => m.pending).map(() => 'pending')).slice(0, 5);
        if (!net || net[1] !== sg(T.net) || each.join() !== eachWant.join()) err('transfers ' + (net && net[1]) + ' ' + each.join() + ' v ' + sg(T.net) + ' ' + eachWant.join());
      }
      /* Worth a claim on Squad, after the squad */
      const sq = page.render('squad', []), wl = C.claims(t).list;
      /* squad health names who is doubtful and who is out, each opening his sheet; every row labels its rating, its last
         five and, when they differ, the points he scored for you (the first-impression pass, 7 Dec 2026) */
      {
        const D0 = A.g('D'), mineSq = D0.ro.filter(r => r.Team === t), fo = A.g('flaggedOut');
        const outs = mineSq.filter(p => fo(p)), dbt = mineSq.filter(p => p.Status === 'd' && !fo(p));
        const av = (sq.match(/<div class="tm-avail">[\s\S]*?<\/div>/) || [''])[0];
        const named = [...av.matchAll(/<a href="#" data-open="player:([^"]+)">([^<]+)<\/a>/g)].map(m => m[1]);
        const want = dbt.concat(outs).map(p => String(p.Code));
        const ok = named.join() === want.join() && (!dbt.length || av.includes(dbt.length + '</b> doubtful:\u00a0<a ')) && (!outs.length || av.includes(outs.length + '</b> out:\u00a0<a '))
          && outs.every(p => !'isun'.includes(p.Status) || av.includes('>' + p.Player.replace(/&/g, '&amp;').replace(/'/g, '&#39;') + ', ' + { i: 'injured', s: 'suspended', u: 'unavailable', n: 'unavailable' }[p.Status] + '<'));
        if (!ok) badW.push(t + ': squad health names ' + named.join() + ' v ' + want.join() + ' ' + text(av));
        /* wave 11 (the audit: three-line rows, seven figures, pastel boxes; Vuskovic 85 here v 77 on Season unexplained):
           one line of figures under the heads Last 5 and Season, the five plain and equal to playerForm's five (a dash
           without minutes), the season his total; no "for you" here (Season's Who scored for you says "in your XI") */
        const F0 = M['data/form'], tot = A.g('seasonTot');
        const srows = [...sq.matchAll(/<div class="k-row k-lane tm-sr" data-open="player:([^"]+)"[^>]*>[\s\S]*?<span class="tm-l5" role="img" aria-label="[^"]*">([\s\S]*?)<\/span><b class="t-fig tm-sp">([^<]+)<\/b><\/span><\/div>/g)];
        if (srows.length !== mineSq.length) badW.push(t + ': squad rows ' + srows.length + ' v ' + mineSq.length);
        srows.forEach(m => {
          /* a week below zero carries the minus sign and the one red (ui.js, 19 Dec 2026): <i class="neg">, written by the app's own int() */
          const f = F0.playerForm(m[1], 5), cells = [...m[2].matchAll(/<i(?: class="(e|z|neg)")?>([^<]*)<\/i>/g)].map(x => x[1] === 'e' ? '' : x[2]);
          const want5 = Array(5 - f.gws.length).fill('').concat(f.gws.map(g => g.played ? require('./fixtures/num.js').int(g.pts) : '-'));
          if ([...m[2].matchAll(/<i(?: class="(neg)")?>([^<]*)<\/i>/g)].some(x => (x[1] === 'neg') !== /^\u2212/.test(x[2]))) badW.push(t + ': ' + m[1] + ' a week below zero without the one red, or the red on a week that is not');
          if (cells.join() !== want5.join()) badW.push(t + ': ' + m[1] + ' last five ' + cells.join() + ' v ' + want5.join());
          const p0 = mineSq.find(p => String(p.Code) === m[1]);
          if (!p0 || +m[3] !== tot(p0)) badW.push(t + ': ' + m[1] + ' season ' + m[3] + ' v ' + (p0 && tot(p0)));
        });
        if (!/<span class="t-th tm-h5" aria-hidden="true">Last 5<\/span><span class="t-th tm-hs" aria-hidden="true">Season<\/span>/.test(sq) || / for you</.test(sq) || /tm-pc\b|tm-ovr|tm-spt|OVR/.test(sq) || !/>Rating<\/button>/.test(sq)) badW.push(t + ': row heads');
        if (/OVR|a game<\/span><\/span><span class="tm-hd/.test((sq.match(/<section class="k-box tm-health">[\s\S]*?<\/section>/) || [''])[0])) badW.push(t + ': trend label');
      }
      /* each row: the name opens the player, the summary names the replacement and both totals, Read more holds the case */
      const cl = [...sq.matchAll(/<div class="tm-cl"><div class="tm-clh" data-open="player:([^"]+)"[^>]*>[\s\S]*?<span class="tm-cl1">([\s\S]*?)<\/span><span class="t-meta tm-clw">([\s\S]*?)<\/span><\/div><button type="button" class="tm-clm t-meta" data-sc-more="([^"]+)" aria-expanded="false" aria-controls="tm-cx-[^"]+"><span>Read more<\/span>[\s\S]*?<\/button><div class="tm-cx" id="tm-cx-[^"]+" hidden>([\s\S]*?)<\/div><\/div>(?=<div class="tm-cl">|<\/div>)/g)];
      /* the summary says why he is the one (rule 7, 7 Dec 2026): out long term in FPL's words, out of the side in his
         role's line, else both totals and the season that does not hold him */
      /* figures as the app writes them (ui.js, 19 Dec 2026): a man on minus four over the last four reads with the minus sign */
      const NUMF = require('./fixtures/num.js'), one = v => NUMF.f1(v), wr = v => NUMF.minus(String(v));
      const sum = c => 'In for ' + c.out.name + ', ' + (c.out.why === 'out' ? c.out.long.words : c.out.why === 'fringe' ? c.out.roleWhy.charAt(0).toLowerCase() + c.out.roleWhy.slice(1)
        : wr(c.pts4) + (c.pts4 === 1 ? ' pt' : ' pts') + ' to ' + wr(c.out.pts4) + ' in the last 4 gameweeks, ' + (Math.round(c.out.ppg * 10) < Math.round(c.seasonPpg * 10) ? one(c.seasonPpg) + ' a game to ' + one(c.out.ppg) : c.mins + ' minutes to ' + c.out.mins) + ' this season');
      if ((D.dlPassed ? sq.indexOf('>Transfer scout<') < sq.indexOf('<h2 class="t-sec">Squad</h2>') : sq.indexOf('>Transfer scout<') > sq.indexOf('<h2 class="t-sec">Squad</h2>')) || cl.length !== wl.length || cl.length > 5 || cl.some((m, i) => m[1] !== wl[i].code || m[4] !== wl[i].code + '-' + wl[i].out.code || (/FILLS YOUR GAP/.test(m[2]) || (wl.length > 1 && wl.every(c => c.gap) && /<footer class="k-box-f t-meta">Every one fills your gap: (goal|defence|midfield|attack)<\/footer>/.test(sq))) !== wl[i].gap || m[3].replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&amp;/g, '&') !== sum(wl[i]) || !/Form[\s\S]*Starts[\s\S]*xG \+ xA[\s\S]*Next \d[\s\S]*Standing[\s\S]*Opens FPL Draft/.test(m[5]) || m[5].replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').indexOf(wl[i].out.name) < 0)) badW.push(t + ': ' + cl.length + ' v ' + wl.length);
      if (/\bNaN\b|\bundefined\b|\bnull\b/.test(text(sq)) || DASH.test(text(sq))) holes.push('squad ' + t);
      /* Overview: the claim window in To do */
      const ov = page.render('overview', []);
      /* wave 11: Lineup's To do, before the deadline only; each row a starter of your XI with a role chip that is not
         STARTER, opening his sheet */
      {
        const lu = page.render('lineup', []), strip = (lu.match(/<section class="k-box tm-todo-s">[\s\S]*?<\/section>/) || [''])[0];
        const xiC = new Set(A.g('autoSubs')(t, true).xi.map(p => String(p.Code)));
        const codes = [...strip.matchAll(/class="k-row k-lane tm-tdr" data-open="player:([^"]+)"/g)].map(m => m[1]);
        if (D.dlPassed ? !!strip : codes.some(c => !xiC.has(c)) || (strip.match(/class="k-rt /g) || []).length !== codes.length || />STARTER</.test(strip)) badW.push(t + ': Lineup To do ' + codes.join());
      }
      /* wave 11 (the audit: two To do cards, two top targets, the deadline twice): one box, the claim window first, the
         scout's top target alone (his row opens his case on the scout), no deadline in it, the link out in its foot */
      /* wave 11b: To do before the deadline only (Lineup's rule); after it the Overview has none */
      const top = wl[0], td = (ov.match(/<section class="k-box tm-todo" aria-label="To do">[\s\S]*?<\/section>/) || [''])[0];
      if (M.ui.weekState() !== 'pre') { if (/class="k-box tm-todo"/.test(ov)) badW.push(t + ': To do after the deadline'); }
      else if (!td || (ov.match(/class="k-box tm-todo"/g) || []).length !== 1 || !/<div class="k-row k-lane tm-tdw">/.test(td) || !/<footer class="k-box-f t-meta"><a class="tm-ext t-lab" href="https:\/\/draft\.premierleague\.com\/" target="_blank" rel="noopener">Opens FPL Draft/.test(td) || /Deadline|deadline in|tm-claim\b|From Jive/.test(td)) badW.push(t + ': To do box ' + td.slice(0, 200));
      if (M.ui.weekState() === 'pre' && top ? !td.includes('<a data-scout="' + top.code + '" class="k-row k-lane tm-tdt" href="#/team/squad/claims"') || !td.includes('>Top target, in for <b>' + top.out.name.replace(/&/g, '&amp;').replace(/'/g, '&#39;') + '</b><') || (td.match(/Top target/g) || []).length !== 2 : /tm-tdt/.test(td)) badW.push(t + ': top target ' + (top ? top.name : 'none') + ': ' + td.slice(0, 300));
      if (/is a free agent:|is on waivers:|Waivers close [^<]*\.<\/b> Claims go in/.test(td)) badW.push(t + ': a second top target or the waiver line twice');
    }
    check('S1 ' + label + ': Season for every manager equals insights: record and place, points for and rank, all-play and rank, Luck as League > Table draws it, results newest first, highs and lows, each manager, the points v the league, who scored, the transfers', badS.length === 0, badS.slice(0, 4).join(' | '));
    check('S2 ' + label + ': the Transfer scout on Squad (first before the deadline, after the squad once it has passed) is claims(): at most five, the same players in order, the gap tag where claims() sets it, the summary (the replacement and why: out long term, out of the side, or both totals and the season), Read more closed with the case, the standing and the replacement in it; each squad row\'s last five and season traceable; Overview\'s one To do box', badW.length === 0, badW.slice(0, 3).join(' | '));
    check('S3 ' + label + ': nothing unworked or dashed: no NaN, undefined or null, no em or en dash on Season or Squad', holes.length === 0, holes.join());
    if (label === 'a finished gameweek, logged') check('S4 this gameweek finished and logged: its result is on Season and opens the Matchup page (an older one opens its past matchup page, wave 14)', RS.gws.includes(D.gw) && /class="tm-rw" href="#\/matchday\/matchup\/\d+"/.test(page.render('season', [])));
  }
  /* the empty states: no finished gameweek, nobody worth a claim */
  {
    const A = await boot(S.pre(TABS), teams[0]), sv = A.M['pages/team/season'], wb = A.M['pages/team/worth'];
    A.D.gl = []; A.D.fx = A.D.fx.slice();   /* no GW Log: nothing is finished */
    check('E3 before any finished gameweek, Season says so and draws no card', /No finished gameweek yet/.test(sv.seasonPage(teams[0])) && !/tm-ssum/.test(sv.seasonPage(teams[0])));
    A.D.plr = A.D.plr.map(p => Object.assign({}, p, { Status: 'i' }));
    check('E4 no upgrade: the Transfer scout keeps its head and says so', /Transfer scout/.test(wb.worthBlock(teams[0])) && /No upgrade on the market/.test(wb.worthBlock(teams[0])));
  }

  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
