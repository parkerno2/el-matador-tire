// The matchup win chance as linked matches (Parker, 4 Dec 2026: "if one manager has a Manchester United defender and the
// other has Newcastle's Harvey Barnes, a Barnes goal also costs the United defender his clean sheet; two defenders on
// opposite sides of one match can both keep a clean sheet only at 0-0"). The engine's hpWin (core.gen.js, from
// src-prod/v12.js) simulates every Premier League match an XI player of either manager is in (hpLnkPlan, hpLnkRun), so
// both managers' points come from the same scores; the shown projections (hpTeam) are the simulation's means. Runs the
// whole engine in a vm (the LEAGUE header as ci-build.sh writes it) on crafted worlds: two managers, a few clubs with
// nine played gameweeks of history, and the matches of gameweek 10 in whatever state a scenario needs. Plain Node.
//   node tests/app-win-linked.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const CORE = fs.readFileSync(MW + 'core.gen.js', 'utf8'), V12 = fs.readFileSync(MW + 'src-prod/v12.js', 'utf8'), FACTS = fs.readFileSync(MW + 'src/feed/facts.js', 'utf8');
function lift(src, name) {
  const i = src.search(new RegExp('^function ' + name + '\\(', 'm')); if (i < 0) throw new Error('no ' + name);
  let depth = 0, j = src.indexOf('{', i);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(i, j + 1) + '\n';
}
const pct = x => (100 * x).toFixed(1) + '%';

console.log('--- C the code');
check('C1 core.gen.js carries the same linked model as src-prod/v12.js (hpWin, hpLnkPlan, hpLnkRun, hpLnkMemo, hpLnkSeed, hpRng, hpLive)',
  ['hpWin', 'hpLnkPlan', 'hpLnkRun', 'hpLnkMemo', 'hpLnkSeed', 'hpRng', 'hpLive'].every(n => lift(CORE, n) === lift(V12, n)) && /^const HPL=\{[^\n]*\};$/m.test(CORE) && CORE.match(/^const HPL=.*$/m)[0] === V12.match(/^const HPL=.*$/m)[0]);
check('C2 hpWin no longer adds independent spreads (no hpTeamSd, no hpNorm in it)', !/hpTeamSd|hpNorm/.test(lift(CORE, 'hpWin')));
check('C3 the Feed\'s live swing reads the chance before kick-off from the same model (preKick: hpWin with pre)', /export function preKick\(f\) \{[^}]*?const w = hpWin\(f, \{ pre: 1 \}\);/.test(FACTS) && !/hpSd|hpNorm/.test(FACTS.slice(FACTS.indexOf('export function preKick'), FACTS.indexOf('export function preKick') + 400)));
check('C4 hpLive gives no second appearance point or clean sheet to a player who can no longer reach 60 minutes', (lift(CORE, 'hpLive').match(/mins\+90-m>=60\?\.25:0/g) || []).length === 2);

/* ---------- the engine in a vm ---------- */
const L = require(MW + 'tools/league.js');
const ctx = { console, Date, Math, JSON, Set, Map, Object, Array, String, Number, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN,
  Float64Array, Int32Array, Uint8Array, window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' } }, localStorage: { getItem: () => null, setItem() { } }, navigator: {}, location: { search: '' } };
vm.createContext(ctx);
ctx.__STUB = {};
vm.runInContext(L.header(L.load()) + CORE + '\n/* the test\'s stub: fixed minutes for chosen players */ const __hpP=hpPlayer;hpPlayer=function(p,gw,opt){const o=__hpP(p,gw,opt),s=__STUB[String(p.Code)];return s&&o.r?Object.assign({},o,s):o;};'
  + '\nthis.E={get D(){return D},hpWin,hpTeam,teamProj,hpReset,mpxWinPct,mscore,hpP0,hpPlayer:(p,g)=>hpPlayer(p,g),projOf:p=>projOf(p),hpLive:p=>hpLive(p),TEAMS,HPL,HPP,hpHist:(c,cl,u)=>hpHist(c,cl,u)};', ctx, { filename: 'core.js' });
const E = ctx.E, D = E.D;
const [TA, TB] = Object.keys(E.TEAMS);
const GW = 10;
let seq = 7000;
/* a world: club fixtures this gameweek ([home, away, state] with state {started, finished, mins, hg, ag}), two squads of
   [name, pos, club, opt] (opt: xg, xa per 90, gw: { mins, starts, pts, dc } this gameweek), the rest of each XI and the
   bench from a club with no match (they score nothing and nobody comes on). Every club has played nine gameweeks. */
function world(spec) {
  const ro = [], cf = [], by = {}, clubs = new Set();
  const row = (team, s, slot) => { const [name, pos, club, o = {}] = s; const g = o.gw || {};
    clubs.add(club); return { Team: team, Player: name, Pos: pos, Club: club, Code: String(++seq), 'GW XI': slot <= 11 ? 'XI' : 'BEN', Slot: String(slot), 'Best XI': slot <= 11 ? 'XI' : '', Status: 'a', News: '', 'GW pts': String(g.pts || 0), 'GW mins': String(g.mins || 0), 'Proj pts': '100', _o: o }; };
  [[TA, spec.A], [TB, spec.B]].forEach(([t, list]) => {
    list.forEach((s, i) => ro.push(row(t, s, i + 1)));
    for (let i = list.length; i < 15; i++) ro.push(row(t, ['Spare ' + t.slice(0, 3) + i, i === 11 ? 'GKP' : 'MID', 'BYE'], i + 1));
  });
  clubs.delete('BYE');
  (spec.fx || []).forEach(([h, a]) => { clubs.add(h); clubs.add(a); });
  /* history: nine played gameweeks, every club against its own sparring partner; the club's xG is 1.3 a game */
  for (let g = 1; g < GW; g++) {
    const m = by[g] = {};
    clubs.forEach(c => {
      cf.push({ GW: String(g), Home: c, Away: 'Z' + c, 'Kickoff (UTC)': '2026-10-0' + (g % 9 + 1) + 'T14:00:00Z', Started: 'TRUE', Finished: 'TRUE', Mins: '90', 'Home goals': '1', 'Away goals': '1' });
      const mine = ro.filter(r => r.Club === c && r['GW XI'] === 'XI');
      const own = mine.reduce((s, r) => s + (r._o.xg || 0), 0);
      m['ph' + c] = { Code: 'ph' + c, GW: g, Pos: 'MID', Club: c, Mins: 0, xG: Math.max(0, 1.3 - own), xA: 0 };
      m['phZ' + c] = { Code: 'phZ' + c, GW: g, Pos: 'MID', Club: 'Z' + c, Mins: 0, xG: 1.3, xA: 0 };
      mine.forEach(r => { const o = r._o;
        m[r.Code] = { Code: r.Code, GW: g, Player: r.Player, Pos: r.Pos, Club: c, Mins: 90, Pts: 4, G: 0, A: 0, CS: 0, GC: 1, OG: 0, PS: 0, PM: 0, YC: 0, RC: 0,
          Saves: r.Pos === 'GKP' ? 3 : 0, Bonus: o.bon || 0, BPS: 20, DefCon: o.dcon || 0, xG: o.xg || 0, xA: o.xa || 0, xGC: 1.3, Starts: 1, Final: true }; });
    });
  }
  /* this gameweek */
  const cur = by[GW] = {};
  (spec.fx || []).forEach(([h, a, st = {}], i) => cf.push({ GW: String(GW), Home: h, Away: a, 'Kickoff (UTC)': '2026-12-05T1' + (i % 6) + ':00:00Z',
    Started: st.started || st.finished ? 'TRUE' : 'FALSE', Finished: st.finished ? 'TRUE' : 'FALSE', Mins: String(st.finished ? 90 : st.mins || 0),
    'Home goals': st.started || st.finished ? String(st.hg || 0) : '', 'Away goals': st.started || st.finished ? String(st.ag || 0) : '' }));
  ro.forEach(r => { const g = r._o.gw; if (g) cur[r.Code] = { Code: r.Code, GW, Player: r.Player, Pos: r.Pos, Club: r.Club, Mins: g.mins || 0, Pts: g.pts || 0, Starts: g.starts || 0, DefCon: g.dc || 0, Saves: 0, Bonus: 0, Final: false }; });
  const f = { GW: String(GW), Home: TA, Away: TB, 'Home pts': '0', 'Away pts': '0', Finished: spec.h2hDone ? 'TRUE' : 'FALSE' };
  if (spec.h2hDone) { f['Home pts'] = String(spec.h2hDone[0]); f['Away pts'] = String(spec.h2hDone[1]); }
  Object.assign(D, { ro, cf, gw: GW, gwsByGw: by, gwsCur: cur, fx: [f], mw: [{ GW: String(GW), 'Deadline (UTC)': '2026-12-05T11:00:00Z', Finished: 'FALSE' }], plr: [], predCur: {}, predByGw: {},
    pbonus: {}, gl: [], dlPassed: !!spec.dlPassed, provOver: false, st: [], str: {}, clubs: {}, gwsDone: GW - 1 });
  ctx.__STUB = spec.stub ? spec.stub(ro) : {};
  E.hpReset();
  const code = name => ro.find(r => r.Player === name).Code;
  return { f, ro, code };
}
const NAILED = { pS: 1, avail: 1, q60: 1, eSt: 90, pSub: 0 };   /* starts, plays the whole match */
/* the trace of one leg: what each draw gave him */
const legOf = (w, code, j) => w.plan.L.findIndex(l => l.code === code && (j === undefined || l.j === j));
const csRate = (w, i) => { const R = w.run, nL = w.plan.L.length; let n = 0; for (let s = 0; s < R.n; s++) n += R.tr.cs[s * nL + i]; return n / R.n; };

console.log('--- 1 two defenders on opposite sides of one match');
{
  const W = world({ fx: [['MUN', 'NEW']], A: [['Utd Back', 'DEF', 'MUN']], B: [['Toon Back', 'DEF', 'NEW']], stub: ro => ({ [ro.find(r => r.Player === 'Utd Back').Code]: NAILED, [ro.find(r => r.Player === 'Toon Back').Code]: NAILED }) });
  const w = E.hpWin(W.f, { trace: 1, n: 20000 }), R = w.run, nL = w.plan.L.length, a = legOf(w, W.code('Utd Back')), b = legOf(w, W.code('Toon Back'));
  let both = 0, nil = 0, mismatch = 0;
  for (let s = 0; s < R.n; s++) {
    const cs = R.tr.cs[s * nL + a] && R.tr.cs[s * nL + b], z = R.tr.score[s * 2] === 0 && R.tr.score[s * 2 + 1] === 0;
    both += cs ? 1 : 0; nil += z ? 1 : 0; if (!!cs !== z) mismatch++;
  }
  check('1a one match in the plan, both defenders in it, on opposite sides', w.plan.F.length === 1 && w.plan.L[a].j === w.plan.L[b].j && w.plan.L[a].c !== w.plan.L[b].c);
  check('1b in every draw both keep a clean sheet exactly when the match ends 0-0: P(both) = P(0-0)', mismatch === 0 && both === nil, 'P(both) ' + pct(both / R.n) + ', P(0-0) ' + pct(nil / R.n));
  const I = E.hpWin(W.f, { trace: 1, n: 20000, indep: 1 }), RI = I.run, ia = legOf(I, W.code('Utd Back')), ib = legOf(I, W.code('Toon Back'));
  let bothI = 0, nilI = 0; for (let s = 0; s < RI.n; s++) { const cs = RI.tr.cs[s * 2 + ia] && RI.tr.cs[s * 2 + ib]; bothI += cs ? 1 : 0; if (cs && !(RI.tr.score[(s * 2 + ia) * 2] === 0 && RI.tr.score[(s * 2 + ib) * 2 + 1] === 0 && RI.tr.score[(s * 2 + ia) * 2 + 1] === 0 && RI.tr.score[(s * 2 + ib) * 2] === 0)) nilI++; }
  check('1c the independent model (each player his own copy of the match) gives both clean sheets in draws that are not one 0-0', I.plan.F.length === 2 && nilI > 0, nilI + ' such draws of ' + RI.n);
  const pa = csRate(w, a), pb = csRate(w, b), lamNew = w.plan.F[0].lam[1], lamMun = w.plan.F[0].lam[0];
  check('1d each clean sheet alone is the projection\'s chance that the other side scores none (hpP0, within 3 standard errors)', Math.abs(pa - E.hpP0(lamNew)) < 3 * Math.sqrt(pa * (1 - pa) / R.n) && Math.abs(pb - E.hpP0(lamMun)) < 3 * Math.sqrt(pb * (1 - pb) / R.n), pct(pa) + ' v ' + pct(E.hpP0(lamNew)) + ', ' + pct(pb) + ' v ' + pct(E.hpP0(lamMun)));
}

console.log('--- 2 a striker against the defender facing him');
{
  /* live, 70 minutes, 0-0: the home manager trails by 7 with his United striker left; the away manager has Newcastle's
     defender on the pitch with the clean sheet in his total. Done players carry the rest of each score. */
  const done = (n, club, pts) => Array.from({ length: n }, (_, i) => ['Done ' + club + i, 'MID', club, { gw: { mins: 90, starts: 1, pts: i ? 4 : pts - 4 * (n - 1) } }]);
  const W = world({ dlPassed: true, fx: [['MUN', 'NEW', { started: 1, mins: 70 }], ['DON', 'DNE', { finished: 1 }], ['DN2', 'DN3', { finished: 1 }]],
    A: [['Utd Striker', 'FWD', 'MUN', { xg: .55, xa: .1, gw: { mins: 70, starts: 1, pts: 2 } }]].concat(done(10, 'DON', 38)),
    B: [['Toon Back', 'DEF', 'NEW', { xg: .05, xa: .05, gw: { mins: 70, starts: 1, pts: 6 } }]].concat(done(10, 'DN2', 41)) });
  const s = E.mscore(W.f);
  check('2a the scene: 40-47, the striker and the defender the only men still playing', s.hs === 40 && s.as2 === 47 && E.hpLive(W.ro.find(r => r.Player === 'Utd Striker')).state === 'live' && E.hpLive(W.ro.find(r => r.Player === 'Toon Back')).state === 'live');
  const lk = E.hpWin(W.f, { n: 40000 }), ind = E.hpWin(W.f, { n: 40000, indep: 1 });
  check('2b linked, his goal is her lost clean sheet: the trailing manager\'s chance is higher than with the two independent', lk.h > ind.h * 1.5 && lk.h > ind.h + .03, 'linked ' + pct(lk.h) + ', independent ' + pct(ind.h));
  const T = E.hpWin(W.f, { trace: 1, n: 20000 }), R = T.run, nL = T.plan.L.length, st = legOf(T, W.code('Utd Striker')), df = legOf(T, W.code('Toon Back'));
  let scored = 0, kept = 0; for (let x = 0; x < R.n; x++) if (R.tr.pts[x * nL + st] >= 4) { scored++; if (R.tr.cs[x * nL + df]) kept++; }
  check('2c in no draw does the striker score while the defender facing him keeps the clean sheet', scored > 0 && kept === 0, scored + ' draws with a goal');
  /* before kick-off: the two managers' totals move against each other */
  const P = world({ fx: [['MUN', 'NEW']], A: [['Utd Striker', 'FWD', 'MUN', { xg: .55, xa: .1 }]], B: [['Toon Back', 'DEF', 'NEW', { xg: .05, xa: .05 }]] });
  const pl = E.hpWin(P.f, { trace: 1, n: 20000 }), pi = E.hpWin(P.f, { trace: 1, n: 20000, indep: 1 });
  const corr = w => { const [a, b] = w.run.T, n = w.run.n; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; let c = 0, va = 0, vb = 0; for (let i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } return c / Math.sqrt(va * vb); };
  check('2d before kick-off the two totals are negatively correlated, and the margin is wider than if they were independent', corr(pl) < -.08 && Math.abs(corr(pi)) < .03 && pl.sd > pi.sd, 'corr ' + corr(pl).toFixed(3) + ' v ' + corr(pi).toFixed(3) + ', sd ' + pl.sd.toFixed(2) + ' v ' + pi.sd.toFixed(2));
}

console.log('--- 3 one manager stacks a club');
{
  const W = world({ fx: [['MUN', 'NEW'], ['LIV', 'EVE'], ['ARS', 'WOL']],
    A: [['Utd Keeper', 'GKP', 'MUN'], ['Utd Back 1', 'DEF', 'MUN'], ['Utd Back 2', 'DEF', 'MUN'], ['Utd Mid', 'MID', 'MUN', { xg: .3, xa: .25 }], ['Utd Striker', 'FWD', 'MUN', { xg: .5, xa: .1 }]], B: [] });
  const lk = E.hpWin(W.f, { n: 30000 }), ind = E.hpWin(W.f, { n: 30000, indep: 1 });
  check('3a a keeper, two defenders, a midfielder and a striker of one club: the spread is wider than the same five apart', lk.sdH > ind.sdH * 1.08, 'sd ' + lk.sdH.toFixed(2) + ' v ' + ind.sdH.toFixed(2));
  const T = E.hpWin(W.f, { trace: 1, n: 20000 }), R = T.run, nL = T.plan.L.length, ks = ['Utd Keeper', 'Utd Back 1', 'Utd Back 2'].map(n => legOf(T, W.code(n)));
  let all = 0; for (let s = 0; s < R.n; s++) if (ks.every(i => R.tr.cs[s * nL + i])) all++;
  const prod = ks.reduce((p, i) => p * csRate(T, i), 1);
  check('3b the keeper and the defenders keep their clean sheets together far more often than three independent ones would', all / R.n > 2 * prod, 'all three ' + pct(all / R.n) + ', the product of the three ' + pct(prod));
  check('3c the projection is the shown one: muH is hpTeam, before the deadline', Math.abs(lk.muH - E.hpTeam(TA, GW)) < 1e-9 && Math.abs(lk.muA - E.hpTeam(TB, GW)) < 1e-9);
}

console.log('--- 4 live: 1-0 in the 80th minute');
{
  const W = world({ dlPassed: true, fx: [['MUN', 'NEW', { started: 1, mins: 80, hg: 1, ag: 0 }]],
    A: [['Toon Back', 'DEF', 'NEW', { gw: { mins: 80, starts: 1, pts: 2 } }]], B: [['Utd Back', 'DEF', 'MUN', { gw: { mins: 80, starts: 1, pts: 6 } }]] });
  const w = E.hpWin(W.f, { trace: 1, n: 30000 }), R = w.run, nL = w.plan.L.length, X = w.plan.F[0];
  const tl = legOf(w, W.code('Toon Back')), ld = legOf(w, W.code('Utd Back'));
  check('4a the match in the plan from the 80th minute at 1-0', X.t0 === 80 && X.g0[0] === 1 && X.g0[1] === 0);
  let back = 0, kept = 0, more = 0, sMore = 0, sNone = 0;
  for (let s = 0; s < R.n; s++) {
    if (R.tr.cs[s * nL + tl]) back++;
    if (R.tr.cs[s * nL + ld]) kept++;
    if (R.tr.score[s * 2] > 1) { more++; sMore += R.tr.pts[s * nL + tl]; } else sNone += R.tr.pts[s * nL + tl];
  }
  check('4b Newcastle conceded: their defender\'s clean sheet is lost in every draw, never back', back === 0);
  const pM = 1 - E.hpP0(X.lam[0]), gap = sMore / more - sNone / (R.n - more);
  check('4c his remaining risk is right: United score again as often as the model says for the minutes left, and a second goal conceded costs him a point', Math.abs(more / R.n - pM) < 3 * Math.sqrt(pM * (1 - pM) / R.n) && Math.abs(gap + 1) < .15, pct(more / R.n) + ' v ' + pct(pM) + ', his points ' + gap.toFixed(2) + ' when they do');
  const Ll = w.plan.L[ld], pKeep = E.hpP0(X.lam[1] * (Ll.e - Ll.a) / 10);
  check('4d United\'s defender keeps the clean sheet he has unless Newcastle score while he is on, at the model\'s rate', Math.abs(kept / R.n - pKeep) < 3 * Math.sqrt(pKeep * (1 - pKeep) / R.n), pct(kept / R.n) + ' v ' + pct(pKeep));
  check('4e the projection and the chance agree: muH and muA are hpLive\'s totals (projOf), the shown ones', Math.abs(w.muH - E.teamProj(TA)) < 1e-9 && Math.abs(w.muA - E.teamProj(TB)) < 1e-9);
  /* a sub on at 70 at the 80th minute cannot reach 60 minutes: no second appearance point, no clean sheet (hpLive too) */
  const S = world({ dlPassed: true, fx: [['MUN', 'NEW', { started: 1, mins: 80 }]], A: [['Late Sub', 'DEF', 'MUN', { gw: { mins: 10, starts: 0, pts: 1 } }]], B: [] });
  const ls = S.ro.find(r => r.Player === 'Late Sub'), h = E.hpLive(ls), sw = E.hpWin(S.f, { trace: 1, n: 5000 }), si = legOf(sw, ls.Code);
  let cs = 0; for (let s = 0; s < sw.run.n; s++) cs += sw.run.tr.cs[s * sw.plan.L.length + si];
  check('4f a defender on at 70 has no clean sheet to win at the 80th minute, in hpLive and in the draws', cs === 0 && h.rem < .5, 'hpLive remaining ' + h.rem.toFixed(2));
}

console.log('--- 5 a decided matchup');
{
  const W = world({ dlPassed: true, h2hDone: [51, 49], fx: [['MUN', 'NEW', { finished: 1 }]], A: [['Utd Back', 'DEF', 'MUN', { gw: { mins: 90, starts: 1, pts: 6 } }]], B: [] });
  const w = E.hpWin(W.f);
  check('5a a finished matchup is decided: 1-0-0 with its score', w.done === 1 && w.h === 1 && w.d === 0 && w.a === 0 && w.muH === 51 && w.muA === 49 && w.sd === 0);
  const P = world({ dlPassed: true, fx: [['MUN', 'NEW', { finished: 1 }], ['DON', 'DNE', { finished: 1 }]],
    A: [['Utd Back', 'DEF', 'MUN', { gw: { mins: 90, starts: 1, pts: 6 } }], ['Done', 'MID', 'DON', { gw: { mins: 90, starts: 1, pts: 7 } }]], B: [['Toon Back', 'DEF', 'NEW', { gw: { mins: 90, starts: 1, pts: 1 } }]] });
  const p = E.hpWin(P.f), pc = E.mpxWinPct(p);
  check('5b every match over, FPL yet to confirm: exactly decided by the banked points (13-1), no spread', p.h === 1 && p.d === 0 && p.a === 0 && p.sd === 0 && p.muH === 13 && p.muA === 1 && pc.h === 100, JSON.stringify([p.h, p.d, p.a, p.sd]));
  const Q = world({ dlPassed: true, fx: [['MUN', 'NEW', { finished: 1 }]], A: [['Utd Back', 'DEF', 'MUN', { gw: { mins: 90, starts: 1, pts: 2 } }]], B: [['Toon Back', 'DEF', 'NEW', { gw: { mins: 90, starts: 1, pts: 2 } }]] });
  const q = E.hpWin(Q.f);
  check('5c level when every match is over: a certain draw', q.d === 1 && q.h === 0 && q.a === 0);
}

console.log('--- 6 a double gameweek');
{
  const W = world({ fx: [['MUN', 'NEW'], ['LIV', 'MUN']], A: [['Utd Back', 'DEF', 'MUN']], B: [['Toon Striker', 'FWD', 'NEW', { xg: .5, xa: .1 }], ['Pool Striker', 'FWD', 'LIV', { xg: .5, xa: .1 }]],
    stub: ro => ({ [ro.find(r => r.Player === 'Utd Back').Code]: NAILED }) });
  const w = E.hpWin(W.f, { trace: 1, n: 30000 }), R = w.run, nL = w.plan.L.length, c = W.code('Utd Back');
  const legs = w.plan.L.map((l, i) => l.code === c ? i : -1).filter(i => i >= 0);
  check('6a the United defender has a leg in each of his two matches', legs.length === 2 && w.plan.L[legs[0]].j !== w.plan.L[legs[1]].j && w.plan.F.length === 2);
  const tn = legOf(w, W.code('Toon Striker')), tp = legOf(w, W.code('Pool Striker'));
  let bad1 = 0, bad2 = 0, both = 0;
  for (let s = 0; s < R.n; s++) {
    const j1 = w.plan.L[legs[0]].j, cs1 = R.tr.cs[s * nL + legs[0]], cs2 = R.tr.cs[s * nL + legs[1]];
    const ln = w.plan.L[tn].j === j1 ? legs[0] : legs[1], lp = ln === legs[0] ? legs[1] : legs[0];
    if (R.tr.pts[s * nL + tn] >= 4 && R.tr.cs[s * nL + ln]) bad1++;
    if (R.tr.pts[s * nL + tp] >= 4 && R.tr.cs[s * nL + lp]) bad2++;
    if (cs1 && cs2) both++;
  }
  check('6b a Newcastle striker\'s goal costs him the clean sheet in that match only, and a Liverpool goal in the other', bad1 === 0 && bad2 === 0);
  const p1 = csRate(w, legs[0]), p2 = csRate(w, legs[1]), pb = both / R.n;
  check('6c two matches, two chances: both clean sheets as often as the two apart multiply', Math.abs(pb - p1 * p2) < 3 * Math.sqrt(p1 * p2 * (1 - p1 * p2) / R.n), pct(pb) + ' v ' + pct(p1 * p2));
  const proj = E.hpPlayer(W.ro.find(r => r.Player === 'Utd Back'), GW).pts;
  check('6d the projection counts both matches and is the shown one (muH = hpTeam)', Math.abs(w.muH - E.hpTeam(TA, GW)) < 1e-9 && proj > 0);
}

console.log('--- S the shape, the rounding, the calibration and the seed');
{
  const W = world({ fx: [['MUN', 'NEW'], ['LIV', 'EVE']], A: [['Utd Keeper', 'GKP', 'MUN'], ['Utd Striker', 'FWD', 'MUN', { xg: .5, xa: .1 }], ['Pool Mid', 'MID', 'LIV', { xg: .3, xa: .3 }]],
    B: [['Toon Back', 'DEF', 'NEW'], ['Toon Mid', 'MID', 'NEW', { xg: .25, xa: .2 }], ['Toffee Back', 'DEF', 'EVE']] });
  const w = E.hpWin(W.f), pc = E.mpxWinPct(w);
  check('S1 hpWin keeps its shape: h, d, a summing to 1, muH, muA, sd', ['h', 'd', 'a', 'muH', 'muA', 'sd'].every(k => typeof w[k] === 'number' && isFinite(w[k])) && Math.abs(w.h + w.d + w.a - 1) < 1e-9 && w.sd > 0);
  check('S2 mpxWinPct is still the one rounding, to 100', pc.h + pc.d + pc.a === 100);
  check('S3 the simulation\'s means are the shown projections (each side within 0.1 of hpTeam after the shift; cal says by how much it moved)', Math.abs(w.muH - E.hpTeam(TA, GW)) < 1e-9 && Math.abs(w.muA - E.hpTeam(TB, GW)) < 1e-9 && w.cal.every(x => Math.abs(x) < 1.5), 'cal ' + w.cal.map(x => x.toFixed(2)).join(', '));
  const T = E.hpWin(W.f, { trace: 1 }); let m0 = 0; for (let s = 0; s < T.run.n; s++) m0 += T.run.T[0][s] + T.cal[0]; m0 /= T.run.n;
  check('S4 the mean the chance is computed from is the shown projection', Math.abs(m0 - E.hpTeam(TA, GW)) < .1, m0.toFixed(3) + ' v ' + E.hpTeam(TA, GW).toFixed(3));
  const again = E.hpWin(W.f); E.hpReset(); const fresh = E.hpWin(W.f);
  check('S5 seeded: the same data gives the same chance, memoised or not', again.h === w.h && fresh.h === w.h && fresh.d === w.d);
  const pre = E.hpWin(W.f, { pre: 1 });
  check('S6 pre (the chance before kick-off) reads the pre-match projections', Math.abs(pre.muH - D.ro.filter(r => r.Team === TA && r['GW XI'] === 'XI').reduce((s, p) => s + E.hpPlayer(p, GW).pts, 0)) < 1e-9);
  const later = Object.assign({}, W.f, { GW: String(GW + 1) }); D.fx.push(later); D.cf.push(...D.cf.filter(x => +x.GW === GW).map(x => Object.assign({}, x, { GW: String(GW + 1) }))); E.hpReset();
  const lw = E.hpWin(later);
  check('S7 a later gameweek: the XI\'s projection for it, simulated the same way', Math.abs(lw.muH - E.hpTeam(TA, GW + 1)) < 1e-9 && lw.n === E.HPL.nFut && Math.abs(lw.h + lw.d + lw.a - 1) < 1e-9);
}

console.log('--- H the 6 Dec 2026 accuracy fixes (GW2-13 backtest, scratchpad proj-acc): no XI factor once lineups lock, a missing row is a week without minutes, a humbler chance before kick-off');
{
  const spec = () => ({ fx: [['MUN', 'NEW'], ['LIV', 'EVE']], A: [['Utd Striker', 'FWD', 'MUN', { xg: .6, xa: .2 }], ['Pool Mid', 'MID', 'LIV', { xg: .4, xa: .3 }], ['Utd Mid', 'MID', 'MUN', { xg: .3, xa: .3 }]],
    B: [['Toon Back', 'DEF', 'NEW'], ['Toffee Back', 'DEF', 'EVE']] });
  const W = world(spec()), st = W.ro.find(r => r.Player === 'Utd Striker');
  check('H1 lineups locked: a starter carries no XI factor (HPP.xiLock 1), so the bubbles and the team line are the raw model', E.HPP.xiLock === 1 && E.hpPlayer(st, GW).xf === 1 && E.hpPlayer(st, GW).sel === true);
  W.ro.forEach(r => { r['GW XI'] = ''; r.Slot = ''; }); D.gl = W.ro.filter(r => +r.Slot === 0 && r._o && r.Club !== 'BYE').map(r => ({ GW: String(GW - 1), Team: r.Team, Code: r.Code, Started: 'XI' })); E.hpReset();
  check('H2 before the deadline, a guessed XI (last week\'s) still carries the 1.09 factor', E.hpPlayer(st, GW).xf === E.HPP.xiFactor && E.HPP.xiFactor > 1);
  const W2 = world(spec()), w = E.hpWin(W2.f, { trace: 1 });
  E.HPP.preWide = 1; E.hpReset(); const w1 = E.hpWin(W2.f, { trace: 1 }); E.HPP.preWide = 1.4; E.hpReset();
  const edge = x => Math.abs(x.h - x.a);
  check('H3 nobody has played: the margin\'s spread is 1.4 times the model\'s, the chance nearer even, the means still the shown projections', Math.abs(w.plan.wide - 1.4) < 1e-9 && edge(w) < edge(w1) && Math.abs(w.sd - 1.4 * w1.sd) < 1e-6 && w.muH === w1.muH && w.muA === w1.muA, pct(w1.h) + ' to ' + pct(w.h) + ', sd ' + w1.sd.toFixed(2) + ' to ' + w.sd.toFixed(2));
  const W3 = world(Object.assign(spec(), { dlPassed: true, fx: [['MUN', 'NEW', { started: 1, mins: 30 }], ['LIV', 'EVE']] })), w3 = E.hpWin(W3.f, { trace: 1 });
  const nX = 22, nC = W3.ro.filter(r => r['GW XI'] === 'XI' && !['MUN', 'NEW'].includes(r.Club)).length;
  check('H4 as the XIs\' matches start the widening eases with the share still to play, squared (here ' + nC + ' of ' + nX + ' to come)', Math.abs(w3.plan.wide - (1 + .4 * Math.pow(nC / nX, 2))) < 1e-9 && w3.plan.wide > 1 && w3.plan.wide < 1.4);
  const W4 = world(Object.assign(spec(), { dlPassed: true, fx: [['MUN', 'NEW', { started: 1, mins: 30 }], ['LIV', 'EVE', { started: 1, mins: 30 }]], A: spec().A, B: spec().B }));
  W4.ro.filter(r => r.Club === 'BYE').forEach(r => { r.Club = 'MUN'; }); E.hpReset();
  check('H5 every XI player\'s match under way: no widening, the in-play chance is the model\'s (it was calibrated)', E.hpWin(W4.f, { trace: 1 }).plan.wide === 1);
  const W5 = world(spec()), um = W5.ro.find(r => r.Player === 'Utd Mid');
  for (let g = 1; g < GW; g++) delete D.gwsByGw[g][um.Code];
  E.hpReset(); const none = E.hpHist(um.Code, 'MUN', GW);
  D.predByGw = {}; for (let g = 2; g < GW; g++) D.predByGw[g] = { [um.Code]: 2 }; E.HPP.dnpMin = 1; E.hpReset();
  const filled = E.hpHist(um.Code, 'MUN', GW);
  check('H6 no row for a registered player in a week his club played: counted as a week without minutes (the sheet keeps 0-minute rows only for owned players)', none.wSum === 0 && filled.wSum > 0 && filled.ws === 0 && filled.wSubN === filled.wSum && filled.M === 0, 'weight ' + filled.wSum.toFixed(3));
  E.HPP.dnpMin = 100; E.hpReset();
  check('H7 a week with fewer rows than HPP.dnpMin (its stats not all in) is skipped, not read as nobody playing', E.hpHist(um.Code, 'MUN', GW).wSum === 0);
  D.predByGw = {}; E.hpReset();
}

console.log('--- P speed on the demo league (the four matchups of its gameweek)');
{
  const demo = fs.readFileSync(__dirname + '/../site/public/demo/core.js', 'utf8'), header = demo.slice(0, demo.indexOf('/* core.js'));
  const dir = __dirname + '/../site/public/demo/data/', slug = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const tabs = {}; fs.readdirSync(dir).filter(f => /\.json$/.test(f)).forEach(f => { tabs[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(dir + f, 'utf8')); });
  const c2 = Object.assign({}, ctx, { __TABS: tabs, __slug: slug }); delete c2.E; vm.createContext(c2);
  vm.runInContext(header + CORE + '\nreadTab=function(name){const t=__TABS[__slug(name)];return Promise.resolve(t?t.rows:[]);};this.E2={loadData,hpWin,effXiOf,hpPlayer,projOf,get D(){return D}};', c2, { filename: 'core.js' });
  c2.E2.loadData(true).then(() => {
    const D2 = c2.E2.D, fx = D2.fx.filter(f => +f.GW === D2.gw);
    fx.forEach(f => [f.Home, f.Away].forEach(t => c2.E2.effXiOf(t, true).forEach(p => { c2.E2.hpPlayer(p, D2.gw); c2.E2.projOf(p); })));
    const t0 = Date.now(); const ws = fx.map(f => c2.E2.hpWin(f)); const ms = Date.now() - t0;
    check('P1 the demo\'s four matchups simulate in well under a second in a vm (the player model warm)', fx.length === 4 && ws.every(w => w.done || Math.abs(w.h + w.d + w.a - 1) < 1e-9) && ms < 600, ms + ' ms');
    console.log(fails ? fails + ' FAILED' : 'ALL PASS');
    process.exit(fails ? 1 : 0);
  }).catch(e => { check('P1 the demo loads', false, String(e && e.stack || e)); console.log(fails + ' FAILED'); process.exit(1); });
}
