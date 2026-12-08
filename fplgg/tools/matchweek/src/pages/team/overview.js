/* My team · Overview: the context strip (in head.js), This gameweek (your matchup as the one 48 px row that opens the
   Matchup, wave 6: the scoreboard is Home's; then your XI's faces), To do: the claim window (wave 8: it moved here from
   the Players tab, which went), the top target and Jive's jobs, one box (wave 11). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { jiveTodo } from '../../feed/index.js';
import { matchRow } from '../../matchcard.js';   /* your matchup as one row, "GW14 v Ravi 16-17" (wave 6, 5 Dec 2026) */
import { claims } from '../../data/claims.js';   /* the Transfer scout's first suggestion, the top target (7 Dec 2026) */
import { esc, safe, memo, curFx, dlText, f1, mgrName, chev, asOf, projOfTeam, ord } from './bits.js';

const DRAFT = 'https://draft.premierleague.com/';

/* ---------- To do: one box (wave 11; the audit: two cards named two top targets, Yeremy from the Transfer scout and
   Jive's Caicedo from another list, and the deadline twice). One source a job: the claim window (when waivers close,
   your place in the order, then free agency), the top target (the Transfer scout's first, claims(team), a link to the
   scout with his case open: #/team/squad/claims, data-scout, team.js opens his row), then Jive's jobs that nothing else
   on the box says (a flagged starter, a hurt bench, the selection call; his waiver line is the claim window's and his
   free agent another list's, so neither shows). The deadline is the state pill's alone (DESIGN.md section 6: its one
   home); claims are made in FPL Draft, the foot's link out ("Opens FPL Draft", the audit's item 13). ---------- */
function claimText() {
  const W = UI.waivers();
  if (W && W.phase === 'waivers') {
    const next = W.gw !== D.gw;   /* the gameweek is under way: claims made now wait for next week's run */
    return {
      head: (next ? 'GW' + W.gw + ' waivers' : 'Waivers') + ' close ' + UI.soonWhen(W.wv),
      /* the state and its times only, no how-to (11 Oct 2026; the rules are on How it works) */
      sub: next ? 'Claims made now wait for that run'
        : dlText(W.wv).replace(/^./, c => c.toUpperCase()) + (W.pick ? ', you’re ' + ord(W.pick) + ' in the order' : ''),
    };
  }
  if (W && W.phase === 'free') return { head: 'Free agency is open', sub: 'Until the deadline' };
  return { head: 'Claims are made in FPL Draft', sub: '' };
}
export function topTarget(team) {
  const C = team ? safe(() => claims(team), null) : null;
  return (C && C.list && C.list[0]) || null;
}
const CHEV = UI.icon('chev', 14, 'currentColor', 2.2);
/* the window: a clock face's place is the lead (the info mark), the state and its time, no link (the foot has it) */
function windowRow() {
  const C = claimText();
  return K.boxRow({ cls: 'tm-tdw', lead: '<span class="tm-tdi" aria-hidden="true">' + UI.icon('info', 18, 'currentColor', 2) + '</span>', name: C.head, sub: C.sub ? esc(C.sub) : '' });
}
/* the top target: his face, his name, who he is in for; the row opens his case on the scout */
function targetRow(c) {
  const p = UI.player(c.code) || { Code: c.code, Player: c.name, Club: c.club };
  return K.boxRow({
    cls: 'tm-tdt', href: '#/team/squad/claims', lead: UI.face(p, 36),
    nameHTML: esc(c.name) + '<span class="chip free">FREE AGENT</span>', sub: 'Top target, in for <b>' + esc(c.out.name) + '</b>',
    ctx: CHEV, label: 'Top target: ' + c.name + ', a free agent, in for ' + c.out.name + '. Open the Transfer scout',
  }).replace('<a class="k-row', '<a data-scout="' + esc(c.code) + '" class="k-row');
}
/* one of Jive's jobs: the players it names (one face, or up to three overlapped), its sentence, its link */
function jobFaces(codes) {
  const fs = (codes || []).filter(Boolean);
  if (!fs.length) return '';
  if (fs.length === 1) {
    const p = UI.player(fs[0]) || { Code: fs[0], Player: '' };
    return UI.face(p, 36, p.Status === 'd' ? { ring: 'var(--doubt)' } : p.Status && 'isun'.includes(p.Status) ? { ring: 'var(--loss)' } : {});
  }
  return '<span class="tm-tds">' + fs.slice(0, 3).map(c => UI.face(c, 28)).join('') + '</span>';
}
function jobRow(it) {
  const a = it.action || {};
  const href = a.open ? '' : String(a.href || '#/team').replace('#/team/transfers', '#/team/squad/claims');
  const row = K.boxRow({ cls: 'tm-tdj', lead: jobFaces(it.faces), nameHTML: '<span class="tm-tdx">' + (it.html || '') + '</span>', ctx: a.label ? '<span class="t-meta tm-tda">' + esc(a.label) + '</span>' + CHEV : '', href: href || undefined, open: a.open || undefined });
  return row;
}
/* Jive's jobs this box keeps: never his waiver line (the window says it) or his free agent (the top target is the
   scout's) */
const JOBS = { xi: 1, bench: 1, call: 1 };
export function todoItems(team) {
  return (safe(() => jiveTodo(team), []) || []).filter(it => JOBS[it.kind]);
}
export function todoBlock(team) {
  const c = topTarget(team), jobs = todoItems(team);
  const n = (c ? 1 : 0) + jobs.length;
  const body = windowRow() + (c ? targetRow(c) : '') + jobs.map(jobRow).join('');
  return K.box({
    title: 'To do', count: n || null, cls: 'tm-todo', label: 'To do', body,
    foot: '<a class="tm-ext t-lab" href="' + DRAFT + '" target="_blank" rel="noopener">Opens FPL Draft' + CHEV + '</a>',
  });
}

/* ---------- This gameweek: your matchup, you on the left in blue ---------- */
export function gwState(team, f) { return memo('gws|' + team, () => gwState0(team, f)); }
/* deadline passed but no ball kicked: still a projection, now with the lineups locked */
const kicked = () => (D.cf || []).some(x => num(x.GW) === D.gw && (fin(x.Started) || fin(x.Finished)));
function gwState0(team, f) {
  const opp = f.Home === team ? f.Away : f.Home, home = f.Home === team;
  const s = mscore(f), prov = D.provOver && !s.done;
  const o = { opp, home, s, prov };
  if (s.done || prov) {
    o.st = s.done ? 'ft' : 'prov';
    o.me = home ? s.hs : s.as2; o.them = home ? s.as2 : s.hs;
    o.lab = s.done ? 'final' : 'provisional';
    o.sub = D.hasXP && num(f.GW) === D.gw ? 'xP ' + f1(teamXP(team)) + '-' + f1(teamXP(opp)) : '';
  } else if (s.liveNow && kicked()) {
    o.st = 'live';
    o.me = home ? s.hs : s.as2; o.them = home ? s.as2 : s.hs;
    o.lab = 'live';
    o.sub = D.hasEP ? 'Proj final ' + f1(projOfTeam(team)) + '-' + f1(projOfTeam(opp)) : '';
  } else {
    o.st = 'pred';
    o.me = D.hasEP ? f1(projOfTeam(team)) : '-'; o.them = D.hasEP ? f1(projOfTeam(opp)) : '-';
    o.lab = D.dlPassed ? 'locked in' : 'predicted';
    o.sub = '';
  }
  if (o.st === 'pred' || o.st === 'live') {
    const w = hpWin(f);
    if (w && !w.done && isFinite(w.h)) { const p = mpxWinPct(w); o.win = { me: home ? p.h : p.a, d: p.d, them: home ? p.a : p.h }; }
  }
  return o;
}
function xiStrip(team, live) {
  const as = asOf(team, true), order = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };
  const xi = as.xi.slice().sort((a, b) => order[a.Pos] - order[b.Pos]);
  let toPlay = 0;
  const faces = xi.map(p => {
    let ring = '', cls = '';
    const started = fxStarted(p.Club), done = fxFinished(p.Club);
    if (live && started) { if (done) cls = 'done'; else ring = 'var(--live)'; }
    else { toPlay++; if (p.Status === 'd') ring = 'var(--doubt)'; else if (flaggedOut(p)) ring = 'var(--loss)'; }
    return UI.face(p, 28, { ring, ringW: 2, cls });
  }).join('');
  /* the players to play are the matchup card's figure (one home per figure): this strip is the way to the Lineup */
  return '<a class="tm-xi" href="#/team/lineup" aria-label="Lineup' + (live ? ', ' + toPlay + ' to play' : '') + '"><span class="tm-xif">' + faces + '</span><span class="tm-xil">Lineup ' + chev + '</span></a>';
}
/* your matchup as one row that opens the Matchup (the scoreboard lives on Home), then your XI's faces as the way to the
   Lineup: a green ring is on the pitch now, a dimmed face has played. One box (wave 11), the two rows split by a
   hairline */
export function gwBlock(team) {
  const f = curFx(team);
  if (!f) return K.box({ title: 'This gameweek', body: '<div class="k-box-p">' + UI.empty('No match this gameweek', 'Your next matchup shows here when the fixtures list has one.') + '</div>' });
  const o = gwState(team, f);
  return K.box({ title: 'This gameweek', cls: 'tm-gw', body: matchRow(f, team) + xiStrip(team, o.st === 'live' || o.st === 'prov') });
}

export function switchLine(team) {
  if (UI.signedIn()) return '';
  const first = (mgrName(team) || '').split(' ')[0];
  return '<div class="tm-switch"><button data-unpick="1">Not ' + esc(first) + '? Pick another club</button></div>';
}
