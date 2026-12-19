/* player-parity.js: the player sheet's FPL-app parity (Parker, 4 Dec 2026: "the full fixture history and the upcoming
   fixtures for individual players", and the stats the FPL app shows; writes to FPL stay out of scope).
   - Upcoming (Parker, 6 Dec 2026: "The Premier League app just lets you see every single upcoming fixture with the
     difficulty clearly labeled ... just have it be the entire thing"): the Overview's one fixtures list, unfolded, in
     place of the next five tiles and the All fixtures fold. Every fixture still to play to GW38, one row each: the
     gameweek, the opponent's crest and name with (H) or (A), the day and kick-off, FPL's difficulty (the engine's fdrOf,
     the Clubs tab's Str H and Str A) as a solid chip in its colour under a Difficulty head. A double is two rows, a blank
     one quiet No match row; a match in play or finished is not upcoming.
   - ICT (Parker, 6 Dec 2026: "Instead of the FIFA stats it should be like ICT index ... We need to amplify that more"):
     the Overview's ICT card (the season's index, FPL's rank and his rank among his position, influence, creativity and
     threat with a bar and a position rank each, his index in his last five final gameweeks) and the ICT tab's season
     table (totals, per 90, position ranks) and gameweek table. A position rank counts the players of his position in
     the Players tab who have played; ties share the higher place (1 plus the players above him) and read "=2nd".
   - The match log's stat line: BPS, xG, xA, ICT when the GW Stats tab has it, saves for a goalkeeper, DefCon for the rest.
   - The points breakdown: GW Stats' Explain column (fixtures split by ";", items by ",", each identifier:value:points,
     FPL's own identifiers), labelled in words, checked against the gameweek's Pts; a total that does not add up shows
     FPL's figure beside the items' sum and never a made-up line.
   - Season totals: xG, xA, BPS, bonus and saves from the GW Stats rows. ICT (I, C, T) for the season comes from the
     Players tab, else from the rows only when every game he played carries it; it lives on the ICT tab.
   - History: his previous Premier League seasons from the web app (POST {action: 'past', code}), cached per player
     for the session; no web app (the demo) or a failed request says so, never a made-up number.
   Engine globals (D, num, fin, fdrOf, authPost) come from core.js as bare names. */
import * as UI from '../ui.js';
import * as K from './kit.js';

const esc = UI.esc;
export const LAST_GW = 38;
const has = v => v !== undefined && v !== null && v !== '';
const sgnPts = v => UI.sgn(v, 0);
const fx2 = v => (+v || 0).toFixed(2), fx1 = v => (+v || 0).toFixed(1);

/* ---------- Upcoming: every fixture still to play, to GW38 ---------- */
/* [{ g, fs: [{ f, opp, home, n, ko }], blank, dbl }] from the current gameweek to GW38, the next match first. A match in
   play or finished is not upcoming (a gameweek whose matches have all kicked off is left out); a gameweek without a
   match for his club is a row of its own (blank) */
export function upcoming(club, gw, cf) {
  cf = cf || D.cf || []; gw = gw === undefined ? D.gw : gw;
  const mine = cf.filter(f => f.Home === club || f.Away === club);
  const out = [];
  for (let g = Math.max(1, gw); g <= LAST_GW; g++) {
    const all = mine.filter(f => num(f.GW) === g);
    const fs = all.filter(f => !fin(f.Started) && !fin(f.Finished)).sort((a, b) => ((K.kickoff(a) || 0) - (K.kickoff(b) || 0))).map(f => {
      const home = f.Home === club;
      return { f, opp: home ? f.Away : f.Home, home, n: fdrOf(club, f), ko: K.kickoff(f) };
    });
    if (all.length && !fs.length) continue;
    out.push({ g, fs, blank: !fs.length, dbl: fs.length > 1 });
  }
  return out;
}
/* FPL's difficulty as a solid chip in its colour (1 and 2 green, 3 amber, 4 red, 5 a deeper red with a white figure;
   the figure dark on the others) */
export function fdrChip(n) {
  return '<span class="ps-fdr f' + n + '" title="Difficulty ' + n + ' of 5, ' + (K.FDRWORD[n] || '') + '"><b class="n">' + n + '</b></span>';
}
/* the Overview's Upcoming section ('' when he has no match left) */
export function upcomingBlock(x) {
  const rows = upcoming(x.club);
  if (!rows.some(r => r.fs.length)) return '';
  const gw = r => '<span class="gw">GW' + r.g + '</span>';
  const body = rows.map(r => r.blank ? '<div class="ps-up none">' + gw(r) + '<span class="t"><span class="d">No match</span></span></div>'
    : r.fs.map(z => '<div class="ps-up">' + gw(r) + K.cb(z.opp, 28) + '<span class="t"><span class="nm"><b>' + esc(K.clubName(z.opp)) + '</b> <span class="ha">(' + (z.home ? 'H' : 'A') + ')</span></span>'
      + '<span class="d">' + (z.ko ? esc(UI.dayFull(z.ko)) : 'TBC') + '</span></span>' + fdrChip(z.n) + '</div>').join('')).join('');
  return K.box('Upcoming', '<div class="ps-ups"><div class="ps-up hd"><span>GW</span><span>Opponent</span><span>Difficulty</span></div>' + body + '</div>');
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
  const v = x => UI.minus(String(Math.round(x * 100) / 100));
  let h = '<div class="ps-bd hd"><span></span><b>VALUE</b><b>PTS</b></div>';
  E.fx.forEach((l, i) => {
    if (two) h += '<div class="ps-bd fxh"><span>Match ' + (i + 1) + '</span></div>';
    h += l.map(it => '<div class="ps-bd"><span>' + esc(it.label) + '</span><b class="n v">' + v(it.v) + '</b><b class="n">' + sgnPts(it.pts) + '</b></div>').join('');
  });
  if (!ok) h += '<div class="ps-bd off"><span>Breakdown</span><b></b><b class="n">' + v(E.sum) + '</b></div>';
  return h + '<div class="ps-bd tot"><span>' + (ok ? 'Total' : UI.say('FPL total', 'Official total')) + '</span><b></b><b class="n' + UI.negCls(UI.int(+r.Pts || 0)) + '">' + UI.int(+r.Pts || 0) + '</b></div>';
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
  if (has(r.ICT) && r.Final !== false) out.push(['ICT', fx1(r.ICT)]);   /* a live week's ICT reads 0 until FPL makes it final */
  if (pos === 'GKP') out.push(['Saves', String(Math.round(+r.Saves || 0))]);
  else if (has(r.DefCon)) out.push(['DefCon', String(Math.round(+r.DefCon || 0))]);
  return out;
}
export const chips = items => items.map(([l, v]) => '<span class="ps-st">' + esc(l) + ' <b class="n">' + esc(UI.minus(v)) + '</b></span>').join('');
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
/* the cells the Season totals card adds (ICT has its own tab since 6 Dec 2026, so it is not repeated here) */
export function totalsExtra(rows, pos) {
  const T = { xg: 0, xa: 0, bonus: 0, bps: 0, sv: 0 };
  (rows || []).forEach(x => { const r = x.r || x; T.xg += +r.xG || 0; T.xa += +r.xA || 0; T.bonus += +r.Bonus || 0; T.bps += +r.BPS || 0; T.sv += +r.Saves || 0; });
  return { bonus: String(T.bonus), bps: String(T.bps), xg: T.xg.toFixed(2), xa: T.xa.toFixed(2), sv: pos === 'GKP' ? String(T.sv) : null };
}

/* ---------- ICT: the Overview's card and the ICT tab ---------- */
export const ICTK = [['i', 'Influence'], ['c', 'Creativity'], ['t', 'Threat']];
/* a position's season values from the Players tab, high to low, among the players who have played; once per data load */
function ictPool(pos) {
  return K.memo('ictpool|' + pos, () => {
    const rows = (D.plr || []).filter(q => q.Pos === pos && num(q.Mins) > 0 && has(q.ICT));
    const col = k => rows.filter(q => has(q[k])).map(q => num(q[k])).sort((a, b) => b - a);
    return { n: rows.length, ict: col('ICT'), i: col('I'), c: col('C'), t: col('T') };
  });
}
/* his place in a list sorted high to low: 1 plus the players above him, so a tie shares the higher place */
export function posRank(v, sorted) {
  if (v === null || v === undefined || !sorted || !sorted.length) return null;
  let k = 0; while (k < sorted.length && sorted[k] > v) k++;
  return k + 1;
}
/* a place as it reads: "2nd", or "=2nd" when someone else has the same value (25 keepers on 0.0 threat are all =2nd) */
export const placeText = (k, v, sorted) => (k ? ((sorted || []).filter(x => x === v).length > 1 ? '=' : '') + K.ord(k) : '');
/* the season's ICT with his minutes and his places among his position: { ict, i, c, t, rank (FPL's), mins, n, rk, max };
   null when the data has no ICT for him (the card and the tab are then left out) */
export function ictOf(x, rows) {
  const I = seasonIct(rows, x.prow); if (!I) return null;
  const P = x.prow || {}, mins = has(P.Mins) ? num(P.Mins) : (rows || []).reduce((s, a) => s + (+(a.r || a).Mins || 0), 0);
  const pool = mins > 0 && has(P.ICT) ? ictPool(x.pos) : null;
  const rk = k => (pool && I[k] !== null ? posRank(I[k], pool[k]) : null), pt = k => (pool && I[k] !== null ? placeText(rk(k), I[k], pool[k]) : '');
  return Object.assign({}, I, { mins, n: pool ? pool.n : 0, rk: { ict: rk('ict'), i: rk('i'), c: rk('c'), t: rk('t') }, pl: { ict: pt('ict'), i: pt('i'), c: pt('c'), t: pt('t') }, max: pool ? { i: pool.i[0] || 0, c: pool.c[0] || 0, t: pool.t[0] || 0 } : null });
}
/* five equal columns, the latest on the right; with fewer than five the first one starts further in */
const col5 = (i, n) => (i === 0 && n < 5 ? ' style="grid-column-start:' + (6 - n) + '"' : '');
/* a gameweek's ICT is FPL's once the gameweek is final (Code.gs writes I, C, T and ICT then; a live week reads 0) */
export const ictFinal = r => !!r && r.Final !== false && has(r.ICT);
/* the Overview's ICT card, under Season: the index, FPL's rank of it and his place among his position; influence,
   creativity and threat with a bar (against the best of his position) and his place; his index in his last five final
   gameweeks (rows: [{ g, r }], the gameweeks player.js apps() gives). '' when there is no ICT or he has not played */
export function ictCard(x, rows) {
  const S = ictOf(x, rows); if (!S || !(S.mins > 0)) return '';
  const cells = [[fx1(S.ict), 'ICT index']].concat(S.rank ? [[K.ord(S.rank), UI.say('FPL rank', 'Overall')]] : [], S.pl.ict ? [[S.pl.ict, esc(x.pos) + ' rank']] : []);
  const top = '<div class="ps-cells ps-ict3" style="grid-template-columns:repeat(' + cells.length + ',minmax(0,1fr))">' + cells.map(([v, l]) => '<div class="ps-cell"><b class="n">' + v + '</b><span>' + l + '</span></div>').join('') + '</div>';
  const bars = ICTK.filter(([k]) => S[k] !== null).map(([k, l]) => {
    const w = S.max && S.max[k] > 0 ? Math.max(2, Math.round(100 * S[k] / S.max[k])) : 0;
    return '<div class="ps-ib"><span>' + l + '</span><b class="n">' + fx1(S[k]) + '</b><i><u style="width:' + w + '%"></u></i><em class="n">' + S.pl[k] + '</em></div>';
  }).join('');
  const wk = (rows || []).filter(a => a && ictFinal(a.r)).slice(-5);
  const strip = wk.length ? '<div class="ps-iw"><span class="k">Last five</span><div class="ps-iws">' + wk.map((a, i) => '<div class="ps-iwc"' + col5(i, wk.length) + '><span class="sub">GW' + a.g + '</span>'
    + (a.r.Mins > 0 ? '<b class="n">' + fx1(a.r.ICT) + '</b>' : '<span class="dnp">DNP</span>') + '</div>').join('') + '</div></div>' : '';
  return K.box('ICT index', '<div class="ps-ict">' + top + (bars ? '<div class="ps-ibs">' + bars + '</div>' : '') + strip + '</div>');
}
/* the ICT tab's season table: ICT index, influence, creativity, threat; the total, per 90 (from 90 minutes on) and his
   place among his position; under it how many players the places are among, and FPL's rank of his index, a line each */
export function ictSeasonHTML(x, rows) {
  const S = ictOf(x, rows); if (!S) return '';
  const v = k => (S[k] === null ? '-' : fx1(S[k])), p90 = k => (S[k] === null || !(S.mins >= 90) ? '-' : fx1(S[k] * 90 / S.mins));
  const line = (l, k, cls) => '<div class="ps-it' + (cls ? ' ' + cls : '') + '"><span>' + l + '</span><b class="n">' + v(k) + '</b><b class="n">' + p90(k) + '</b><b class="n">' + (S.pl[k] || '-') + '</b></div>';
  const foot = [S.n ? 'Ranked among the ' + S.n + ' ' + (K.POSPL[x.pos] || 'players').toLowerCase() + ' who have played' : '', S.rank ? UI.say('FPL rank', 'Overall rank') + ' <b class="n">' + K.ord(S.rank) + '</b>' : ''].filter(Boolean).map(t => '<span>' + t + '</span>').join('');
  return K.box('Season', '<div class="ps-its"><div class="ps-it hd"><span></span><b>Total</b><b>Per 90</b><b>' + esc(x.pos) + ' rank</b></div>'
    + line('ICT index', 'ict', 'top') + ICTK.map(([k, l]) => line(l, k)).join('') + (foot ? '<div class="foot">' + foot + '</div>' : '') + '</div>', { aside: K.plural(Math.round(S.mins), 'minute'), hero: true });
}
/* every final gameweek he played, newest first: [{ g, r }] */
export function ictWeeks(code) {
  const out = [];
  Object.keys(D.gwsByGw || {}).map(Number).filter(g => g > 0 && g <= D.gw).sort((a, b) => b - a).forEach(g => {
    const r = (D.gwsByGw[g] || {})[String(code)];
    if (r && r.Mins > 0 && ictFinal(r)) out.push({ g, r });
  });
  return out;
}
/* the ICT tab's gameweek table: GW, the opponent, I, C, T and the index ('' when no gameweek carries ICT) */
export function ictGamesHTML(x) {
  const ws = ictWeeks(x.code); if (!ws.length) return '';
  const opp = (club, g) => (D.cf || []).filter(f => num(f.GW) === g && (f.Home === club || f.Away === club)).map(f => (f.Home === club ? f.Away : f.Home));
  const c = v => (has(v) ? fx1(v) : '-');
  return K.box('By gameweek', '<div class="ps-igs"><div class="ps-ig hd"><span>GW</span><span></span><b>I</b><b>C</b><b>T</b><b>ICT</b></div>'
    + ws.map(({ g, r }) => { const o = opp(r.Club, g); return '<div class="ps-ig"><span class="gw">GW' + g + '</span><span class="bd">' + o.map(z => K.cb(z, o.length > 1 ? 20 : 24)).join('') + '</span><b class="n">' + c(r.I) + '</b><b class="n">' + c(r.C) + '</b><b class="n">' + c(r.T) + '</b><b class="n ict">' + fx1(r.ICT) + '</b></div>'; }).join('') + '</div>', { aside: K.plural(ws.length, 'gameweek') });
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
  if (!e.seasons.length) return pad + UI.empty(UI.say('No previous Premier League seasons', 'No previous seasons'), '');
  return K.box('Previous seasons', '<div class="ps-pst"><div class="ps-pr hd"><span>Season</span><b>PTS</b><b>MINS</b><b>G</b><b>A</b><b>CS</b></div>' + e.seasons.map(seasonRow).join('') + '</div>', { aside: K.plural(e.seasons.length, 'season') });
}
/* the panel for a player: starts the request when there is none, and calls back once it settles */
export function historyPanel(x, onDone, retry) {
  const e = pastFetch(x.code, retry);
  if (e.st === 'wait' && onDone && e.p) e.p.then(onDone);
  return historyHTML(e);
}
