/* My team · Overview (wave 11b, 8 Dec 2026; Parker: "Overview, I don't feel like that's giving me a ton to work with";
   asked what it should give him, he chose "Your own manager sheet"): your season, this week v your opponent, your
   in-form and fading players and your top scorer, with To do first before the deadline. Built from the manager sheet's
   own boxes (src/sheets/manager.js: Season, This gameweek, Top scorer), so your Overview and the sheet a league-mate
   opens for you never drift (tests/app-myteam11b.js holds them equal); no You v him box, you are not your own
   opponent. Your players are Squad health's (squad.js health, the same rows); the header (head.js) keeps your crest and
   your name, the Season box the figures.
   To do: the claim window, the top target and Jive's jobs, one box (wave 11), before the deadline only. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { jiveTodo } from '../../feed/index.js';
import { claims } from '../../data/claims.js';   /* the Transfer scout's first suggestion, the top target (7 Dec 2026) */
import { seasonBox, nextBox, topScorer } from '../../sheets/manager.js';   /* the manager sheet's own boxes (wave 11b) */
import { health, trendLane, NO_TREND } from './squad.js';   /* Squad health's form trends (wave 11b) */
import { esc, safe, memo, dlText, f1, mgrName, ord, projOfTeam } from './bits.js';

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
  return { head: UI.say('Claims are made in FPL Draft', 'Claims are made in the official Draft game'), sub: '' };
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
/* before the deadline only (wave 11b, as Lineup's To do): from the deadline nothing is left to claim for the week. A
   box when there is something to do: the claim window open, a top target or a job */
export function todoBlock(team) {
  if (UI.weekState() !== 'pre') return '';
  const c = topTarget(team), jobs = todoItems(team), W = UI.waivers();
  if (!c && !jobs.length && !(W && (W.phase === 'waivers' || W.phase === 'free'))) return '';
  const n = (c ? 1 : 0) + jobs.length;
  const body = windowRow() + (c ? targetRow(c) : '') + jobs.map(jobRow).join('');
  return K.box({
    title: 'To do', count: n || null, cls: 'tm-todo', label: 'To do', body,
    foot: '<a class="tm-ext t-lab" href="' + DRAFT + '" target="_blank" rel="noopener">' + UI.say('Opens FPL Draft', 'Opens the Draft game') + CHEV + '</a>',
  });
}

/* ---------- the week from your side: projected, live or a result (Lineup's toolbar reads it; the Overview's matchup is
   the manager sheet's This gameweek box) ---------- */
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

/* ---------- your players: in form and fading (wave 11b), Squad health's two lanes in Parker's words, each name his sheet ---------- */
export function playersBlock(team) {
  const H = health(team);
  return K.box({
    title: 'Your players', cls: 'tm-yp',
    body: H ? trendLane(H.up, 1, 'In form') + trendLane(H.dn, 0, 'Fading') : '<p class="t-meta tm-hnone pad">' + NO_TREND + '</p>',
  });
}

/* the page under the header: To do first (before the deadline), then the manager sheet's Season, This gameweek, your
   players and the manager sheet's Top scorer */
export function overviewPage(team) {
  return todoBlock(team) + seasonBox(team) + nextBox(team) + playersBlock(team) + topScorer(team) + switchLine(team);
}

export function switchLine(team) {
  if (UI.signedIn()) return '';
  const first = (mgrName(team) || '').split(' ')[0];
  return '<div class="tm-switch"><button data-unpick="1">Not ' + esc(first) + '? Pick another club</button></div>';
}
