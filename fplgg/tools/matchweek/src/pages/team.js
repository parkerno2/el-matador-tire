/* My team: your squad and the decisions you make with it (wave 6, 5 Dec 2026, the second review's lanes). Overview
   (the context strip, this gameweek as one row that opens the Matchup, your XI's faces, To do from Jive), Lineup,
   Squad, Players (every player, All / Free agents / Owned, from League > Players, with the claim window and your
   moves that Transfers had), Fixtures (your clubs' next five and your next four matchups; the season so far went to
   Stats, so Season became Fixtures). #/team/transfers lands on Players, #/team/season on Fixtures. */
import * as UI from '../ui.js';
import { frame, plateDefs } from './team/bits.js';
import { compactHead, strip } from './team/head.js';
import { todoBlock, gwBlock, switchLine } from './team/overview.js';
import { lineupPage, VIEW } from './team/lineup.js';
import { squadPage, SORT } from './team/squad.js';
import { claimCard, yourMoves, FA } from './team/transfers.js';
import { playersPage, mountPlayers } from './team/players.js';   /* every player, like FPL's list (4 Dec 2026; League > Players until wave 6) */
import { fixturesPage, FIX } from './team/fixtures.js';
import { pickerPage } from './team/picker.js';

const SUBS = [{ id: 'overview', label: 'Overview' }, { id: 'lineup', label: 'Lineup' }, { id: 'squad', label: 'Squad' }, { id: 'players', label: 'Players' }, { id: 'fixtures', label: 'Fixtures' }];
const PAGES = {
  overview: t => strip(t) + gwBlock(t) + todoBlock(t) + switchLine(t),
  lineup: lineupPage, squad: squadPage, players: t => claimCard() + playersPage() + yourMoves(t), fixtures: fixturesPage,
};
const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
const rerender = () => window.MW && window.MW.render({ keepScroll: true });


function bind(root) {
  if (root.__tmBound) return; root.__tmBound = true;
  const on = () => document.body.dataset.page === 'team';
  root.addEventListener('click', e => {
    if (!on()) return;
    const t = e.target;
    let b;
    if ((b = t.closest('[data-pick]'))) { UI.setYou(b.getAttribute('data-pick')); window.MW.render(); return; }
    if ((b = t.closest('[data-unpick]'))) { try { localStorage.removeItem('emt-myteam'); } catch (er) { } window.MW.render(); return; }
    if ((b = t.closest('[data-lview]'))) { VIEW.lineup = b.getAttribute('data-lview'); save('emt-tm-lview', VIEW.lineup); rerender(); return; }
    if ((b = t.closest('[data-ssort]'))) { SORT.squad = b.getAttribute('data-ssort'); save('emt-tm-ssort', SORT.squad); rerender(); return; }
    if ((b = t.closest('[data-txall]'))) { FA.txAll = true; rerender(); return; }
    if ((b = t.closest('[data-fsort]'))) { FIX.sort = b.getAttribute('data-fsort'); save('emt-tm-fsort', FIX.sort); rerender(); return; }
  });
  root.addEventListener('keydown', e => {
    if (!on() || (e.key !== 'Enter' && e.key !== ' ')) return;
    const r = e.target.closest('[data-open][tabindex]');
    if (r && r === e.target) { e.preventDefault(); r.click(); }
  });
}

export default {
  title: 'My team',
  subs: SUBS,
  alias: { transfers: 'players', season: 'fixtures' },
  render(sub, args) {
    const team = UI.you();
    if (!team) return pickerPage();
    const page = PAGES[sub] ? sub : 'overview';
    const head = compactHead(team);
    const pills = UI.pills(SUBS.map(s => ({ label: s.label, href: '#/team/' + s.id, on: s.id === page })));
    return '<div class="tm tm-' + page + '" style="' + frame(team).vars + '">' + head + pills
      + '<div class="tm-body">' + PAGES[page](team, args || []) + '</div>' + plateDefs() + '</div>';
  },
  mount(root, sub) {
    UI.showOn(root);
    bind(root);
    if (sub === 'players') mountPlayers(root);
  },
};
