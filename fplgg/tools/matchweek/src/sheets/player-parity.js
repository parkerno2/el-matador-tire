/* player-parity.js: the player sheet's FPL-app parity (Parker, 4 Dec 2026: "the full fixture history and the upcoming
   fixtures for individual players", and the stats the FPL app shows; writes to FPL stay out of scope).
   - All fixtures: a fold under the Overview's next five (a fifth tab measured 372 px of tabs in a 360 px sheet, its
     last tab under the close button): every gameweek from his next unplayed one to GW38, each fixture with the
     opponent, H or A, the kick-off and FPL's difficulty (the engine's fdrOf, the Clubs tab's Str H and Str A); a double
     lists both, a blank says so. Open, it stays open across a live refresh.
   - The match log's stat line: BPS, xG, xA, ICT when the GW Stats tab has it, saves for a goalkeeper, DefCon for the rest.
   - The points breakdown: GW Stats' Explain column (fixtures split by ";", items by ",", each identifier:value:points,
     FPL's own identifiers), labelled in words, checked against the gameweek's Pts; a total that does not add up shows
     FPL's figure beside the items' sum and never a made-up line.
   - Season totals: xG, xA, BPS, bonus and saves from the GW Stats rows; ICT (I, C, T) from the Players tab, else from
     the rows only when every game he played carries it.
   - History: his previous Premier League seasons from the web app (POST {action: 'past', code}), cached per player
     for the session; no web app (the demo) or a failed request says so, never a made-up number.
   Engine globals (D, num, fin, fdrOf, authPost) come from core.js as bare names. */
import * as UI from '../ui.js';
import * as K from './kit.js';

const esc = UI.esc;
export const LAST_GW = 38;
const fdK = n => n <= 2 ? 'e' : n === 3 ? 'n' : n === 4 ? 'h' : 'x';
const has = v => v !== undefined && v !== null && v !== '';
const sgnPts = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
const fx2 = v => (+v || 0).toFixed(2), fx1 = v => (+v || 0).toFixed(1);

/* ---------- fixtures to GW38 ---------- */
/* [{ g, fs: [{ f, opp, home, n, ko, done, live, sc }], blank, dbl }] from his first gameweek with a match still to play
   (this one unless all of his matches in it are over) to GW38; a gameweek without a match is a row of its own */
export function upcoming(club, gw, cf) {
  cf = cf || D.cf || []; gw = gw === undefined ? D.gw : gw;
  const mine = cf.filter(f => f.Home === club || f.Away === club);
  const now = mine.filter(f => num(f.GW) === gw);
  const start = now.length && now.every(f => fin(f.Finished)) ? gw + 1 : gw;
  const out = [];
  for (let g = Math.max(1, start); g <= LAST_GW; g++) {
    const fs = mine.filter(f => num(f.GW) === g).sort((a, b) => ((K.kickoff(a) || 0) - (K.kickoff(b) || 0))).map(f => {
      const home = f.Home === club, hg = f['Home goals'], ag = f['Away goals'], done = fin(f.Finished), live = !done && fin(f.Started);
      const me = home ? num(hg) : num(ag), them = home ? num(ag) : num(hg);
      return { f, opp: home ? f.Away : f.Home, home, n: fdrOf(club, f), ko: K.kickoff(f), done, live, sc: (done || live) && has(hg) ? me + '-' + them : '', mins: num(f.Mins) };
    });
    out.push({ g, fs, blank: !fs.length, dbl: fs.length > 1 });
  }
  return out;
}
function fxWhen(z) {
  if (z.done) return 'FT' + (z.sc ? ' ' + z.sc : '');
  if (z.live) return '<span class="live-c">' + (z.mins ? Math.round(z.mins) + '’' : 'LIVE') + (z.sc ? ' ' + z.sc : '') + '</span>';
  return z.ko ? esc(UI.dayFull(z.ko)) : 'TBC';
}
export function fdrChip(n) {
  return '<span class="ps-fdr fd-' + fdK(n) + '" title="Difficulty ' + n + ' of 5, ' + (K.FDRWORD[n] || '') + '"><b class="n">' + n + '</b></span>';
}
/* the fold's open state per player, kept across a live refresh */
const FXOPEN = new Set();
export function fxOpen(code, on) {
  const k = String(code == null ? '' : code).trim();
  if (on === undefined) return FXOPEN.has(k);
  if (on) FXOPEN.add(k); else FXOPEN.delete(k);
  return !!on;
}
/* the All fixtures fold: one closed row (the matches left), the list under it ('' when he has none left) */
export function allFixtures(x) {
  const rows = upcoming(x.club), n = rows.reduce((s, r) => s + r.fs.length, 0);
  if (!n) return '';
  const open = fxOpen(x.code);
  const line = z => '<div class="ps-flf">' + K.cb(z.opp, 28) + '<span class="t"><span class="nm"><b>' + esc(K.clubName(z.opp)) + '</b> <span class="sub">(' + (z.home ? 'H' : 'A') + ')</span></span><span class="sub d">' + fxWhen(z) + '</span></span>' + fdrChip(z.n) + '</div>';
  const list = rows.map(r => '<div class="ps-fl' + (r.g === D.gw ? ' cur' : '') + '"><span class="gw"><span class="sub">GW' + r.g + '</span>' + (r.dbl ? '<span class="sub">Double</span>' : '') + '</span><div class="fs">'
    + (r.blank ? '<div class="ps-flf none"><span class="t"><b>No match</b></span></div>' : r.fs.map(line).join('')) + '</div></div>').join('');
  return '<div class="card ps-fold ps-allfx' + (open ? ' open' : '') + '"><button type="button" class="ps-prow" data-ps-fold aria-expanded="' + open + '"><span>All fixtures<small>to GW' + LAST_GW + '</small></span><b class="n">' + n + '</b>' + UI.icon('chev', 16, 'var(--tx3)') + '</button>'
    + '<div class="ps-fbody"' + (open ? '' : ' hidden') + '><div class="ps-fl hd"><span>GW</span><span class="fs"><span>Opponent</span><span>FDR</span></span></div>' + list + '</div></div>';
}

/* ---------- the points breakdown: GW Stats' Explain ---------- */
export const EXPLAIN = {
  minutes: 'Minutes played', goals_scored: 'Goals scored', assists: 'Assists', clean_sheets: 'Clean sheet', goals_conceded: 'Goals conceded',
  own_goals: 'Own goals', penalties_saved: 'Penalties saved', penalties_missed: 'Penalties missed', yellow_cards: 'Yellow card', red_cards: 'Red card',
  saves: 'Saves', bonus: 'Bonus', defensive_contribution: 'Defensive contribution',
};
const WORDS = { mng: 'manager', pts: 'points', pens: 'penalties', pen: 'penalty', xg: 'xG', xa: 'xA' };
/* the words for an identifier: FPL's known ones from the table, any other from its own name ("mng_underdog_win" is
   "Manager underdog win"), never the identifier itself */
export function explainLabel(id) {
  const k = String(id == null ? '' : id).trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(EXPLAIN, k)) return EXPLAIN[k];
  const w = k.split(/[^a-z0-9]+/).filter(Boolean).map(x => (Object.prototype.hasOwnProperty.call(WORDS, x) ? WORDS[x] : x));
  if (!w.length) return 'Other';
  const s = w.join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const ITEM = /^\s*([A-Za-z0-9_]+)\s*:\s*(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)\s*$/;
/* { fx: [[{ id, label, v, pts }]], sum } from the Explain string, one list per fixture; null when there is nothing to show
   (blank, absent, or no item in the contract's shape). An item out of shape is left out, so the sum check catches it. */
export function parseExplain(s) {
  s = String(s == null ? '' : s).trim(); if (!s) return null;
  const fx = s.split(';').map(part => part.split(',').map(it => { const m = ITEM.exec(it); return m ? { id: m[1].toLowerCase(), label: explainLabel(m[1]), v: +m[2], pts: +m[3] } : null; }).filter(Boolean)).filter(l => l.length);
  if (!fx.length) return null;
  return { fx, sum: Math.round(fx.reduce((t, l) => t + l.reduce((u, i) => u + i.pts, 0), 0) * 100) / 100 };
}
/* the items add up to the gameweek's points as FPL gave them */
export const explainAddsUp = (E, pts) => !!E && Math.abs(E.sum - (+pts || 0)) < 1e-6;
/* the rows under a match-log row: value and points per item, a header per fixture in a double, the total as FPL gave
   it; when the items do not add up, their sum sits beside FPL's total ('' when there is no Explain) */
export function explainHTML(r) {
  const E = parseExplain(r && r.Explain); if (!E) return '';
  const two = E.fx.length > 1, ok = explainAddsUp(E, r.Pts);
  const v = x => String(Math.round(x * 100) / 100);
  let h = '<div class="ps-bd hd"><span></span><b>VALUE</b><b>PTS</b></div>';
  E.fx.forEach((l, i) => {
    if (two) h += '<div class="ps-bd fxh"><span>Match ' + (i + 1) + '</span></div>';
    h += l.map(it => '<div class="ps-bd"><span>' + esc(it.label) + '</span><b class="n v">' + v(it.v) + '</b><b class="n">' + sgnPts(it.pts) + '</b></div>').join('');
  });
  if (!ok) h += '<div class="ps-bd off"><span>Breakdown</span><b></b><b class="n">' + v(E.sum) + '</b></div>';
  return h + '<div class="ps-bd tot"><span>' + (ok ? 'Total' : 'FPL total') + '</span><b></b><b class="n">' + Math.round(+r.Pts || 0) + '</b></div>';
}
/* the match rows open by the reader, per player, kept across a live refresh (the panel is drawn again every 90 s) */
const OPEN = new Map();
export function mlOpen(code, g, on) {
  const k = String(code == null ? '' : code).trim(); if (!OPEN.has(k)) OPEN.set(k, new Set());
  const s = OPEN.get(k);
  if (on === undefined) return s.has(+g);
  if (on) s.add(+g); else s.delete(+g);
  return !!on;
}

/* ---------- the match log's stat line ---------- */
/* [[label, value]] for a gameweek he played: BPS, xG, xA, ICT when the tab carries it, saves for a goalkeeper and
   DefCon (his defensive actions) for everyone else; [] for a game he did not play */
export function statItems(r, pos) {
  if (!r || !(r.Mins > 0)) return [];
  const out = [['BPS', String(Math.round(+r.BPS || 0))], ['xG', fx2(r.xG)], ['xA', fx2(r.xA)]];
  if (has(r.ICT)) out.push(['ICT', fx1(r.ICT)]);
  if (pos === 'GKP') out.push(['Saves', String(Math.round(+r.Saves || 0))]);
  else if (has(r.DefCon)) out.push(['DefCon', String(Math.round(+r.DefCon || 0))]);
  return out;
}
export const chips = items => items.map(([l, v]) => '<span class="ps-st">' + esc(l) + ' <b class="n">' + esc(v) + '</b></span>').join('');
export function statLine(r, pos) { const s = statItems(r, pos); return s.length ? '<div class="l3">' + chips(s) + '</div>' : ''; }

/* ---------- season totals ---------- */
/* ICT for the season: the Players tab's own totals (and FPL's rank) when it has them, else the sum of the GW Stats rows
   when every game he played carries ICT; null when neither (a sum over part of the season is not a season total) */
export function seasonIct(rows, prow) {
  const P = prow || {};
  if (has(P.ICT)) return { ict: num(P.ICT), i: has(P.I) ? num(P.I) : null, c: has(P.C) ? num(P.C) : null, t: has(P.T) ? num(P.T) : null, rank: has(P['ICT rank']) && num(P['ICT rank']) > 0 ? num(P['ICT rank']) : null };
  const played = (rows || []).map(x => x.r || x).filter(r => r && r.Mins > 0);
  if (!played.length || !played.every(r => has(r.ICT))) return null;
  const sum = k => played.every(r => has(r[k])) ? played.reduce((s, r) => s + num(r[k]), 0) : null;
  return { ict: sum('ICT'), i: sum('I'), c: sum('C'), t: sum('T'), rank: null };
}
/* the cells the Season totals card adds: [[label, value, first-of-a-row]] */
export function totalsExtra(rows, pos, prow) {
  const T = { xg: 0, xa: 0, bonus: 0, bps: 0, sv: 0 };
  (rows || []).forEach(x => { const r = x.r || x; T.xg += +r.xG || 0; T.xa += +r.xA || 0; T.bonus += +r.Bonus || 0; T.bps += +r.BPS || 0; T.sv += +r.Saves || 0; });
  const out = { bonus: String(T.bonus), bps: String(T.bps), xg: T.xg.toFixed(2), xa: T.xa.toFixed(2), sv: pos === 'GKP' ? String(T.sv) : null, ict: [] };
  const I = seasonIct(rows, prow);
  if (I) {
    out.ict.push(['ICT' + (I.rank ? ', ' + K.ord(I.rank) : ''), fx1(I.ict)]);
    if (I.i !== null) out.ict.push(['influence', fx1(I.i)]);
    if (I.c !== null) out.ict.push(['creativity', fx1(I.c)]);
    if (I.t !== null) out.ict.push(['threat', fx1(I.t)]);
  }
  return out;
}

/* ---------- history: previous seasons from the web app ---------- */
const PAST = new Map();
const RETRY_MS = 60e3;
const val = v => !has(v) || isNaN(+v) ? null : +v;
/* the seasons as the app shows them: known fields as numbers (null when absent), newest first */
export function cleanSeasons(list) {
  return (Array.isArray(list) ? list : []).filter(s => s && has(s.season)).map(s => ({
    season: String(s.season), pts: val(s.pts), mins: val(s.mins), starts: val(s.starts), g: val(s.g), a: val(s.a), cs: val(s.cs), gc: val(s.gc),
    xg: val(s.xg), xa: val(s.xa), bonus: val(s.bonus), bps: val(s.bps), ict: val(s.ict),
  })).sort((a, b) => (a.season < b.season ? 1 : a.season > b.season ? -1 : 0));
}
/* the cache entry for a player: { st: 'off' (no web app) | 'wait' | 'ok' | 'err', seasons, p }. One request per player
   per session; a failure is asked again on a retry or after a minute, never in a loop */
export function pastFetch(code, retry) {
  const k = String(code == null ? '' : code).trim(), api = typeof D !== 'undefined' && D && D.api ? String(D.api) : '';
  if (!api || typeof authPost !== 'function') return { st: 'off' };
  const c = PAST.get(k);
  if (c && (c.st !== 'err' || (!retry && Date.now() - c.at < RETRY_MS))) return c;
  const e = { st: 'wait', at: Date.now(), seasons: [] };
  PAST.set(k, e);
  e.p = Promise.resolve().then(() => authPost({ action: 'past', code: /^\d+$/.test(k) ? Number(k) : k })).then(j => {
    if (!j || j.ok !== true || !Array.isArray(j.seasons) || (has(j.code) && String(j.code) !== k)) throw new Error((j && j.error) || 'bad reply');
    e.seasons = cleanSeasons(j.seasons); e.st = 'ok';
  }).catch(err => { e.st = 'err'; e.at = Date.now(); e.why = String((err && err.message) || err).slice(0, 80); });
  return e;
}
export const pastReset = () => PAST.clear();
function seasonRow(s) {
  const c = (v, d) => v === null ? '-' : d ? v.toFixed(d) : String(Math.round(v));
  const more = [['starts', s.starts], ['conceded', s.gc]].concat(s.xg || s.xa ? [['xG', s.xg, 2], ['xA', s.xa, 2]] : []).concat([['bonus', s.bonus], ['BPS', s.bps], ['ICT', s.ict, 1]])
    .filter(m => m[1] !== null).map(m => [m[0], c(m[1], m[2])]);
  return '<div class="ps-pr"><b class="n se">' + esc(s.season) + '</b><b class="n">' + c(s.pts) + '</b><b class="n">' + c(s.mins) + '</b><b class="n">' + c(s.g) + '</b><b class="n">' + c(s.a) + '</b><b class="n">' + c(s.cs) + '</b>'
    + (more.length ? '<div class="l2">' + chips(more) + '</div>' : '') + '</div>';
}
/* the History tab for a cache entry */
export function historyHTML(e) {
  const pad = '<div style="height:12px"></div>';
  if (!e || e.st === 'off') return pad + UI.empty('Previous seasons unavailable', 'This copy of the app has no league server to ask.');
  if (e.st === 'wait') return pad + '<div class="ps-wait" role="status">Loading previous seasons</div>';
  if (e.st === 'err') return pad + '<div class="empty"><b>Couldn’t load previous seasons</b><button type="button" class="btn ghost ps-retry" data-ps-past>Try again</button></div>';
  if (!e.seasons.length) return pad + UI.empty('No previous Premier League seasons', '');
  return UI.sh('Previous seasons', { aside: K.plural(e.seasons.length, 'season') })
    + '<div class="card ps-pst"><div class="ps-pr hd"><span>Season</span><b>PTS</b><b>MINS</b><b>G</b><b>A</b><b>CS</b></div>' + e.seasons.map(seasonRow).join('') + '</div>';
}
/* the panel for a player: starts the request when there is none, and calls back once it settles */
export function historyPanel(x, onDone, retry) {
  const e = pastFetch(x.code, retry);
  if (e.st === 'wait' && onDone && e.p) e.p.then(onDone);
  return historyHTML(e);
}
