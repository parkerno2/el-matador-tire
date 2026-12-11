/* fplgg/tools/demo/synth.js — synthetic test leagues of any size (wave 12, ANY LEAGUE, 8 Dec 2026: "a stranger's league
   works"). The app has only ever met one league of eight; this builds a valid league of N managers (4 to 16, odd sizes
   too) from the demo snapshot's real player pool and gameweek data, so every screen can be built and checked on a league
   that is not that one:
     - the managers, teams, initials, short names and colours are fictional (FAKE below), none of them anyone's;
     - the rosters come from a snake draft over the Players tab's Draft rank (2 GKP, 5 DEF, 5 MID, 3 FWD a squad);
     - the head-to-head fixtures are a round robin (the circle method) over 38 gameweeks, home and away alternating;
       an odd league adds FPL Draft's average team (its help: "If a Head-to-Head league has an odd number of teams, an
       average team is added so every manager has a fixture. It scores the average Gameweek score for that league"):
       each gameweek one manager plays it, its side written as Code.gs writes an entry that is no team (opt.avgAs: a
       blank by default, or "0", or an entry id), its score the gameweek's mean of every manager's score, whole as FPL's
       scores are (opt.avgScore false leaves it blank, for the app to work out);
     - every finished gameweek's score is the sum of the XI's real points that gameweek (GW Stats Pts). The XI is the
       squad's best 4-4-2 by Draft rank, picked the same every week, after FPL's automatic substitutions for that
       gameweek (autoSubs: a starter without minutes gives way to the first man on the bench who played, the keeper
       for the keeper, the formation kept legal), as a real log is the lineup after FPL's subs; the standings, the GW
       Log and every Owner column follow from that. The GW Log carries the substitutions in its Sub column (Code.gs
       v3.40: the other man's Code on both rows, a hyphen for a man in none); opt.subs false leaves the column out,
       a log from before it;
     - transactions are optional (none by default), and so are the league's own settings: the pot (any number of prize
       places), the Manager of the Month periods and named derbies are switched on per league (VARIANTS).
   Plain Node, no dependencies; the snapshot is read from a folder of the demo's data/*.json ({ cols, rows } each).
       node fplgg/tools/demo/synth.js --teams 10 --out DIR [--data site/public/demo/data] [--pot 3] [--motm] [--derbies 2]
       node fplgg/tools/demo/synth.js --variant 12 --out DIR
   writes DIR/data/*.json (with index.json) and DIR/league.json; build the app on it with
       node fplgg/tools/demo/build-demo.js --data DIR/data --league DIR/league.json --out DIR/demo */
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const DATA = path.join(ROOT, 'site', 'public', 'demo', 'data');
/* sixteen fictional clubs and managers. Original names (no one in the league, no demo name, no footballer's full name),
   some deliberately long (a team name that takes two lines, a manager with a hyphen) so the layouts meet them */
const FAKE = [
  { team: 'Lighthouse Albion', mgr: 'Imogen Hartley', ini: 'IH', short: 'Albion', col: '#2E6BFF' },
  { team: 'Northgate Rovers', mgr: 'Tobias Fenn', ini: 'TF', short: 'Rovers', col: '#D6001C' },
  { team: 'The Expected Goals Collective', mgr: 'Priya Raman', ini: 'PR', short: 'Collective', col: '#00A88F' },
  { team: 'Kingsmere Athletic', mgr: 'Leon Achterberg', ini: 'LA', short: 'Kingsmere', col: '#F0B323' },
  { team: 'Quayside Wanderers', mgr: 'Saoirse Quinn', ini: 'SQ', short: 'Quayside', col: '#E8710A' },
  { team: 'Tidewater Town', mgr: 'Marcus Delaney', ini: 'MD', short: 'Tidewater', col: '#8E44AD' },
  { team: 'Ashbourne United', mgr: 'Hana Kowalczyk', ini: 'HK', short: 'Ashbourne', col: '#795548' },
  { team: 'Fenwick Forest', mgr: 'Felix Oduya', ini: 'FO', short: 'Fenwick', col: '#B5179E' },
  { team: 'Bramley Borough', mgr: 'Grace Pembury', ini: 'GP', short: 'Bramley', col: '#1AA7E8' },
  { team: 'Clockwork Orange County', mgr: 'Rafael Duarte-Lindqvist', ini: 'RD', short: 'Clockwork', col: '#0E8A5F' },
  { team: 'Marlowe City', mgr: 'Nell Sorensen', ini: 'NS', short: 'Marlowe', col: '#1F2A6B' },
  { team: 'Saltmarsh Swifts', mgr: 'Oscar Haddad', ini: 'OH', short: 'Swifts', col: '#D12BB8' },
  { team: 'Hollow Pines', mgr: 'Yara Mensah', ini: 'YM', short: 'Pines', col: '#C4C642' },
  { team: 'The Late Equaliser', mgr: 'Wes Ashdown', ini: 'WA', short: 'Equaliser', col: '#FF8A2A' },
  { team: 'Ridgeback Rangers', mgr: 'Zainab Okoro', ini: 'ZO', short: 'Ridgeback', col: '#12BFA0' },
  { team: 'Overlap Merchants', mgr: 'Kit Llewellyn', ini: 'KL', short: 'Merchants', col: '#A97B63' },
];
const NAMES = { 4: 'Four Corners League', 5: 'Odd One Out League', 6: 'Six Yard Box League', 7: 'Magnificent Seven League', 9: 'Nine Lives League', 10: 'Ten Men League', 12: 'Twelve Yard Spot League', 14: 'Fourteen Days League', 16: 'Sweet Sixteen League' };
/* the leagues the wave builds and checks: each a size and a set of the league's own settings, so between them every
   setting is met on and off (pot with 2, 3 and 4 prize places or none, Manager of the Month or none, named derbies or
   none, an odd size with the average team) */
const VARIANTS = {
  6: { pot: 2, motm: true, derbies: 3 },
  7: { pot: 2, motm: true, derbies: 2, avgAs: '0', avgScore: false },   /* the average team written as "0", its score left for the app */
  9: { pot: 3, motm: true, derbies: 0 },
  10: { pot: 0, motm: false, derbies: 0 },
  12: { pot: 4, motm: false, derbies: 0 },
  16: { pot: 0, motm: false, derbies: 0 },
};
const SQUAD = { GKP: 2, DEF: 5, MID: 5, FWD: 3 }, XI = { GKP: 1, DEF: 4, MID: 4, FWD: 2 };
const PERIODS = [['Aug & Sep', 1, 5], ['October', 6, 9], ['November', 10, 12], ['December', 13, 18], ['January', 19, 23], ['February', 24, 27], ['March', 28, 30], ['April', 31, 33], ['May', 34, 38]];
const DERBY_NAMES = ['The Estuary Derby', 'The Ring Road Derby', 'The Allotment Derby', 'The Toll Bridge Derby', 'The Bus Station Derby', 'The Car Park Derby'];

const num = v => { const n = parseFloat(typeof v === 'string' ? v.replace(/,/g, '') : v); return isNaN(n) ? 0 : n; };
const fin = v => v === true || v === 'TRUE';
const S = v => String(v == null ? '' : v);
function readTab(dir, slug) { const f = path.join(dir, slug + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { cols: [], rows: [] }; }

/* the round robin by the circle method: rounds[r] = [[home, away]...] over team indices; an odd league gets the average
   team as index n (AVG_I), every manager meeting it once a cycle. Home and away swap on alternate rounds and the fixed
   team alternates, so nobody is at home every week. */
function roundRobin(n) {
  const m = n % 2 ? n + 1 : n, idx = Array.from({ length: m }, (_, i) => i), rounds = [];
  for (let r = 0; r < m - 1; r++) {
    const pairs = [];
    for (let i = 0; i < m / 2; i++) {
      let a = idx[i], b = idx[m - 1 - i];
      if (i === 0 ? r % 2 : i % 2) [a, b] = [b, a];
      pairs.push([a, b]);   /* index n: the average team (an odd league) */
    }
    rounds.push(pairs);
    idx.splice(1, 0, idx.pop());   /* rotate every index but the first */
  }
  return rounds;
}
/* the snake draft: in round r the order runs forwards on odd rounds and backwards on even ones; a team skips a player
   whose position it has filled. Returns [[{ p: Players row, r, k }]] per team, k the pick within the round */
function snakeDraft(players, n) {
  const pool = players.filter(p => SQUAD[p.Pos] && num(p['Draft rank']) > 0).sort((a, b) => num(a['Draft rank']) - num(b['Draft rank']) || S(a.Code).localeCompare(S(b.Code)));
  const squads = Array.from({ length: n }, () => []), need = Array.from({ length: n }, () => Object.assign({}, SQUAD)), taken = new Set();
  for (let r = 1; r <= 15; r++) {
    const order = Array.from({ length: n }, (_, i) => (r % 2 ? i : n - 1 - i));
    order.forEach((t, k) => {
      const p = pool.find(x => !taken.has(S(x.Code)) && need[t][x.Pos] > 0);
      if (!p) throw new Error('synth: the player pool ran out at round ' + r);
      taken.add(S(p.Code)); need[t][p.Pos]--; squads[t].push({ p, r, k: k + 1 });
    });
  }
  return squads;
}
/* the XI: the squad's best 4-4-2 by Draft rank (the order it was drafted in) */
function xiOf(squad) {
  const left = Object.assign({}, XI), xi = new Set();
  squad.forEach(s => { if (left[s.p.Pos] > 0) { left[s.p.Pos]--; xi.add(S(s.p.Code)); } });
  return xi;
}

/* FPL's automatic substitutions for one squad's gameweek: [[code in, code out], ...]. squad: the codes in the order
   the bench is in (the draft's); xi: the Set picked; posOf: code to position; played: code to true for a man with
   minutes. The second keeper comes on for a keeper who did not play; each outfield man on the bench who played, in
   order, comes on for the first outfield starter who did not, as long as the XI keeps three defenders, two
   midfielders and a forward (FPL's own rule). */
function autoSubs(squad, xi, posOf, played) {
  const MIN = { DEF: 3, MID: 2, FWD: 1 }, on = new Set(xi), out = [];
  const count = pos => [...on].filter(c => posOf[c] === pos).length;
  squad.filter(c => !xi.has(c) && played(c)).forEach(b => {
    const gk = posOf[b] === 'GKP';
    const off = squad.find(c => on.has(c) && xi.has(c) && !played(c) && (posOf[c] === 'GKP') === gk && (posOf[c] === posOf[b] || count(posOf[c]) - 1 >= (MIN[posOf[c]] || 0)));
    if (!off) return;
    on.delete(off); on.add(b); out.push([b, off]);
  });
  return out;
}

/* the league: { cfg, tabs, index } for n managers. opt: { data (the snapshot folder), pot (prize places, 0 for none),
   motm (periods or none), derbies (how many named), name, transactions, subs (false: a GW Log without its Sub column) } */
function build(n, opt = {}) {
  if (!(n >= 2 && n <= FAKE.length)) throw new Error('synth: 2 to ' + FAKE.length + ' teams, not ' + n);
  const dir = opt.data || DATA;
  const T = s => readTab(dir, s);
  const players = T('players'), stats = T('gw-stats'), mws = T('matchweeks'), log0 = T('gw-log');
  const fake = FAKE.slice(0, n);
  /* the config */
  const teams = {};
  fake.forEach(f => { teams[f.team] = { mgr: f.mgr, first: f.mgr.split(' ')[0], ini: f.ini, short: f.short, col: f.col }; });
  const cfg = { name: opt.name || NAMES[n] || 'Synthetic league of ' + n, ratings: 'house', teams };
  if (opt.motm) cfg.periods = PERIODS.map(p => p.slice());
  const places = Math.max(0, Math.min(opt.pot | 0, n));
  if (places) {
    const buyin = 50, total = buyin * n, motm = opt.motm ? 10 : 0, half = 20;
    const pool = total - half - motm * (opt.motm ? PERIODS.length : 0);
    /* the places take the rest, each half the one above it, the last place's share rounded so it all adds up */
    const w = Array.from({ length: places }, (_, i) => Math.pow(2, places - 1 - i)), ws = w.reduce((a, b) => a + b, 0);
    const amts = w.map(x => Math.floor(pool * x / ws)); amts[0] += pool - amts.reduce((a, b) => a + b, 0);
    cfg.pot = { buyin, places: amts, half, motm };
  }
  if (opt.derbies) {
    const d = {}; for (let i = 0; i < Math.min(opt.derbies, DERBY_NAMES.length) && 2 * i + 1 < n; i++) d[fake[2 * i].ini + '|' + fake[2 * i + 1].ini] = DERBY_NAMES[i];
    cfg.derbies = d;
  }
  /* the season so far: finished gameweeks from the snapshot's Matchweeks */
  const mwRows = mws.rows.slice().sort((a, b) => num(a.GW) - num(b.GW));
  const done = new Set(mwRows.filter(r => fin(r.Finished)).map(r => num(r.GW)));
  const ptsOf = {}; stats.rows.forEach(r => { (ptsOf[num(r.GW)] = ptsOf[num(r.GW)] || {})[S(r.Code)] = { pts: num(r.Pts), mins: num(r.Mins) }; });
  /* the draft and the XI */
  const squads = snakeDraft(players.rows, n), xis = squads.map(xiOf);
  const owner = {}; squads.forEach((sq, t) => sq.forEach(s => { owner[S(s.p.Code)] = fake[t].team; }));
  /* each finished gameweek's lineup after FPL's automatic substitutions: { xi (the Set that scored), subs: [[in, out]] } */
  const posOf = {}; squads.forEach(sq => sq.forEach(s => { posOf[S(s.p.Code)] = s.p.Pos; }));
  const lineups = {};
  const lineup = (t, g) => {
    const k = g + '|' + t; if (lineups[k]) return lineups[k];
    const subs = autoSubs(squads[t].map(s => S(s.p.Code)), xis[t], posOf, c => (((ptsOf[g] || {})[c] || {}).mins || 0) > 0), xi = new Set(xis[t]);
    subs.forEach(([a, b]) => { xi.delete(b); xi.add(a); });
    return (lineups[k] = { xi, subs });
  };
  /* the fixtures and the scores */
  const rounds = roundRobin(n), fx = [], score = {}, avgAs = opt.avgAs == null ? '' : String(opt.avgAs);
  const sc = (t, g) => { if (!done.has(g)) return 0; let s = 0; lineup(t, g).xi.forEach(c => { s += ((ptsOf[g] || {})[c] || {}).pts || 0; }); return s; };
  /* the average team's score: the mean of every manager's score that gameweek, whole */
  const avgOf = g => (done.has(g) ? Math.round(fake.reduce((s, f, t) => s + sc(t, g), 0) / n) : 0);
  for (let g = 1; g <= 38; g++) {
    const cyc = Math.floor((g - 1) / rounds.length);   /* the second time round, the other way round */
    rounds[(g - 1) % rounds.length].map(p => (cyc % 2 ? [p[1], p[0]] : p)).forEach(([a, b]) => {
      const side = t => (t === n ? { name: avgAs, pts: done.has(g) && opt.avgScore !== false ? String(avgOf(g)) : (done.has(g) ? '' : '0') } : { name: fake[t].team, pts: String(sc(t, g)) });
      const H = side(a), A = side(b);
      fx.push({ GW: String(g), Home: H.name, 'Home pts': H.pts, Away: A.name, 'Away pts': A.pts, Finished: done.has(g) ? 'TRUE' : 'FALSE' });
      if (done.has(g)) { if (a < n) score[g + '|' + a] = num(H.pts); if (b < n) score[g + '|' + b] = num(A.pts); }
    });
  }
  /* the standings from the finished fixtures (3 a win, 1 a draw), the waiver order the reverse of the table */
  const st = fake.map((f, t) => ({ t, W: 0, D: 0, L: 0, PF: 0, PA: 0, P: 0 }));
  /* a result against the average team counts for the manager exactly like any other (FPL's standings do the same) */
  const none = { W: 0, D: 0, L: 0, PF: 0, PA: 0 };
  fx.filter(f => fin(f.Finished)).forEach(f => {
    /* FPL's standings know the average team's score even where the fixture row leaves it blank (opt.avgScore false) */
    const a = fake.findIndex(x => x.team === f.Home), b = fake.findIndex(x => x.team === f.Away), g = num(f.GW);
    const hp = a > -1 ? num(f['Home pts']) : avgOf(g), ap = b > -1 ? num(f['Away pts']) : avgOf(g);
    const A = a > -1 ? st[a] : Object.assign({}, none), B = b > -1 ? st[b] : Object.assign({}, none);
    A.PF += hp; A.PA += ap; B.PF += ap; B.PA += hp;
    if (hp > ap) { A.W++; B.L++; } else if (ap > hp) { B.W++; A.L++; } else { A.D++; B.D++; }
  });
  st.forEach(s => { s.P = 3 * s.W + s.D; });
  const table = st.slice().sort((p, q) => q.P - p.P || q.PF - p.PF);
  const standings = { cols: ['Team', 'Manager', 'W', 'D', 'L', 'Pts For', 'Pts Against', 'League Pts', 'Waiver pick'],
    rows: table.map((s, i) => ({ Team: fake[s.t].team, Manager: fake[s.t].mgr, W: String(s.W), D: String(s.D), L: String(s.L), 'Pts For': String(s.PF), 'Pts Against': String(s.PA), 'League Pts': String(s.P), 'Waiver pick': String(n - i) })) };
  /* the rosters (the snapshot's own columns; this gameweek's live cells as the snapshot has them, nothing in yet) */
  const pRow = {}; players.rows.forEach(p => { pRow[S(p.Code)] = p; });
  const roCols = ['Team', 'Manager', 'Player', 'Pos', 'Club', 'FPL rank', 'Proj pts', 'Best XI', 'Status', 'News', 'Drafted', 'Season pts', 'GW pts', 'GW mins', 'Code', 'Nation', 'OVR', 'TOTW', 'GW XI', 'Slot'];
  const rosters = { cols: roCols, rows: [] };
  squads.forEach((sq, t) => sq.forEach(s => {
    const p = s.p, c = S(p.Code);
    rosters.rows.push({ Team: fake[t].team, Manager: fake[t].mgr, Player: p.Player, Pos: p.Pos, Club: p.Club, 'FPL rank': S(p['Draft rank']), 'Proj pts': S(p.Proj), 'Best XI': xis[t].has(c) ? 'XI' : 'Bench',
      Status: S(p.Status), News: S(p.News), Drafted: 'R' + s.r + '.' + s.k, 'Season pts': S(p['Season pts']), 'GW pts': '0', 'GW mins': '0', Code: c, Nation: S(p.Nation), OVR: '', TOTW: '', 'GW XI': '', Slot: '0' });
  }));
  /* the GW Log: every finished gameweek, every squad player, XI or BEN after FPL's subs, and the subs themselves in the
     Sub column (the other man's Code on both rows, a hyphen for a man in none) */
  const logged = {}; log0.rows.forEach(r => { if (!logged[num(r.GW)]) logged[num(r.GW)] = r['Logged (UTC)']; });
  const withSub = opt.subs !== false, subN = { n: 0 };
  const glog = { cols: ['GW', 'Team', 'Player', 'Code', 'Pos', 'Club', 'GW pts', 'GW mins', 'Started', 'TOTW', 'Logged (UTC)'].concat(withSub ? ['Sub'] : []), rows: [] };
  [...done].sort((a, b) => a - b).forEach(g => squads.forEach((sq, t) => {
    const L = lineup(t, g), other = {};
    L.subs.forEach(([a, b]) => { other[a] = b; other[b] = a; subN.n++; });
    sq.forEach(s => {
      const c = S(s.p.Code), x = (ptsOf[g] || {})[c] || { pts: 0, mins: 0 };
      const row = { GW: String(g), Team: fake[t].team, Player: s.p.Player, Code: c, Pos: s.p.Pos, Club: s.p.Club, 'GW pts': String(x.pts), 'GW mins': String(x.mins), Started: L.xi.has(c) ? 'XI' : 'BEN', TOTW: '', 'Logged (UTC)': logged[g] || '' };
      if (withSub) row.Sub = other[c] || '-';
      glog.rows.push(row);
    });
  }));
  /* every Owner column follows the synthetic squads */
  const own = tab => ({ cols: tab.cols, rows: tab.rows.map(r => Object.assign({}, r, { Owner: owner[S(r.Code)] || '' })) });
  const empty = cols => ({ cols, rows: [] });
  const tabs = {
    Rosters: rosters, Standings: standings,
    'H2H Fixtures': { cols: ['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished'], rows: fx },
    Matchweeks: { cols: mws.cols, rows: mwRows.map(r => Object.assign({}, r, { 'MOTM period': cfg.periods ? r['MOTM period'] : '' })) },
    'Club Fixtures': T('club-fixtures'), Clubs: T('clubs'), Specials: T('specials'),
    Transactions: empty(['GW', 'Team', 'Manager', 'In', 'Out', 'Type', 'Result', 'When (UTC)']),
    Predictions: T('predictions'), 'GW Stats': own(stats), Players: own(players), 'GW Log': glog,
    'Fixture BPS': T('fixture-bps'),
    Managers: empty(['Team', 'Color', 'Shape', 'Photo', 'Manager', 'Updated', 'Emblem', 'Pattern']),
    Social: empty(['When (UTC)', 'Team', 'Kind', 'Target', 'Value', 'Extra']),
    Posts: empty(['When (UTC)', 'Id', 'Voice', 'Kind', 'Event', 'Teams', 'Players', 'Text', 'Facts', 'Media']),
  };
  let snapIndex = {}; try { snapIndex = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')); } catch (e) { }
  const counts = {}; Object.keys(tabs).forEach(k => { counts[k] = tabs[k].rows.length; });
  const index = { taken: snapIndex.taken || '', build: 'synthetic', synthetic: n, tabs: counts, skipped: {}, teams: n };
  return { cfg, tabs, index, subs: subN.n, squads: squads.map(sq => sq.map(s => S(s.p.Code))), avgGames: rounds.map(r => r.filter(p => p.includes(n)).length), avgOf, avgAs: n % 2 ? avgAs : null, avgScore: opt.avgScore !== false };
}
const slug = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json';
/* writes out/data/<tab>.json, out/data/index.json and out/league.json; returns the built league */
function write(out, n, opt = {}) {
  const L = build(n, opt);
  fs.mkdirSync(path.join(out, 'data'), { recursive: true });
  Object.keys(L.tabs).forEach(k => fs.writeFileSync(path.join(out, 'data', slug(k)), JSON.stringify(L.tabs[k])));
  fs.writeFileSync(path.join(out, 'data', 'index.json'), JSON.stringify(L.index, null, 1));
  fs.writeFileSync(path.join(out, 'league.json'), JSON.stringify(L.cfg, null, 1));
  return L;
}
module.exports = { FAKE, VARIANTS, PERIODS, roundRobin, snakeDraft, xiOf, autoSubs, build, write, slug };
if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i > -1 ? a[i + 1] : d; };
  const v = arg('--variant'), n = +(v || arg('--teams', 8)), out = path.resolve(arg('--out', 'synth-' + n));
  const opt = v ? Object.assign({}, VARIANTS[v] || {}) : { pot: +arg('--pot', 0), motm: a.includes('--motm'), derbies: +arg('--derbies', 0) };
  opt.data = path.resolve(arg('--data', DATA));
  const L = write(out, n, opt);
  console.log('[synth] ' + L.cfg.name + ': ' + n + ' teams, ' + L.tabs['H2H Fixtures'].rows.length + ' fixtures, ' + L.tabs.Rosters.rows.length + ' rostered, '
    + (L.cfg.pot ? L.cfg.pot.places.length + ' prize places' : 'no pot') + ', ' + (L.cfg.periods ? 'MOTM' : 'no MOTM') + ', ' + Object.keys(L.cfg.derbies || {}).length + ' named derbies, ' + L.subs + ' automatic substitutions → ' + out);
}
