/* data/form.js: player form, player roles, the in-form list and a manager's results, as pure functions of the engine's
   data (Parker, 4 Dec 2026: the W-W-L-D form on most screens, Starter / Rotation / Fringe / Injured beside the player
   cards, who has been performing lately under the matchup's fixtures). No DOM, no CSS, no import: everything is read
   from the engine's globals (D, num, fin, clubName, liveScoreOf, LAST_TAIL in core.js), so a screen calls these on
   every render and a live refresh changes the answer with nothing to clear. Every number returned is a count or a sum
   of rows in D: GW Stats (D.gwsByGw), Club Fixtures (D.cf), Players (D.plr), Rosters (D.ro), H2H Fixtures (D.fx).

   The contract (the screens build on these names and shapes):

   playerForm(code, n = 5) -> { gws: [{ gw, pts, mins, starts, played, matches, club }], total, avg, apps }
     gws: oldest to newest, the player's last n gameweeks in which the club he was at had a fixture and every one of
       its fixtures that gameweek is finished (a blank gameweek is skipped; the live gameweek counts only once his
       club's match, both matches in a double, is finished). pts, mins, starts: his GW Stats row (a double's row holds
       both matches); no row means he did not play (0, 0, 0). played: mins > 0. matches: his club's fixtures that
       gameweek (2 in a double). club: the club he played for that gameweek (a move shows in his rows).
     total: the sum of pts. avg: total / gws.length (null for an empty window). apps: the gameweeks with minutes.

   playerRole(code) -> { key, label, why, chance, counts, returning? } or null
     key: starter | rotation | fringe | returning | injured | doubt | suspended | unavailable.
     label: Starter | Rotation | Fringe | Returning | Injured | Doubt 75% (FPL's chance from News, else Doubt) |
       Suspended | Unavailable.
     why: one short line from real counts or FPL's own news: "Started 5 of Arsenal’s last 6", "Started Chelsea’s last
       3", "Started 4 of Man City’s last 6, 1 of the last 3", "Started 2 of Arsenal’s last 6, 3 sub appearances", "No
       starts in Aston Villa’s last 6, 6 sub appearances", "No minutes in Brentford’s last 3", "Started 3 of 4 since
       joining Everton", "Came off the bench in Leeds’ last match", "Back from 12 games out: 1 start since", "Back from
       2 games out: 3 starts, 2 sub appearances since", "Back from a ban: 1 start since", or the News text ("Thigh
       injury - Expected back 20 Dec"). No em or en dash ever (FPL's are made hyphens; the possessive is ’ as in the
       app's copy).
     chance: the percent a doubt's News gives (a number), else null.
     returning: on a doubt at ROLE.minChance (75%) or more who meets the Returning rule, { why, back } (the line and
       the counts below) for the player sheet to show after FPL's doubt chip; absent otherwise.
     counts: for a minutes role and Returning, { club, matches, starts, subs, mins, recent: { matches, starts, apps },
       gws, since } (recent: the last ROLE.recent matches of the window; gws: the gameweeks read; since: the first
       gameweek at his club when a move shows in his rows, else 0); Returning adds back: { out, from, gw, starts, subs,
       matches, before: { matches, starts }, rank, ban } (out: the matches of the absence, from its first gameweek to
       the one before gw, his return; starts, subs, matches: his since the return, gw included; before: his club's last
       ROLE.before matches before the absence and his starts in them; rank: posRank(code); ban: he was sent off (GW
       Stats RC) in the week before the absence, so the line says "Back from a ban"); null for an availability role.
     Availability wins: FPL's Status (Players tab, else Rosters) i is injured, d doubt, s suspended, u (left or loaned)
     and n (not eligible) unavailable. Only an available player (a, or no status) gets a minutes role, read from his
     current club's last ROLE.matches finished matches (whole gameweeks, so a double at the edge can make it 7), never
     before he joined the club (a GW Stats row at another club marks a move), with the last ROLE.recent of them as the
     recent part (proposal, 4 Dec 2026):
       Fringe:   no minutes in the last 3, or under a third of the 6 started and under half off the bench (at most 1
                 start and 2 sub appearances in 6). Read first, on every match of the window.
       Starter:  started every one of the last 3, or at least two thirds of the 6 (4 of 6) and of the last 3 (2 of 3).
       Rotation: the rest (2 or 3 starts in 6; 3 or more sub appearances; a starter who started 1 of the last 3).
     A match without a minute is an absence, not a benching (Parker's review, 8 Dec 2026: Rice, 11 starts, then 0, then
     29 off the bench, then 90, was Rotation, "Started 4 of Arsenal's last 6, 1 of the last 3"): it cannot count toward
     Rotation. So Starter is also read on the matches he played (an appearance: a start or a sub appearance), the
     window's absences left out: he started every one of his last 3 appearances in it, or at least two thirds of his
     appearances in it and of his last 3 (ROLE.recent) of them. And a full 90 in his club's latest match (every match of
     the latest gameweek started, 90 minutes a match) clears Rotation for a player who started two thirds of his
     appearances: Rice at GW14 (4 starts in 5 appearances, then 90) is a Starter, "Started 4 of Arsenal's last 6, 1 sub
     appearance". A 90 does not make a starter of a player who mostly comes off the bench (2 starts and 4 sub
     appearances in 6 stays Rotation, so the line never contradicts the label). Fringe still counts a match without a
     minute: no minutes lately is what Fringe says.
     ROLE.recent = 0 turns the recent part off (starter 4 of 6, or two thirds of his appearances; rotation 2 of 6 or 3
     sub appearances; fringe the rest).
     A sub appearance is a match with minutes and no start; in a double it counts only what the row proves (no start
     and more than 90 minutes is two; a start and more than 90 minutes is one more), as FPL credits at most 90 a match.
     null when nobody has the code, or when an available player's club has no finished match to read (the season not
     yet started, or a signing yet to play a match for his new club).

     Returning (Parker, 7 Dec 2026: "take into account who the player is ... he's rehabbing, I don't think he's a
     rotation player"; then "disappears once they have started 3 of the last 5"): back from an absence with his
     minutes still managed. It comes before the window's role, and every one of these holds, read from his current
     club's finished gameweeks since he joined:
       1. FPL lists him available. FPL's flag comes first: a doubt is Doubt (DOUBT 75% like every doubt), and at
          ROLE.minChance (75%) or more it carries the Returning line (returning, above) for the player sheet, after
          FPL's doubt chip; injured, suspended and unavailable stay what FPL says.
       2. An absence: ROLE.absence (2) or more of his club's matches in a row without a minute, the whole season so far
          included; a single week out (a rest) is passed over. He has played since: in such a run now, he is not back.
          After a red card (GW Stats RC) in his club's last finished week before it, the absence is a ban: the label
          stays Returning, the line says "Back from a ban".
       3. It holds from his return until he has started ROLE.back (3 of his club's last 5) matches: at no finished week
          from his return on have his starts in his club's last 5 matches up to it (whole gameweeks, newest first
          until there are 5, so a double at the edge can make it 6) reached 3. Only starts from his return on count:
          the absence's matches and any before it that are among the 5 count as matches he did not start, so a
          starter back from 2 games out (started, started, out, out, started) is Returning on his return, not
          already done with it. Once the 3 are reached it is over for good (until another absence) and his window
          says his role. No minutes are asked of a start.
       4. Not for ever (the manager, 7 Dec 2026: a player back since GW3 with 8 sub appearances is a rotation player
          now, not rehabbing): once ROLE.lasts (6) of his club's matches have passed since his return, the return's
          own included as the line counts them ("1 start since" on the week he is back), the normal roles apply. So
          it holds for at most his first 5 matches back (a double can take it from 5 to 7 in one week).
       5. Who he is: a regular starter before the absence (2 of his club's last ROLE.before, 3, matches before it
          started, the Starter share), or among the ROLE.posRank (20) best at his position in FPL Draft's pre-season
          ranking (Players' Draft rank). Twenty is one a club; on the demo at GW14, 56 of the 66 top-20s at their
          position with 3 or more appearances started two thirds of them (85%), against 19 of 30 at 21 to 30 (63%) and
          28 of 52 at 41 to 60 (54%).
       6. Not dropped: when ROLE.recent (3) matches or more have gone since his return, he started one of the last 3
          (read each time: a start again brings Returning back, unless 3 or 4 has ended it).
     Rotation stays for a fit player who lost his place with no absence behind it (or 6 matches or more ago, or
     dropped since his return); Fringe as before.

   posRank(code) -> his place at his position in FPL Draft's pre-season ranking (Players' Draft rank), 1 the best, or
     null without a rank.

   inForm(codes, { n = 4, limit = 6 } = {}) -> [{ code, name, club, pos, owner, pts, gws, mins }]
     The given players (codes: an array or any iterable of player codes, or one code; null or undefined means every
     rostered player; each code once) by points over their last n gameweeks (playerForm(code, n)), most first; ties
     by minutes in the window, then season points (the Players tab), then code. gws: his points per gameweek, oldest
     to newest. owner: the rostered team, '' for a free agent. A player without minutes in the window is left out.
     limit: the most returned (null or 0 for all).

   teamForm(team, n = 5) -> [{ gw, res, me, op, opp, prov, prior }]
     A manager's last n results, oldest to newest, exactly the ones formOf(team) turns into letters: every finished H2H
     fixture, plus the current one once the gameweek is provisionally over (D.provOver), scored as formOf and the table
     score it (the higher of the sheet's points and the live score). res W, D or L; me and op the two scores; opp the
     other team; prov true for the provisional one. prior true marks a result carried in from last season's tail
     (LAST_TAIL in core.js, which formOf puts in front of this season's results while a team has fewer than five):
     gw, me, op and opp are null on those, since the tail has letters only. So teamForm(team).map(r => r.res).join('')
     is always formOf(team) without its leading dashes (n = 5, formOf's length).

   Also exported: ROLE (the thresholds below) and ROLE_KEYS (the eight keys).
   On window.MW.form for the console. Tests: tests/app-form-roles.js, tests/app-players9.js (Returning; it prints the
   top 20 shares above for the demo it runs on). */

/* the role thresholds (proposal, 4 Dec 2026): the window and its recent part in matches, then ratios [a, b] (a/b of the
   matches), compared in whole numbers; then Returning's (7 Dec 2026): the absence in matches, the starts in his
   club's last matches that end it [starts, matches], the matches since the return that end it, the matches read
   before the absence, the place at his position, the lowest chance of a doubt whose sheet carries the Returning line */
export const ROLE = { matches: 6, recent: 3, starter: [2, 3], rotation: [1, 3], bench: [1, 2],
  absence: 2, back: [3, 5], lasts: 6, before: 3, posRank: 20, minChance: 75 };
export const ROLE_KEYS = ['starter', 'rotation', 'fringe', 'returning', 'injured', 'doubt', 'suspended', 'unavailable'];
const LABEL = { starter: 'Starter', rotation: 'Rotation', fringe: 'Fringe', returning: 'Returning', injured: 'Injured', doubt: 'Doubt', suspended: 'Suspended', unavailable: 'Unavailable' };

const codeOf = c => String(c == null ? '' : c).replace(/\.0$/, '');
const noDash = s => String(s == null ? '' : s).replace(/\s*[\u2013\u2014]\s*/g, ' - ').replace(/\s+/g, ' ').trim();
const nameOfClub = c => (typeof clubName === 'function' ? clubName(c) : c) || c;
const poss = s => s + (/s$/i.test(s) ? '\u2019' : '\u2019s');

/* the clubs' fixtures by gameweek: club|gw -> { n: fixtures, done: finished }. Built per call: D.cf is a few hundred rows */
function fixtureIndex() {
  const m = {};
  (D.cf || []).forEach(f => {
    const g = num(f.GW); if (!g) return;
    [f.Home, f.Away].forEach(c => { if (!c) return; const o = m[c + '|' + g] || (m[c + '|' + g] = { n: 0, done: 0 }); o.n++; if (fin(f.Finished)) o.done++; });
  });
  return m;
}
/* a gameweek counts for a club when it had a fixture and all of them are finished (never past the current gameweek) */
const doneFor = (ix, c, g) => { const o = ix[c + '|' + g]; return g <= D.gw && !!o && o.done === o.n ? o.n : 0; };

function playerRow(code) {
  return (D.plr || []).find(p => codeOf(p.Code) === code) || (D.ro || []).find(p => codeOf(p.Code) === code) || null;
}
/* a player's GW Stats rows by gameweek, his current club, and the first gameweek at it when his rows show a move */
function trail(code) {
  const rows = {}, gws = [];
  Object.keys(D.gwsByGw || {}).forEach(g => { const r = (D.gwsByGw[g] || {})[code]; if (r) { rows[num(g)] = r; gws.push(num(g)); } });
  gws.sort((a, b) => a - b);
  const p = playerRow(code);
  const club = (p && p.Club) || (gws.length ? rows[gws[gws.length - 1]].Club : '') || '';
  if (!p && !gws.length) return null;
  let lastOther = 0; gws.forEach(g => { const c = rows[g].Club; if (c && c !== club) lastOther = g; });
  const since = lastOther ? lastOther + 1 : 0;
  /* the club he was at in a gameweek: his row's, else (before the move) the nearest earlier row's, else his current club */
  const clubAt = g => {
    if (rows[g] && rows[g].Club) return rows[g].Club;
    if (since && g < since) { let c = ''; gws.forEach(x => { if (x <= g && rows[x].Club) c = rows[x].Club; }); return c || rows[gws[0]].Club || club; }
    return club;
  };
  return { p, rows, club, since, clubAt };
}

export function playerForm(code, n = 5) {
  code = codeOf(code);
  const out = { gws: [], total: 0, avg: null, apps: 0 };
  const t = trail(code); if (!t || !(n > 0)) return out;
  const ix = fixtureIndex();
  for (let g = D.gw; g >= 1 && out.gws.length < n; g--) {
    const c = t.clubAt(g), k = doneFor(ix, c, g); if (!k) continue;
    const r = t.rows[g], mins = r ? num(r.Mins) : 0;
    out.gws.unshift({ gw: g, pts: r ? num(r.Pts) : 0, mins, starts: r ? num(r.Starts) : 0, played: mins > 0, matches: k, club: c });
  }
  out.gws.forEach(x => { out.total += x.pts; if (x.played) out.apps++; });
  out.avg = out.gws.length ? out.total / out.gws.length : null;
  return out;
}

/* starts and the sub appearances a row proves, for k matches in its gameweek (FPL credits at most 90 minutes a match) */
function appsOf(r, k) {
  const mins = r ? num(r.Mins) : 0, st = Math.min(r ? num(r.Starts) : 0, k);
  let sub = 0;
  if (mins > 0 && st < k) sub = st === 0 ? (mins > 90 ? 2 : 1) : (mins > 90 * st ? 1 : 0);
  return { st, sub: Math.min(sub, k - st), mins };
}
const atLeast = (x, m, r) => x * r[1] >= m * r[0];
/* the role from the counts: x = { m, s, subs, m3, s3, a3, p, p3, ps3, full } (the window, its recent part, then the
   matches he played: p appearances in the window, ps3 starts in his last p3 of them, full a full 90 in the latest).
   Fringe first, on every match; then Starter on the matches he played (a match without a minute is an absence, never
   a benching: Parker's review, 8 Dec 2026). With no absence in the window this is the 4 Dec rule exactly: p is m, and
   his last appearances are the club's last matches */
function roleKey(x) {
  const R = ROLE.recent > 0;
  if ((R && x.a3 === 0) || (!atLeast(x.s, x.m, ROLE.rotation) && !atLeast(x.subs, x.m, ROLE.bench))) return 'fringe';
  if ((R && x.s3 === x.m3) || (atLeast(x.s, x.m, ROLE.starter) && (!R || atLeast(x.s3, x.m3, ROLE.starter)))) return 'starter';
  if ((R && x.p3 > 0 && x.ps3 === x.p3) || (x.p > 0 && atLeast(x.s, x.p, ROLE.starter) && (!R || x.full || atLeast(x.ps3, x.p3, ROLE.starter)))) return 'starter';
  return 'rotation';
}
/* the line under the role: the counts that decided it, nothing else */
function roleLine(key, c, x, joined) {
  const cn = nameOfClub(c), m = x.m, s = x.s, subs = x.subs;
  if (m === 1) { const w = poss(cn) + ' last match'; return s ? 'Started ' + w : subs ? 'Came off the bench in ' + w : 'No minutes in ' + w; }
  const tail = subs ? ', ' + subs + ' sub appearance' + (subs === 1 ? '' : 's') : '';
  const of = joined ? m + ' since joining ' + cn : poss(cn) + ' last ' + m;
  const span = joined ? m + ' matches since joining ' + cn : poss(cn) + ' last ' + m;
  const R = ROLE.recent > 0 && x.m3 < m;
  if (key === 'starter' && R && x.s3 === x.m3 && !atLeast(s, m, ROLE.starter)) return 'Started ' + poss(cn) + ' last ' + x.m3;   /* back in the side */
  if (key === 'rotation' && R && atLeast(s, m, ROLE.starter)) return 'Started ' + s + ' of ' + of + ', ' + x.s3 + ' of the last ' + x.m3;   /* a starter, lately less */
  if (key === 'fringe' && R && x.a3 === 0 && (s || subs)) return 'No minutes in ' + poss(cn) + ' last ' + x.m3;   /* played earlier, not lately */
  if (s) return 'Started ' + s + ' of ' + of + tail;
  return subs ? 'No starts in ' + span + tail : 'No minutes in ' + span;
}

/* his place at his position in FPL Draft's pre-season ranking (the Players tab's Draft rank, 1 the best): 1 plus how
   many players at his position FPL ranked above him; null without a rank. The sorted ranks are kept per Players tab
   (a reload replaces the tab, and with it this) */
let POSR = { plr: null, m: {} };
export function posRank(code) {
  const p = (D.plr || []).find(x => codeOf(x.Code) === codeOf(code)), r = p ? num(p['Draft rank']) : 0;
  if (!(r > 0) || !p.Pos) return null;
  if (POSR.plr !== D.plr) {
    const m = {};
    (D.plr || []).forEach(x => { const v = num(x['Draft rank']); if (v > 0 && x.Pos) (m[x.Pos] = m[x.Pos] || []).push(v); });
    Object.keys(m).forEach(k => m[k].sort((a, b) => a - b));
    POSR = { plr: D.plr, m };
  }
  const a = POSR.m[p.Pos] || []; let i = 0; while (i < a.length && a[i] < r) i++;
  return i + 1;
}

/* his current club's last finished matches, never before he joined it, newest first; the first gameweeks read, up to
   ROLE.recent matches, are the recent part. The matches he played: p his appearances in the window (starts and sub
   appearances; a match without a minute is an absence), ps3 his starts in his last p3 of them (whole gameweeks, up to
   ROLE.recent), full: every match of the latest gameweek started and 90 minutes a match */
function windowOf(t, ix) {
  const gws = [], x = { m: 0, s: 0, subs: 0, mins: 0, m3: 0, s3: 0, a3: 0, p: 0, p3: 0, ps3: 0, full: false };
  let joined = false;
  for (let g = D.gw; g >= 1 && x.m < ROLE.matches; g--) {
    if (t.since && g < t.since) { joined = true; break; }
    const k = doneFor(ix, t.club, g); if (!k) continue;
    const a = appsOf(t.rows[g], k), app = a.st + a.sub;
    if (!x.m) x.full = a.st === k && a.mins >= 90 * k;
    if (x.m3 < ROLE.recent) { x.m3 += k; x.s3 += a.st; x.a3 += app; }
    if (app && x.p3 < ROLE.recent) { x.p3 += app; x.ps3 += a.st; }
    gws.unshift(g); x.m += k; x.s += a.st; x.subs += a.sub; x.mins += a.mins; x.p += app;
  }
  return { x, gws, joined: joined && x.m < ROLE.matches };
}

/* Returning (the rule in the header): his current club's finished gameweeks since he joined, oldest first; the
   absence he is back from, or null */
function comeback(t, ix, code) {
  const w = [];
  for (let g = Math.max(1, t.since); g <= D.gw; g++) { const k = doneFor(ix, t.club, g); if (!k) continue; const a = appsOf(t.rows[g], k); w.push({ g, k, st: a.st, sub: a.sub, mins: a.mins }); }
  /* the latest run of weeks without a minute that is ROLE.absence matches or more, newest first; none while he is in
     one (out now), a shorter run (a week rested) is passed over */
  let ret = -1, from = -1, out = 0;
  for (let i = w.length - 1; i >= 0;) {
    if (w[i].mins > 0) { i--; continue; }
    let j = i, n = 0; while (j >= 0 && w[j].mins === 0) { n += w[j].k; j--; }
    if (n >= ROLE.absence) { if (i === w.length - 1) return null; ret = i + 1; from = j + 1; out = n; break; }
    i = j;
  }
  if (ret < 0) return null;
  const since = w.slice(ret);
  /* not for ever: ROLE.lasts of his club's matches since the return (that week included) and the normal roles apply */
  if (since.reduce((s, x) => s + x.k, 0) >= ROLE.lasts) return null;
  /* it holds until he has started ROLE.back[0] of his club's last ROLE.back[1] matches: at each finished week from his
     return on, his starts from the return on among the last ROLE.back[1] matches up to it (whole gameweeks, newest
     first; the absence and the weeks before it fill the rest as matches he did not start); once they reach
     ROLE.back[0], it is over */
  for (let i = ret; i < w.length; i++) {
    let m = 0, s = 0;
    for (let j = i; j >= 0 && m < ROLE.back[1]; j--) { m += w[j].k; if (j >= ret) s += w[j].st; }
    if (s >= ROLE.back[0]) return null;
  }
  /* dropped since: ROLE.recent matches or more since his return, and no start in the last ROLE.recent of them (he has
     lost his place, which his minutes role says); off with the recent part (ROLE.recent = 0) */
  let dm = 0, ds = 0;
  for (let i = since.length - 1; i >= 0 && dm < ROLE.recent; i--) { dm += since[i].k; ds += since[i].st; }
  if (ROLE.recent > 0 && dm >= ROLE.recent && !ds) return null;
  /* who he is: a regular starter before it (ROLE.starter of his club's last ROLE.before matches before the absence),
     or FPL Draft ranked him among the ROLE.posRank best at his position */
  let bm = 0, bs = 0;
  for (let i = from - 1; i >= 0 && bm < ROLE.before; i--) { bm += w[i].k; bs += w[i].st; }
  const rank = posRank(code), regular = bm > 0 && atLeast(bs, bm, ROLE.starter);
  if (!regular && !(rank != null && rank <= ROLE.posRank)) return null;
  /* a ban, not an injury: he was sent off (GW Stats RC) in his club's last finished week before the absence */
  const pre = from > 0 ? t.rows[w[from - 1].g] : null, ban = !!pre && num(pre.RC) > 0;
  return { out, gw: w[ret].g, from: w[from].g, starts: since.reduce((s, x) => s + x.st, 0), subs: since.reduce((s, x) => s + x.sub, 0),
    matches: since.reduce((s, x) => s + x.k, 0), before: { matches: bm, starts: bs }, rank, ban };
}
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
function backLine(b) {
  const since = [b.starts ? plural(b.starts, 'start') : '', b.subs ? plural(b.subs, 'sub appearance') : ''].filter(Boolean).join(', ');
  return (b.ban ? 'Back from a ban: ' : 'Back from ' + plural(b.out, 'game') + ' out: ') + since + ' since';
}

/* the rights-clean mode's words (ui.js say, inlined: this file imports nothing): off, FPL is named as the source of a
   flag; on (league.json brand.clean), the flag alone */
const cleanWords = () => typeof LEAGUE !== 'undefined' && !!LEAGUE && !!LEAGUE.brand && LEAGUE.brand.clean === true;
const per = (ours, cl) => (cleanWords() ? cl : ours);
export function playerRole(code) {
  code = codeOf(code);
  const p = playerRow(code), t = trail(code); if (!t) return null;
  const st = String((p && p.Status) || 'a').trim().toLowerCase(), news = noDash(p && p.News);
  const out = (key, why, chance) => ({ key, label: key === 'doubt' && chance != null ? 'Doubt ' + chance + '%' : LABEL[key], why, chance: chance == null ? null : chance, counts: null });
  if (st === 'i') return out('injured', news || per('Flagged injured by FPL', 'Flagged injured'));
  if (st === 's') return out('suspended', news || per('Suspended, per FPL', 'Suspended'));
  if (st === 'u') return out('unavailable', news || per('Flagged unavailable by FPL', 'Flagged unavailable'));
  if (st === 'n') return out('unavailable', news || per('Not eligible to play, per FPL', 'Not eligible to play'));
  const ix = fixtureIndex(), club = t.club, W = windowOf(t, ix), x = W.x;
  const counts = () => ({ club, matches: x.m, starts: x.s, subs: x.subs, mins: x.mins, recent: { matches: x.m3, starts: x.s3, apps: x.a3 }, gws: W.gws, since: t.since });
  /* back from an absence, his minutes still managed: Returning, whatever the window alone would say */
  const b = x.m ? comeback(t, ix, code) : null;
  /* FPL's flag first: a doubt is Doubt; at ROLE.minChance or more it carries the Returning line for the player sheet */
  if (st === 'd') {
    const m = /(\d{1,3})\s*% chance/i.exec(news) || /(\d{1,3})\s*%/.exec(news), chance = m ? +m[1] : null, r = out('doubt', news || per('Flagged doubtful by FPL', 'Flagged doubtful'), chance);
    if (b && chance != null && chance >= ROLE.minChance) r.returning = { why: backLine(b), back: b };
    return r;
  }
  if (b) return { key: 'returning', label: LABEL.returning, why: backLine(b), chance: null, counts: Object.assign(counts(), { back: b }) };
  if (!x.m) return null;
  const key = roleKey(x);
  return { key, label: LABEL[key], why: roleLine(key, club, x, W.joined), chance: null, counts: counts() };
}

export function inForm(codes, { n = 4, limit = 6 } = {}) {
  const list = codes == null ? (D.ro || []).map(r => r.Code) : typeof codes === 'object' ? Array.from(codes) : [codes];
  const seen = new Set(), out = [];
  list.forEach(c => {
    c = codeOf(c); if (!c || seen.has(c)) return; seen.add(c);
    const f = playerForm(c, n), mins = f.gws.reduce((s, x) => s + x.mins, 0); if (!mins) return;
    const p = playerRow(c) || {}, ro = (D.ro || []).find(r => codeOf(r.Code) === c);
    out.push({ code: c, name: p.Player || '', club: p.Club || '', pos: p.Pos || '', owner: ro ? ro.Team : '', pts: f.total, gws: f.gws.map(x => x.pts), mins, _season: num(p['Season pts']) });
  });
  out.sort((a, b) => b.pts - a.pts || b.mins - a.mins || b._season - a._season || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  out.forEach(x => { delete x._season; });
  return limit == null || !(limit > 0) ? out : out.slice(0, limit);
}

export function teamForm(team, n = 5) {
  /* formOf's own filter, order and scoring (core.js, src-prod/v10.js) */
  const provFx = f => D.provOver && num(f.GW) === D.gw && !fin(f.Finished);
  const all = (D.fx || []).filter(f => (fin(f.Finished) || provFx(f)) && (f.Home === team || f.Away === team)).sort((a, b) => num(a.GW) - num(b.GW)).map(f => {
    /* scored as the table scores it: the engine's openPts (the larger of the Sheet's figure and the live sum; the live
       sum alone, below zero or not, while the Sheet has none: 19 Dec 2026) */
    const open = (raw, t) => (typeof openPts === 'function' ? openPts(raw, t) : Math.max(raw, liveScoreOf(t)));
    const p = provFx(f), hs = p ? open(num(f['Home pts']), f.Home) : num(f['Home pts']), as2 = p ? open(num(f['Away pts']), f.Away) : num(f['Away pts']);
    const home = f.Home === team, me = home ? hs : as2, op = home ? as2 : hs;
    return { gw: num(f.GW), res: me > op ? 'W' : me < op ? 'L' : 'D', me, op, opp: home ? f.Away : f.Home, prov: !!p, prior: false };
  });
  if (!(n > 0)) return [];
  const last = all.slice(-n), need = n - last.length;
  if (need <= 0) return last;
  const tail = String((typeof LAST_TAIL !== 'undefined' && LAST_TAIL && LAST_TAIL[team]) || '').slice(-need);
  return [...tail].map(res => ({ gw: null, res, me: null, op: null, opp: null, prov: false, prior: true })).concat(last);
}
