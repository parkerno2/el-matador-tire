/* data/insights.js: the Stats tab's numbers (Parker, 5 Dec 2026: "deeper insights into how your team is performing and
   how other teams are performing, deeper than who's trending up and down"). Pure functions of the engine's data, in
   the style of data/form.js: no DOM, no CSS, no import; everything is read from the engine's globals (D, num, fin,
   TEAMS, luckAgg in core.js), so a screen calls them on every render and a refresh changes the answer. Each result is
   memoised on the identity of the tabs it reads (a reload replaces them), so five calls in one render cost one pass.

   Every number is a count or a sum of rows, over the finished gameweeks only (finishedGws: every H2H fixture of the
   gameweek finished and its GW Log written), so a live gameweek never moves a season figure halfway. The tabs:
   GW Log (D.gl: each team's fifteen each gameweek, Started XI or BEN, GW pts; the XI is the eleven whose points
   counted, auto-subs included, so it adds up to the H2H score), H2H Fixtures (D.fx), GW Stats (D.gwsByGw: per player
   per gameweek, Pts, G, A, xG, xA, Mins and FPL's own points breakdown Explain), Transactions (D.tx), Rosters (D.ro),
   Players (D.plr).

   THE CONTRACT (the Stats pages build on these names and shapes; ranks are 1 for the best, ties share a rank)

   finishedGws() -> [gw, ...]   ascending

   bestXI(squad) -> { pts, xi: [code, ...] }
     squad: [{ code, pos (GKP|DEF|MID|FWD), pts, xi (true when he started) }]. The most points a legal XI could have
     scored: one keeper, 3 to 5 defenders, 2 to 5 midfielders, 1 to 3 forwards, eleven in all (FPL's formations).
     Equal points prefer the man who started, so a swap is only shown when it changed the score. No legal XI (a squad
     short of a keeper, say): the started eleven as they were.

   lineups() -> { gws, teams: { team: T }, order: [team, ...] by eff, best first }
     T = { act, best, left, eff, rank, weeks: [W], cost: [W], worst: W | null }
     W = { gw, act, best, left, opp, op, res, bestRes, benched: [P], started: [P] }   P = { code, name, pos, pts }
       act: the XI's points (GW Log XI, the H2H score); best: bestXI of his fifteen; left = best - act.
       op: the opponent's score; res, bestRes: W, D or L for act and for best against the same op.
       benched: in the best XI but on the bench; started: in the XI but not the best one (both by points, most first).
     act, best, left: sums over the weeks. eff = act / best, a fraction (0 when best is 0).
     cost: the weeks the best XI would have changed the result for the better (L to D or W, D to W).
     worst: the week with the most left (the earliest on a tie), null when nothing was ever left.

   tables() -> { gws, teams: { team: { real, ap, xp, luck } }, order: { real, ap, xp } }
     real: { w, d, l, pts, pf, rank }   the H2H results, 3 for a win and 1 for a draw (the table's own points).
     ap:   { w, d, l, pts, rank }        all-play: each week his score against all seven other scores; pts is the
       engine's own all-play lens (schedLuck): 3 x (beaten + half the tied) / 7 a week, so it reads as table points.
     xp:   { w, d, l, pts, xf, xa, rank }   each matchup decided by the two XIs' xP (luckAgg: the XI's points as the
       chances deserved, bonus out), level when equal to one decimal; xf and xa the xP for and against.
     luck: { sched: real.pts - ap.pts, chances: real.pts - xp.pts, rank, schedRank }   league points the fixture list
       and the finishing gave him (negative: took away); rank and schedRank 1 the luckiest.
     order: the teams in each table's order (points, then points for in real, xP for in xp, the all-play wins in ap);
       each rank is the team's place in that order.
     Also teams[team].weeks: [{ gw, opp, me, op, res, w, d, l, ap }] (wave 11b), every finished week's H2H result and his
       all-play record that week; ap that week's all-play points, unrounded (3 x (w + d / 2) / games), so real minus ap
       summed over the weeks is luck.sched before its rounding.

   sources() -> { gws, cats: [[key, label], ...], teams: { team: { v: { key: pts }, total, rank: { key: n } } },
                  avg: { key: pts }, lead: { key: [team, ...] } }
     Where his XI's points came from, by FPL's own breakdown (GW Stats Explain) of every XI row of the finished weeks:
     app (minutes), goals, assists, cs (clean sheets), defcon (defensive contributions), bonus, saves (and penalty
     saves), gc (goals conceded), cards (yellow and red), other (own goals, missed penalties, anything new). A row
     without a breakdown puts its points in other, so the ten always add up to his points for. rank: 1 is the most.

   moves() -> { gws, list: [M], teams: { team: { n, net, done, best, worst, pending, rank } } }
     M = { team, gw, type, when, ins: [P], outs: [P], window: [gw, ...], inPts, outPts, net, started, pending }
       P = { code, name }. The accepted moves (Transactions, Result Accepted), each made for gameweek gw: a waiver, a
       free agent or a trade (a trade also counts for the other side, the team that had the players he received, with
       ins and outs swapped). A chain inside one gameweek (A in, then A out for B) is one move, B for the first out.
       window: the finished gameweeks from gw on while the player he brought in was still in his fifteen (GW Log).
       inPts, outPts: GW Stats points of the ins and of the outs over the window, wherever they played; net = in - out.
       started: the ins' points that counted for him (his XI, GW Log). pending: the window is empty (made for a
       gameweek not yet finished): no figures.
     A name is matched to the player of that name in his fifteen (the ins in gw, the outs in the gameweek before), so
     two players with one surname never mix; a name that cannot be placed leaves the move out.
     teams: n moves, net and started summed over the moves with a window, done the moves with a window, best and
     worst the moves with the highest and lowest net, pending the moves still waiting.

   finishing() -> { gws, players: [F], teams: { team: { ga, xgi, diff, rank } } }
     F = { code, name, pos, club, owner, status, g, a, xg, xa, ga, xgi, diff, mins }   every player with minutes in the
       finished weeks (GW Stats), owner from Rosters ('' for a free agent), status from Players. ga = g + a,
       xgi = xg + xa, diff = ga - xgi (above 0: scoring above his chances; below 0: due).
     teams: the same over his XI rows (what the eleven who counted scored against their chances); rank 1 the most
       above.

   results() -> { gws, close, teams: { team: R } }   (wave 6: Stats > Results)
     R = { w, d, l, pf, pa, avg, pfRank, paRank, weeks: [W], hi, lo, bigWin, bigLoss, close: { w, d, l, n }, h2h }
     W = { gw, opp, me, op, res, margin }   every finished week's score against the opponent's (margin = me - op).
     hi, lo: the weeks with his highest and lowest score (the earliest on a tie); bigWin, bigLoss: the widest winning
     and losing margins (null when he has never won or lost). close: his record in matchups decided by close or fewer
     points (the engine's CLOSE_MARGIN, 5). h2h: { opp: { w, d, l, pf, pa, n } } this season against each manager.
     pfRank, paRank: 1 for the most points for, the most against. avg: pf a week, to one decimal.
     tables() also carries luck.rank (1 the luckiest by the xP table) and luck.schedRank (by the schedule).

   positions() -> { gws, teams: { team: { v: { GKP, DEF, MID, FWD }, rank: {...}, total } }, avg: {...} }
     His XI's points by position (GW Log XI rows): the four add up to his points for. rank 1 the most; avg the league's.

   players() -> { gws, teams: { team: [P] } }   "Scored for you": P = { code, name, pos, pts, starts, mins, bonus, best }
     Every player who was in his XI in a finished week: the points he scored there (GW Log), the weeks in the XI
     (starts), his minutes in them (GW Log GW mins), the bonus in them (GW Stats Bonus) and his best week { pts, gw }.
     Most points first. A team's pts add up to its points for.

   defence() -> { gws, teams: { team: D }, players: { team: [DP] } }   keepers and defenders in his XI with minutes
     D = { apps, cs, gc, xgc, diff, rank }, DP = { code, name, pos, apps, cs, gc, xgc, diff } from GW Stats CS, GC and
     xGC; diff = xgc - gc (above 0: conceded fewer than the chances against deserved). rank 1 the most above.

   picks() -> { gws, teams: { team: K }, order }   pick quality by FPL's expected points (the Predictions tab, D.predByGw)
     K = { xi, best, left, eff, rank, weeks: [{ gw, xi, best, left, benched: [E], started: [E] }] }  E = { code, name, pos, ep }
     Each finished week that has predictions: the XI he fielded (GW Log, auto-subs included) priced at each player's EP
     for that week, against the best legal XI of his fifteen by EP (bestXI on EP; a player without a prediction is 0).
     Sums to one decimal; eff = xi / best; rank 1 the highest eff.

   noShows() -> { gws, teams: { team: { n, ep, rows: [{ gw, code, name, pos, ep, opp, me, op, res }], rank } } }
     The starters who played no minute and stayed in the XI (GW Log GW mins 0, and no minute in GW Stats): nobody came
     on for him. ep: FPL's expected points for him that week (null without a prediction), what the slot was meant to
     bring. rank 1 the fewest.

   profile(team) -> { lineups: T, tables, sources, moves, finishing, results, picks } for one team (the Overview's tiles).

   contributors() -> { gws, teams: { team: { key: [C] } } }   (wave 8, 6 Dec 2026: each stat sheet's "top contributor")
     C = { code, name, pos, pts }: sources() split by player, the same rows and the same rule (a breakdown that does not
     add up to the points that counted goes to other), so a team's C.pts for a key add up to sources().teams[team].v[key].
     Players with 0 in a key are left out; the biggest share first (by size, so the cards' biggest loss leads).
     Also (wave 11b) n, the count behind the points, from the same breakdown's own counts: goals, assists and clean
     sheets as FPL counts them, bonus and defcon the games that earned them, cards y and r (yellows and reds).

   breakdown(id, team) -> { id, team, v, items: [X], rest, gaps: [G], pending: [M] } | null   (wave 11b, 8 Dec 2026)
     What one manager's figure on one stat of the board is made of (the stat sheet's open row; Parker: "who has scored
     the most goals for CJ, the points breakdown"). v is leaders().stats[id].v[team]; the items, most first:
       pf               players() with points: { code, name, pos, v (points in his XI), n (weeks in his XI) }; gaps: the
                        weeks his GW Log XI does not add up to his score, { gw, score, log, v: score - log }, so the items
                        and the gaps always add up to v
       GKP DEF MID FWD  players() at that position, every one: { code, name, pos, v, n }
       goals ... cards  contributors(): { code, name, pos, v (points), n, y, r }
       ap               tables() weeks, newest first: { gw, me, w, d, l }; their records add up to the season's
       luck             the weeks behind it, newest first: a win with a score that would have lost most of the time (an
                        all-play share under half) or a loss with one that would have won most of the time (over half):
                        { gw, opp, me, op, res, w, d, l, v (real minus all-play points that week, unrounded) }; rest
                        { n, v } the other weeks summed, so items and rest add up to v before its rounding
       close            results() weeks decided by closeMargin() or fewer, newest first: { gw, opp, me, op, res }
       bench            lineups() weeks with points left, newest first: { gw, opp, v (left), benched, started }
       noshow           noShows() rows, newest first: { gw, code, name, pos }; one each
       moves            moves() with a window, by the size of the net (ties newest first): { gw, window, ins, outs,
                        inPts, outPts, v (net) }; pending: the moves still waiting, which count nothing yet

   leaders() -> { gws, stats: { id: S } }   (wave 8: the Stats tab's leader cards and stat sheets, league-first)
     S = { id, v: { team: n }, rank: { team: n }, order: [team, ...], avg, lead: [team, ...], low }
     One number a manager per stat: rank 1 the best (low: the fewest is the best), ties shared; order best first, ties in
     the real table's order (all-play: tables().order.ap, the League tab's order); avg the league's mean (unrounded);
     lead the teams ranked 1st. The ids (BOARD) and where each number comes from:
       pf     results() pf                                  ap     all-play share won, (w + d / 2) / games
       luck   tables() luck.sched (the League tab's Luck)   close  league points in close games, 3 a win and 1 a draw
       GKP DEF MID FWD                positions() v         goals assists cs bonus defcon cards   sources() v
       bench  lineups() left (low)    noshow  noShows() n (low)                                   moves  moves() net

   Also exported: CATS, FORMATIONS, POS, BOARD, closeMargin. Tests: tests/app-insights.js, tests/app-stats8.js. */

export const FORMATIONS = (() => { const out = []; for (let d = 3; d <= 5; d++) for (let m = 2; m <= 5; m++) { const f = 10 - d - m; if (f >= 1 && f <= 3) out.push([d, m, f]); } return out; })();
export const POS = [['GKP', 'Goalkeepers'], ['DEF', 'Defenders'], ['MID', 'Midfielders'], ['FWD', 'Forwards']];
export const closeMargin = () => (typeof CLOSE_MARGIN === 'number' ? CLOSE_MARGIN : 5);
/* every other manager in words, for the all-play copy (wave 12: "all seven" in a league of eight, "all fifteen" in sixteen) */
const NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
export const allRivals = () => { const n = Object.keys(TEAMS).length - 1; return n === 1 ? 'the other one' : 'all ' + (NUMW[n] || String(n)); };
export const CATS = [['app', 'Appearances'], ['goals', 'Goals'], ['assists', 'Assists'], ['cs', 'Clean sheets'], ['defcon', 'Defensive contributions'], ['bonus', 'Bonus'], ['saves', 'Saves'], ['gc', 'Goals conceded'], ['cards', 'Cards'], ['other', 'Other']];
const EXPLAIN = { minutes: 'app', goals_scored: 'goals', assists: 'assists', clean_sheets: 'cs', defensive_contribution: 'defcon', bonus: 'bonus', saves: 'saves', penalties_saved: 'saves', goals_conceded: 'gc', yellow_cards: 'cards', red_cards: 'cards' };

const codeOf = c => String(c == null ? '' : c).replace(/\.0$/, '');
const r1 = v => Math.round(v * 10) / 10;
const teamsOf = () => Object.keys(TEAMS);
const resOf = (a, b) => (a > b ? 'W' : a < b ? 'L' : 'D');
/* rank 1 for the highest (asc: the lowest), ties shared */
function ranks(map, asc) { const o = {}; Object.keys(map).forEach(t => { const v = map[t]; o[t] = 1 + Object.keys(map).filter(u => (asc ? map[u] < v : map[u] > v)).length; }); return o; }

/* ---------- memo: one pass per load (the engine replaces these arrays on every refresh) ---------- */
let MEMO = { k: null, m: {} };
function memo(name, f) {
  const k = [D.fx, D.gl, D.gwsByGw, D.ro, D.tx, D.plr, D.gw, D.predByGw];
  if (!MEMO.k || k.some((v, i) => v !== MEMO.k[i])) MEMO = { k, m: {} };
  return name in MEMO.m ? MEMO.m[name] : (MEMO.m[name] = f());
}

/* ---------- the finished gameweeks ---------- */
export function finishedGws() {
  return memo('fin', () => {
    const by = {}, logged = new Set();
    (D.fx || []).forEach(f => { const g = num(f.GW); if (g) (by[g] = by[g] || []).push(f); });
    (D.gl || []).forEach(r => logged.add(num(r.GW)));
    return Object.keys(by).map(Number).filter(g => by[g].every(f => fin(f.Finished)) && logged.has(g)).sort((a, b) => a - b);
  });
}
/* each team's fifteen for a gameweek from GW Log: [{ code, name, pos, pts, xi }] */
function squads() {
  return memo('sq', () => {
    const m = {};
    (D.gl || []).forEach(r => { const k = num(r.GW) + '|' + r.Team; (m[k] = m[k] || []).push({ code: codeOf(r.Code), name: r.Player, pos: r.Pos, pts: num(r['GW pts']), xi: r.Started === 'XI' }); });
    return m;
  });
}
const squadAt = (g, t) => squads()[g + '|' + t] || [];
/* finished fixtures by gameweek and team: { me, op, opp } */
function scores() {
  return memo('sc', () => {
    const m = {};
    (D.fx || []).forEach(f => {
      if (!fin(f.Finished)) return;
      const g = num(f.GW), h = num(f['Home pts']), a = num(f['Away pts']);
      m[g + '|' + f.Home] = { me: h, op: a, opp: f.Away };
      m[g + '|' + f.Away] = { me: a, op: h, opp: f.Home };
    });
    return m;
  });
}

/* ---------- Lineups ---------- */
export function bestXI(squad) {
  const by = { GKP: [], DEF: [], MID: [], FWD: [] };
  (squad || []).forEach(p => { if (by[p.pos]) by[p.pos].push(p); });
  Object.keys(by).forEach(k => by[k].sort((a, b) => b.pts - a.pts || (b.xi ? 1 : 0) - (a.xi ? 1 : 0)));
  let best = null;
  FORMATIONS.forEach(([d, m, f]) => {
    if (by.GKP.length < 1 || by.DEF.length < d || by.MID.length < m || by.FWD.length < f) return;
    const xi = [by.GKP[0]].concat(by.DEF.slice(0, d), by.MID.slice(0, m), by.FWD.slice(0, f));
    const pts = xi.reduce((s, p) => s + p.pts, 0);
    const kept = xi.filter(p => p.xi).length;   /* equal totals: the formation that keeps the most of his own XI */
    if (!best || pts > best.pts || (pts === best.pts && kept > best.kept)) best = { pts, xi: xi.map(p => p.code), kept };
  });
  if (!best) { const xi = (squad || []).filter(p => p.xi); return { pts: xi.reduce((s, p) => s + p.pts, 0), xi: xi.map(p => p.code) }; }
  return { pts: best.pts, xi: best.xi };
}
export function lineups() {
  return memo('lu', () => {
    const gws = finishedGws(), sc = scores(), teams = {};
    teamsOf().forEach(t => {
      const T = teams[t] = { act: 0, best: 0, left: 0, eff: 0, rank: 0, weeks: [], cost: [], worst: null };
      gws.forEach(g => {
        const sq = squadAt(g, t); if (!sq.length) return;
        const s = sc[g + '|' + t]; if (!s) return;
        const act = sq.filter(p => p.xi).reduce((a, p) => a + p.pts, 0), B = bestXI(sq), inBest = new Set(B.xi);
        const pick = p => ({ code: p.code, name: p.name, pos: p.pos, pts: p.pts });
        const W = { gw: g, act, best: B.pts, left: B.pts - act, opp: s.opp, op: s.op, res: resOf(act, s.op), bestRes: resOf(B.pts, s.op),
          benched: sq.filter(p => !p.xi && inBest.has(p.code)).sort((a, b) => b.pts - a.pts).map(pick),
          started: sq.filter(p => p.xi && !inBest.has(p.code)).sort((a, b) => b.pts - a.pts).map(pick) };
        T.weeks.push(W); T.act += act; T.best += B.pts; T.left += W.left;
        const better = { L: 0, D: 1, W: 2 };
        if (better[W.bestRes] > better[W.res]) T.cost.push(W);
        if (W.left > 0 && (!T.worst || W.left > T.worst.left)) T.worst = W;
      });
      T.eff = T.best ? T.act / T.best : 0;
    });
    const eff = {}; Object.keys(teams).forEach(t => { eff[t] = Math.round(teams[t].eff * 1000); });
    const rk = ranks(eff); Object.keys(teams).forEach(t => { teams[t].rank = rk[t]; });
    const order = Object.keys(teams).sort((a, b) => teams[b].eff - teams[a].eff || teams[a].left - teams[b].left);
    return { gws, teams, order };
  });
}

/* ---------- Luck: the real table, the all-play table and the xP table ---------- */
export function tables() {
  return memo('tb', () => {
    const gws = finishedGws(), fset = new Set(gws), T = teamsOf(), teams = {};
    T.forEach(t => { teams[t] = { real: { w: 0, d: 0, l: 0, pts: 0, pf: 0, rank: 0 }, ap: { w: 0, d: 0, l: 0, pts: 0, rank: 0 }, xp: { w: 0, d: 0, l: 0, pts: 0, xf: 0, xa: 0, rank: 0 }, luck: { sched: 0, chances: 0 }, weeks: [] }; });
    const add = (o, r) => { if (r === 'W') { o.w++; o.pts += 3; } else if (r === 'D') { o.d++; o.pts += 1; } else o.l++; };
    const L = typeof luckAgg === 'function' ? luckAgg() : {};
    /* League average (an odd league, wave 12) has no xP of its own: its xP is the managers' mean, as its score is theirs */
    const xRaw = (t, g) => ((((L[t] || {}).gws || {})[g] || { x: 0 }).x);
    const xOf = (t, g) => r1(teams[t] ? xRaw(t, g) : T.length ? T.reduce((s, u) => s + xRaw(u, g), 0) / T.length : 0);
    const byGw = {};
    (D.fx || []).forEach(f => { const g = num(f.GW); if (fset.has(g)) (byGw[g] = byGw[g] || []).push(f); });
    gws.forEach(g => {
      const fs = byGw[g] || [], sc = {};
      fs.forEach(f => { sc[f.Home] = num(f['Home pts']); sc[f.Away] = num(f['Away pts']); });
      fs.forEach(f => [[f.Home, f.Away], [f.Away, f.Home]].forEach(([t, o]) => {
        if (!teams[t]) return;
        const R = teams[t].real; add(R, resOf(sc[t], sc[o])); R.pf += sc[t];
        const xf = xOf(t, g), xa = xOf(o, g), X = teams[t].xp; add(X, resOf(xf, xa)); X.xf += xf; X.xa += xa;
        let beat = 0, tie = 0, n = 0;
        Object.keys(sc).forEach(u => { if (u === t || !teams[u]) return; n++;   /* the all-play rivals are the managers, never League average */ if (sc[t] > sc[u]) beat++; else if (sc[t] === sc[u]) tie++; });
        const A = teams[t].ap, wk = n ? (beat + tie * 0.5) / n * 3 : 0; A.w += beat; A.d += tie; A.l += n - beat - tie; A.pts += wk;
        teams[t].weeks.push({ gw: g, opp: o, me: sc[t], op: sc[o], res: resOf(sc[t], sc[o]), w: beat, d: tie, l: n - beat - tie, ap: wk });
      }));
    });
    T.forEach(t => { const x = teams[t]; x.ap.pts = r1(x.ap.pts); x.xp.xf = r1(x.xp.xf); x.xp.xa = r1(x.xp.xa); x.luck.sched = r1(x.real.pts - x.ap.pts); x.luck.chances = x.real.pts - x.xp.pts; });
    const order = {
      real: T.slice().sort((a, b) => teams[b].real.pts - teams[a].real.pts || teams[b].real.pf - teams[a].real.pf),
      ap: T.slice().sort((a, b) => teams[b].ap.pts - teams[a].ap.pts || teams[b].ap.w - teams[a].ap.w),
      xp: T.slice().sort((a, b) => teams[b].xp.pts - teams[a].xp.pts || teams[b].xp.xf - teams[a].xp.xf),
    };
    Object.keys(order).forEach(k => order[k].forEach((t, i) => { teams[t][k].rank = i + 1; }));
    const lc = {}, ls = {}; T.forEach(t => { lc[t] = teams[t].luck.chances; ls[t] = teams[t].luck.sched; });
    const rc = ranks(lc), rs = ranks(ls); T.forEach(t => { teams[t].luck.rank = rc[t]; teams[t].luck.schedRank = rs[t]; });
    return { gws, teams, order };
  });
}

/* ---------- Where the points came from: FPL's breakdown of every XI row ---------- */
export function parseExplain(s) {
  const out = {};
  String(s || '').split(',').forEach(part => {
    const bits = part.trim().split(':'); if (bits.length < 3) return;
    const pts = num(bits[bits.length - 1]), key = EXPLAIN[bits[0]] || 'other';
    out[key] = (out[key] || 0) + pts;
  });
  return out;
}
/* the counts behind a breakdown's points (wave 11b): goals, assists and clean sheets as FPL counts them (the middle
   figure of a part), bonus and defcon the games that earned them (one a part with points), yellows and reds apart */
const BY_VALUE = { goals_scored: 'goals', assists: 'assists', clean_sheets: 'cs' }, BY_PART = { bonus: 'bonus', defensive_contribution: 'defcon' };
function explainCounts(s) {
  const n = {}; let y = 0, r = 0;
  String(s || '').split(',').forEach(part => {
    const bits = part.trim().split(':'); if (bits.length < 3) return;
    const k = bits[0], val = num(bits[1]), pts = num(bits[bits.length - 1]);
    if (BY_VALUE[k]) n[BY_VALUE[k]] = (n[BY_VALUE[k]] || 0) + val;
    else if (BY_PART[k] && pts) n[BY_PART[k]] = (n[BY_PART[k]] || 0) + 1;
    else if (k === 'yellow_cards') y += val;
    else if (k === 'red_cards') r += val;
  });
  n.cards = y + r;
  return { n, y, r };
}
export function sources() {
  return memo('src', () => {
    const gws = finishedGws(), fset = new Set(gws), T = teamsOf(), teams = {};
    T.forEach(t => { const v = {}; CATS.forEach(([k]) => { v[k] = 0; }); teams[t] = { v, total: 0, rank: {} }; });
    (D.gl || []).forEach(r => {
      const g = num(r.GW), t = r.Team; if (!fset.has(g) || r.Started !== 'XI' || !teams[t]) return;
      const row = ((D.gwsByGw || {})[g] || {})[codeOf(r.Code)], pts = num(r['GW pts']);
      const parts = row && row.Explain ? parseExplain(row.Explain) : null, sum = parts ? Object.keys(parts).reduce((s, k) => s + parts[k], 0) : 0;
      if (parts && sum === pts) Object.keys(parts).forEach(k => { teams[t].v[k] += parts[k]; });
      else teams[t].v.other += pts;   /* no breakdown, or one that does not add up to the points that counted */
      teams[t].total += pts;
    });
    const avg = {}, lead = {};
    CATS.forEach(([k]) => {
      const m = {}; T.forEach(t => { m[t] = teams[t].v[k]; });
      const rk = ranks(m); T.forEach(t => { teams[t].rank[k] = rk[t]; });
      avg[k] = r1(T.reduce((s, t) => s + m[t], 0) / Math.max(1, T.length));
      lead[k] = T.filter(t => rk[t] === 1);
    });
    return { gws, cats: CATS, teams, avg, lead };
  });
}

/* ---------- Moves: what each pickup earned against what went out ---------- */
const splitNames = s => String(s || '').split(/\s*,\s*/).map(x => x.trim()).filter(Boolean);
const normName = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
/* a name in a team's fifteen for a gameweek: { code, name } or null */
function findIn(g, t, name) {
  const sq = squadAt(g, t);
  let p = sq.find(x => x.name === name) || sq.find(x => normName(x.name) === normName(name));
  if (!p && g === D.gw) { const ro = (D.ro || []).find(r => r.Team === t && (r.Player === name || normName(r.Player) === normName(name))); if (ro) p = { code: codeOf(ro.Code), name: ro.Player }; }
  return p ? { code: p.code, name: p.name } : null;
}
const onSquad = (g, t, code) => squadAt(g, t).some(p => p.code === code);
const ptsAt = (g, code) => { const r = ((D.gwsByGw || {})[g] || {})[code]; return r ? num(r.Pts) : 0; };
export function moves() {
  return memo('mv', () => {
    const gws = finishedGws(), last = gws.length ? gws[gws.length - 1] : 0, T = teamsOf();
    const acc = (D.tx || []).filter(r => /^accepted$/i.test(String(r.Result || '').trim()) && TEAMS[r.Team] && num(r.GW) > 0)
      .map((r, i) => ({ r, i, at: Date.parse(String(r['When (UTC)'] || '').replace(/^'/, '')) || 0 }))
      .sort((a, b) => a.at - b.at || b.i - a.i);   /* oldest first; the tab lists the newest first */
    /* raw moves (a trade also for the other side), then the chains inside one gameweek folded */
    const raw = [];
    acc.forEach(({ r, at }) => {
      const g = num(r.GW), type = String(r.Type || '').trim() || 'Move', ins = splitNames(r.In), outs = splitNames(r.Out);
      if (!ins.length || !outs.length) return;
      raw.push({ team: r.Team, gw: g, type, when: at, insN: ins, outsN: outs });
      if (type === 'Trade') {
        const other = T.find(t => t !== r.Team && ins.some(n => findIn(g - 1, t, n)));
        if (other) raw.push({ team: other, gw: g, type, when: at, insN: outs, outsN: ins, mirror: true });
      }
    });
    const folded = [];
    raw.forEach(m => {
      if (m.insN.length === 1 && m.outsN.length === 1) {
        const prev = folded.find(p => p.team === m.team && p.gw === m.gw && p.insN.length === 1 && p.outsN.length === 1 && p.insN[0] === m.outsN[0] && !p.gone);
        if (prev) { prev.insN = m.insN.slice(); prev.when = m.when; if (prev.type !== m.type) prev.type = m.type; return; }
      }
      folded.push(m);
    });
    const list = [];
    folded.forEach(m => {
      const ins = m.insN.map(n => findIn(m.gw, m.team, n)), outs = m.outsN.map(n => findIn(m.gw - 1, m.team, n));
      if (ins.some(x => !x) || outs.some(x => !x)) return;   /* a name that cannot be placed: left out, never guessed */
      if (ins.length === 1 && outs.length === 1 && ins[0].code === outs[0].code) return;   /* a chain that came back to where it started */
      const win = [];
      for (const g of gws) { if (g < m.gw) continue; if (!ins.some(p => onSquad(g, m.team, p.code))) break; win.push(g); }
      let inPts = 0, outPts = 0, started = 0;
      win.forEach(g => {
        ins.forEach(p => { if (onSquad(g, m.team, p.code)) { inPts += ptsAt(g, p.code); const s = squadAt(g, m.team).find(x => x.code === p.code); if (s && s.xi) started += s.pts; } });
        outs.forEach(p => { outPts += ptsAt(g, p.code); });
      });
      const pending = !win.length && m.gw > last;
      if (!win.length && !pending) return;   /* in and out again before he played a finished week for him */
      list.push({ team: m.team, gw: m.gw, type: m.type, when: m.when, ins, outs, window: win, inPts, outPts, net: inPts - outPts, started, pending });
    });
    list.sort((a, b) => b.gw - a.gw || b.when - a.when);
    const teams = {};
    T.forEach(t => {
      const mine = list.filter(m => m.team === t), done = mine.filter(m => !m.pending);
      const byNet = done.slice().sort((a, b) => b.net - a.net || a.gw - b.gw);
      teams[t] = { n: mine.length, done: done.length, net: done.reduce((s, m) => s + m.net, 0), started: done.reduce((s, m) => s + m.started, 0),
        best: byNet[0] || null, worst: byNet.length ? byNet[byNet.length - 1] : null, pending: mine.filter(m => m.pending).length, rank: 0 };
    });
    const net = {}; T.forEach(t => { net[t] = teams[t].net; });
    const rk = ranks(net); T.forEach(t => { teams[t].rank = rk[t]; });
    return { gws, list, teams };
  });
}

/* ---------- Finishing: goals and assists against xG and xA ---------- */
export function finishing() {
  return memo('fn', () => {
    const gws = finishedGws(), T = teamsOf(), agg = {};
    gws.forEach(g => {
      const rows = (D.gwsByGw || {})[g] || {};
      Object.keys(rows).forEach(c => {
        const r = rows[c]; if (!(num(r.Mins) > 0)) return;
        const o = agg[c] || (agg[c] = { g: 0, a: 0, xg: 0, xa: 0, mins: 0 });
        o.g += num(r.G); o.a += num(r.A); o.xg += num(r.xG); o.xa += num(r.xA); o.mins += num(r.Mins);
      });
    });
    const owner = {}; (D.ro || []).forEach(r => { owner[codeOf(r.Code)] = r.Team; });
    const meta = {}; (D.plr || []).forEach(p => { meta[codeOf(p.Code)] = p; });
    const players = Object.keys(agg).map(c => {
      const o = agg[c], p = meta[c] || (D.ro || []).find(r => codeOf(r.Code) === c) || {};
      const c2 = v => Math.round(v * 100) / 100, xg = c2(o.xg), xa = c2(o.xa), xgi = c2(o.xg + o.xa);
      return { code: c, name: p.Player || '', pos: p.Pos || '', club: p.Club || '', owner: owner[c] || '', status: String(p.Status || 'a').trim().toLowerCase(),
        g: o.g, a: o.a, xg, xa, ga: o.g + o.a, xgi, diff: Math.round((o.g + o.a - o.xg - o.xa) * 100) / 100, mins: o.mins };
    }).filter(p => p.name);
    const teams = {}; T.forEach(t => { teams[t] = { ga: 0, xgi: 0, diff: 0, rank: 0 }; });
    const fset = new Set(gws);
    (D.gl || []).forEach(r => {
      const g = num(r.GW), t = r.Team; if (!fset.has(g) || r.Started !== 'XI' || !teams[t]) return;
      const row = ((D.gwsByGw || {})[g] || {})[codeOf(r.Code)]; if (!row) return;
      teams[t].ga += num(row.G) + num(row.A); teams[t].xgi += num(row.xG) + num(row.xA);
    });
    T.forEach(t => { teams[t].xgi = r1(teams[t].xgi); teams[t].diff = r1(teams[t].ga - teams[t].xgi); });
    const d = {}; T.forEach(t => { d[t] = teams[t].diff; });
    const rk = ranks(d); T.forEach(t => { teams[t].rank = rk[t]; });
    return { gws, players, teams };
  });
}

/* ---------- Results: the record, points for and against, week by week ---------- */
export function results() {
  return memo('rs', () => {
    const gws = finishedGws(), sc = scores(), T = teamsOf(), teams = {}, close = closeMargin();
    T.forEach(t => {
      const R = teams[t] = { w: 0, d: 0, l: 0, pf: 0, pa: 0, avg: 0, pfRank: 0, paRank: 0, weeks: [], hi: null, lo: null, bigWin: null, bigLoss: null, close: { w: 0, d: 0, l: 0, n: 0 }, h2h: {} };
      gws.forEach(g => {
        const s = sc[g + '|' + t]; if (!s) return;
        const res = resOf(s.me, s.op), k = res.toLowerCase(), W = { gw: g, opp: s.opp, me: s.me, op: s.op, res, margin: s.me - s.op };
        R.weeks.push(W); R.pf += s.me; R.pa += s.op; R[k]++;
        if (!R.hi || W.me > R.hi.me) R.hi = W;
        if (!R.lo || W.me < R.lo.me) R.lo = W;
        if (W.margin > 0 && (!R.bigWin || W.margin > R.bigWin.margin)) R.bigWin = W;
        if (W.margin < 0 && (!R.bigLoss || W.margin < R.bigLoss.margin)) R.bigLoss = W;
        if (Math.abs(W.margin) <= close) { R.close.n++; R.close[k]++; }
        const H = R.h2h[s.opp] || (R.h2h[s.opp] = { w: 0, d: 0, l: 0, pf: 0, pa: 0, n: 0 });
        H.n++; H.pf += s.me; H.pa += s.op; H[k]++;
      });
      R.avg = R.weeks.length ? r1(R.pf / R.weeks.length) : 0;
    });
    const pf = {}, pa = {}; T.forEach(t => { pf[t] = teams[t].pf; pa[t] = teams[t].pa; });
    const rf = ranks(pf), ra = ranks(pa); T.forEach(t => { teams[t].pfRank = rf[t]; teams[t].paRank = ra[t]; });
    return { gws, close, teams };
  });
}

/* ---------- Points by position ---------- */
export function positions() {
  return memo('ps', () => {
    const gws = finishedGws(), fset = new Set(gws), T = teamsOf(), teams = {}, avg = {};
    T.forEach(t => { teams[t] = { v: { GKP: 0, DEF: 0, MID: 0, FWD: 0 }, rank: {}, total: 0 }; });
    (D.gl || []).forEach(r => {
      const g = num(r.GW), t = r.Team; if (!fset.has(g) || r.Started !== 'XI' || !teams[t] || !(r.Pos in teams[t].v)) return;
      const p = num(r['GW pts']); teams[t].v[r.Pos] += p; teams[t].total += p;
    });
    POS.forEach(([k]) => {
      const m = {}; T.forEach(t => { m[t] = teams[t].v[k]; });
      const rk = ranks(m); T.forEach(t => { teams[t].rank[k] = rk[t]; });
      avg[k] = r1(T.reduce((s, t) => s + m[t], 0) / Math.max(1, T.length));
    });
    return { gws, teams, avg };
  });
}

/* ---------- Scored for you: each player's points while in the XI ---------- */
export function players() {
  return memo('pl', () => {
    const gws = finishedGws(), fset = new Set(gws), T = teamsOf(), by = {}, teams = {};
    T.forEach(t => { by[t] = {}; });
    (D.gl || []).forEach(r => {
      const g = num(r.GW), t = r.Team; if (!fset.has(g) || r.Started !== 'XI' || !by[t]) return;
      const c = codeOf(r.Code), o = by[t][c] || (by[t][c] = { code: c, name: r.Player, pos: r.Pos, pts: 0, starts: 0, mins: 0, bonus: 0, best: null });
      const p = num(r['GW pts']), row = ((D.gwsByGw || {})[g] || {})[c];
      o.pts += p; o.starts++; o.mins += num(r['GW mins']); o.bonus += row ? num(row.Bonus) : 0;
      if (!o.best || p > o.best.pts) o.best = { pts: p, gw: g };
    });
    T.forEach(t => { teams[t] = Object.values(by[t]).sort((a, b) => b.pts - a.pts || b.starts - a.starts || String(a.name).localeCompare(String(b.name))); });
    return { gws, teams };
  });
}

/* ---------- Defence finishing: clean sheets and goals conceded against xGC ---------- */
export function defence() {
  return memo('df', () => {
    const gws = finishedGws(), fset = new Set(gws), T = teamsOf(), teams = {}, by = {}, players = {};
    const c2 = v => Math.round(v * 100) / 100;
    T.forEach(t => { teams[t] = { apps: 0, cs: 0, gc: 0, xgc: 0, diff: 0, rank: 0 }; by[t] = {}; });
    (D.gl || []).forEach(r => {
      const g = num(r.GW), t = r.Team; if (!fset.has(g) || r.Started !== 'XI' || !teams[t] || (r.Pos !== 'GKP' && r.Pos !== 'DEF')) return;
      const c = codeOf(r.Code), row = ((D.gwsByGw || {})[g] || {})[c]; if (!row || !(num(row.Mins) > 0)) return;
      const P = by[t][c] || (by[t][c] = { code: c, name: r.Player, pos: r.Pos, apps: 0, cs: 0, gc: 0, xgc: 0, diff: 0 });
      [teams[t], P].forEach(o => { o.apps++; o.cs += num(row.CS); o.gc += num(row.GC); o.xgc += num(row.xGC); });
    });
    T.forEach(t => {
      const x = teams[t]; x.xgc = r1(x.xgc); x.diff = r1(x.xgc - x.gc);
      players[t] = Object.values(by[t]).map(p => Object.assign(p, { xgc: c2(p.xgc), diff: c2(p.xgc - p.gc) })).sort((a, b) => b.apps - a.apps || b.diff - a.diff);
    });
    const d = {}; T.forEach(t => { d[t] = teams[t].diff; });
    const rk = ranks(d); T.forEach(t => { teams[t].rank = rk[t]; });
    return { gws, teams, players };
  });
}

/* ---------- Pick quality: the XI he fielded against the best XI by FPL's expected points ---------- */
export function picks() {
  return memo('pk', () => {
    const pred = D.predByGw || {}, T = teamsOf(), teams = {};
    const gws = finishedGws().filter(g => pred[g] && Object.keys(pred[g]).length);
    /* in tenths, so the sums are exact */
    const ep10 = (g, c) => { const v = (pred[g] || {})[c]; return v == null || v === '' ? 0 : Math.round(num(v) * 10); };
    T.forEach(t => {
      const K = teams[t] = { xi: 0, best: 0, left: 0, eff: 0, rank: 0, weeks: [] };
      let xi10 = 0, best10 = 0;
      gws.forEach(g => {
        const sq = squadAt(g, t); if (!sq.length) return;
        const e = sq.map(p => ({ code: p.code, name: p.name, pos: p.pos, pts: ep10(g, p.code), xi: p.xi }));
        const x = e.filter(p => p.xi).reduce((s, p) => s + p.pts, 0), B = bestXI(e), inB = new Set(B.xi);
        const E = p => ({ code: p.code, name: p.name, pos: p.pos, ep: p.pts / 10 });
        K.weeks.push({ gw: g, xi: x / 10, best: B.pts / 10, left: (B.pts - x) / 10,
          benched: e.filter(p => !p.xi && inB.has(p.code)).sort((a, b) => b.pts - a.pts).map(E),
          started: e.filter(p => p.xi && !inB.has(p.code)).sort((a, b) => b.pts - a.pts).map(E) });
        xi10 += x; best10 += B.pts;
      });
      K.xi = xi10 / 10; K.best = best10 / 10; K.left = (best10 - xi10) / 10; K.eff = best10 ? xi10 / best10 : 0;
    });
    const eff = {}; T.forEach(t => { eff[t] = Math.round(teams[t].eff * 1000); });
    const rk = ranks(eff); T.forEach(t => { teams[t].rank = rk[t]; });
    const order = T.slice().sort((a, b) => teams[b].eff - teams[a].eff || teams[a].left - teams[b].left);
    return { gws, teams, order };
  });
}

/* ---------- No-shows: a starter with no minute that nobody replaced ---------- */
export function noShows() {
  return memo('ns', () => {
    const gws = finishedGws(), fset = new Set(gws), sc = scores(), pred = D.predByGw || {}, T = teamsOf(), teams = {};
    T.forEach(t => { teams[t] = { n: 0, ep: 0, rows: [], rank: 0 }; });
    (D.gl || []).forEach(r => {
      const g = num(r.GW), t = r.Team, m = r['GW mins'];
      if (!fset.has(g) || r.Started !== 'XI' || !teams[t] || m == null || String(m).trim() === '' || num(m) > 0) return;
      const c = codeOf(r.Code), st = ((D.gwsByGw || {})[g] || {})[c]; if (st && num(st.Mins) > 0) return;
      const v = (pred[g] || {})[c], ep = v == null || v === '' ? null : r1(num(v)), s = sc[g + '|' + t] || {};
      teams[t].rows.push({ gw: g, code: c, name: r.Player, pos: r.Pos, ep, opp: s.opp || '', me: s.me, op: s.op, res: s.opp ? resOf(s.me, s.op) : '' });
      teams[t].n++; if (ep != null) teams[t].ep = r1(teams[t].ep + ep);
    });
    T.forEach(t => { teams[t].rows.sort((a, b) => b.gw - a.gw || String(a.name).localeCompare(String(b.name))); });
    const n = {}; T.forEach(t => { n[t] = teams[t].n; });
    const rk = ranks(n, true); T.forEach(t => { teams[t].rank = rk[t]; });
    return { gws, teams };
  });
}

/* ---------- one team's headline numbers (the tiles) ---------- */
export function profile(team) {
  if (!TEAMS[team]) return null;
  return { lineups: lineups().teams[team], tables: tables().teams[team], sources: sources().teams[team], moves: moves().teams[team], finishing: finishing().teams[team], results: results().teams[team], picks: picks().teams[team] };
}

/* ---------- Top contributors: sources() split by player (wave 8) ---------- */
export function contributors() {
  return memo('ct', () => {
    const gws = finishedGws(), fset = new Set(gws), T = teamsOf(), by = {}, teams = {};
    T.forEach(t => { by[t] = {}; });
    (D.gl || []).forEach(r => {
      const g = num(r.GW), t = r.Team; if (!fset.has(g) || r.Started !== 'XI' || !by[t]) return;
      const c = codeOf(r.Code), row = ((D.gwsByGw || {})[g] || {})[c], pts = num(r['GW pts']);
      const parts = row && row.Explain ? parseExplain(row.Explain) : null, sum = parts ? Object.keys(parts).reduce((s, k) => s + parts[k], 0) : 0;
      const use = parts && sum === pts ? parts : { other: pts };   /* the rule of sources() */
      const o = by[t][c] || (by[t][c] = { code: c, name: r.Player, pos: r.Pos, v: {}, n: {}, y: 0, r: 0 });
      Object.keys(use).forEach(k => { o.v[k] = (o.v[k] || 0) + use[k]; });
      if (use === parts) { const N = explainCounts(row.Explain); Object.keys(N.n).forEach(k => { o.n[k] = (o.n[k] || 0) + N.n[k]; }); o.y += N.y; o.r += N.r; }
    });
    T.forEach(t => {
      const ps = Object.values(by[t]); teams[t] = {};
      CATS.forEach(([k]) => {
        teams[t][k] = ps.filter(p => p.v[k]).map(p => Object.assign({ code: p.code, name: p.name, pos: p.pos, pts: p.v[k], n: p.n[k] || 0 }, k === 'cards' ? { y: p.y, r: p.r } : {}))
          .sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts) || String(a.name).localeCompare(String(b.name)));
      });
    });
    return { gws, teams };
  });
}

/* ---------- The leader board: one number a manager per stat (wave 8) ---------- */
export const BOARD = ['pf', 'ap', 'luck', 'close', 'GKP', 'DEF', 'MID', 'FWD', 'goals', 'assists', 'cs', 'bonus', 'defcon', 'cards', 'bench', 'noshow', 'moves'];
const LOW = { bench: 1, noshow: 1 };
export function leaders() {
  return memo('ld', () => {
    const gws = finishedGws(), T = teamsOf(), TB = tables(), RS = results(), PO = positions(), SO = sources(), LU = lineups(), NS = noShows(), MV = moves();
    const at = {}; TB.order.real.forEach((t, i) => { at[t] = i; });
    const val = {
      pf: t => RS.teams[t].pf,
      ap: t => { const a = TB.teams[t].ap, n = a.w + a.d + a.l; return n ? (a.w + a.d / 2) / n : 0; },
      luck: t => TB.teams[t].luck.sched,
      close: t => { const c = RS.teams[t].close; return c.w * 3 + c.d; },
      bench: t => LU.teams[t].left, noshow: t => NS.teams[t].n, moves: t => MV.teams[t].net,
    };
    POS.forEach(([k]) => { val[k] = t => PO.teams[t].v[k]; });
    ['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'].forEach(k => { val[k] = t => SO.teams[t].v[k]; });
    const stats = {};
    BOARD.forEach(id => {
      const low = !!LOW[id], v = {}; T.forEach(t => { v[t] = val[id](t); });
      const rank = ranks(v, low);
      const order = id === 'ap' ? TB.order.ap.filter(t => t in v) : T.slice().sort((a, b) => (low ? v[a] - v[b] : v[b] - v[a]) || at[a] - at[b]);
      stats[id] = { id, v, rank, order, avg: T.length ? T.reduce((s, t) => s + v[t], 0) / T.length : 0, lead: order.filter(t => rank[t] === 1), low };
    });
    return { gws, stats };
  });
}

/* ---------- The breakdown: what one manager's figure on one stat is made of (wave 11b, 8 Dec 2026) ----------
   The stat sheet's open row (src/pages/stats/views.js). Every item is a row of a table above, and the items add up to
   the figure (see the contract at the top); tests/app-stats8.js B checks the sum for every stat and every manager. */
const newest = (a, b) => b.gw - a.gw;
export function breakdown(id, team) {
  if (!TEAMS[team] || BOARD.indexOf(id) < 0) return null;
  const S = leaders().stats[id], out = { id, team, v: S.v[team], items: [], rest: null, gaps: [], pending: [] };
  const pl = p => ({ code: p.code, name: p.name, pos: p.pos, v: p.pts, n: p.starts });
  if (id === 'pf') {
    out.items = (players().teams[team] || []).filter(p => p.pts).map(pl);
    /* a week whose GW Log XI does not add up to his score says so, with both figures (none on a sound sheet) */
    const sc = scores();
    finishedGws().forEach(g => {
      const s = sc[g + '|' + team], score = s ? s.me : 0, log = squadAt(g, team).filter(p => p.xi).reduce((a, p) => a + p.pts, 0);
      if (score !== log) out.gaps.push({ gw: g, score, log, v: score - log });
    });
    out.gaps.sort(newest);
  } else if (POS.some(([k]) => k === id)) {
    out.items = (players().teams[team] || []).filter(p => p.pos === id).map(pl);
  } else if (['goals', 'assists', 'cs', 'bonus', 'defcon', 'cards'].indexOf(id) > -1) {
    out.items = ((contributors().teams[team] || {})[id] || []).map(c => Object.assign({ code: c.code, name: c.name, pos: c.pos, v: c.pts, n: c.n }, id === 'cards' ? { y: c.y, r: c.r } : {}));
  } else if (id === 'ap') {
    out.items = tables().teams[team].weeks.map(w => ({ gw: w.gw, me: w.me, w: w.w, d: w.d, l: w.l })).sort(newest);
  } else if (id === 'luck') {
    const W = tables().teams[team].weeks.map(w => Object.assign({}, w, { v: { W: 3, D: 1, L: 0 }[w.res] - w.ap }));
    const share = w => { const n = w.w + w.d + w.l; return n ? (w.w + w.d / 2) / n : 0; };
    const odd = w => (w.res === 'W' && share(w) < 0.5) || (w.res === 'L' && share(w) > 0.5);
    out.items = W.filter(odd).map(w => ({ gw: w.gw, opp: w.opp, me: w.me, op: w.op, res: w.res, w: w.w, d: w.d, l: w.l, v: w.v })).sort(newest);
    const others = W.filter(w => !odd(w));
    out.rest = { n: others.length, v: others.reduce((a, w) => a + w.v, 0) };
  } else if (id === 'close') {
    const RS = results();
    out.items = RS.teams[team].weeks.filter(w => Math.abs(w.margin) <= RS.close).map(w => ({ gw: w.gw, opp: w.opp, me: w.me, op: w.op, res: w.res })).sort(newest);
  } else if (id === 'bench') {
    out.items = lineups().teams[team].weeks.filter(w => w.left > 0).map(w => ({ gw: w.gw, opp: w.opp, v: w.left, benched: w.benched, started: w.started })).sort(newest);
  } else if (id === 'noshow') {
    out.items = noShows().teams[team].rows.map(r => ({ gw: r.gw, code: r.code, name: r.name, pos: r.pos }));
  } else if (id === 'moves') {
    const mine = moves().list.filter(m => m.team === team);
    out.items = mine.filter(m => !m.pending).map(m => ({ gw: m.gw, window: m.window, ins: m.ins, outs: m.outs, inPts: m.inPts, outPts: m.outPts, v: m.net }))
      .sort((a, b) => Math.abs(b.v) - Math.abs(a.v) || b.gw - a.gw);
    out.pending = mine.filter(m => m.pending).map(m => ({ gw: m.gw, ins: m.ins, outs: m.outs }));
  }
  return out;
}
