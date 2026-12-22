/* matchcard.js: one matchup as the kit's matchup card (K.matchupHeader with card: true), the scoreboard Home draws
   (the consistency pass, 5 Dec 2026: the same scoreboard had been drawn six ways). My team's Overview and the manager
   sheet call it, so the three cards are one component fed by Matchday's own model (pages/matchday/model.js): the same
   numbers, you on the left whenever you are in it, and nothing under the card (no caption line, no "home", no table
   place). This gameweek's card opens the Matchup page; a later one (the manager sheet once his week is over) opens that
   gameweek on the Gameweek screen.
   matchRow (wave 6, 5 Dec 2026, the second review's inventory: the scoreboard was drawn in five places) is the 48 px row
   My team and the manager sheet show instead of a second scoreboard: "GW14 v Ravi 16-17", from that team's side, the
   figures white, the losing one of a result regular weight, a projection quiet and labelled; it opens the Matchup (a later week,
   the Gameweek screen). */
import * as UI from './ui.js';
import * as K from './kit.js';
import * as M from './pages/matchday/model.js';

const esc = UI.esc;

/* the card for fixture f (an H2H Fixtures row) */
export function matchCard(f, opt = {}) {
  if (!f) return '';
  const g = num(f.GW);
  if (g === D.gw) {
    const i = M.gwFx().indexOf(f);
    if (i >= 0) {
      const m = M.mx(i), d = M.rowData(m);
      d.kicker = m.derby || '';   /* as Home's card (Matchday pass 2: the series moved to the Matchup page's header) */
      return K.matchupHeader(d, { card: true, id: opt.id });
    }
  }
  return K.matchupHeader(laterData(f, g), { card: true, id: opt.id });
}
/* a later gameweek's matchup: the projection and the win chance as the Gameweek screen reads next week's */
function laterData(f, g) {
  const me = UI.you(), flip = me === f.Away, L = flip ? f.Away : f.Home, R = flip ? f.Home : f.Away;
  const side = t => ({ team: t, name: FIRSTOF(t), full: t, mgr: FIRSTOF(t), you: me === t });
  const d = { href: '#/matchday/gameweek/' + g, mine: me === L, kicker: ['GW' + g, derbyName(f.Home, f.Away)].filter(Boolean).join(' · '), L: side(L), R: side(R), num: { kind: 'vs' }, win: null, live: null };
  let a = null, b = null;
  try { a = hpTeam(L, g); b = hpTeam(R, g); } catch (e) { }
  if (a !== null && b !== null && isFinite(a) && isFinite(b)) {
    d.num = { l: M.f1(a), r: M.f1(b), kind: 'proj' };
    try { const pc = mpxWinPct(hpWin(f)); d.win = flip ? { l: pc.a, d: pc.d, r: pc.h } : { l: pc.h, d: pc.d, r: pc.a }; } catch (e) { }
  }
  return d;
}

/* the 48 px row for fixture f from team's side */
export function matchRow(f, team) {
  if (!f || !team) return '';
  const g = num(f.GW), opp = f.Home === team ? f.Away : f.Home, home = f.Home === team;
  let href = '#/matchday/gameweek/' + g, a = null, b = null, kind = 'vs', res = '';
  if (g === D.gw) {
    const i = M.gwFx().indexOf(f), m = i >= 0 ? M.mx(i) : null;
    if (m) {
      href = '#/matchday/matchup/' + i;
      const mineL = m.L === team, d = M.rowData(m);
      if (d.num.kind === 'proj') { a = mineL ? d.num.l : d.num.r; b = mineL ? d.num.r : d.num.l; kind = 'proj'; }
      else if (d.num.kind !== 'vs') { a = mineL ? m.sl : m.sr; b = mineL ? m.sr : m.sl; kind = m.final ? 'final' : 'live'; }
    }
  } else {
    try { const x = hpTeam(team, g), y = hpTeam(opp, g); if (isFinite(x) && isFinite(y)) { a = M.f1(x); b = M.f1(y); kind = 'proj'; } } catch (e) { }
  }
  if (kind === 'final') res = K.resultDot(+a > +b ? 'W' : +a < +b ? 'L' : 'D');
  /* both scores white, whoever leads (Parker, 6 Dec 2026: "keep both scores light"); in a result the losing score is
     regular weight and the winner's bold (Parker's change 6, 7 Dec 2026) */
  const lost = (x, y) => kind === 'final' && +x < +y ? ' lost' : '';
  const wr = v => UI.minus(String(v));   /* a score below zero carries the minus sign and the one red (ui.js, 19 Dec 2026) */
  const fig = kind === 'vs' ? '' : kind === 'proj'
    ? '<span class="mrw-f pj"><span class="t-meta">proj</span><b class="t-sfig">' + esc(a) + '-' + esc(b) + '</b></span>'
    : '<span class="mrw-f"><b class="t-fig' + lost(a, b) + UI.negCls(wr(a)) + '">' + esc(wr(a)) + '</b><b class="t-fig mrw-dash">-</b><b class="t-fig' + lost(b, a) + UI.negCls(wr(b)) + '">' + esc(wr(b)) + '</b></span>';
  const label = 'Gameweek ' + g + ', ' + (home ? 'v ' : 'at ') + FIRSTOF(opp) + (kind === 'vs' ? '' : (kind === 'proj' ? ', projected ' : ', ') + UI.minus(String(a)) + ' to ' + UI.minus(String(b))) + ', open the matchup';
  return '<a class="mrw" href="' + esc(href) + '" aria-label="' + esc(label) + '"><span class="t-sfig mrw-g">GW' + g + '</span><span class="t-meta mrw-v">' + (home ? 'v' : 'at') + '</span>'
    + UI.crest(opp, 24) + '<b class="t-lab mrw-n">' + esc(FIRSTOF(opp)) + '</b>' + fig + res + UI.icon('chev', 14, 'currentColor', 2.2) + '</a>';
}
