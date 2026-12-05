/* matchcard.js: one matchup as the kit's matchup card (K.matchupHeader with card: true), the scoreboard Home draws
   (the consistency pass, 5 Dec 2026: the same scoreboard had been drawn six ways). My team's Overview and the manager
   sheet call it, so the three cards are one component fed by Matchday's own model (pages/matchday/model.js): the same
   numbers, you on the left whenever you are in it, and nothing under the card (no caption line, no "home", no table
   place). This gameweek's card opens the Matchup page; a later one (the manager sheet once his week is over) opens that
   gameweek on the Gameweek screen. */
import * as UI from './ui.js';
import * as K from './kit.js';
import * as M from './pages/matchday/model.js';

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
