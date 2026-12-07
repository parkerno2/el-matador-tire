/* data/claims.js: My team's Transfer scout, first called Worth a claim (Parker, 6 Dec 2026: "underrated players that are free agents, trending up, a valuable
   add to your team"). Pure functions of the engine's data in the style of data/form.js and data/insights.js: no DOM, no
   CSS, no storage; the engine's globals (D, num, fin, TEAMS, fdrOf, FDRLAB in core.js) are read on every call and the
   answer is memoised on the identity of the tabs it reads (a reload replaces them). Every number is a count or a sum of
   rows: GW Stats (D.gwsByGw: Pts, Mins, Starts, xG, xA), Club Fixtures (D.cf), Players (D.plr: Status, News),
   Rosters (D.ro), and for the gap, GW Log through insights.positions().

   THE CONTRACT

   claims(team) -> { list: [C], gap: G | null, pool }   (My team's Transfer scout)
     list: at most CLAIM.limit players, the highest score first (ties: the recent points a game, then the season's
       points, then the code), only those who outscored one of your players at their position over the last
       CLAIM.recent gameweeks (rule 6); when none of them plays the gap's position, the best free agent who does takes
       the last place. pool: how many free agents passed every rule before the cut.
     C.out: the replacement (Parker, 7 Dec: "suggest suitable replacements"): of your players at his position he
       outscored, the weakest (fewest points over the last CLAIM.recent, then fewest season points) that nobody higher
       on the list already replaces, else the weakest; squadOf()'s row { code, name, pos, club, status, pts4, m4,
       starts, matches, season }. C.pts4: his points over his club's last CLAIM.recent finished gameweeks, m4 of them.
     G = { pos, v, avg, d }: the position (GKP, DEF, MID, FWD) where his XI's points are furthest below the league's
       average (d = v - avg, the most negative; the first in POS order on a tie); null when none is below it, or for a
       team that is not in the league.
     C = { code, name, pos, club, status, chance, score, ppg, n, seasonPpg, seasonN, xgi, seasonXgi, starts, matches,
           startsBefore, matchesBefore, next: [{ gw, opp, home, fdr }], fdr, gap, why }
       ppg: points a game over the gameweeks with minutes among his club's last CLAIM.recent finished gameweeks (n of
         them); seasonPpg the same over every finished gameweek (seasonN). xgi, seasonXgi: xG plus xA per 90 minutes
         over the same two spans (0 without minutes). starts of matches: his starts in his club's last CLAIM.startsN
         finished gameweeks, and its matches there (a double gameweek counts two); startsBefore of matchesBefore: the
         same over every earlier finished gameweek of his clubs. next: his club's next CLAIM.next
         fixtures from the gameweek a claim made now is for (the next one once the deadline has passed), each with
         FPL's difficulty (fdrOf); fdr their average (3 when there is none). gap: he plays the gap's position.
         why: the reason in one short line, "6.5 a game over 4, started the last 3 (4 of 10 before), next 3 easy": the
         recent points a game, the starts exactly as counted with the rest of his season beside them for the trend
         ("started 2 of the last 3 (9 of 10 before)"; "started all 13" when he started every match; Parker, 7 Dec: "we
         don't want to overclaim things, because then you don't trust it") and the next fixtures by FPL's word for their average
         difficulty, rounded (FDRLAB: easy, medium, hard, very hard); the xG plus xA part of the score is left out of it.
     A finished gameweek for a club is form.js's: every one of its fixtures that week finished (playerForm).

   THE RULES (every one must hold)
     1. A free agent: no league team holds him in Rosters, and the Players tab gives him no league team.
     2. Available: FPL's status a, or d with FPL's own chance of playing at CLAIM.minChance (75) or more. Out,
        suspended, unavailable, or doubtful under 75% or without a percentage: never listed.
     3. Secure minutes: at least CLAIM.minStarts (2) starts in his club's last CLAIM.startsN (3) finished gameweeks,
        and at most one match there without a start.
     4. Trending up: minutes in at least CLAIM.minApps (3) of the last CLAIM.recent (4), and ppg above seasonPpg.
     5. Worth the claim: ppg of CLAIM.minPpg (4) or more.
     6. An upgrade for you (claims(team) only): more points over the last CLAIM.recent gameweeks than one of your
        players at his position.

   THE SCORE (points a game, so it reads on the same scale as the form)
     score = ppg + (ppg - seasonPpg) / 2 + 2 x (xgi - seasonXgi) + (3 - fdr)
     The recent points a game, half the rise over his season, twice the rise in xG plus xA per 90 (the chances behind
     the points: a tenth of a goal involvement per 90 is worth 0.2), and a point for each step the next fixtures sit
     below medium (3) on FPL's scale (a point off for each step above it).

   Also exported: CLAIM (the thresholds), gapOf(team), eligible(p), fixturesAhead(club). Tests: tests/app-team8.js. */
import { playerForm } from './form.js';
import { positions, POS } from './insights.js';

export const CLAIM = { recent: 4, minApps: 3, startsN: 3, minStarts: 2, next: 3, minPpg: 4, minChance: 75, limit: 5 };

const codeOf = c => String(c == null ? '' : c).replace(/\.0$/, '');
const r2 = v => Math.round(v * 100) / 100;

let MEMO = { k: null, m: {} };
function memo(name, f) {
  const k = [D.gwsByGw, D.ro, D.plr, D.cf, D.gl, D.fx, D.gw, D.dlPassed];
  if (!MEMO.k || k.some((v, i) => v !== MEMO.k[i])) MEMO = { k, m: {} };
  return name in MEMO.m ? MEMO.m[name] : (MEMO.m[name] = f());
}

/* FPL's chance of playing from the News line ("Hamstring injury - 75% chance of playing"), else null */
const chanceOf = p => { const m = /(\d{1,3})\s*% chance/i.exec(String((p && p.News) || '')); return m ? +m[1] : null; };
const statusOf = p => String((p && p.Status) || 'a').trim().toLowerCase() || 'a';
/* rules 1 and 2 */
export function eligible(p) {
  if (!p || !p.Player) return false;
  const c = codeOf(p.Code);
  if (TEAMS[p.Owner]) return false;
  if (ownedSet().has(c)) return false;
  const s = statusOf(p);
  if (s === 'a') return true;
  if (s === 'd') { const ch = chanceOf(p); return ch != null && ch >= CLAIM.minChance; }
  return false;
}
const ownedSet = () => memo('owned', () => new Set((D.ro || []).filter(r => TEAMS[r.Team]).map(r => codeOf(r.Code))));

/* his club's next fixtures from the gameweek a claim made now is for */
export function fixturesAhead(club) {
  const g0 = D.dlPassed ? D.gw + 1 : D.gw;
  return (D.cf || []).map((f, i) => ({ f, i })).filter(({ f }) => num(f.GW) >= g0 && !fin(f.Finished) && (f.Home === club || f.Away === club))
    .sort((a, b) => num(a.f.GW) - num(b.f.GW) || a.i - b.i).slice(0, CLAIM.next)
    .map(({ f }) => { const home = f.Home === club; return { gw: num(f.GW), opp: home ? f.Away : f.Home, home, fdr: fdrOf(club, f) }; });
}

/* the position furthest below the league's average, by his XI's points (insights.positions) */
export function gapOf(team) {
  if (!TEAMS[team]) return null;
  const P = positions(), T = P.teams[team];
  if (!T || !P.gws.length) return null;
  let g = null;
  POS.forEach(([k]) => { const d = T.v[k] - P.avg[k]; if (d < 0 && (!g || d < g.d)) g = { pos: k, v: T.v[k], avg: P.avg[k], d: Math.round(d * 10) / 10 }; });
  return g;
}

const xgiOf = (code, gws) => {
  let x = 0, m = 0;
  gws.forEach(w => { const r = ((D.gwsByGw || {})[w.gw] || {})[code]; if (r && num(r.Mins) > 0) { x += num(r.xG) + num(r.xA); m += num(r.Mins); } });
  return m ? x / m * 90 : 0;
};
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const LAB = n => String((typeof FDRLAB === 'object' && FDRLAB[n]) || (n <= 2 ? 'Easy' : n === 3 ? 'Medium' : n === 4 ? 'Hard' : 'Very hard')).toLowerCase();
/* the starts as counted, never more: the last CLAIM.startsN gameweeks' matches, then the rest of his season for the
   trend ("started the last 3 (2 of 10 before)"); "started all 13" only when he started every match he could */
export function startsWords(c) {
  const all = c.starts === c.matches;
  if (all && c.matchesBefore && c.startsBefore === c.matchesBefore) return 'started all ' + (c.matches + c.matchesBefore);
  const now = all ? 'started the last ' + c.matches : 'started ' + c.starts + ' of the last ' + c.matches;
  return c.matchesBefore ? now + ' (' + c.startsBefore + ' of ' + c.matchesBefore + ' before)' : now;
}
function whyOf(c) {
  const parts = [f1(c.ppg) + ' a game over ' + c.n];
  parts.push(startsWords(c));
  if (c.next.length) parts.push('next ' + c.next.length + ' ' + LAB(Math.round(c.fdr)));
  return parts.join(', ');
}

/* one free agent through rules 3 to 5: the row, or null */
function candidate(p) {
  const code = codeOf(p.Code), all = playerForm(code, 38);   /* every finished gameweek of his clubs, oldest first */
  const rec = all.gws.slice(-CLAIM.recent), l3 = all.gws.slice(-CLAIM.startsN), pre = all.gws.slice(0, -CLAIM.startsN);
  const starts = l3.reduce((s, x) => s + Math.min(x.starts, x.matches), 0), matches = l3.reduce((s, x) => s + x.matches, 0);
  const startsBefore = pre.reduce((s, x) => s + Math.min(x.starts, x.matches), 0), matchesBefore = pre.reduce((s, x) => s + x.matches, 0);
  if (starts < CLAIM.minStarts || matches - starts > 1) return null;
  const rp = rec.filter(x => x.played), sp = all.gws.filter(x => x.played), pts4 = rec.reduce((s, x) => s + x.pts, 0), m4 = rec.length;
  if (rp.length < CLAIM.minApps) return null;
  const ppg = rp.reduce((s, x) => s + x.pts, 0) / rp.length, seasonPpg = sp.reduce((s, x) => s + x.pts, 0) / sp.length;
  if (!(ppg > seasonPpg) || ppg < CLAIM.minPpg) return null;
  const xgi = xgiOf(code, rec), seasonXgi = xgiOf(code, all.gws);
  const next = fixturesAhead(p.Club), fdr = next.length ? next.reduce((s, x) => s + x.fdr, 0) / next.length : 3;
  const score = ppg + (ppg - seasonPpg) / 2 + 2 * (xgi - seasonXgi) + (3 - fdr);
  const c = { code, name: p.Player, pos: p.Pos, club: p.Club, status: statusOf(p), chance: chanceOf(p), score: r2(score), ppg: r2(ppg), n: rp.length,
    seasonPpg: r2(seasonPpg), seasonN: sp.length, xgi: r2(xgi), seasonXgi: r2(seasonXgi), starts, matches, startsBefore, matchesBefore, pts4, m4, next, fdr: r2(fdr), gap: false, out: null, why: '' };
  c.why = whyOf(c);
  return c;
}

/* every free agent who passes the rules, best first (the same for every team: only the gap tag is a team's own) */
function pool() {
  return memo('pool', () => (D.plr || []).filter(eligible).map(candidate).filter(Boolean)
    .sort((a, b) => b.score - a.score || b.ppg - a.ppg || b.seasonPpg * b.seasonN - a.seasonPpg * a.seasonN || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0)));
}

/* your fifteen as the scout compares them: points over his club's last CLAIM.recent finished gameweeks (a week without
   minutes counts 0), his starts in the last CLAIM.startsN, the season's points (Players) */
export function squadOf(team) {
  return memo('sq|' + team, () => (D.ro || []).filter(r => r.Team === team).map(r => {
    const code = codeOf(r.Code), p = (D.plr || []).find(x => codeOf(x.Code) === code); if (!p) return null;
    const f = playerForm(code, 38), rec = f.gws.slice(-CLAIM.recent), l3 = f.gws.slice(-CLAIM.startsN);
    return { code, name: p.Player, pos: p.Pos, club: p.Club, status: statusOf(p), pts4: rec.reduce((s, x) => s + x.pts, 0), m4: rec.length,
      starts: l3.reduce((s, x) => s + Math.min(x.starts, x.matches), 0), matches: l3.reduce((s, x) => s + x.matches, 0), season: num(p['Season pts']) };
  }).filter(Boolean));
}
/* the players of yours at his position he outscored over the last CLAIM.recent gameweeks, the weakest first (fewer
   points, then fewer season points, then the code): FPL Draft swaps like for like, so only his position */
const beaten = (c, mine) => mine.filter(m => m.pos === c.pos && m.pts4 < c.pts4)
  .sort((a, b) => a.pts4 - b.pts4 || a.season - b.season || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));

export function claims(team) {
  return memo('cl|' + team, () => {
    const mine = squadOf(team), gap = gapOf(team);
    /* a free agent is listed for you only when he outscored one of your players at his position */
    const all = pool().filter(c => beaten(c, mine).length);
    let top = all.slice(0, CLAIM.limit);
    /* none of the best plays your gap's position: the best one who does takes the last place */
    if (gap && top.length === CLAIM.limit && !top.some(c => c.pos === gap.pos)) {
      const fill = all.find(c => c.pos === gap.pos);
      if (fill) top = top.slice(0, CLAIM.limit - 1).concat(fill);
    }
    /* each one's replacement: the weakest of yours he beat that no one above him already replaces, else the weakest */
    const used = new Set();
    const list = top.map(c => {
      const b = beaten(c, mine), o = b.find(m => !used.has(m.code)) || b[0];
      used.add(o.code);
      return Object.assign({}, c, { gap: !!gap && c.pos === gap.pos, out: Object.assign({}, o) });
    });
    return { list, gap, pool: all.length };
  });
}
