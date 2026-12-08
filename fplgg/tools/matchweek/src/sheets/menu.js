/* Menu: data-open="menu": your club, switch team, how it works (data-open="menu:how"), data freshness, the classic app.
   The first-impression pass (7 Dec 2026): Switch team shows each manager's first name with his team's short name (the
   short name alone, "Gang", "Rice", named nobody a friend knew); How it works explains the matchup's link mark once.
   Wave 11 (7 Dec 2026): every section a bounded box (sheets/kit.js box) and every text one of the five type roles
   (02-components.css): your club in your crest's lane with the manager's name, the managers by first name over their
   team's short name, the commissioner's App opens per manager (src/usage.js). */
import * as UI from '../ui.js';
import * as K from './kit.js';
import { DEMO, HOUSE } from '../data/tabs.js';   /* the demo league (Q2): no classic app, the legal pages one folder up; HOUSE: the base rating from projected points */
import { PAY, POT, money } from '../pages/league/data.js';   /* the pot from league.json (ROADMAP C1) */
import { usageHTML, usageWanted } from '../usage.js';   /* the commissioner's app opens per gameweek (4 Dec 2026) */
import { vpReadout } from './lock.js';   /* the viewport's figures, one line under Data (wave 11, the audit's item 1) */
import { tab } from '../kit.js';   /* the crest lane (wave 11) */

const esc = UI.esc;

function ago() {
  if (!LOADED_AT) return 'not loaded yet';
  const s = Math.max(0, Math.round((Date.now() - LOADED_AT) / 1000));
  if (s < 50) return 'just now';
  const m = Math.round(s / 60);
  return m < 60 ? m + ' min ago' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min ago';
}
/* your club: your crest in its lane, the team name, the manager with the place and record, whether this phone is signed in */
function clubCard() {
  const me = UI.you(), signed = UI.signedIn();
  if (!me) return K.box('', '<div class="mn-cl"><span class="mn-q">' + UI.leagueCrest(40) + '</span><div><b class="t-lab">Pick your team</b></div></div>', { cls: 'mn-club none', label: 'Your team' });
  const s = K.standOf(me);
  return K.box('', '<div class="k-lane mn-clw"' + tab(me) + '><div class="mn-cl"><span class="mn-cc">' + UI.crest(me, 48) + '</span>'
    + '<div><b class="t-name">' + esc(me) + '</b><span class="t-meta">' + esc(K.nameOf(me)) + (s.has ? '<u>·</u><span class="n">' + K.ord(s.pos) + '</span><u>·</u><span class="n">' + K.rec(s) + '</span>' : '') + '</span>'
    + '<span class="mn-st' + (signed ? ' on' : '') + '">' + (signed ? 'Signed in on this phone' : 'Following, not signed in') + '</span></div></div>'
    + '<div class="mn-acts">' + (signed
      ? '<button type="button" class="btn" data-open="identity">' + UI.icon('edit', 16, 'currentColor') + 'Edit club identity</button><button type="button" class="btn ghost" data-signout>Sign out</button>'
      : '<button type="button" class="btn" data-open="identity">' + UI.icon('lock', 16, 'currentColor') + 'Sign in to edit your club</button>') + '</div></div>', { cls: 'mn-club', hero: true, label: 'Your club' });
}
/* the eight managers: each one's crest, his first name (a label) over his team's short name (meta) */
function switcher() {
  const me = UI.you(), signed = UI.signedIn();
  const grid = '<div class="mn-teams' + (signed ? ' dim' : '') + '">' + Object.keys(TEAMS).map(t => '<button type="button" data-team="' + esc(t) + '"' + (t === me ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + (signed ? ' disabled' : '') + ' aria-label="' + esc(UI.first(t) + ', ' + t) + '">'
    + UI.crest(t, 34) + '<b class="t-lab mn-tm">' + esc(UI.first(t)) + '</b><span class="t-meta mn-tt">' + esc(UI.short(t)) + '</span></button>').join('') + '</div>';
  return K.box(me ? 'Switch team' : 'Your team', '<div class="mn-sw">' + grid
    + (signed ? '<p class="t-meta mn-swn">You’re signed in as ' + esc(me) + '. Sign out to follow another team.</p>' : '') + '</div>');
}
function rowLink(attr, icon, title, sub) {
  return '<button type="button" class="mn-row" ' + attr + '><span class="mn-ic">' + UI.icon(icon, 18, 'var(--tx)') + '</span><span class="mn-rt"><b class="t-lab">' + title + '</b>' + (sub ? '<span class="t-meta">' + sub + '</span>' : '') + '</span>' + UI.icon('chev', 16, 'var(--tx2)') + '</button>';
}
const LEAGUE_NAME = () => (typeof LEAGUE !== 'undefined' && LEAGUE && LEAGUE.name) || 'El Matador Tire';
function mainView() {
  const nT = Object.keys(TEAMS).length, nGw = 38;   /* FPL's season */
  return '<div class="mn-wrap"><div class="mn-top">' + UI.leagueCrest(28) + '<div><b class="t-lab">' + esc(LEAGUE_NAME()) + '</b><span class="t-meta">FPL Draft<u>·</u>' + nT + ' managers<u>·</u>' + nGw + ' gameweeks</span></div></div>'
    + clubCard() + switcher()
    /* Search lives in every page's top row (the consistency pass, 5 Dec 2026: it was here twice) */
    + K.box('The app', rowLink('data-open="menu:how"', 'info', 'How it works'))
    + K.box('Data', '<div class="mn-data"><div class="mn-fr"><div><b class="t-lab" data-ago>Updated ' + ago() + '</b></div>'
    + '<button type="button" class="btn ghost mn-rf" data-refresh>' + UI.icon('refresh', 16, 'var(--tx)') + 'Refresh now</button></div>'
    /* the screen's own figures (wave 11): the window, the visual viewport, the screen, where the bottom bar ends, so a
       nav bar sitting up after a sheet closes can be read off the phone (src/sheets/lock.js vpReadout) */
    + '<p class="t-meta mn-vp" data-vp></p></div>')
    + '<div data-usage>' + usageHTML() + '</div>'
    + (DEMO ? '' : '<div class="k-box mn-classic"><a class="mn-row" href="classic.html" target="_blank" rel="noopener"><span class="mn-ic">' + UI.icon('share', 18, 'var(--tx)') + '</span><span class="mn-rt"><b class="t-lab">Open the classic app</b></span>' + UI.icon('chev', 16, 'var(--tx2)') + '</a></div>')
    + '<p class="t-meta mn-foot">' + (DEMO ? 'The Matchweek demo league. No ads, no analytics.' : 'Matchweek for ' + esc(LEAGUE_NAME()) + '. No ads. App opens are counted per gameweek and team; only the commissioner sees them.') + '</p>'
    + '<nav class="mn-legal" aria-label="Legal"><a class="t-meta" href="' + (DEMO ? '../' : '') + 'privacy.html" target="_blank" rel="noopener">Privacy</a><i aria-hidden="true"></i><a class="t-meta" href="' + (DEMO ? '../' : '') + 'terms.html" target="_blank" rel="noopener">Terms</a></nav></div>';
}

/* ---------- how it works ---------- */
const TIER_CAP = {
  silver: ['Silver', 'Rated under 78 on current form.'], gold: ['Gold', 'Rated 78 to 84.'], elite: ['Elite', 'Rated 85 and up.'],
  spec: ['Draft special', 'Round 1 and 2 picks wear the league colours all season, with an R1 or R2 tag.'],
  totw: ['Team of the Week', 'A 10-point haul turns the card black and gold until his next match finishes.'],
  potm: ['Player of the Month', 'The Premier League award. Lasts until the next one.'],
};
function gallery() {
  const best = {};
  (D.ro || []).forEach(p => { const t = tierOf(p), o = dynOvr(p); if (!best[t] || o > best[t].o) best[t] = { p, o }; });
  const order = ['silver', 'gold', 'elite', 'spec', 'totw', 'potm'];
  return '<div class="mn-gal">' + order.map(t => '<figure>' + (best[t] ? UI.plate(best[t].p, 104) : '<span class="mn-ph" aria-hidden="true"></span>')
    + '<figcaption><b>' + TIER_CAP[t][0] + '</b>' + TIER_CAP[t][1] + (best[t] ? '' : ' None this week.') + '</figcaption></figure>').join('') + '</div>';
}
/* the card rating in words (6 Dec 2026, the ICT blend): the base, then ICT on the same scale, with the engine's own figures */
function ratingWords() {
  const w = typeof ICT_W !== 'undefined' ? ICT_W : 0.5;
  const min = typeof ICT_MIN !== 'undefined' ? ICT_MIN : 270, full = typeof ICT_FULL !== 'undefined' ? ICT_FULL : 900, gk = typeof ICT_GKP !== 'undefined' ? ICT_GKP : false;
  return (HOUSE ? 'Every player carries a base rating from his projected points, ranked within his position.' : 'Every player carries a base rating, curated by the commissioner from his career profile and the projection model.')
    + ' The card weighs it ' + (w === 0.5 ? 'half and half' : Math.round(w * 100) + ' to ' + Math.round((1 - w) * 100)) + ' with his ICT index, placed on the same scale by his rank within his position: ICT counts from ' + min + ' minutes and takes its full share from ' + full + ' minutes' + (gk ? '.' : ', and a keeper keeps his base.');
}
function para(title, html) { return '<div class="mn-p"><h3>' + title + '</h3>' + html + '</div>'; }
/* the matchup's link mark, as the Head to head rows draw it (kit.js h2hRow) */
const LINK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="the link mark"><path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2"/><path d="M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2"/></svg>';
function moneyRows() {
  const r = (l, v) => '<div class="mn-mr"><span>' + l + '</span><b class="n gold-c">' + v + '</b></div>';
  const months = (typeof PERIODS !== 'undefined' ? PERIODS : []).map(p => String(p[0]).replace(' & ', '-') + ' (GW' + p[1] + (p[2] !== p[1] ? '-' + p[2] : '') + ')').join(', ');
  const n = (typeof PERIODS !== 'undefined' ? PERIODS : []).length, teams = Object.keys(TEAMS).length;
  return '<div class="mn-money">' + r('1st place', money(PAY.first)) + r('2nd place', money(PAY.second)) + r('3rd place', money(PAY.third)) + r('Leader after GW19', money(PAY.half)) + r('Manager of the Month, ' + n + ' × ' + money(PAY.motm), money(PAY.motm * n)) + '<div class="mn-mr tot"><span>The pot, ' + teams + ' × ' + money(PAY.buyin) + ' buy-in</span><b class="n gold-c">' + money(POT) + '</b></div></div>'
    + '<p>Manager of the Month goes to the most points scored in each period: ' + esc(months) + '.</p>';
}
function howView() {
  return '<div class="mn-wrap how"><div class="mn-ht"><span class="k">Menu</span><h2>How it works</h2></div>'
    + K.box('The cards', gallery(), { aside: 'real cards from this league' })
    + K.box('The numbers', '<div class="mn-ps">'
    + para('Ratings and form', '<p>' + ratingWords() + ' On top of it the card breathes with form: his last four finished games move it between −3 and +5. A green ▲ means he’s outplaying his rating, a red ▼ means he’s coasting. Form can lift a Silver into Gold art, or drop a Gold. Each player’s ICT tab shows how his card is made.</p>')
    + para('PROJ, live, PTS and xP', '<p><b>PROJ</b> is the forecast before his match: start chance, expected minutes, his xG and xA per 90 and the opponent. FPL’s own figure sits beside it. While his match is on the card shows <b>live</b> points; afterwards the banked <b>PTS</b>. <b>xP</b> is what a finished performance deserved: goals as xG, assists as xA, clean sheets as the odds of one. Bonus is left out of xP.</p><p>A matchup reads the same way: predicted before the deadline, a projected final while games are on, the xP scoreline once the gameweek closes.</p>')
    + para('The matchup', '<p>Head to head pairs the two elevens position by position, the best projection against the best. A figure with a decimal is a projection for a player still to play; a whole number is his points. The link mark ' + LINK + ' between two players means they play in the same Premier League match on opposite sides, so a goal for one can cost the other.</p>')
    + para('Auto-subs', '<p>As in FPL: a starter who plays no minutes once his club’s games are over is replaced by the first bench player, in bench order, who did play and keeps the formation legal (one keeper, at least three defenders, two midfielders and one forward). Before that, a starter flagged 25% or less is marked as a likely sub.</p>')
    + para('Win chance and title odds', '<p>Win chance compares the two projected scores and how much each could swing. Title odds play out the rest of the season 5,000 times from the same projections; they move at full time, not mid-game.</p>')
    + para('Luck', '<p>Table points minus all-play points: the league points above or below what your scores would have earned against all seven managers every gameweek (win 3, draw 1). Above zero, the fixtures have helped you; below zero, they owe you. The same figure on the League table, in Stats and on My team.</p>')
    + '</div>')
    + K.box('The money', '<div class="mn-ps">' + para('Prizes', moneyRows()) + '</div>', { aside: money(POT) })
    + K.box('League rules', '<div class="mn-ps">'
    + para('Format', '<p>Head to head over 38 gameweeks: 3 points for a win, 1 for a draw. Points for breaks ties. Waivers are open all season, with no transfer or injury restrictions. Claims go in on FPL Draft and run before each deadline, lowest in the table first; after the run, free agents are instant pickups until the deadline.</p>')
    + para('The data', '<p>Scores and lineups come from the FPL Draft API on a rolling refresh. The app re-reads them whenever you open it, every 5 minutes, and every 90 seconds during games.</p>')
    + para('Privacy', '<p>No ads, no tracking. The app counts how many times it is opened each gameweek and for which team (the team this phone follows), and the commissioner can see the opens per team. Nothing else is attached. This phone remembers the team you follow and, if you signed in, your sign-in. A claimed team’s colours, crest, photo and display name are saved to the league’s Google Sheet, which anyone with the link can view. PINs are kept only as hashes on the league’s server.</p>')
    + '</div>') + '</div>';
}

export default {
  cls: 'sk-menu',
  render(arg) { return arg === 'how' ? howView() : mainView(); },
  mount(el, arg) {
    const root = el.querySelector('.mn-wrap'); if (!root || arg === 'how') return;
    const vp = el.querySelector('[data-vp]'); if (vp) try { vp.textContent = vpReadout(); } catch (e) { }
    usageWanted(() => { const u = el.querySelector('[data-usage]'); if (u) u.innerHTML = usageHTML(); });
    root.addEventListener('click', e => {
      const t = e.target.closest('[data-team]');
      if (t && !t.disabled) {
        const team = t.dataset.team; UI.setYou(team); window.MW.render({ keepScroll: true });
        root.outerHTML = mainView(); this.mount(el, arg); UI.toast('Following ' + team); return;
      }
      if (e.target.closest('[data-signout]')) {
        const me = UI.you(); AUTH.logout(); window.MW.render({ keepScroll: true });
        root.outerHTML = mainView(); this.mount(el, arg); UI.toast('Signed out. This phone still follows ' + me + '.'); return;
      }
      const r = e.target.closest('[data-refresh]');
      if (r) {
        r.disabled = true; r.lastChild.textContent = 'Refreshing…';
        Promise.resolve(window.MW.reload(true)).then(ok => { UI.toast(ok ? 'Up to date' : 'Couldn’t reach the league data. Showing the last update.'); const a = el.querySelector('[data-ago]'); if (a) a.textContent = 'Updated ' + ago(); })
          .catch(() => UI.toast('Couldn’t reach the league data. Showing the last update.'))
          .finally(() => { const b = el.querySelector('[data-refresh]'); if (b) { b.disabled = false; b.lastChild.textContent = 'Refresh now'; } });
      }
    });
  },
};
