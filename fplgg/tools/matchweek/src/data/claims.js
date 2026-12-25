/* data/claims.js: My team's Transfer scout, first called Worth a claim (Parker, 6 Dec 2026: "underrated players that are free agents, trending up, a valuable
   add to your team"). Pure functions of the engine's data in the style of data/form.js and data/insights.js: no DOM, no
   CSS, no storage; the engine's globals (D, num, fin, TEAMS, fdrOf, FDRLAB in core.js) are read on every call and the
   answer is memoised on the identity of the tabs it reads (a reload replaces them). Every number is a count or a sum of
   rows: GW Stats (D.gwsByGw: Pts, Mins, Starts, xG, xA), Club Fixtures (D.cf), Players (D.plr: Status, News, Draft
   rank), Rosters (D.ro), Matchweeks (D.mw: the deadlines, for a return date), and for the gap, GW Log through
   insights.positions(); the roles and the place at a position come from form.js.

   THE CONTRACT

   claims(team) -> { list: [C], gap: G | null, pool }   (My team's Transfer scout)
     list: pairs, one to one (Parker, 7 Dec: "suggest suitable replacements for the players", one each, no player of
       yours named twice; the manager, the same day: a free agent can be claimed once, so he is named once too). Down
       the free agents by score (ties: the recent points a game, then the season's points, then the code: the pool's
       order), each takes his best remaining target: the first player of yours he passes every rule against (rules 1
       to 7), in rule 7's order (out long term, then out of the side, then the fewest points over the last
       CLAIM.recent), whom no free agent above him has taken; a free agent with no target left is not listed, and a
       player of yours left with no free agent is not listed either. At most CLAIM.limit pairs, by the free agent's
       score; when none of the five plays the gap's position, the gap's best pair (the first at that position in the
       matching) takes the last place. pool: how many free agents pass every rule against one of yours.
     C.out: the player of yours in his pair (Parker, 7 Dec: "it should take into account who the player is"):
       squadOf()'s row { code, name, pos, club, status, pts4, m4, starts, matches, season, rank, posRank, ppg, apps,
       mins, role, roleWhy, long, news } with why: 'out' | 'fringe' | 'season', the reason he is the one. C.pts4: the
       free agent's points over his club's last CLAIM.recent finished gameweeks, m4 of them.
     G = { pos, v, avg, d }: the position (GKP, DEF, MID, FWD) where his XI's points are furthest below the league's
       average (d = v - avg, the most negative; the first in POS order on a tie); null when none is below it, or for a
       team that is not in the league.
     C = { code, name, pos, club, status, chance, score, ppg, n, seasonPpg, seasonN, xgi, seasonXgi, starts, matches,
           startsBefore, matchesBefore, next: [{ gw, opp, home, fdr }], fdr, rank, mins, gap, why }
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
         rank: FPL Draft's pre-season rank (Players' Draft rank; null without one). mins: his minutes over the same
         finished gameweeks as seasonPpg.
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
     7. Behind him on standing too (claims(team) only; Parker, 7 Dec 2026: "Palmer has 200+ points in two of his last
        three seasons ... Yes he's in bad form but you have to weigh that differently"): that player of yours is
          out    out long term: FPL has him injured, suspended, unavailable or not eligible with no return date, or a
                 return date after the deadlines of more than CLAIM.outGws (2) gameweeks from the one a claim is for
                 (Saka "Expected back 20 Dec" misses GW15 and GW16: not out long term); or
          fringe out of the side: his role is Fringe (form.js); or
          season neither of these holds him: (a) who he is: FPL Draft ranked him among the ROLE.posRank (20) best at
                 his position (form.js, the Returning rule's one a club) and at least CLAIM.rankX (2) times as high
                 as the free agent (his rank at most half the free agent's: Palmer 4th, Eze 42nd); (b) his season: his
                 points a game this season, over the gameweeks he played, at least the free agent's to the one decimal
                 shown, over at least 1 / CLAIM.minsX (half) of the free agent's minutes.
        A proven player in a dip is never the suggestion while he is in the side or due back soon; one out long term,
        or out of the side, is the natural one. A free agent who replaces nobody, or only players of yours a free agent
        above him has taken, is not listed for that team.

   THE SCORE (points a game, so it reads on the same scale as the form)
     score = ppg + (ppg - seasonPpg) / 2 + 2 x (xgi - seasonXgi) + (3 - fdr)
     The recent points a game, half the rise over his season, twice the rise in xG plus xA per 90 (the chances behind
     the points: a tenth of a goal involvement per 90 is worth 0.2), and a point for each step the next fixtures sit
     below medium (3) on FPL's scale (a point off for each step above it).

   Also exported: CLAIM (the thresholds), gapOf(team), eligible(p), fixturesAhead(club), pool() (rules 1 to 5, by
   score), squadOf(team), longOut(p)
   ({ miss, words } or null: rule 7's out long term, the gameweeks he misses (null without a date) and the words the
   summary uses: "injured, unknown return", "injured, back 16 Jan", "suspended until 26 Dec"), startsWords(c).
   Tests: tests/app-team8.js, tests/app-players9.js. */
import { playerForm, playerRole, posRank, ROLE } from './form.js';
import { positions, POS } from './insights.js';

export const CLAIM = { recent: 4, minApps: 3, startsN: 3, minStarts: 2, next: 3, minPpg: 4, minChance: 75, limit: 5, outGws: 2, rankX: 2, minsX: 2 };

const codeOf = c => String(c == null ? '' : c).replace(/\.0$/, '');
const r2 = v => Math.round(v * 100) / 100;
const r1 = v => Math.round(v * 10) / 10;   /* a season's points a game as the scout shows it, one decimal */

let MEMO = { k: null, m: {} };
function memo(name, f) {
  const k = [D.gwsByGw, D.ro, D.plr, D.cf, D.gl, D.fx, D.mw, D.gw, D.dlPassed];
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
  /* like with like: the unrounded gaps are compared (the rounded one is only what is shown). It compared the next
     position's unrounded gap with the leader's rounded one, so two positions level at -4.3 went to the later one on
     a rounding crumb (the snapshot of 25 Dec 2026); level now stays with the first */
  let g = null, low = 0;
  POS.forEach(([k]) => { const d = T.v[k] - P.avg[k]; if (d < 0 && (!g || d < low)) { low = d; g = { pos: k, v: T.v[k], avg: P.avg[k], d: Math.round(d * 10) / 10 }; } });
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
    seasonPpg: r2(seasonPpg), seasonN: sp.length, xgi: r2(xgi), seasonXgi: r2(seasonXgi), starts, matches, startsBefore, matchesBefore, pts4, m4, next, fdr: r2(fdr),
    rank: num(p['Draft rank']) || null, mins: all.gws.reduce((s, x) => s + x.mins, 0), gap: false, out: null, why: '' };
  c.why = whyOf(c);
  return c;
}

/* every free agent who passes rules 1 to 5, best first (the same for every team: the pairs and the gap tag are a
   team's own) */
export function pool() {
  return memo('pool', () => (D.plr || []).filter(eligible).map(candidate).filter(Boolean)
    .sort((a, b) => b.score - a.score || b.ppg - a.ppg || b.seasonPpg * b.seasonN - a.seasonPpg * a.seasonN || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0)));
}

/* when FPL expects him back: the date in his News ("Expected back 20 Dec", "Suspended until 19 Dec"), in the year that
   puts it nearest the deadline of the gameweek a claim is for (t null without the Matchweeks' deadlines); null without
   a date */
const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const dlOf = g => { const w = (D.mw || []).find(x => num(x.GW) === g); const t = w ? Date.parse(w['Deadline (UTC)']) : NaN; return isNaN(t) ? null : t; };
function backOn(news) {
  const m = /(?:back|until) (\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.exec(String(news || ''));
  if (!m) return null;
  const g0 = D.dlPassed ? D.gw + 1 : D.gw, ref = dlOf(g0) || dlOf(D.gw), text = +m[1] + ' ' + m[2].charAt(0).toUpperCase() + m[2].slice(1, 3).toLowerCase();
  if (ref == null) return { t: null, text };
  const y = new Date(ref).getUTCFullYear(), mo = MON[m[2].charAt(0).toUpperCase() + m[2].slice(1, 3).toLowerCase()];
  let t = Date.UTC(y, mo, +m[1]); if (t < ref - 120 * 864e5) t = Date.UTC(y + 1, mo, +m[1]);
  return { t, text };
}
/* out long term (rule 7): FPL has him injured, suspended, unavailable or not eligible with no return date, or a return
   date after the deadlines of more than CLAIM.outGws gameweeks from the one a claim is for; the words say which */
export function longOut(p) {
  const s = statusOf(p), news = String((p && p.News) || '').replace(/\s*[\u2013\u2014]\s*/g, ' - ').trim();
  if (!['i', 's', 'u', 'n'].includes(s)) return null;
  const b = backOn(news);
  if (b) {
    if (b.t == null) return null;   /* a return date and no deadlines to count it against: not out long term */
    const g0 = D.dlPassed ? D.gw + 1 : D.gw;
    let miss = 0; for (let g = g0; ; g++) { const t = dlOf(g); if (t == null || t >= b.t) break; miss++; }
    if (miss <= CLAIM.outGws) return null;
    return { miss, words: s === 'i' ? 'injured, back ' + b.text : s === 's' ? 'suspended until ' + b.text : s === 'n' ? 'not eligible until ' + b.text : 'unavailable until ' + b.text };
  }
  if (s === 'u') return { miss: null, words: news ? news.charAt(0).toLowerCase() + news.slice(1).replace(/\.$/, '') : 'unavailable' };
  return { miss: null, words: s === 'i' ? 'injured, unknown return' : s === 's' ? 'suspended' : 'not eligible' };
}

/* your fifteen as the scout compares them: points over his club's last CLAIM.recent finished gameweeks (a week without
   minutes counts 0), his starts in the last CLAIM.startsN, the season's points (Players); and his standing: FPL Draft's
   rank (Players' Draft rank) and his place at his position (posRank), his season's points a game over the gameweeks
   he played (apps of them) and its minutes, his role (form.js playerRole) and whether he is out long term */
export function squadOf(team) {
  return memo('sq|' + team, () => (D.ro || []).filter(r => r.Team === team).map(r => {
    const code = codeOf(r.Code), p = (D.plr || []).find(x => codeOf(x.Code) === code); if (!p) return null;
    const f = playerForm(code, 38), rec = f.gws.slice(-CLAIM.recent), l3 = f.gws.slice(-CLAIM.startsN), pl = f.gws.filter(x => x.played);
    const role = playerRole(code);
    return { code, name: p.Player, pos: p.Pos, club: p.Club, status: statusOf(p), pts4: rec.reduce((s, x) => s + x.pts, 0), m4: rec.length,
      starts: l3.reduce((s, x) => s + Math.min(x.starts, x.matches), 0), matches: l3.reduce((s, x) => s + x.matches, 0), season: num(p['Season pts']),
      rank: num(p['Draft rank']) || null, posRank: posRank(code), ppg: pl.length ? r2(pl.reduce((s, x) => s + x.pts, 0) / pl.length) : 0, apps: pl.length,
      mins: f.gws.reduce((s, x) => s + x.mins, 0), role: role ? role.key : null, roleWhy: role ? role.why : '', long: longOut(p),
      news: String(p.News || '').replace(/\s*[\u2013\u2014]\s*/g, ' - ').trim() };
  }).filter(Boolean));
}
/* rule 7, the one he would replace: of yours at his position he outscored over the last CLAIM.recent gameweeks (FPL
   Draft swaps like for like), only one who is also behind him on standing, with the reason (why):
     out    out long term (longOut): a natural suggestion;
     fringe out of the side (his role is Fringe: no minutes in his club's last 3, or at most 1 start and 2 sub
            appearances in 6): a natural suggestion;
     season otherwise both: (a) who he is does not hold him: FPL Draft ranked him outside the ROLE.posRank (20) best at
            his position, or not at least CLAIM.rankX (2) times as high as the free agent (his rank no more than half
            the free agent's); and (b) his season does not hold him: his points a game this season are no higher than the
            free agent's (to the one decimal the scout shows), or he has played under 1 / CLAIM.minsX (half) of the free
            agent's minutes.
   So a proven player in a dip (Palmer, 4th in FPL Draft's ranking, with Eze 42nd) is never the one while he is in the
   side or due back within CLAIM.outGws gameweeks. The natural ones first, then the weakest (fewest points over the last
   CLAIM.recent, then the fewest points a game this season, then the code) */
const KIND = { out: 0, fringe: 1, season: 2 };
function standing(c, m) {
  if (m.long) return 'out';
  if (m.role === 'fringe') return 'fringe';
  const held = m.posRank != null && m.posRank <= ROLE.posRank && m.rank && (!c.rank || CLAIM.rankX * m.rank <= c.rank);
  if (held) return null;
  if (r1(m.ppg) >= r1(c.seasonPpg) && m.mins * CLAIM.minsX >= c.mins) return null;
  return 'season';
}
const beaten = (c, mine) => mine.filter(m => m.pos === c.pos && m.pts4 < c.pts4).map(m => Object.assign({}, m, { why: standing(c, m) })).filter(m => m.why)
  .sort((a, b) => KIND[a.why] - KIND[b.why] || a.pts4 - b.pts4 || a.ppg - b.ppg || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));

export function claims(team) {
  return memo('cl|' + team, () => {
    const mine = squadOf(team), gap = gapOf(team);
    /* each free agent with the players of yours he passes every rule against (rules 6 and 7), the natural ones first */
    const fits = pool().map(c => ({ c, b: beaten(c, mine) })).filter(x => x.b.length);
    /* one to one: down the free agents by score, each takes his best remaining target (the first of his in rule 7's
       order nobody above him has taken), so each free agent and each player of yours is named once at most */
    const used = new Set(), pairs = [];
    fits.forEach(({ c, b }) => { const o = b.find(m => !used.has(m.code)); if (!o) return; used.add(o.code); pairs.push({ c, o }); });
    let top = pairs.slice(0, CLAIM.limit);
    /* none of the five plays your gap's position: the gap's best pair takes the last place */
    if (gap && top.length === CLAIM.limit && !top.some(x => x.c.pos === gap.pos)) {
      const fill = pairs.find(x => x.c.pos === gap.pos);
      if (fill) top = top.slice(0, CLAIM.limit - 1).concat(fill);
    }
    const list = top.map(({ c, o }) => Object.assign({}, c, { gap: !!gap && c.pos === gap.pos, out: Object.assign({}, o) }));
    return { list, gap, pool: fits.length };
  });
}
