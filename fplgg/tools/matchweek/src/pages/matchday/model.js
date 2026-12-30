/* matchday/model.js: the numbers behind every Matchday screen, read from the engine (core.js) and memoised per data load.
   Nothing here invents a figure: scores are mscore(), win chance is hpWin() rounded once by mpxWinPct(), projections are
   teamProj()/projOf()/hpLive(), xP is teamXP()/teamXPBlend() for teams and xpOf() per player (0 for a player with 0 minutes),
   auto-subs are autoSubs(), the series is series() after buildH2H(). */
import * as UI from '../../ui.js';
import { inForm, playerRole } from '../../data/form.js';
import { FORM_N } from '../../kit.js';

/* ---------- speed: autoSubs is a pure function of the loaded data, but the engine recomputes it on every call
   (hpWin alone asks for it ~8 times). Production (v12-look) memoised it per data load; core.gen.js lost that wrapper
   with the old UI, so it is restored here, transparently: same results, copies handed out, cache keyed on the data. ---------- */
(function memoAutoSubs() {
  if (typeof autoSubs !== 'function' || autoSubs.__mdMemo) return;
  const base = autoSubs;
  let key = null, cache = new Map();
  const wrapped = function (team, likely) {
    const k = [D.ro, D.gwsByGw, D.cf, D.fx, D.gw, D.dlPassed, D.provOver, D.pbonus, D.predCur, D.gl];
    if (!key || k.some((v, i) => v !== key[i])) { key = k; cache = new Map(); }
    const ck = team + '|' + (likely ? 1 : 0);
    let c = cache.get(ck);
    if (!c) { c = base(team, likely); cache.set(ck, c); }
    return { xi: c.xi.slice(), subs: c.subs.slice() };
  };
  wrapped.__mdMemo = 1;
  autoSubs = wrapped; // eslint-disable-line no-global-assign
})();

/* ---------- per-load memo for this area ---------- */
let KEY = null, MEMO = new Map();
function fresh() {
  const k = [D.ro, D.fx, D.cf, D.gwsByGw, D.pbonus, D.provOver, D.dlPassed, D.gw, D.predCur, D.st, LOADED_AT, (typeof planId === 'function' ? planId() : '')];   /* and your lineup plan (wave 16) */
  if (!KEY || k.some((v, i) => v !== KEY[i])) {
    KEY = k; MEMO = new Map();
    /* series() reads LIVEH2H, which only buildH2H() fills (the old renderGW called it on every render) */
    try { buildH2H(); } catch (e) { }
  }
}
export function memo(key, fn) { fresh(); if (!MEMO.has(key)) MEMO.set(key, fn()); return MEMO.get(key); }

/* ---------- small formatting ---------- */
/* one home for a written number (ui.js, 19 Dec 2026): the minus sign below zero */
export const f1 = UI.f1;
export const int = UI.int;
const sgn = UI.sgn, minus = UI.minus;
const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const tTime = d => UI.hm(d);
export const tWd = d => UI.wd(d);
/* kick-off label: time only if today, weekday + time otherwise ("3:30pm", "Sun 1pm") */
export function tKo(d) { if (!d) return ''; return sameDay(d, new Date()) ? tTime(d) : UI.dayHm(d); }
export const tShort = tKo;
export const tDayLong = d => d ? d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' }) : '';
export const dayKey = d => d ? d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() : '';

/* projections exist whenever the engine produces them: FPL's forecast, or the house model (v12 epOf), which works
   from history and, before any, from draft-rank priors. Hidden only if every team projects to nothing. */
export const hasProj = () => memo('hasproj', () => !!(D.hasEP || gwFx().some(f => teamProj(f.Home) > 0 || teamProj(f.Away) > 0)));

/* ---------- the gameweek ---------- */
export const gwFx = () => memo('gwfx', () => (D.fx || []).filter(f => num(f.GW) === D.gw));
export const gwCf = (g = D.gw) => memo('cf|' + g, () => (D.cf || []).filter(x => num(x.GW) === g)
  .slice().sort((a, b) => String(a['Kickoff (UTC)']).localeCompare(String(b['Kickoff (UTC)']))));
export const koOf = x => dt(x && x['Kickoff (UTC)']);
export const clubFx = club => gwCf().filter(x => x.Home === club || x.Away === club);
export const hasScore = x => x && x['Home goals'] !== '' && x['Home goals'] !== undefined && x['Home goals'] !== null;
export const liveFx = x => fin(x.Started) && !fin(x.Finished);

/* the week's phase: pre (deadline ahead), locked (deadline passed, nothing kicked off), live, prov (all PL games over,
   FPL not closed), ft (every matchup marked finished), none (no fixtures for this gameweek). The state is UI.weekState(),
   the one function every screen reads (wave 11); this is its Matchday spelling ('final' is 'ft') */
export function phase() {
  return memo('phase', () => { const s = UI.weekState(); return s === 'final' ? 'ft' : s; });
}
export const deadline = () => gwDeadline(D.gw);

/* ---------- a player this gameweek ---------- */
export function pl(p) {
  if (!p) return null;
  if (typeof p !== 'object') p = UI.player(p);
  if (!p) return null;
  return memo('pl|' + p.Code + '|' + (p.Team || ''), () => {
    const code = String(p.Code), fxs = clubFx(p.Club);
    const started = fxs.some(x => fin(x.Started)), finished = fxs.length > 0 && fxs.every(x => fin(x.Finished));
    const live = started && !finished;
    const row = (D.gwsCur || {})[code] || null;
    const mins = row ? num(row.Mins) : num(p['GW mins']);
    const pb = (D.pbonus || {})[code] || 0;
    const pts = num(p['GW pts']) + pb;
    const e = epOf(code);
    const hl = started ? hpLive(p) : null;
    const now = fxs.find(liveFx) || null;
    const nextUp = fxs.find(x => !fin(x.Started)) || null;
    const status = String(p.Status || 'a');
    return {
      p, code, team: p.Team, pos: p.Pos, club: p.Club, fxs, dgw: fxs.length > 1, blank: !fxs.length,
      started, finished, live, mins, pts, pb, row,
      proj: e === null ? null : e,                 /* PROJ: frozen pre-match projection */
      final: started ? hl.pts : (e === null ? 0 : e), /* contribution to PROJ FINAL (= projOf) */
      rem: started ? hl.rem : (e === null ? 0 : e),
      st: hl ? hl.state : (fxs.length ? 'pre' : 'blank'),
      sent: !!(hl && hl.sent),                     /* shown a red card while his match is on: off the pitch, nothing more to earn (hpLive, 19 Dec 2026) */
      xp: started && row ? (num(row.Mins) > 0 ? xpOf(row) : 0) : null, /* 0 minutes deserves 0 (xpOf alone would add expected DefCon) */
      minute: now ? Math.round(num(now.Mins)) : null,
      ko: nextUp ? koOf(nextUp) : (fxs[0] ? koOf(fxs[0]) : null),
      fx: now || nextUp || fxs[fxs.length - 1] || null,
      status, doubt: status === 'd', out: 'isun'.includes(status) && status !== '', chance: UI.chance(p),
      news: String(p.News || ''),
    };
  });
}
/* the bubble a player wears: banked (white), live (green), projected (dashed) */
export function bubble(x, mode) {
  if (!x) return { cls: 'pj', txt: '-' };
  if (mode === 'xp' && x.started && x.xp !== null) return { cls: 'xp', txt: f1(x.xp) };
  if (x.blank) return { cls: 'pj', txt: '-' };
  if (!x.started) return { cls: 'pj', txt: x.proj === null ? '-' : f1(x.proj) };
  return { cls: x.finished ? 'bk' : 'lv', txt: int(x.pts) };
}
/* the short line under a player: kick-off, minute, FT, not on yet. A finished match he did not play says FT too, with
   dnp set, so the card wears the red "!" and the words go to its label and the Bench card (Parker's rule: the line
   under a card is only the kick-off, the minute or FT) */
export function statusLine(x, compact) {
  if (!x) return { t: '', live: false };
  if (x.blank) return { t: 'No match', live: false };
  if (!x.started) return { t: compact ? tShort(x.ko) : tKo(x.ko), live: false };
  if (x.finished) return { t: 'FT', live: false, dnp: !(x.mins > 0) };
  /* a suspended player is not on the bench waiting: he cannot play (the first-look review, 7 Dec 2026) */
  if ((x.st === 'bench' || (x.mins <= 0 && x.minute !== null)) && x.status === 's') return { t: 'suspended', live: false };
  if (x.st === 'bench' || (x.mins <= 0 && x.minute !== null)) return { t: 'not on yet', live: true };
  if (x.st === 'off') return { t: (x.sent ? 'sent off · ' : 'off · ') + x.mins + '’', live: false, sent: !!x.sent };
  if (x.st === 'pre') return { t: compact ? tShort(x.ko) : tKo(x.ko), live: false }; /* second leg of a double still to come */
  return { t: (x.minute !== null ? x.minute : x.mins) + '’', live: true };
}
export const fxLabel = x => x ? x.Home + ' v ' + x.Away : '';

/* ---------- a team this gameweek ---------- */
export function team(t) {
  if (UI.isAvgT(t)) return memo('team|' + t, () => avgTeam(t));
  return memo('team|' + t, () => {
    const as = autoSubs(t, true), lk = autoSubs(t, false);
    const xi = as.xi, xiL = lk.xi;
    const players = xi.map(pl);
    const split = hpLiveSplit(t);
    const left = mpxLeft(t);
    const toPlay = players.filter(x => x.st === 'pre');
    const playing = players.filter(x => x.live && x.st === 'live');
    const done = players.filter(x => x.started && x.st !== 'pre');
    const inn = new Set(as.subs.map(s => String(s.inn.Code)));
    const bench = benchOf(t).filter(b => !inn.has(String(b.Code))).concat(as.subs.map(s => s.out));
    return {
      t, xi, xiL, players, bench, subs: as.subs, lockedSubs: lk.subs,
      proj: teamProj(t), split, left, toPlay, playing, done,
      /* the engine's own team xP (the full-time line, as the old app showed it) and its xP-or-projection blend */
      xp: D.hasXP ? teamXP(t) : null, xpBlend: D.hasXP ? teamXPBlend(t) : null,
      /* xP of the effective XI players who have actually played (the live "so far" figure) */
      xpPlayed: D.hasXP ? players.reduce((s2, x) => s2 + (x.started && x.mins > 0 ? x.xp || 0 : 0), 0) : null,
      form: formation(xi).replace(/-/g, '-'),
      rec: mpxRecord(t),
    };
  });
}

/* the average team (an odd league): FPL Draft adds one that scores the league's average for the gameweek. It has no
   XI; its figures are the means over every real team (the engine's AVG wrappers give the score, the projection and the
   live split; the counts here are the mean of the teams' counts, one decimal, as a mean reads) */
function avgTeam(t) {
  const real = Object.keys(TEAMS).map(team), n = real.length || 1, mean = fn => real.reduce((s, T) => s + fn(T), 0) / n;
  const fz = real.map(frozenProj);
  return { t, avg: true, xi: [], xiL: [], players: [], bench: [], subs: [], lockedSubs: [], toPlay: [], playing: [], done: [],
    proj: teamProj(t), split: hpLiveSplit(t), left: null, form: '', rec: null,
    toPlayN: mean(T => T.toPlay.length), playingN: mean(T => T.playing.length), benchN: mean(benchPts),
    frozen: real.length && fz.every(v => v !== null) ? fz.reduce((s, v) => s + v, 0) / n : null,
    xp: D.hasXP ? mean(T => T.xp || 0) : null, xpBlend: D.hasXP ? mean(T => T.xpBlend || 0) : null, xpPlayed: D.hasXP ? mean(T => T.xpPlayed || 0) : null };
}
/* a count for the cards: the average team's is its mean, one decimal */
const cnt = (T, k) => (T.avg ? f1(T[k + 'N']) : T[k].length);

/* ---------- a matchup ---------- */
export function mx(i) {
  const fx = gwFx(); const f = fx[i]; if (!f) return null;
  const me = UI.you();
  return memo('mx|' + i + '|' + me, () => {
    const mine = me === f.Home || me === f.Away;
    /* yours on the left, else the home side; the average team (an odd league) is always the right */
    const L = me === f.Away || UI.isAvgT(f.Home) ? f.Away : f.Home, R = L === f.Home ? f.Away : f.Home, flip = L !== f.Home;
    const s = mscore(f);
    const ph = s.done ? 'ft' : D.provOver ? 'prov' : phase() === 'none' ? 'pre' : (phase() === 'ft' ? 'live' : phase());
    let win = null;
    if (ph !== 'ft' && ph !== 'prov') {
      const w = hpWin(f); if (!w.done) { const pc = mpxWinPct(w); win = flip ? { l: pc.a, d: pc.d, r: pc.h, raw: w } : { l: pc.h, d: pc.d, r: pc.a, raw: w }; }
    }
    const tl = team(L), tr = team(R);
    return {
      i, f, mine, me, L, R, flip, s, ph, win, tl, tr, avg: UI.isAvgT(R),
      sl: flip ? s.as2 : s.hs, sr: flip ? s.hs : s.as2,
      derby: derbyName(f.Home, f.Away), series: series(f.Home, f.Away),
      final: ph === 'ft' || ph === 'prov',
    };
  });
}
export const youIndex = () => { const me = UI.you(); return me ? gwFx().findIndex(f => f.Home === me || f.Away === me) : -1; };
/* the matchups in the order every Matchday screen lists them (wave 11, the audit: your matchup was "4 of 4"): yours
   first, then the rest in the fixture list's order. Indices into gwFx(), so an address stays #/matchday/matchup/<i> */
export const order = () => { const n = gwFx().length, yi = youIndex(), all = Array.from({ length: n }, (_, i) => i); return yi < 0 ? all : [yi].concat(all.filter(i => i !== yi)); };
/* with no team chosen: a derby, the closest one first; else the closest game */
export function featuredIndex() {
  return memo('feat', () => {
    const fx = gwFx(); if (!fx.length) return -1;
    const close = i => { const m = mx(i); if (m.win) return Math.abs(m.win.l - m.win.r); return Math.abs(m.sl - m.sr); };
    const idx = fx.map((f, i) => i);
    const der = idx.filter(i => derbyName(fx[i].Home, fx[i].Away));
    const pool = der.length ? der : idx;
    return pool.slice().sort((a, b) => close(a) - close(b))[0];
  });
}
/* ---------- auto-sub reasons ---------- */
export function subReason(s) {
  const p = s.out, x = pl(p);
  if (x && x.blank) return 'no match this week';
  /* a suspended starter is out from the deadline (the engine locks his cover then, 30 Dec 2026), so until his match
     has finished the reason is the ban, not a match that may not have begun */
  if (p.Status === 's' && x && !(x.mins > 0) && !x.finished) return 'suspended';
  /* a starter whose match finished without him is out whatever the sub's kind (a likely sub can cover him when the
     confirmed-facts pass would have used a flagged bench player instead, BUGS #37) */
  if (s.kind === 'locked' || (x && x.finished && x.mins <= 0)) return 'did not play' + (x && x.fxs.length ? ', ' + fxLabel(x.fxs[0]) + ' finished' : '');
  const n = String(p.News || '').split(' - ')[0].trim();
  return n || (p.Status === 'd' ? 'doubtful' : 'flagged out');
}

/* ---------- this season's meetings between two teams ---------- */
export function meetings(a, b) {
  return (D.fx || []).filter(f => fin(f.Finished) && ((f.Home === a && f.Away === b) || (f.Home === b && f.Away === a)))
    .sort((x, y) => num(x.GW) - num(y.GW));
}
/* all-time record from the seeded history plus this season, oriented to (a, b) */
export function record(a, b) {
  const x = (TEAMS[a] || {}).ini, y = (TEAMS[b] || {}).ini; if (!x || !y) return null;
  const k = pairKey(x, y), first = k.split('|')[0];
  const sd = SEED[k] || [0, 0, 0], lv = LIVEH2H[k] || [0, 0, 0];
  const w1 = sd[0] + lv[0], w2 = sd[1] + lv[1], dr = sd[2] + lv[2];
  const [wa, wb] = x === first ? [w1, w2] : [w2, w1];
  const [sa, sb] = x === first ? [sd[0], sd[1]] : [sd[1], sd[0]];
  return { a: wa, b: wb, d: dr, n: wa + wb + dr, seedA: sa, seedB: sb, seedD: sd[2], seeded: sd[0] + sd[1] + sd[2] };
}

/* ---------- the redesign's adapters (4 Dec 2026): plain data for the kit's components (src/kit.js) ---------- */
export const shortOf = t => SHORTOF[t] || t;
/* the opponent from the player's side, as FPL writes it: "HUL (H)" at home, "HUL (A)" away */
export const oppOf = x => { const f = x && x.fx; return !f ? '' : x.club === f.Home ? f.Away + ' (H)' : f.Home + ' (A)'; };
/* what a started player has done, for the kit's event marks: goals, assists, the clean sheet (kept, or holding while
   his match is on), bonus (FPL's, else the provisional one the score already counts), cards. From his GW Stats row. */
export function events(x) {
  if (!x || !x.started || !x.row || !(x.mins > 0)) return null;
  const r = x.row, cs = num(r.CS) > 0 && (CSPTS[x.pos] || 0) > 0;
  /* holding one: only while he is on the pitch. A man sent off (or taken off) before the hour cannot earn it, and the
     mark beside a red card read as points still coming (19 Dec 2026) */
  return { g: num(r.G), a: num(r.A), cs, hold: !cs && x.live && x.st === 'live' && (CSPTS[x.pos] || 0) >= 4 && num(r.GC) === 0,
    b: num(r.Bonus) || x.pb || 0, yc: num(r.YC), rc: num(r.RC) };
}
/* the average team's side of a card (an odd league): "Average" on a card, "League average" as the full name, no manager
   and no record, so nobody reads it as a person */
export const avgSide = t => ({ team: t, name: t, full: UI.AVG_FULL, mgr: '', rec: '', you: false });
/* a matchup as the kit's MatchupRow and MatchupHeader read it: you (or the home side) on the left, the projection
   before a ball is kicked, the score after, the win chance while it is open, the projected final and the players to
   play while it is live */
export function rowData(m) {
  const pre = m.ph === 'pre' || m.ph === 'locked';
  /* Parker, 4 Dec 2026: rows and the Home card name the manager ("Parker v Nate"); the Matchup page's header shows the
     full team name with the manager under it */
  /* a team name longer than FPL's 20 letters (a league's own long name, wave 12) goes by its short name in the header,
     as in the table, so it keeps to two lines at 360 */
  const side = t => (UI.isAvgT(t) ? avgSide(t) : { team: t, name: FIRSTOF(t), full: t.length > 20 ? UI.short(t) : t, mgr: FIRSTOF(t), you: m.me === t });
  const n = pre ? (hasProj() ? { l: f1(m.tl.proj), r: f1(m.tr.proj), kind: 'proj' } : { kind: 'vs' }) : { l: minus(String(m.sl)), r: minus(String(m.sr)), kind: m.final ? 'final' : 'live' };
  const fz = m.final ? [frozenProj(m.tl), frozenProj(m.tr)] : null;
  return { i: m.i, href: '#/matchday/matchup/' + m.i, mine: m.mine, kicker: m.derby || '', L: side(m.L), R: side(m.R), num: n, ph: m.ph,
    win: m.win ? { l: m.win.l, d: m.win.d, r: m.win.r } : null,
    live: m.ph === 'live' && hasProj() ? { proj: [f1(m.tl.proj), f1(m.tr.proj)], toPlay: [cnt(m.tl, 'toPlay'), cnt(m.tr, 'toPlay')] } : null,
    frozen: fz && fz[0] !== null && fz[1] !== null ? { l: f1(fz[0]), r: f1(fz[1]) } : null,
    xt: xtOf(m), more: moreRows(m) };
}
/* Parker's change 4 (7 Dec 2026): at provisional and final, what was projected for each side at the deadline: the
   pre-match projection every player carries (pl().proj, epOf: the app's own model, the PROJ the Matchup page showed
   before his match) summed over the XI, the same sum Home's projected score was before the deadline (teamProj) and the
   preview's "Predicted" line (feed/showfacts.js predictedAt) after it. T = team(t); null when no player has one */
export function frozenProj(T) {
  if (T && T.avg) return T.frozen;
  const xs = (T && T.players || []).filter(x => x && x.proj !== null && x.proj !== undefined);
  return xs.length ? xs.reduce((s, x) => s + x.proj, 0) : null;
}
/* the rows a matchup card's More opens (Parker's change 1): who is on the pitch now (live), the points the benches have
   scored (once a ball is kicked), the head-to-head wins over every season (record(), the Matchup page's series line);
   each [l, r] or null when it says nothing */
export function benchPts(T) { if (T.avg) return T.benchN; return T.bench.map(pl).reduce((s, x) => s + (x && x.started ? x.pts : 0), 0); }
export function xtOf(m) {
  const rec = record(m.L, m.R), begun = m.ph === 'live' || m.final;
  return {
    playing: m.ph === 'live' ? [cnt(m.tl, 'playing'), cnt(m.tr, 'playing')] : null,
    bench: begun ? [m.tl.avg ? f1(benchPts(m.tl)) : int(benchPts(m.tl)), m.tr.avg ? f1(benchPts(m.tr)) : int(benchPts(m.tr))] : null,
    h2h: rec ? [rec.a, rec.b] : null,
    series: seriesLine(m) || null,   /* the More panel's series on one line (wave 11, kit.js MORE_ORDER) */
  };
}
/* ---------- the More panel (wave 11, the audit's item 2: "More shows only the head-to-head wins"; Parker: "seeing
   in-form players before the deadline is the most interesting") ----------
   The rows a matchup card's More opens, by the week's state; kit.js matchupCard draws them in MORE_ORDER, each two-sided,
   a row that says nothing on either side left out; each player hands over his club (p.club) for the badge beside his
   name (8 Dec 2026). Every figure is one the app already shows:
     before the deadline (and locked)
       In form              the top two of each XI by points over their last five gameweeks (inForm, as the Matchup
                            page's In form, which shows three)
       Biggest projection   the XI's highest pre-match projection (epOf: the figure beside his card on the Matchup page)
       Doubts               the XI as picked whose role is not a plain starter (playerRole: out, doubt, fringe, rotation,
                            returning), worst first, each with the role's chip (Home's To do went to My team, wave 11)
       Series               the series on one line (seriesLine)
     live
       Playing now          the XI on the pitch now
       Still to come        the projected points of the XI still to play (hpLiveSplit rem, the Matchup page's "+26.3";
                            the card's table already counts the players, "To play")
       Top scorer so far    the XI's best points among those whose match has started (a tie: the higher BPS)
       Bench points         the points the bench has scored
     after the week
       Top scorer           the XI's best points (a tie: the higher BPS)
       Score v projection   the score less the projection at the deadline, as the card shows both ("38 proj 38.2": -0.2)
       Bench points, Series */
const RANK = { injured: 0, suspended: 0, unavailable: 0, doubt: 1, fringe: 2, rotation: 3, returning: 3 };
/* players (pl()) yet to start whose role is not a plain starter, worst first, then the bigger contribution */
export function doubts(xs) {
  return (xs || []).filter(x => x && !x.started).map(x => ({ x, role: playerRole(x.code) })).filter(o => o.role && o.role.key !== 'starter')
    .sort((a, b) => RANK[a.role.key] - RANK[b.role.key] || b.x.final - a.x.final);
}
const plOf = x => ({ name: x.p.Player, code: x.code, club: x.club || x.p.Club || '' });   /* his club, for the badge beside his name (8 Dec 2026) */
/* the XI's best points among players whose match has started, one a side: a tie on points goes to the higher BPS (FPL's
   own order for the bonus), then the name; nobody below a point */
const bpsOf = x => num(x.row && x.row.BPS);
function topOf(T) {
  const xs = T.players.filter(x => x.started && x.pts > 0).sort((a, b) => b.pts - a.pts || bpsOf(b) - bpsOf(a) || String(a.p.Player).localeCompare(String(b.p.Player)));
  return xs.length ? [Object.assign(plOf(xs[0]), { fig: String(xs[0].pts) })] : [];
}
export function moreRows(m) {
  /* the average team has no players: its side of a player row is null, drawn empty (never "None"), and a row only it
     would fill is left out */
  const rows = {}, x = xtOf(m), two = (a, b) => ((a && a.length) || (b && b.length) ? { l: a, r: b } : null);
  const ofT = fn => T => (T.avg ? null : fn(T));
  const pre = m.ph === 'pre' || m.ph === 'locked';
  if (pre) {
    const form = ofT(T => inForm(T.xi.map(p => p.Code), { n: FORM_N, limit: 2 }).map(o => ({ name: o.name, fig: minus(String(o.pts)), code: String(o.code), club: o.club })));
    const big = ofT(T => { const xs = T.players.filter(y => y.proj !== null && !y.blank).sort((a, b) => b.proj - a.proj || String(a.p.Player).localeCompare(String(b.p.Player))); return xs.length ? [Object.assign(plOf(xs[0]), { fig: f1(xs[0].proj) })] : []; });
    const dbt = ofT(T => doubts(T.xiL.map(pl)).map(o => Object.assign(plOf(o.x), { role: o.role })));
    const a = two(form(m.tl), form(m.tr)); if (a) rows.inform = Object.assign(a, { label: 'In form · last ' + FORM_N });   /* the figure is his points over them */
    if (hasProj()) { const b = two(big(m.tl), big(m.tr)); if (b) rows.proj = b; }
    const c = two(dbt(m.tl), dbt(m.tr)); if (c) rows.doubts = c;
  } else if (m.ph === 'live') {
    if (x.playing) rows.playing = { l: String(x.playing[0]), r: String(x.playing[1]) };
    if (hasProj()) rows.toCome = { l: '+' + f1(Math.max(0, m.tl.split.rem)), r: '+' + f1(Math.max(0, m.tr.split.rem)) };
  }
  if (!pre) { const t = two(ofT(topOf)(m.tl), ofT(topOf)(m.tr)); if (t) rows.top = t; }
  if (m.final) { const fz = [frozenProj(m.tl), frozenProj(m.tr)]; if (fz[0] !== null && fz[1] !== null) rows.vsProj = { l: sgn(m.sl - +f1(fz[0])), r: sgn(m.sr - +f1(fz[1])) }; }
  if (x.bench) rows.bench = { l: x.bench[0], r: x.bench[1] };
  if (x.series && m.ph !== 'live') rows.series = { text: x.series };
  return { rows };
}
/* the series in a few words, from your side when you are in it: "You lead 5-4", "Dec leads 5-4", "Level 4-4" */
export function seriesLine(m) {
  const rec = record(m.L, m.R); if (!rec) return '';
  if (!rec.n) return 'First meeting';
  if (rec.a === rec.b) return 'Level ' + rec.a + '-' + rec.b;
  const lead = rec.a > rec.b ? m.L : m.R, hi = Math.max(rec.a, rec.b), lo = Math.min(rec.a, rec.b);
  return (lead === m.me ? 'You lead ' : FIRSTOF(lead) + ' leads ') + hi + '-' + lo;
}
/* ---------- a finished matchup of an earlier gameweek (wave 14, the hands-on review's finding 9) ----------
   Built from data already loaded, nothing projected:
     the score     the H2H Fixtures row (Home pts, Away pts), as the Gameweek screen shows it
     each XI       the GW Log's rows for that gameweek and team (Started XI), each man with his GW pts and GW mins. FPL
                   writes the lineup after its auto subs (Code.gs logGwHistory reads the picks once the gameweek is over),
                   so the XI's points are the score
     the bench     the rows marked BEN, each with what he scored
     auto subs     the GW Log's Sub column (wave 15, Code.gs v3.40: FPL's own list of that week's substitutions): on
                   an XI row the Code of the man he came on for, on a BEN row the Code of the man who replaced him, a
                   hyphen for a man in no substitution, blank where FPL's list was never read. A team's subs are
                   known only when every one of its lineup rows that week carries the cell (subsKnown); until then
                   nothing is shown and nothing is claimed
     no cover      an XI man with no minutes: FPL had nobody on the bench it could bring on for him
     event marks   that gameweek's GW Stats row (D.gwsByGw): goals, assists, the clean sheet, bonus, cards
     the opponent  that gameweek's Club Fixtures for the club the log names
   The address is #/matchday/matchup/<gw>/<i>, i the fixture's place in that gameweek's rows (as gwFx() for this one). */
export const fxOfGw = g => memo('fxg|' + g, () => (D.fx || []).filter(f => num(f.GW) === g));
/* the gameweeks the GW Log holds, oldest first (an older one has no lineups to show: the league's log starts later) */
export const logGws = () => memo('loggws', () => [...new Set((D.gl || []).map(r => num(r.GW)))].filter(g => g > 0).sort((a, b) => a - b));
/* one man of a logged lineup. p is his card's player (the Players tab), wearing the club the log names for that week */
function pastPl(r, g) {
  const code = String(r.Code), cur = UI.player(code), club = r.Club || (cur && cur.Club) || '';
  const p = !cur ? { Code: code, Player: r.Player, Club: club, Pos: r.Pos } : cur.Club === club ? cur : Object.assign({}, cur, { Club: club });
  const fxs = gwCf(g).filter(x => x.Home === club || x.Away === club);
  return { p, code, pos: r.Pos || p.Pos, club, fxs, fx: fxs[0] || null, blank: !fxs.length, mins: num(r['GW mins']), pts: num(r['GW pts']),
    row: ((D.gwsByGw || {})[g] || {})[code] || null, xi: r.Started === 'XI', g, sub: subCell(r), onFor: null };
}
/* the Sub cell of a logged row as text: '' (FPL's list not read for it), '-' (in no substitution) or the other man's Code */
const subCell = r => String(r.Sub === undefined || r.Sub === null ? '' : r.Sub).trim();
/* a team's automatic substitutions that week: [{ inn, out }], the man who came on (an XI row whose Sub names a man) and
   the man he replaced (that man's bench row, which names him back), goalkeeper first. null while FPL's list is not
   known for the team (a lineup row without its cell). A pair the log does not hold up is left out, never guessed at:
   the two rows must name each other; a replaced man with no row that week (he left the squad before the log was
   written) is named from the Players tab, or the pair is left out */
const LINE = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };
function pastSubs(xi, bench, all) {
  if (!all.length || all.some(x => x.sub === '')) return null;
  const out = [];
  xi.forEach(x => {
    if (!/^\d+$/.test(x.sub)) return;
    let o = bench.find(b => b.code === x.sub);
    if (o ? o.sub !== x.code : all.some(y => y.code === x.sub)) return;
    if (!o) { const cur = UI.player(x.sub); if (!cur) return; o = { p: cur, code: x.sub, gone: true }; }
    x.onFor = o; out.push({ inn: x, out: o });
  });
  return out.sort((a, b) => (LINE[a.inn.pos] || 0) - (LINE[b.inn.pos] || 0) || String(a.inn.p.Player).localeCompare(String(b.inn.p.Player)));
}
/* best first: the points, then FPL's own order for the bonus (BPS), then the name */
const pastRank = (a, b) => b.pts - a.pts || num(b.row && b.row.BPS) - num(a.row && a.row.BPS) || String(a.p.Player).localeCompare(String(b.p.Player));
export function pastTeam(t, g) {
  return memo('pastT|' + g + '|' + t, () => {
    if (UI.isAvgT(t)) return { t, avg: true, logged: false, xi: [], bench: [], top: null, benchPts: 0, noCover: [], subs: [], subsKnown: false };
    /* one row a man (a repeated row keeps the last, as the engine's own reader of the log does) */
    const seen = new Map();
    (D.gl || []).forEach(r => { if (num(r.GW) === g && r.Team === t && (r.Started === 'XI' || r.Started === 'BEN')) seen.set(String(r.Code), r); });
    const all = [...seen.values()].map(r => pastPl(r, g));
    const xi = all.filter(x => x.xi), bench = all.filter(x => !x.xi);
    const scored = xi.filter(x => x.pts > 0).sort(pastRank), subs = pastSubs(xi, bench, all);
    return { t, avg: false, logged: all.length > 0, xi, bench, top: scored[0] || null,
      benchPts: bench.reduce((s, x) => s + x.pts, 0), noCover: xi.filter(x => !x.blank && !(x.mins > 0)),
      subs: subs || [], subsKnown: subs !== null };
  });
}
/* the event marks of a logged man, from that gameweek's GW Stats row (kit.js eventMarks); none without minutes */
export function pastEvents(x) {
  if (!x || !x.row || !(x.mins > 0)) return null;
  const r = x.row;
  return { g: num(r.G), a: num(r.A), cs: num(r.CS) > 0 && (CSPTS[x.pos] || 0) > 0, hold: false, b: num(r.Bonus), yc: num(r.YC), rc: num(r.RC) };
}
/* the opponent from his side, as FPL writes it ("HUL (H)"; a double gameweek names both) */
export const pastOpp = x => (x.fxs || []).map(f => (x.club === f.Home ? f.Away + ' (H)' : f.Home + ' (A)')).join(', ');
/* the matchups of an earlier gameweek in the one order, yours first (as order() for this one) */
export function pastOrder(g) {
  const fx = fxOfGw(g), me = UI.you(), all = fx.map((f, i) => i), yi = me ? fx.findIndex(f => f.Home === me || f.Away === me) : -1;
  return yi < 0 ? all : [yi].concat(all.filter(i => i !== yi));
}
export function pastMx(g, i) {
  const f = fxOfGw(g)[i]; if (!f) return null;
  const me = UI.you();
  return memo('pastM|' + g + '|' + i + '|' + me, () => {
    const L = me === f.Away || UI.isAvgT(f.Home) ? f.Away : f.Home, R = L === f.Home ? f.Away : f.Home, flip = L !== f.Home;
    const hs = num(f['Home pts']), as2 = num(f['Away pts']);
    const tl = pastTeam(L, g), tr = pastTeam(R, g), from = logGws()[0] || 0;
    return { g, i, f, me, mine: me === f.Home || me === f.Away, L, R, flip, sl: flip ? as2 : hs, sr: flip ? hs : as2, tl, tr,
      avg: UI.isAvgT(R), derby: derbyName(f.Home, f.Away), logged: tl.logged || tr.logged, logFrom: from };
  });
}

/* the table if every live score held: the official table plus this week's results as they stand (tiebreak: points
   for). rows in the new order, each with its place before (was) */
export function liveTable() {
  return memo('livetable', () => {
    if (!(D.st || []).length) return null;
    const row = s => ({ t: s.Team, lp: num(s['League Pts']), pf: num(s['Pts For']), w: num(s.W), d: num(s.D), l: num(s.L) });
    const order = list => list.slice().sort((a, b) => b.lp - a.lp || b.pf - a.pf);
    const before = order(D.st.map(row)), now = {};
    D.st.forEach(s => { now[s.Team] = row(s); });
    gwFx().forEach(f => {
      /* a match against the average team (an odd league) counts for the real side, as FPL's table does */
      const nil = { lp: 0, pf: 0, w: 0, d: 0, l: 0 }, sc = mscore(f); if (!now[f.Home] && !now[f.Away]) return;
      const H = now[f.Home] || nil, A = now[f.Away] || nil;
      H.pf += sc.hs; A.pf += sc.as2;
      if (sc.hs > sc.as2) { H.lp += 3; H.w++; A.l++; } else if (sc.as2 > sc.hs) { A.lp += 3; A.w++; H.l++; } else { H.lp++; A.lp++; H.d++; A.d++; }
    });
    return order(Object.values(now)).map((r, i) => Object.assign(r, { pos: i + 1, was: before.findIndex(x => x.t === r.t) + 1 }));
  });
}
