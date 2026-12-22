/* League › Transfers (the FPL-parity push, 4 Dec 2026, as Moves; Transfers since 8 Dec 2026, Parker: "I think moves is
   great but I would probably have it be transfers instead"): every waiver, free-agent signing and trade in the league by
   gameweek, newest first, from the Transactions tab (D.tx); and the Draft board, every round and pick, from the
   Draft Board tab (#/league/transfers/draft; the old #/league/moves and #/league/moves/draft land on them, league.js
   alias). A trade (Type Trade: Team proposed it, In the players he received, Out the
   ones he gave, several joined with ", ") shows both sides: the other club is the one whose squad held the players he
   received in the gameweek before (GW Log), else the one that holds them now. The Draft Board tab is optional and read
   once, when the board is first opened, the way the engine reads its optional tabs (a missing tab is an empty board);
   gviz answers an unknown tab with the first sheet, so rows without the board's own columns are refused. The demo's
   snapshot has no board, so the demo shows the empty board and asks for nothing.
   The first-impression pass (7 Dec 2026): the Draft switch shows only once there is a board to show (a new member met
   "No draft board yet" while every player card named his round and pick), so the board is read when Transfers opens;
   an old link to the draft still lands, with the switch to go back. And the log starts with one row of the
   league's Transfers net, the Stats sheet's numbers ("Transfers net: Luca +137 pts · You 5th, +68 pts"), opening it. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';   /* the bounded box and the crest lane (wave 11) */
import { DEMO } from '../../data/tabs.js';
import { leaders } from '../../data/insights.js';   /* the Transfers net row: the Stats tab's own numbers */
import { STATS, names as namesOf } from '../stats/board.js';

const esc = UI.esc;
const PAGE = 40;
const MV = { all: false };

/* ---------- the transfers ---------- */
export const names = s => String(s || '').split(/\s*,\s*/).map(x => x.trim()).filter(Boolean);
export const isTrade = t => /^trade/i.test(String(t && t.Type || '').trim());
/* the result in plain words: ok (accepted or processed), pending (offered), else refused; no raw code or dash reaches the screen */
export function result(r) {
  r = String(r || '').trim();
  if (/^[a-z]{1,3}$/.test(r)) r = 'Denied';
  r = r.replace(/\s*[\u2014\u2013]\s*/g, ', ');
  const m = /^([^(]+)\(([^)]+)\)/.exec(r);
  return { ok: /accept|process/i.test(r), pend: /pend|offer/i.test(r), main: (m ? m[1] : r).trim() || 'Unknown', why: m ? m[2].trim() : '' };
}
/* newest first: the gameweek, then the time */
export function moveRows() {
  return (D.tx || []).filter(t => t && (t.In || t.Out)).slice().sort((a, b) => num(b.GW) - num(a.GW) || String(b['When (UTC)'] || '').localeCompare(String(a['When (UTC)'] || '')));
}
/* a player's code from his name: the only one with it, else the one the team had (GW Log) or has */
export function codeFor(name, team) {
  const hits = (D.plr || []).filter(p => p.Player === name);
  if (hits.length === 1) return String(hits[0].Code);
  if (team) {
    const g = (D.gl || []).find(r => r.Team === team && r.Player === name); if (g) return String(g.Code);
    const o = hits.find(p => p.Owner === team); if (o) return String(o.Code);
  }
  return '';
}
/* the other club in a trade: whose squad held every player the proposer received in the latest logged gameweek before
   the trade; failing that, who holds them now (a trade that did not go through) or holds what he gave (one that did) */
export function tradeOther(t) {
  const a = t.Team, g = num(t.GW), ins = names(t.In), outs = names(t.Out);
  const one = sets => { if (!sets.length || sets.some(s => !s.size)) return null; const c = [...sets[0]].filter(x => sets.every(s => s.has(x))); return c.length === 1 ? c[0] : null; };
  const gl = D.gl || [], prev = Math.max(0, ...gl.map(r => num(r.GW)).filter(x => x < g));
  if (prev && ins.length) {
    const hit = one(ins.map(n => new Set(gl.filter(r => num(r.GW) === prev && r.Player === n && r.Team !== a && TEAMS[r.Team]).map(r => r.Team))));
    if (hit) return hit;
  }
  const now = result(t.Result).ok ? outs : ins;
  if (now.length) {
    const hit = one(now.map(n => new Set((D.ro || []).filter(r => r.Player === n && r.Team !== a && TEAMS[r.Team]).map(r => r.Team))));
    if (hit) return hit;
  }
  return null;
}
const pl = (name, team) => { const c = codeFor(name, team); return '<span class="pn"' + (c ? ' data-open="player:' + esc(c) + '"' : '') + '>' + esc(name) + '</span>'; };
const list = (ns, team) => ns.length ? ns.map(n => pl(n, team)).join(', ') : '<span class="pn">-</span>';
const when = t => { const d = dt(String(t['When (UTC)'] || '').replace(/^'/, '')); return d && !isNaN(d) ? UI.day(d) : ''; };
const head = (team, me) => TEAMS[team]
  ? '<span class="who" data-open="manager:' + esc(team) + '" role="button" tabindex="0" aria-label="' + esc(team + ', open the team') + '">' + UI.crest(team, 22) + '<b class="t-lab' + (team === me ? ' me' : '') + '">' + esc(UI.first(team)) + '</b></span>'
  : '<span class="who"><b>' + esc(team || '') + '</b></span>';
/* the type, the result and the day; the result only when it is news (the consistency pass, 5 Dec 2026: "Accepted" was
   printed on every move): pending in amber, refused in red, accepted says nothing */
function state(t, bare) {
  const R = result(t.Result), d = when(t);
  const parts = [];
  if (!bare) parts.push(esc(isTrade(t) ? 'Trade' : t.Type || 'Transfer'));
  if (!R.ok) parts.push('<span class="' + (R.pend ? 'doubt-c' : 'loss-c') + '">' + esc(R.main) + '</span>' + (R.why ? ' (' + esc(R.why) + ')' : ''));
  if (d) parts.push(esc(d));
  return '<span class="sub">' + parts.join(' · ') + '</span>';
}
/* wave 11: every move a row of its gameweek's box in the mover's crest lane (kit.js tab; you white); a trade's two
   sides each in their own */
const laneOf = team => (TEAMS[team] ? K.tab(team) : '');
export function moveRow(t, me) {
  const R = result(t.Result), a = t.Team, cls = 'lg-mv' + (R.ok || R.pend ? '' : ' no') + (a === me ? ' you' : '');
  if (!isTrade(t)) {
    return '<div class="' + cls + ' k-lane"' + laneOf(a) + '><div class="hd">' + head(a, me) + state(t) + '</div>'
      + '<div class="io"><span class="in"><i class="chip good">IN</i>' + list(names(t.In), R.ok ? a : '') + '</span><span class="out"><i class="chip bad">OUT</i>' + list(names(t.Out), a) + '</span></div></div>';
  }
  const b = tradeOther(t), ins = names(t.In), outs = names(t.Out);
  const mine = a === me || b === me;
  /* each side, what it received: the proposer the In players, the other club the Out players */
  if (b) return '<div class="' + cls + ' tr' + (mine && a !== me ? ' you' : '') + '"><div class="hd"><span class="who"><b class="t-lab">Trade</b></span>' + state(t, 1) + '</div>'
    + '<div class="side k-lane"' + laneOf(a) + '>' + head(a, me) + '<span class="in"><i class="chip good">IN</i>' + list(ins, R.ok ? a : b) + '</span></div>'
    + '<div class="side k-lane"' + laneOf(b) + '>' + head(b, me) + '<span class="in"><i class="chip good">IN</i>' + list(outs, R.ok ? b : a) + '</span></div></div>';
  return '<div class="' + cls + ' tr k-lane"' + laneOf(a) + '><div class="hd">' + head(a, me) + state(t) + '</div>'
    + '<div class="io"><span class="in"><i class="chip good">IN</i>' + list(ins, R.ok ? a : '') + '</span><span class="out"><i class="chip bad">OUT</i>' + list(outs, a) + '</span></div></div>';
}
/* the league's Transfers net in one row, as Stats ranks it: the leader, then you; it opens the stat's sheet */
export function netRow() {
  let L = null; try { L = leaders(); } catch (e) { L = null; }
  const S = L && L.gws && L.gws.length ? L.stats.moves : null; if (!S || !S.order.length) return '';
  const me = UI.you(), F = STATS.moves.fmt, lead = S.lead.length ? S.lead : S.order.slice(0, 1);
  const ORDN = v => (typeof ORD === 'function' ? ORD(v) : v + 'th');
  const you = me && me in S.v ? (S.rank[me] === 1 ? (S.lead.length > 1 ? 'You share the lead' : 'You lead') : 'You ' + ORDN(S.rank[me]) + ', <span class="n">' + F(me) + '</span>') : '';
  return '<a class="ms-stats lg-mvnet" href="#/stats" data-open="stat:moves"><b class="t-lab">Transfers net</b><span class="t-meta">' + esc(lead.length > 3 ? lead.length + ' tied' : namesOf(lead)) + ' <span class="n">' + F(lead[0]) + '</span>' + (you ? ' · ' + you : '') + '</span>' + UI.icon('chev', 14, 'currentColor', 2.2) + '</a>';
}
function movesLog() {
  const tx = moveRows(), me = UI.you();
  if (!tx.length) return K.box({ title: 'Transfers', body: UI.empty('No transfers yet', 'Every waiver, free-agent signing and trade lands here.') });
  const trades = tx.filter(isTrade).length;
  const show = MV.all ? tx : tx.slice(0, PAGE);
  /* a bounded box a gameweek (wave 11), its transfers counted in its header, newest first */
  const groups = [];
  show.forEach(t => { const last = groups[groups.length - 1]; if (last && last.g === t.GW) last.rows.push(t); else groups.push({ g: t.GW, rows: [t] }); });
  const html = groups.map(x => K.box({ title: 'Gameweek ' + x.g, aside: '<span class="n">' + x.rows.length + '</span> transfer' + (x.rows.length === 1 ? '' : 's'), cls: 'lg-mvl', body: x.rows.map(t => moveRow(t, me)).join('') })).join('');
  return netRow() + K.section('Transfers', { aside: '<span class="n">' + tx.length + '</span> transfer' + (tx.length === 1 ? '' : 's') + (trades ? ', <span class="n">' + trades + '</span> trade' + (trades === 1 ? '' : 's') : '') }) + html
    + (show.length < tx.length ? '<button type="button" class="btn ghost lg-plmore" data-mvall>Show all ' + tx.length + '</button>' : '');
}

/* ---------- the draft board ---------- */
export const DB = { rows: null, q: false, at: 0 };
export const BOARD_COLS = ['Round', 'Pick', 'Team', 'Player'];
/* the board's picks from the tab's rows, in pick order; rows without the board's columns (another sheet) are refused */
export function boardOf(rows) {
  rows = Array.isArray(rows) ? rows.filter(r => r && typeof r === 'object') : [];
  if (!rows.length || !BOARD_COLS.every(k => k in rows[0])) return [];
  return rows.filter(r => r.Player && num(r.Round) > 0).map((r, i) => ({ overall: num(r.Overall) || i + 1, round: num(r.Round), pick: num(r.Pick), team: String(r.Team || ''), player: String(r.Player), pos: String(r.Pos || ''), club: String(r.Club || '') }))
    .sort((a, b) => a.overall - b.overall);
}
/* read the tab once (again after a minute when it came back empty or failed) and redraw the board when it lands */
export function draftWanted() {
  /* the demo's frozen snapshot carries no Draft Board (fplgg/tools/demo): the empty board, without a request that would 404 */
  if (DEMO) { if (!DB.rows) { DB.rows = []; DB.at = Date.now(); } return false; }
  if (DB.q || (DB.rows && (DB.rows.length || Date.now() - DB.at < 60e3))) return false;
  DB.q = true;
  let read; try { read = readTab('Draft Board'); } catch (e) { read = Promise.reject(e); }
  Promise.resolve(read).catch(() => []).then(rows => {
    DB.q = false; DB.at = Date.now(); DB.rows = boardOf(rows);
    const b = document.body.dataset;
    if (b.page === 'league' && b.sub === 'transfers' && window.MW) window.MW.render({ keepScroll: true });
  });
  return true;
}
/* the player behind a pick: his name and position, then his club at the draft, then his name alone */
function draftCode(r) {
  const all = (D.plr || []).filter(p => p.Player === r.player);
  const pick = all.filter(p => p.Pos === r.pos), one = l => (l.length === 1 ? String(l[0].Code) : '');
  return one(pick) || one(pick.filter(p => p.Club === r.club)) || one(all) || '';
}
/* ---------- picks kept (Parker, 22 Dec 2026: "when you go and look at the draft, how many players from the original
   draft everyone still has"). A pick is kept while the player is in the squad of the team that drafted him: the
   Rosters tab, by his code, or by his name and position when the board's name fits no one code. A player let go and
   signed again by the same team is in the squad, so he counts. Nothing is said before the squads are in. ---------- */
const tap = (team, label) => ' data-open="manager:' + esc(team) + '" role="button" tabindex="0" aria-label="' + esc(label) + '"';
/* the team that holds a pick's player now: '' for a free agent */
export function holderOf(r) {
  const c = draftCode(r);
  const row = (D.ro || []).find(p => (c ? String(p.Code) === c : p.Player === r.player && (!r.pos || p.Pos === r.pos)));
  return row ? String(row.Team || '') : '';
}
/* a line a drafting team: its picks in draft order, each kept or not; most kept first, then the earlier first pick */
export function keptOf(rows) {
  if (!(D.ro || []).length) return [];
  const by = {};
  rows.forEach(r => { if (!TEAMS[r.team]) return; const o = by[r.team] || (by[r.team] = { team: r.team, picks: [], kept: 0, first: r.overall }); const k = holderOf(r) === r.team; o.picks.push(k); if (k) o.kept++; });
  return Object.values(by).sort((a, b) => b.kept - a.kept || a.first - b.first);
}
function keptBox(rows, me) {
  const ks = keptOf(rows); if (!ks.length) return '';
  const all = ks.reduce((s, k) => s + k.picks.length, 0), kept = ks.reduce((s, k) => s + k.kept, 0);
  const body = ks.map(k => '<div class="lg-dk k-lane' + (k.team === me ? ' you' : '') + '"' + K.tab(k.team) + tap(k.team, UI.first(k.team) + ', ' + k.kept + ' of ' + k.picks.length + ' draft picks still in the squad') + '>' + UI.crest(k.team, 28)
    + '<span class="who"><b class="t-lab nm">' + esc(UI.first(k.team)) + '</b><span class="pips" aria-hidden="true">' + k.picks.map(on => '<i' + (on ? ' class="on"' : '') + '></i>').join('') + '</span></span>'
    + '<span class="fg"><b class="t-sfig">' + k.kept + '</b><span class="t-meta">of ' + k.picks.length + '</span></span></div>').join('');
  return K.box({ title: 'Draft picks kept', aside: '<span class="n">' + kept + '</span> of <span class="n">' + all + '</span>', body, cls: 'lg-dkb' });
}
export function draftBoard() {
  draftWanted();
  if (DB.rows === null) return K.section('Draft') + '<p class="lg-cap">Loading the draft board…</p>';
  const rows = DB.rows, me = UI.you();
  if (!rows.length) return K.box({ title: 'Draft', body: UI.empty('No draft board yet', UI.say('Every round and pick shows here once FPL Draft’s board is in.', 'Every round and pick shows here once the draft board is in.')) });
  const rounds = [...new Set(rows.map(r => r.round))].sort((a, b) => a - b);
  const POS = { GKP: 'GK', DEF: 'DEF', MID: 'MID', FWD: 'FWD' }, squads = (D.ro || []).length > 0;
  return keptBox(rows, me) + K.section('Draft', { aside: '<span class="n">' + rounds.length + '</span> round' + (rounds.length === 1 ? '' : 's') + ', <span class="n">' + rows.length + '</span> pick' + (rows.length === 1 ? '' : 's') }) + rounds.map(rd => K.box({ title: 'Round ' + rd, cls: 'lg-dr', body: rows.filter(r => r.round === rd).map(r => {
    const c = draftCode(r), tm = TEAMS[r.team] ? r.team : null, p = c ? UI.player(c) : null;
    /* a pick that has left the team that made it reads quieter and says where he is now */
    const at = squads && tm ? holderOf(r) : null, gone = at !== null && at !== tm;
    const meta = esc(r.club) + (r.pos ? ' · ' + esc(POS[r.pos] || r.pos) : '') + (gone ? ' · ' + (at && TEAMS[at] ? 'now ' + esc(UI.first(at)) : 'free agent') : '');
    return '<div class="r k-lane' + (tm && tm === me ? ' you' : '') + (gone ? ' gone' : '') + '"' + (tm ? K.tab(tm) : '') + (c ? ' data-open="player:' + esc(c) + '" role="button" tabindex="0" aria-label="' + esc('Pick ' + r.overall + ', ' + r.player + ', ' + (tm || r.team) + (gone ? (at && TEAMS[at] ? ', now with ' + UI.first(at) : ', now a free agent') : '')) + '"' : '') + '>'
      + '<span class="o t-sfig">' + r.overall + '</span>' + UI.face(p || { Code: c, Player: r.player }, 30)
      + '<span class="nm"><b class="t-lab">' + esc(r.player) + '</b><span class="t-meta">' + meta + '</span></span>'
      + '<span class="by t-meta">' + (tm ? UI.crest(tm, 18) : '') + '<span>' + esc(tm ? UI.first(tm) : r.team) + '</span></span></div>';
  }).join('') })).join('');
}

/* ---------- the page ---------- */
export function movesPage(args) {
  const draft = (args || [])[0] === 'draft';
  /* the board is read when Transfers opens, so the switch can show once there is one (draftWanted redraws when it lands) */
  if (!draft) draftWanted();
  const sw = draft || (DB.rows && DB.rows.length) ? '<div class="lg-mvsw"><nav class="seg" aria-label="Transfers or the draft"><a href="#/league/transfers"' + (draft ? '' : ' class="on" aria-current="page"') + '>Transfers</a><a href="#/league/transfers/draft"' + (draft ? ' class="on" aria-current="page"' : '') + '>Draft</a></nav></div>' : '';
  return sw + (draft ? draftBoard() : movesLog());
}
export function mountMoves(root) {
  if (root.__lgMv) return;
  root.__lgMv = 1;
  root.addEventListener('click', e => {
    const b = document.body.dataset; if (b.page !== 'league' || b.sub !== 'transfers') return;
    if (e.target.closest('[data-mvall]')) { MV.all = true; window.MW.render({ keepScroll: true }); }
  });
}
