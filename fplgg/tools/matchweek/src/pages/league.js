/* League: the table, the money, the results, the derbies, the stats and the all-time table. */
import * as UI from '../ui.js';
import { oddsReady, odds, money, POT, heavyPending, settleHeavy } from './league/data.js';
import { overview } from './league/overview.js';
import { results, mountResults } from './league/results.js';
import { moneyPage } from './league/money.js';
import { derbiesPage } from './league/derbies.js';
import { statsPage, mountStats } from './league/stats.js';
import { alltimePage, mountAlltime } from './league/alltime.js';
import { playersPage, mountPlayers } from './league/players.js';   /* every player, like FPL's list (4 Dec 2026) */
import { movesPage, mountMoves } from './league/moves.js';   /* the moves log and the draft board (4 Dec 2026) */

const SUBS = [{ id: 'overview', label: 'Table' }, { id: 'results', label: 'Results' }, { id: 'players', label: 'Players' }, { id: 'moves', label: 'Moves' }, { id: 'money', label: 'Money' }, { id: 'derbies', label: 'Derbies' }, { id: 'stats', label: 'Stats' }, { id: 'alltime', label: 'All-time' }];
const NEEDS_ODDS = { overview: 1, money: 1 };

function season() {
  const d = gwDeadline(1) || dt((D.mw[0] || {})['Deadline (UTC)']) || new Date();
  const y = d.getUTCFullYear();
  return y + '/' + String((y + 1) % 100).padStart(2, '0');
}
/* sub-pages use the compact title row, like My team's: the league identity is the Overview's alone */
function compactHead() {
  return UI.pageHead('League', { bg: 'linear-gradient(180deg,var(--p900) 0%,#1A0B24 70%,var(--base) 100%)', lead: UI.leagueCrest(28) });
}
function head() {
  const md = UI.week().mode, done = D.gwsDone, live = md === 'live', prov = md === 'prov', cur = live || prov;
  const label = 'GW' + (cur ? D.gw : done) + ' of 38';
  const bar = '<div class="lg-prog"><div class="bar" role="img" aria-label="' + done + ' of 38 gameweeks played' + (cur ? ', gameweek ' + D.gw + (live ? ' live' : ' at full time') : '') + '"><i style="width:' + (done / 38 * 100).toFixed(2) + '%"></i>'
    + (cur ? '<i class="cur" style="left:' + (done / 38 * 100).toFixed(2) + '%;width:' + (100 / 38).toFixed(2) + '%"></i>' : '') + '</div>'
    + '<span class="n">' + label + '</span></div>';
  const body = '<div class="lg-id">' + UI.leagueCrest(54) + '<div class="tx"><h1 class="wide">El Matador Tire</h1>'
    + '<span class="meta">' + season() + ' · ' + Object.keys(TEAMS).length + ' managers · ' + money(POT) + ' pool</span></div></div>' + bar;
  const wm = '<i class="lg-wm" aria-hidden="true">' + UI.leagueCrest(220) + '</i>';
  return UI.pageHead('League', { body, under: wm, bg: 'linear-gradient(180deg,var(--p900) 0%,#1A0B24 60%,var(--base) 100%)' });
}

let PENDING = 0;
export default {
  title: 'League',
  subs: SUBS,
  render(sub, args) {
    let body;
    switch (sub) {
      case 'results': body = results(); break;
      case 'money': body = moneyPage(); break;
      case 'derbies': body = derbiesPage(); break;
      case 'stats': body = statsPage(); break;
      case 'alltime': body = alltimePage(); break;
      case 'players': body = playersPage(); break;
      case 'moves': body = movesPage(args); break;
      default: body = overview();
    }
    return (sub === 'overview' ? head() : compactHead()) + UI.pills(SUBS.map(s => ({ label: s.label, href: '#/league/' + s.id, on: s.id === sub })))
      + '<main class="lgx lgx-' + sub + '">' + body + '</main>';
  },
  mount(root, sub) {
    UI.showOn(root);
    /* rows that open a manager sheet are role=button: Enter and Space open them too */
    if (!root.__lgKeys) {
      root.__lgKeys = 1;
      root.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const el = e.target.closest && e.target.closest('.lgx [role="button"][data-open], .lgx [role="button"][data-go]');
        if (!el || e.target.closest('a,button,input,summary')) return;
        e.preventDefault(); el.click();
      });
    }
    if (sub === 'results') mountResults(root);
    if (sub === 'stats') mountStats(root);
    if (sub === 'alltime') mountAlltime(root);
    if (sub === 'players') mountPlayers(root);
    if (sub === 'moves') mountMoves(root);
    /* title odds take ~0.5 s and the month's projections ~50 ms: draw the page first, then fill them in */
    if ((NEEDS_ODDS[sub] && !oddsReady()) || heavyPending()) {
      const tok = ++PENDING;
      setTimeout(() => {
        if (tok !== PENDING) return;
        const b = document.body.dataset;
        if (b.page !== 'league') return;
        settleHeavy();
        if (NEEDS_ODDS[b.sub] && !oddsReady()) { UI.warmOdds(); return; }
        if (window.MW) window.MW.render({ keepScroll: true });
      }, 60);
    }
  },
};
