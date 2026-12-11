// Two states of the current gameweek made from any set of app tabs (the demo's frozen snapshot, whatever moment it was
// taken at), for tests/app-matchday-dedupe.js and for screenshots of Matchday: before the deadline, and live (plus
// locked, provisional full time and final, for the other states of the week).
// Nothing is invented for the live state: each player's most recent finished gameweek line is replayed as this
// gameweek's line for the clubs whose matches have started (the first kick-off slot at full time, the second at the
// hour mark), and the match scores are the goals in those lines. A fixture for reading layouts, not a result.
//   const S = require('./fixtures/matchday-states.js'); const { tabs, now } = S.live(tabs)   // tabs: { 'rosters': {cols, rows}, ... } by demo file name
const num = v => +v || 0, fin = v => String(v).toUpperCase() === 'TRUE';
const clone = t => JSON.parse(JSON.stringify(t));
function current(tabs) {
  const mw = tabs.matchweeks.rows.slice().sort((a, b) => num(a.GW) - num(b.GW));
  const cur = mw.find(w => !fin(w.Finished)) || mw[mw.length - 1];
  return { gw: num(cur.GW), dl: new Date(cur['Deadline (UTC)']) };
}
/* the gameweek as it stood before its deadline: nothing started, no points, no stat lines, lineups not locked */
function pre(src) {
  const tabs = clone(src), { gw, dl } = current(tabs);
  tabs.matchweeks.rows.forEach(w => { if (num(w.GW) === gw) w.Finished = 'FALSE'; });
  tabs['club-fixtures'].rows.forEach(x => { if (num(x.GW) === gw) { x.Started = 'FALSE'; x.Finished = 'FALSE'; x['Home goals'] = ''; x['Away goals'] = ''; x.Mins = '0'; } });
  tabs['h2h-fixtures'].rows.forEach(f => { if (num(f.GW) === gw) { f['Home pts'] = '0'; f['Away pts'] = '0'; f.Finished = 'FALSE'; } });
  tabs.rosters.rows.forEach(r => { r['GW pts'] = '0'; r['GW mins'] = '0'; r['GW XI'] = ''; });
  tabs['gw-stats'].rows = tabs['gw-stats'].rows.filter(r => num(r.GW) !== gw);
  if (tabs['fixture-bps']) tabs['fixture-bps'].rows = tabs['fixture-bps'].rows.filter(r => num(r.GW) !== gw);
  return { tabs, gw, now: new Date(dl.getTime() - 19 * 3600e3) };
}
/* live: the first kick-off slot finished, the second in its 60th minute, the rest to come */
function live(src) {
  const P = pre(src), tabs = P.tabs, gw = P.gw;
  const cf = tabs['club-fixtures'].rows.filter(x => num(x.GW) === gw).sort((a, b) => String(a['Kickoff (UTC)']).localeCompare(String(b['Kickoff (UTC)'])));
  const slots = [...new Set(cf.map(x => x['Kickoff (UTC)']))];
  const state = {};   /* club -> 'ft' | 'live' */
  cf.forEach(x => { const s = x['Kickoff (UTC)'] === slots[0] ? 'ft' : x['Kickoff (UTC)'] === slots[1] ? 'live' : ''; if (s) { state[x.Home] = s; state[x.Away] = s; } });
  /* each player's latest finished line */
  const last = {};
  tabs['gw-stats'].rows.forEach(r => { if (num(r.GW) < gw && (!last[r.Code] || num(r.GW) > num(last[r.Code].GW))) last[r.Code] = r; });
  const goals = {}, lines = {};
  Object.keys(last).forEach(code => {
    const r = last[code], s = state[r.Club]; if (!s) return;
    const row = Object.assign({}, r, { GW: String(gw), Final: s === 'ft' ? 'TRUE' : 'FALSE' });
    if (s === 'live') { row.Mins = String(Math.min(num(r.Mins), 60)); row.Bonus = '0'; }
    goals[r.Club] = (goals[r.Club] || 0) + num(row.G);
    lines[code] = row; tabs['gw-stats'].rows.push(row);
  });
  cf.forEach(x => {
    const s = state[x.Home]; if (!s) return;
    x.Started = 'TRUE'; x.Finished = s === 'ft' ? 'TRUE' : 'FALSE'; x.Mins = s === 'ft' ? '90' : '60';
    x['Home goals'] = String(goals[x.Home] || 0); x['Away goals'] = String(goals[x.Away] || 0);
  });
  /* the lineups FPL published at the deadline, and the points so far */
  const slot = {};
  tabs.rosters.rows.forEach(r => {
    const xi = r['Best XI'] === 'XI'; slot[r.Team] = (slot[r.Team] || 0) + 1;
    r['GW XI'] = xi ? 'XI' : 'BEN'; r.Slot = String(slot[r.Team]);
    const l = lines[r.Code]; if (l) { r['GW pts'] = l.Pts; r['GW mins'] = l.Mins; }
  });
  const at = slots[1] || slots[0];
  return { tabs, gw, now: new Date(new Date(at).getTime() + 62 * 60e3) };
}
/* the demo's tabs from a folder of <name>.json files */
function read(dir) {
  const fs = require('fs'), path = require('path'), tabs = {};
  fs.readdirSync(dir).filter(f => /\.json$/.test(f) && f !== 'index.json').forEach(f => { tabs[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); });
  return tabs;
}
/* locked: the deadline has passed, the lineups are in, nothing has kicked off */
function locked(src) {
  const P = pre(src), slot = {};
  P.tabs.rosters.rows.forEach(r => { slot[r.Team] = (slot[r.Team] || 0) + 1; r['GW XI'] = r['Best XI'] === 'XI' ? 'XI' : 'BEN'; r.Slot = String(slot[r.Team]); });
  return { tabs: P.tabs, gw: P.gw, now: new Date(current(P.tabs).dl.getTime() + 20 * 60e3) };
}
/* full time, provisional: the live state with every match of the gameweek over (the clubs yet to play get the same
   replay of their players' last finished lines), FPL not yet done with the gameweek */
function prov(src) {
  const P = pre(src), tabs = P.tabs, gw = P.gw;
  const cf = tabs['club-fixtures'].rows.filter(x => num(x.GW) === gw), last = {}, goals = {}, lines = {}, slot = {};
  tabs['gw-stats'].rows.forEach(r => { if (num(r.GW) < gw && (!last[r.Code] || num(r.GW) > num(last[r.Code].GW))) last[r.Code] = r; });
  const clubs = new Set(cf.flatMap(x => [x.Home, x.Away]));
  Object.keys(last).forEach(code => { const r = last[code]; if (!clubs.has(r.Club)) return; const row = Object.assign({}, r, { GW: String(gw), Final: 'TRUE' }); goals[r.Club] = (goals[r.Club] || 0) + num(row.G); lines[code] = row; tabs['gw-stats'].rows.push(row); });
  cf.forEach(x => { x.Started = 'TRUE'; x.Finished = 'TRUE'; x.Mins = '90'; x['Home goals'] = String(goals[x.Home] || 0); x['Away goals'] = String(goals[x.Away] || 0); });
  tabs.rosters.rows.forEach(r => { slot[r.Team] = (slot[r.Team] || 0) + 1; r['GW XI'] = r['Best XI'] === 'XI' ? 'XI' : 'BEN'; r.Slot = String(slot[r.Team]); const l = lines[r.Code]; if (l) { r['GW pts'] = l.Pts; r['GW mins'] = l.Mins; } });
  const lastKo = cf.map(x => x['Kickoff (UTC)']).sort().pop();
  return { tabs, gw, now: new Date(new Date(lastKo).getTime() + 3 * 3600e3) };
}
/* final: the provisional state once FPL has closed the matchups (the H2H rows carry the scores and are finished). FPL's
   league details carry the matches and the standings together, so the Standings tab takes the week's results in the same
   refresh (wave 11: without it the final state showed a record one game short of the provisional one, 7-0-7 v 7-0-8).
   scores (optional, 11 Dec 2026): { team: points } as the provisional state scored them (the engine's own, after FPL's
   automatic subs), which is what FPL settles when nothing changes after full time. Without them each side is its XI's
   points as the rosters list it, no subs: a week where a starter did not play then scores lower here than it did at
   provisional, and the two records part (a squad changed by the week's waivers did exactly that). */
function final(src, scores) {
  const P = prov(src), tabs = P.tabs, score = {};
  if (scores) Object.assign(score, scores);
  else tabs.rosters.rows.forEach(r => { if (r['GW XI'] === 'XI') score[r.Team] = (score[r.Team] || 0) + num(r['GW pts']); });
  const st = {}; (tabs.standings ? tabs.standings.rows : []).forEach(r => { st[r.Team] = r; });
  const add = (r, k, v) => { if (r) r[k] = String(num(r[k]) + v); };
  tabs['h2h-fixtures'].rows.forEach(f => {
    if (num(f.GW) !== P.gw) return;
    const h = score[f.Home] || 0, a = score[f.Away] || 0, H = st[f.Home], A = st[f.Away];
    f['Home pts'] = String(h); f['Away pts'] = String(a); f.Finished = 'TRUE';
    add(H, 'Pts For', h); add(H, 'Pts Against', a); add(A, 'Pts For', a); add(A, 'Pts Against', h);
    if (h > a) { add(H, 'W', 1); add(H, 'League Pts', 3); add(A, 'L', 1); } else if (a > h) { add(A, 'W', 1); add(A, 'League Pts', 3); add(H, 'L', 1); } else { add(H, 'D', 1); add(A, 'D', 1); add(H, 'League Pts', 1); add(A, 'League Pts', 1); }
  });
  return { tabs, gw: P.gw, now: new Date(P.now.getTime() + 6 * 3600e3) };
}
module.exports = { pre, live, locked, prov, final, read, current };
