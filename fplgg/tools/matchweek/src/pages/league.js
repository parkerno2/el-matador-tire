/* League: the competition over the season (wave 6, 5 Dec 2026, the second review's lanes): five tabs, each a stack of
   bounded boxes with the crest lane on every manager row since wave 11 (7 Dec 2026; kit.js box, boxRow, tab). Since 6 Dec 2026
   (Parker: "put manager of the month as one of the tabs in league and move results below the table"): Table (the table,
   the all-play and luck table second, each gameweek's results with its recap and past Show, the prizes), MOTM (the
   Manager of the Month race, the months so far, the scores by gameweek), Transfers, Derbies (this season's records at
   the top since 8 Dec 2026), All-time; #/league/results lands on the Table. League > Stats went to the Stats tab and
   League > Players to My team > Players; their old addresses land there (main.js MOVED), #/league/money on the Table.
   Moves is Transfers since 8 Dec 2026 (Parker: "I think moves is great but I would probably have it be transfers
   instead"): #/league/transfers, and #/league/moves (and #/league/moves/draft) still land there (alias). */
import * as UI from '../ui.js';
import { oddsReady, odds, money, POT, HAS_POT, HAS_MOTM, heavyPending, settleHeavy } from './league/data.js';   /* any league (wave 12): the pot and the MOTM tab only where the league has them */
import { overview, motmPage } from './league/overview.js';
import { results, scoresGrid, mountResults } from './league/results.js';
import { derbiesPage } from './league/derbies.js';
import { alltimePage, mountAlltime } from './league/alltime.js';
import { movesPage, mountMoves } from './league/moves.js';   /* the transfers log and the draft board (4 Dec 2026) */

/* "MOTM race" (Parker, 7 Dec 2026: MOTM alone read as Man of the Match): the Manager of the Month race */
const SUBS = [{ id: 'overview', label: 'Table' }, { id: 'motm', label: 'MOTM race' }, { id: 'transfers', label: 'Transfers' }, { id: 'derbies', label: 'Derbies' }, { id: 'alltime', label: 'All-time' }];
/* any league (wave 12): the MOTM tab only where the league has Manager of the Month periods; without it the scores by
   gameweek (its grid) sit on the Table tab under the results, and #/league/motm lands on the Table */
if (!HAS_MOTM) SUBS.splice(SUBS.findIndex(s => s.id === 'motm'), 1);
const NEEDS_ODDS = { overview: 1 };

function season() {
  const d = gwDeadline(1) || dt((D.mw[0] || {})['Deadline (UTC)']) || new Date();
  const y = d.getUTCFullYear();
  return y + '/' + String((y + 1) % 100).padStart(2, '0');
}
/* sub-pages use the compact title row, like My team's: the league identity is the Overview's alone. No shield before
   the title (wave 11: it pushed the title under the pill) and no background of its own: the tab's hue washes the top
   of the page (03-palettes.css, --hue) */
function compactHead() {
  return UI.pageHead('League');
}
/* the Table's head: the compact title row and one line for the league (the hero moved out of the League tab, the
   second review's item 13: it pushed the table's first row to y=411); the Menu header is its place */
function head() {
  const md = UI.week().mode, done = D.gwsDone, cur = md === 'live' || md === 'prov' || md === 'final';
  const line = '<p class="lg-line t-meta">' + season() + ' · <span class="n">' + Object.keys(TEAMS).length + '</span> managers' + (HAS_POT ? ' · <span class="n">' + money(POT) + '</span> pool' : '') + ' · <span class="n">GW' + (cur ? D.gw : done) + '</span> of <span class="n">38</span></p>';
  return UI.pageHead('League', { body: line });
}

let PENDING = 0;
export default {
  title: 'League',
  subs: SUBS,
  alias: { money: 'overview', results: 'overview', moves: 'transfers' },
  render(sub, args) {
    let body;
    switch (sub) {
      case 'motm': body = motmPage(scoresGrid()); break;
      case 'derbies': body = derbiesPage(); break;
      case 'alltime': body = alltimePage(); break;
      case 'transfers': body = movesPage(args); break;
      default: body = overview(results());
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
    if (sub === 'overview' || sub === 'motm') mountResults(root);
    if (sub === 'alltime') mountAlltime(root);
    if (sub === 'transfers') mountMoves(root);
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
