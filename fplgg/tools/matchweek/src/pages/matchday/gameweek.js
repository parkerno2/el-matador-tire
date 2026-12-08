/* matchday/gameweek.js: one gameweek on one screen (the redesign of 4 Dec 2026; it replaces All matchups, PL and Week).
   A pager (earlier results, this week, next week's fixtures), the matchups on the one matchup card (wave 11: kit.js
   matchupCard, compact, as Home's other matchups, with each name's record on the line under it; this week's open to the
   same More as Home's, an earlier or a later week's have nothing to open; an earlier week's card opens its past
   matchup page, wave 14), yours first, one line for the kick-off
   window or the live state, the table as it would stand while the week is live, then the Premier League fixtures with
   each one's league players, yours first. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import * as M from './model.js';
import { fxData } from './matchup.js';
import { OPEN } from './home.js';   /* the cards opened this visit, the same set as Home's (one card, one state) */
import { gwArticles } from '../../feed/gwarticles.js';   /* the week's preview and recap, one line each (the Feed cut, 5 Dec 2026) */

const esc = UI.esc;
export const PLS = { open: new Set(), all: false };
const key = x => x.Home + '|' + x.Away;
const short = t => FIRSTOF(t);   /* a team named in a compact place is its manager (Parker, 4 Dec 2026) */

/* ---------- which gameweek ---------- */
const fxOf = g => (D.fx || []).filter(f => num(f.GW) === g);
export function gwOf(args) {
  const g = args && args.length ? parseInt(args[0], 10) : NaN;
  const max = fxOf(D.gw + 1).length ? D.gw + 1 : D.gw;
  return g >= 1 && g <= max ? g : D.gw;
}

/* ---------- the matchups ---------- */
const youFirst = list => { const me = UI.you(); return list.map((f, i) => ({ f, i })).sort((a, b) => ((me && (b.f.Home === me || b.f.Away === me)) ? 1 : 0) - ((me && (a.f.Home === me || a.f.Away === me)) ? 1 : 0) || a.i - b.i); };
/* a finished gameweek's matchup, or next week's, as the kit's row reads it: you (or the home side) on the left */
function rowOf(f, g) {
  const me = UI.you(), flip = me === f.Away, L = flip ? f.Away : f.Home, R = flip ? f.Home : f.Away, mine = me === L;
  /* a finished week carries no record: today's would read as that week's (as its form, the review of 5 Dec 2026) */
  const side = t => (UI.isAvgT(t) ? M.avgSide(t) : { team: t, name: FIRSTOF(t), full: t, mgr: FIRSTOF(t), you: me === t, rec: g < D.gw ? '' : undefined });
  /* a finished week's card opens that matchup's page (wave 14, the hands-on review's finding 9: "the four result cards
     are plain boxes"); next week's opens nothing */
  const d = { i: fxOf(g).indexOf(f), href: g < D.gw ? K.matchupHref(f) : '', go: g < D.gw, mine, kicker: derbyName(f.Home, f.Away) || '', L: side(L), R: side(R), num: { kind: 'vs' }, win: null, live: null };
  if (g < D.gw || fin(f.Finished)) {
    d.num = { l: String(num(flip ? f['Away pts'] : f['Home pts'])), r: String(num(flip ? f['Home pts'] : f['Away pts'])), kind: 'final' };
  } else {
    let a = null, b = null;
    try { a = hpTeam(L, g); b = hpTeam(R, g); } catch (e) { }
    if (a !== null && b !== null && isFinite(a) && isFinite(b)) {
      d.num = { l: M.f1(a), r: M.f1(b), kind: 'proj' };
      try { const pc = mpxWinPct(hpWin(f)); d.win = flip ? { l: pc.a, d: pc.d, r: pc.h } : { l: pc.h, d: pc.d, r: pc.a }; } catch (e) { }
    }
  }
  return d;
}
function matchups(g) {
  if (g === D.gw) return M.order().map(i => K.matchupCard(M.rowData(M.mx(i)), { rec: true, open: OPEN.has(i) })).join('');
  /* a finished week shows its results without today's form, which would read as that week's (the review of 5 Dec 2026) */
  return youFirst(fxOf(g)).map(({ f }) => K.matchupCard(rowOf(f, g), { rec: true, more: false, form: g > D.gw })).join('');
}

/* ---------- one line: the kick-off window, the live state, the top score ---------- */
/* this gameweek's scores as the cards show them (mscore: the live and provisional points before FPL writes the H2H
   rows), an earlier week's from the H2H rows (7 Dec 2026: at provisional the line read "Top score 0" over a 55) */
function topScore(g) {
  let best = null;
  fxOf(g).forEach(f => { const s = g === D.gw ? mscore(f) : { hs: num(f['Home pts']), as2: num(f['Away pts']) };
    [[f.Home, s.hs], [f.Away, s.as2]].filter(x => TEAMS[x[0]]).forEach(([t, p]) => { if (!best || p > best.p) best = { t, p }; }); });   /* a manager's score, never League average's */
  return best;
}
function stateLine(g) {
  const cf = M.gwCf(g), kos = cf.map(M.koOf).filter(Boolean);
  const window_ = kos.length ? 'Kick-offs <b>' + esc(UI.dayHm(kos[0])) + '</b> to <b>' + esc(UI.dayHm(kos[kos.length - 1])) + '</b>' : '';
  if (g > D.gw) { const dl = gwDeadline(g); return [dl ? 'Deadline <b>' + esc(UI.dayFull(dl)) + '</b>' : '', window_].filter(Boolean).join('<u>·</u>'); }
  const ph = g < D.gw ? 'ft' : M.phase();
  if (ph === 'ft' || ph === 'prov') {
    const b = topScore(g);
    return (ph === 'prov' ? UI.say('Provisional until FPL confirms', 'Provisional until confirmed') + (b ? '<u>·</u>' : '') : '') + (b ? 'Top score <b>' + b.p + '</b>, ' + esc(short(b.t)) : '');
  }
  if (ph === 'live') {
    const done = cf.filter(x => fin(x.Finished)).length, live = cf.filter(M.liveFx).length, left = cf.length - done - live;
    return [live ? '<span class="live-c"><b>' + live + '</b> live</span>' : '', done ? '<b>' + done + '</b> finished' : '', left ? '<b>' + left + '</b> to kick off' : ''].filter(Boolean).join('<u>·</u>');
  }
  return window_;
}

/* ---------- live: the table if every live score held ---------- */
function ifEnded() {
  if (M.phase() !== 'live') return '';
  const t = M.liveTable(); if (!t) return '';
  const me = UI.you();
  const rows = t.map(r => {
    const mv = r.was - r.pos;
    /* one row, one baseline: the place, the move, the name, the record, PF and points; the crest and the arrow centred */
    const move = mv > 0 ? '<span class="md-mv up t-meta">' + UI.icon('up', 11, 'currentColor', 3) + '<b>' + mv + '</b></span>' : mv < 0 ? '<span class="md-mv dn t-meta">' + UI.icon('up', 11, 'currentColor', 3) + '<b>' + (-mv) + '</b></span>' : '<span class="md-mv"></span>';
    return '<div class="md-tr k-lane' + (r.t === me ? ' me' : '') + '"' + K.tab(r.t) + ' data-open="manager:' + esc(r.t) + '" role="button" tabindex="0"><span class="t-sfig md-tp2">' + r.pos + '</span>' + move + UI.crest(r.t, 20, { full: true }) + '<b class="t-lab md-tn">' + esc(short(r.t)) + '</b><span class="t-sfig md-tw">' + r.w + '-' + r.d + '-' + r.l + '</span><span class="t-sfig md-tpf">' + r.pf + '</span><b class="t-sfig md-tlp">' + r.lp + '</b></div>';
  }).join('');
  /* wave 11 review: a bounded box like every other table, each row in its manager's crest lane (you white) */
  return K.box({ title: 'If it ended now', id: 'md-live-table', cls: 'md-ien-box', body: '<div class="md-tbl"><div class="md-th t-sec"><span>#</span><span></span><span></span><span>Team</span><span>W-D-L</span><span>PF</span><span>Pts</span></div>' + rows + '</div>' });
}

/* ---------- Premier League fixtures with each one's league players ---------- */
/* this gameweek: everyone rostered at a club, the effective XI first (the likely XI before the deadline), then the bench */
function clubPlayers(club) {
  return M.memo('clubpl|' + club, () => {
    const xiSet = new Set(); Object.keys(TEAMS).forEach(t => M.team(t).xiL.forEach(p => xiSet.add(t + '|' + p.Code)));
    const likely = new Set(); Object.keys(TEAMS).forEach(t => M.team(t).xi.forEach(p => likely.add(t + '|' + p.Code)));
    return (D.ro || []).filter(p => p.Club === club && TEAMS[p.Team]).map(p => {
      const k = p.Team + '|' + p.Code, xi = (D.dlPassed || D.provOver) ? xiSet.has(k) : likely.has(k), x = M.pl(p);
      return { p, team: p.Team, xi, pts: x.pts, proj: x.proj || 0, bubble: M.bubble(x), marks: K.eventMarks(M.events(x)), started: x.started };
    });
  });
}
/* an earlier gameweek: the players each manager started that week, from the GW Log, with the points they scored */
function loggedPlayers(club, g) {
  return (D.gl || []).filter(r => num(r.GW) === g && r.Club === club && r.Started === 'XI' && TEAMS[r.Team]).map(r => {
    const p = UI.player(r.Code) || { Code: r.Code, Player: r.Player, Club: r.Club, Pos: r.Pos };
    return { p, team: r.Team, xi: true, pts: num(r['GW pts']), proj: 0, bubble: { cls: 'bk', txt: String(num(r['GW pts'])) }, marks: '', started: true };
  });
}
/* yours first, then your opponent's, then the rest by team; the XI before the bench; the best first */
function ordered(list, g) {
  const me = UI.you(), f = me ? fxOf(g).find(x => x.Home === me || x.Away === me) : null, opp = f ? (f.Home === me ? f.Away : f.Home) : null;
  const rank = t => (t === me ? 0 : t === opp ? 1 : 2);
  return list.slice().sort((a, b) => rank(a.team) - rank(b.team) || (b.xi - a.xi) || String(a.team).localeCompare(String(b.team)) || b.pts - a.pts || b.proj - a.proj);
}
/* under a fixture, your matchup's players in it split by manager, not by club (the review of 5 Dec 2026: a Liverpool
   player sat under Chelsea): a band of its own, yours left of a rule and your opponent's right of it, whatever club
   they play for, each group led by its manager's crest */
function fixture(x, g) {
  const k = g + ':' + key(x), open = PLS.all || PLS.open.has(k);
  const list = g > D.gw ? [] : ordered((g === D.gw ? clubPlayers(x.Home).concat(clubPlayers(x.Away)) : loggedPlayers(x.Home, g).concat(loggedPlayers(x.Away, g))), g);
  const me = UI.you(), f = me ? fxOf(g).find(y => y.Home === me || y.Away === me) : null, opp = f ? (f.Home === me ? f.Away : f.Home) : null;
  const xiOf = t => (t ? list.filter(o => o.team === t && o.xi) : []);
  const names = (t, k2) => { const l = xiOf(t); return '<span class="md-plm t-meta ' + k2 + '">' + (l.length ? UI.crest(t, 16) + '<span>' + l.map(o => esc(o.p.Player) + (o.started ? ' <b>' + M.int(o.pts) + '</b>' : '')).join(', ') + '</span>' : '') + '</span>'; };
  const mine = me && !open && (xiOf(me).length || xiOf(opp).length) ? names(me, 'me') + '<i class="md-pld" aria-hidden="true"></i>' + names(opp, 'op') : '';
  const head = K.fixtureRow(fxData(x, true), list.length ? { tag: 'button', attrs: 'type="button" data-md-pl="' + esc(k) + '" aria-expanded="' + open + '"', end: UI.icon('chev', 14, 'currentColor', 2.2) } : {});
  return '<div class="md-pr' + (open ? ' open' : '') + '">' + head
    + (mine ? '<div class="md-plms">' + mine + '</div>' : '')
    + (open ? '<div class="md-plx">' + list.map(o => K.playerRow(o.p, { cls: o.xi ? '' : 'bn', lead: UI.crest(o.team, 16), sub: esc(short(o.team)) + (o.xi ? '' : ' · bench'), marks: o.marks, bubble: o.bubble })).join('') + '</div>' : '')
    + '</div>';
}
/* which players show under the fixtures, as a switch that shows its state (the review of 5 Dec 2026): your matchup's
   (the band under each fixture) or every league player (each fixture open). The selected half carries no action, so
   the one data-md-plall on the page is always the other choice */
function plSeg() {
  const html = K.seg([{ id: 'mine', label: UI.you() ? 'Matchup' : 'None', on: !PLS.all }, { id: 'all', label: 'All', on: PLS.all }], { attr: 'md-plall', label: 'Players under each fixture', cls: 'md-pls' });
  return html.replace(/ data-md-plall="[a-z]+"(?= aria-selected="true")/, '');
}
function fixtures(g) {
  const rows = M.gwCf(g);
  if (!rows.length) return '';
  const days = []; rows.forEach(x => { const d = M.koOf(x), k = M.dayKey(d); let o = days.find(y => y.k === k); if (!o) { o = { k, d, list: [] }; days.push(o); } o.list.push(x); });
  /* wave 11 review: the fixtures in one bounded box, the switch in its header, a day as a quiet line inside it */
  return K.box(Object.assign({ title: UI.say('Premier League', 'Club fixtures'), cls: 'md-pl-box', body: days.map(o => '<div class="md-day t-meta">' + esc(o.d ? M.tDayLong(o.d) : 'Date to be confirmed') + '</div><div class="md-pl">' + o.list.map(x => fixture(x, g)).join('') + '</div>').join('') }, g > D.gw ? {} : { id: 'md-pl', aside: plSeg() }));
}

/* ---------- the page body ---------- */
export function render(args) {
  const g = gwOf(args), has = fxOf(g).length > 0;
  const max = fxOf(D.gw + 1).length ? D.gw + 1 : D.gw;
  const pg = K.pager({ prev: g > 1 ? { label: 'GW' + (g - 1), href: '#/matchday/gameweek/' + (g - 1) } : null, cur: 'Gameweek ' + g, next: g < max ? { label: 'GW' + (g + 1), href: '#/matchday/gameweek/' + (g + 1) } : null });
  if (!has) return pg + UI.empty('No matchups this gameweek', 'The fixtures for Gameweek ' + g + ' aren’t in the sheet yet.') + fixtures(g);
  const line = stateLine(g);
  return pg
    + '<div class="md-rows">' + matchups(g) + '</div>'
    + (line ? '<div class="md-gwl t-meta">' + line + '</div>' : '')
    + gwArticles(g)
    + (g === D.gw ? ifEnded() : '')
    + fixtures(g);
}
