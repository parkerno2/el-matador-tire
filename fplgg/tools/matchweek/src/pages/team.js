/* My team: your squad and the decisions you make with it, and your own season.
   Wave 8 (6 Dec 2026; Parker: "Players should not be in My team. I just tried to find my own results so far this season
   and I couldn't find it"): Overview (the context strip, this gameweek as one row that opens the Matchup, your XI's
   faces, To do: the claim window, the Transfer scout's top target and Jive's jobs in one box), Lineup (wave 11: the To do
   strip of your XI's doubts first, before the deadline), Squad (before the deadline the Transfer scout first: the free
   agents trending up; then squad health and your fifteen), Season (your record, results, highs and lows, each manager, your points v the league, who
   scored for you, your transfers) and Fixtures (your clubs' next five and your next four matchups). The Players tab and
   its table went (League > Players before wave 6); #/team/players and #/league/players land on Season, and
   #/team/transfers on Squad's Transfer scout (src/main.js, MOVED). */
import * as UI from '../ui.js';
import { frame, plateDefs } from './team/bits.js';
import { compactHead, strip } from './team/head.js';
import { todoBlock, gwBlock, switchLine } from './team/overview.js';
import { lineupPage, VIEW } from './team/lineup.js';
import { squadPage, SORT } from './team/squad.js';
import { worthBlock, toggle as scoutToggle, OPEN as scoutOpen } from './team/worth.js';
import { seasonPage, SEASON } from './team/season.js';
import { fixturesPage, FIX } from './team/fixtures.js';
import { pickerPage } from './team/picker.js';

const SUBS = [{ id: 'overview', label: 'Overview' }, { id: 'lineup', label: 'Lineup' }, { id: 'squad', label: 'Squad' }, { id: 'season', label: 'Season' }, { id: 'fixtures', label: 'Fixtures' }];
/* Squad (wave 11): before the deadline the Transfer scout leads, the hero, labelled free agents (the audit: it sat 2,200
   pt down); once the deadline has passed your fifteen lead and the scout follows them */
const PAGES = {
  overview: t => strip(t) + gwBlock(t) + todoBlock(t) + switchLine(t),
  lineup: lineupPage, squad: t => (D.dlPassed ? squadPage(t) + worthBlock(t) : worthBlock(t, { hero: true }) + squadPage(t)), season: seasonPage, fixtures: fixturesPage,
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
    if ((b = t.closest('[data-sc-more]'))) { scoutToggle(b); return; }
    /* To do's top target: his case opens on the scout the link lands on (#/team/squad/claims) */
    if ((b = t.closest('[data-scout]'))) { scoutOpen.add(b.getAttribute('data-scout')); return; }
    if ((b = t.closest('[data-tm-more]'))) { const k = b.getAttribute('data-tm-more'); SEASON[k] = !SEASON[k]; rerender(); return; }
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
  /* a tab that went keeps its address: Players (wave 8) is Season now */
  alias: { players: 'season' },
  render(sub, args) {
    const team = UI.you();
    if (!team) return pickerPage();
    const page = PAGES[sub] ? sub : 'overview';
    const head = compactHead(team);
    const pills = UI.pills(SUBS.map(s => ({ label: s.label, href: '#/team/' + s.id, on: s.id === page })));
    return '<div class="tm tm-' + page + '" style="' + frame(team).vars + '">' + head + pills
      + '<div class="tm-body">' + PAGES[page](team, args || []) + '</div>' + plateDefs() + '</div>';
  },
  mount(root, sub, args) {
    UI.showOn(root);
    bind(root);
    /* #/team/squad/claims (where #/team/transfers lands): the Transfer scout in view once the page has settled its scroll */
    if (sub === 'squad' && args && args[0] === 'claims') setTimeout(() => { const el = root.querySelector('#tm-claims'); if (el) el.scrollIntoView({ block: 'start' }); }, 0);
  },
};
