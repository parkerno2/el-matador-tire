/* My team · Overview: the context strip (in head.js), This gameweek (your matchup as the one 48 px row that opens the
   Matchup, wave 6: the scoreboard is Home's; then your XI's faces), To do: the claim window (wave 8: it moved here from
   the Players tab, which went) and Jive's jobs. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { jiveTodo } from '../../feed/index.js';
import { matchRow } from '../../matchcard.js';   /* your matchup as one row, "GW14 v Ravi 16-17" (wave 6, 5 Dec 2026) */
import { claims } from '../../data/claims.js';   /* the Transfer scout's first suggestion, the top target (7 Dec 2026) */
import { esc, safe, memo, chanceOf, curFx, dlText, dayTime, dayDate, f1, mgrName, chev, asOf, projOfTeam, ord } from './bits.js';

const DRAFT = 'https://draft.premierleague.com/';

/* ---------- the claim window (from My team > Players, wave 8): when waivers close, your place in the order, then free
   agency until the deadline. The first-impression pass (7 Dec 2026: the pick-up was buried under fifteen cards and
   "Open" left the app): the card names the Transfer scout's top target, the first of claims(team), as "Top target:
   Yeremy for Semenyo", a link to the scout with his case open (#/team/squad/claims, data-scout: team.js opens his row),
   and a separate "Claim in FPL Draft" link out ---------- */
function claimText() {
  const W = UI.waivers();
  if (W && W.phase === 'waivers') {
    const next = W.gw !== D.gw;   /* the gameweek is under way: claims made now wait for next week's run */
    return {
      head: (next ? 'GW' + W.gw + ' waivers' : 'Waivers') + ' close ' + UI.soonWhen(W.wv),
      /* the state and its times only, no how-to (11 Oct 2026; the rules are on How it works) */
      sub: next ? 'Claims made now wait for that run.'
        : dlText(W.wv).replace(/^./, c => c.toUpperCase()) + (W.pick ? '. You\u2019re ' + ord(W.pick) + ' in the order.' : '.'),
    };
  }
  if (W && W.phase === 'free') return { head: 'Free agency is open', sub: 'Until the deadline, ' + UI.soonWhen(W.dl) + ' (' + dlText(W.dl) + ').' };
  return { head: 'Claims are made in FPL Draft', sub: '' };
}
export function topTarget(team) {
  const C = team ? safe(() => claims(team), null) : null;
  return (C && C.list && C.list[0]) || null;
}
export function claimCard(team) {
  const C = claimText(), c = topTarget(team);
  const top = c ? '<a class="t-meta tm-claimtop" href="#/team/squad/claims" data-scout="' + esc(c.code) + '">Top target: <b>' + esc(c.name) + '</b> for ' + esc(c.out.name) + ' ' + chev + '</a>' : '';
  return '<div class="card tm-claim">'
    + '<span class="tm-claimi" aria-hidden="true">' + UI.icon('info', 18, 'var(--tx2)', 2) + '</span>'
    + '<span class="tm-claimt"><b class="t-lab">' + esc(C.head) + '</b>' + (C.sub ? '<span class="t-meta">' + esc(C.sub) + '</span>' : '') + top
    + '<a class="tm-cxa t-lab" href="' + DRAFT + '" target="_blank" rel="noopener">Claim in FPL Draft ' + chev + '</a></span></div>';
}

/* ---------- To do, signed by Jive ---------- */
function todoFace(code) {
  const p = UI.player(code) || { Code: code, Player: '' };
  const fa = !p.Team || !TEAMS[p.Team];
  let chip = '';
  if (p.Status === 'd') chip = '<span class="chip doubt tm-fchip">' + (chanceOf(p) === null ? 'DOUBT' : chanceOf(p) + '%') + '</span>';
  else if (p.Status && 'isun'.includes(p.Status)) chip = '<span class="chip out tm-fchip">OUT</span>';
  else if (fa && (UI.player(code) || {}).Owner === 'FREE') chip = '<span class="chip free tm-fchip">FREE</span>';
  return '<span class="tm-tdf" data-open="player:' + esc(p.Code) + '" aria-label="' + esc(p.Player || 'Player') + '">' + UI.face(p, 40) + chip + '</span>';
}
function todoItem(it) {
  const faces = (it.faces || []).filter(Boolean);
  const pic = faces.length > 1 ? '<span class="tm-tds">' + faces.slice(0, 3).map(c => '<span data-open="player:' + esc(c) + '">' + UI.face(c, 30) + '</span>').join('') + '</span>' : faces.length ? todoFace(faces[0]) : '';
  const a = it.action || {};
  const act = a.label ? (a.open ? '<a class="tm-tda" href="#" data-open="' + esc(a.open) + '">' : '<a class="tm-tda" href="' + esc(a.href || '#/team') + '"' + (/^https?:/.test(a.href || '') ? ' target="_blank" rel="noopener"' : '') + '>') + esc(a.label) + ' ' + chev + '</a>' : '';
  return '<div class="tm-td' + (faces.length > 1 ? ' many' : '') + '">' + pic + '<div class="tm-tdb"><p>' + (it.html || '') + '</p>' + act + '</div></div>';
}
export function todoBlock(team) {
  const items = safe(() => jiveTodo(team), []) || [];
  const claim = claimCard(team);
  if (!items.length) return K.section('To do') + claim;
  const w = UI.week();
  const nextDl = w.preDl ? w.dl : gwDeadline(D.gw + 1);
  const when = nextDl ? (w.preDl ? 'Deadline ' + dlText(nextDl) + ' · ' + dayTime(nextDl) : 'GW' + (D.gw + 1) + ' deadline · ' + UI.dayFull(nextDl)) : '';
  return K.section('To do') + claim
    + '<section class="card tm-todo" aria-label="To do from Jive Tidlsey">'
    + '<div class="tm-jh"><span class="tm-jmark" aria-hidden="true">' + UI.icon('clip', 15, '#EEF3EA', 2) + '</span>'
    + '<div class="tm-jw"><b>From Jive Tidlsey</b>' + (when ? '<span class="sub">' + esc(when) + '</span>' : '') + '</div>'
    + '<span class="chip tm-count">' + items.length + ' TO DO</span></div>'
    + items.slice(0, 3).map(todoItem).join('')
    + '<div class="foot"><a class="tm-ext" href="' + DRAFT + '" target="_blank" rel="noopener">Open FPL Draft ' + chev + '</a></div>'
    + '</section>';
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
  return '<a class="card tm-xi" href="#/team/lineup" aria-label="Lineup' + (live ? ', ' + toPlay + ' to play' : '') + '"><span class="tm-xif">' + faces + '</span><span class="tm-xil">Lineup ' + chev + '</span></a>';
}
/* your matchup as one row that opens the Matchup (the scoreboard lives on Home), then your XI's faces as the way to the
   Lineup: a green ring is on the pitch now, a dimmed face has played */
export function gwBlock(team) {
  const f = curFx(team);
  if (!f) return K.section('This gameweek') + UI.empty('No match this gameweek', 'Your next matchup shows here when the fixtures list has one.');
  const o = gwState(team, f);
  return K.section('This gameweek')
    + '<div class="tm-gw">' + matchRow(f, team) + xiStrip(team, o.st === 'live' || o.st === 'prov') + '</div>';
}

export function switchLine(team) {
  if (UI.signedIn()) return '';
  const first = (mgrName(team) || '').split(' ')[0];
  return '<div class="tm-switch"><button data-unpick="1">Not ' + esc(first) + '? Pick another club</button></div>';
}
