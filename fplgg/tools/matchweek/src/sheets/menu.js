/* Menu: data-open="menu": your club, switch team, how it works (data-open="menu:how"), data freshness.
   The first-impression pass (7 Dec 2026): Switch team shows each manager's first name with his team's short name (the
   short name alone, "Gang", "Rice", named nobody a friend knew); How it works explains the matchup's link mark once.
   The hands-on review (8 Dec 2026): each tile is the team's name over the manager's first name (the short name was one
   word of the team's: "Jacob / Jacob", "Nate / McGinn"); "Open the classic app" is gone (classic.html showed other
   figures for the same matchup, from the first screen a newcomer sees; the file stays for rollback); and the viewport
   readout under Data (wave 11) is the commissioner's alone, never in the product.
   Wave 11 (7 Dec 2026): every section a bounded box (sheets/kit.js box) and every text one of the five type roles
   (02-components.css): your club in your crest's lane with the manager's name, the managers by first name over their
   team's short name, the commissioner's App opens per manager (src/usage.js).
   The product (wave 13, Matchweek for any league): no sign-in and no writes for the beta, so your club has no sign-in
   line or buttons, a Switch team row opens "Which team is yours?" (src/pick.js) in place of the grid, the privacy words
   say what this phone keeps, and the legal pages are the site's own (/privacy.html, /terms.html). */
import * as UI from '../ui.js';
import * as K from './kit.js';
import { DEMO, HOUSE } from '../data/tabs.js';   /* the demo league (Q2): the legal pages one folder up; HOUSE: the base rating from projected points */
import { PAY, POT, HAS_POT, HAS_MOTM, NTEAMS, words, ord, money } from '../pages/league/data.js';   /* the pot from league.json (ROADMAP C1); any league (wave 12): only what the league has */
import { usageHTML, usageWanted } from '../usage.js';   /* the commissioner's app opens per gameweek (4 Dec 2026) */
import { vpReadout } from './lock.js';   /* the viewport's figures, one line under Data (wave 11, the audit's item 1) */
import { isCommishTeam } from '../feed/articles.js';   /* the signed-in team is the commissioner's (the readout is his alone) */
import { tab } from '../kit.js';   /* the crest lane (wave 11) */
import * as Pal from '../palette.js';   /* the theme: Auto, Light, Dark (Daylight, 8 Dec 2026) */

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
  if (UI.PRODUCT) return productClub(me);
  if (!me) return K.box('', '<div class="mn-cl"><span class="mn-q">' + UI.leagueCrest(40) + '</span><div><b class="t-lab">Pick your team</b></div></div>', { cls: 'mn-club none', label: 'Your team' });
  const s = K.standOf(me);
  return K.box('', '<div class="k-lane mn-clw"' + tab(me) + '><div class="mn-cl"><span class="mn-cc">' + UI.crest(me, 48) + '</span>'
    + '<div><b class="t-name">' + esc(me) + '</b><span class="t-meta">' + esc(K.nameOf(me)) + (s.has ? '<u>·</u><span class="n">' + K.ord(s.pos) + '</span><u>·</u><span class="n">' + K.rec(s) + '</span>' : '') + '</span>'
    + '<span class="mn-st' + (signed ? ' on' : '') + '">' + (signed ? 'Signed in on this phone' : 'Following, not signed in') + '</span></div></div>'
    + '<div class="mn-acts">' + (signed
      ? '<button type="button" class="btn" data-open="identity">' + UI.icon('edit', 16, 'currentColor') + 'Edit club identity</button><button type="button" class="btn ghost" data-signout>Sign out</button>'
      : '<button type="button" class="btn" data-open="identity">' + UI.icon('lock', 16, 'currentColor') + 'Sign in to edit your club</button>') + '</div></div>', { cls: 'mn-club', hero: true, label: 'Your club' });
}
/* the product's club (wave 13): your crest in its lane, the team name, the manager with the place and record; nobody
   signs in. Just looking: the league's crest and those words */
function productClub(me) {
  if (!me) return K.box('', '<div class="mn-cl"><span class="mn-q">' + UI.leagueCrest(40) + '</span><div><b class="t-lab">Just looking</b></div></div>', { cls: 'mn-club none', label: 'Your team' });
  const s = K.standOf(me);
  return K.box('', '<div class="k-lane mn-clw"' + tab(me) + '><div class="mn-cl"><span class="mn-cc">' + UI.crest(me, 48) + '</span>'
    + '<div><b class="t-name">' + esc(me) + '</b><span class="t-meta">' + esc(K.nameOf(me)) + (s.has ? '<u>·</u><span class="n">' + K.ord(s.pos) + '</span><u>·</u><span class="n">' + K.rec(s) + '</span>' : '') + '</span></div></div></div>', { cls: 'mn-club', hero: true, label: 'Your club' });
}
/* the eight managers: each one's crest, his team's name (a label, on two lines where it needs them) over his first name
   (meta) */
function switcher() {
  if (UI.PRODUCT) return K.box('', rowLink('data-pickteam', 'team', 'Switch team'));   /* the product (wave 13): the full-screen question again */
  const me = UI.you(), signed = UI.signedIn();
  const grid = '<div class="mn-teams' + (signed ? ' dim' : '') + '">' + Object.keys(TEAMS).map(t => '<button type="button" data-team="' + esc(t) + '"' + (t === me ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + (signed ? ' disabled' : '') + ' aria-label="' + esc(t + ', ' + UI.first(t)) + '">'
    + UI.crest(t, 34) + '<b class="t-lab mn-tm">' + esc(t) + '</b><span class="t-meta mn-tt">' + esc(UI.first(t)) + '</span></button>').join('') + '</div>';
  return K.box(me ? 'Switch team' : 'Your team', '<div class="mn-sw">' + grid
    + (signed ? '<p class="t-meta mn-swn">You’re signed in as ' + esc(me) + '. Sign out to follow another team.</p>' : '') + '</div>');
}
/* Appearance (Daylight, 8 Dec 2026; Parker: "a dark mode and a light mode option for people"): Auto follows the phone,
   Light is Daylight, Dark is Midnight. The pick is kept on this phone (src/palette.js applyTheme) and shows at once */
const THEME_L = { auto: 'Auto', light: 'Light', dark: 'Dark' };
function appearance() {
  const pick = Pal.themePick();
  return '<div class="mn-row mn-ap"><span class="mn-ic">' + UI.icon('theme', 18, 'var(--tx)') + '</span><span class="mn-rt"><b class="t-lab" id="mn-ap-l">Appearance</b></span>'
    + '<div class="k-seg mn-ap-s" role="radiogroup" aria-labelledby="mn-ap-l">' + Pal.THEMES.map(v => '<button type="button" role="radio" data-mn-theme="' + v + '" aria-checked="' + (v === pick) + '"'
    + (v === pick ? ' class="on"' : '') + (v === 'auto' ? ' aria-label="Auto, follows the phone"' : '') + '>' + THEME_L[v] + '</button>').join('') + '</div></div>';
}
function rowLink(attr, icon, title, sub) {
  return '<button type="button" class="mn-row" ' + attr + '><span class="mn-ic">' + UI.icon(icon, 18, 'var(--tx)') + '</span><span class="mn-rt"><b class="t-lab">' + title + '</b>' + (sub ? '<span class="t-meta">' + sub + '</span>' : '') + '</span>' + UI.icon('chev', 16, 'var(--tx2)') + '</button>';
}
const LEAGUE_NAME = () => (typeof LEAGUE !== 'undefined' && LEAGUE && LEAGUE.name) || 'Your league';
/* the legal pages: beside the app, one folder up from the demo, the site's own for the product (wave 13: /l/<id>/ has none) */
const LEGAL = UI.PRODUCT ? '/' : '';
const FOOT = () => DEMO ? 'The Matchweek demo league. No ads, no analytics.' : UI.PRODUCT ? 'Matchweek for ' + esc(LEAGUE_NAME()) + '. No ads, no accounts.' : 'Matchweek for ' + esc(LEAGUE_NAME()) + '. No ads. App opens are counted per gameweek and team; only the commissioner sees them.';
/* the viewport readout under Data (wave 11: the window, the visual viewport, the screen, where the bottom bar ends, so a
   nav bar sitting up after a sheet closes can be read off the phone; src/sheets/lock.js vpReadout): a tool for the
   commissioner, signed in on his phone (the review, 8 Dec 2026: it was in everyone's Menu and on the first screen a
   newcomer sees). Never in the product or the demo, which have no commissioner */
const vpShown = () => !UI.PRODUCT && !DEMO && isCommishTeam();
function mainView() {
  const nT = Object.keys(TEAMS).length, nGw = 38;   /* FPL's season */
  return '<div class="mn-wrap"><div class="mn-top">' + UI.leagueCrest(28) + '<div><b class="t-lab">' + esc(LEAGUE_NAME()) + '</b><span class="t-meta">' + UI.say('FPL Draft', 'Draft league') + '<u>·</u>' + nT + ' managers<u>·</u>' + nGw + ' gameweeks</span></div></div>'
    + clubCard() + switcher()
    /* Search lives in every page's top row (the consistency pass, 5 Dec 2026: it was here twice) */
    + K.box('The app', rowLink('data-open="menu:how"', 'info', 'How it works') + appearance())
    + K.box('Data', '<div class="mn-data"><div class="mn-fr"><div><b class="t-lab" data-ago>Updated ' + ago() + '</b></div>'
    + '<button type="button" class="btn ghost mn-rf" data-refresh>' + UI.icon('refresh', 16, 'var(--tx)') + 'Refresh now</button></div>'
    + (vpShown() ? '<p class="t-meta mn-vp" data-vp></p>' : '') + '</div>')
    + '<div data-usage>' + usageHTML() + '</div>'
    + '<p class="t-meta mn-foot">' + FOOT() + '</p>'
    + '<nav class="mn-legal" aria-label="Legal"><a class="t-meta" href="' + LEGAL + (DEMO ? '../' : '') + 'privacy.html" target="_blank" rel="noopener">Privacy</a><i aria-hidden="true"></i><a class="t-meta" href="' + LEGAL + (DEMO ? '../' : '') + 'terms.html" target="_blank" rel="noopener">Terms</a></nav></div>';
}

/* ---------- how it works ---------- */
const TIER_CAP = {
  silver: ['Silver', 'Rated under 78 on current form.'], gold: ['Gold', 'Rated 78 to 84.'], elite: ['Elite', 'Rated 85 and up.'],
  spec: ['Draft special', 'Round 1 and 2 picks wear the league colours all season, with an R1 or R2 tag.'],
  totw: ['Team of the Week', 'A 10-point haul turns the card black and gold until his next match finishes.'],
  potm: ['Player of the Month', UI.say('The Premier League award. Lasts until the next one.', 'The official monthly award. Lasts until the next one.')],   /* the clean mode (wave 12) names no league */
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
  /* the clean mode (wave 12): the engine's clean rating in words, with its own figures (CLEAN_W, ICT_FULL, CLEAN_CURVE) */
  if (typeof CLEAN !== 'undefined' && CLEAN && typeof CLEAN_W !== 'undefined') {
    const pc = v => Math.round(v * 100), o = CLEAN_W.OUT, g = CLEAN_W.GKP, full = typeof ICT_FULL !== 'undefined' ? ICT_FULL : 900;
    return 'Every card is rated from this season’s numbers alone, within his position: his ICT index, points per 90 and minutes, weighed ' + pc(o[0]) + ', ' + pc(o[1]) + ' and ' + pc(o[2]) + ' (a keeper: points per 90 and minutes, ' + pc(g[1]) + ' and ' + pc(g[2]) + '). Under ' + full + ' minutes the official Draft ranking fills in the rest. The best at each position is ' + CLEAN_CURVE[0][1] + '; Elite starts at 85 and Gold at 78.';
  }
  const w = typeof ICT_W !== 'undefined' ? ICT_W : 0.5;
  const min = typeof ICT_MIN !== 'undefined' ? ICT_MIN : 270, full = typeof ICT_FULL !== 'undefined' ? ICT_FULL : 900, gk = typeof ICT_GKP !== 'undefined' ? ICT_GKP : false;
  return (HOUSE ? 'Every player carries a base rating from his projected points, ranked within his position.' : 'Every player carries a base rating, curated by the commissioner from his career profile and the projection model.')
    + ' The card weighs it ' + (w === 0.5 ? 'half and half' : Math.round(w * 100) + ' to ' + Math.round((1 - w) * 100)) + ' with his ICT index, placed on the same scale by his rank within his position: ICT counts from ' + min + ' minutes and takes its full share from ' + full + ' minutes' + (gk ? '.' : ', and a keeper keeps his base.');
}
/* the league's own rules in a sentence (league.json rules, wave 12; none: FPL's format alone) */
const RULES = () => (typeof LEAGUE !== 'undefined' && LEAGUE && typeof LEAGUE.rules === 'string' ? LEAGUE.rules.trim() : '');
/* the product's privacy words (wave 13): no accounts, the team pick stays on the phone, the league's public data */
const PRIVACY_PRODUCT = '<p>No ads, no accounts, no sign-in. The team you pick stays on this phone. Matchweek keeps the league’s public data from the official Draft game and the league’s settings; nothing is tied to you.</p>';
function para(title, html) { return '<div class="mn-p"><h3>' + title + '</h3>' + html + '</div>'; }
/* the matchup's link mark, as the Head to head rows draw it (kit.js h2hRow) */
const LINK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="the link mark"><path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2"/><path d="M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2"/></svg>';
function moneyRows() {
  const r = (l, v) => '<div class="mn-mr"><span>' + l + '</span><b class="n gold-c">' + v + '</b></div>';
  const months = (typeof PERIODS !== 'undefined' ? PERIODS : []).map(p => String(p[0]).replace(' & ', '-') + ' (GW' + p[1] + (p[2] !== p[1] ? '-' + p[2] : '') + ')').join(', ');
  const n = (typeof PERIODS !== 'undefined' ? PERIODS : []).length, teams = Object.keys(TEAMS).length;
  return '<div class="mn-money">' + PAY.places.map((v, i) => r(ord(i + 1) + ' place', money(v))).join('') + (PAY.half ? r('Leader after GW' + PAY.halfGw, money(PAY.half)) : '') + (PAY.motm ? r('Manager of the Month, ' + n + ' × ' + money(PAY.motm), money(PAY.motm * n)) : '') + '<div class="mn-mr tot"><span>The pot, ' + teams + ' × ' + money(PAY.buyin) + ' buy-in</span><b class="n gold-c">' + money(POT) + '</b></div></div>'
    + (PAY.motm ? '<p>Manager of the Month goes to the most points scored in each period: ' + esc(months) + '.</p>' : '');
}
function howView() {
  return '<div class="mn-wrap how"><div class="mn-ht"><span class="k">Menu</span><h2>How it works</h2></div>'
    + K.box('The cards', gallery(), { aside: 'real cards from this league' })
    + K.box('The numbers', '<div class="mn-ps">'
    + para('Ratings and form', '<p>' + ratingWords() + ' On top of it the card breathes with form: his last four finished games move it between −3 and +5. A green ▲ means he’s outplaying his rating, a red ▼ means he’s coasting. Form can lift a Silver into Gold art, or drop a Gold. Each player’s ICT tab shows how his card is made.</p>')
    + para('PROJ, live, PTS and xP', '<p><b>PROJ</b> is the forecast before his match: start chance, expected minutes, his xG and xA per 90 and the opponent. ' + UI.say('FPL’s own figure', 'The official game’s own figure') + ' sits beside it. While his match is on the card shows <b>live</b> points; afterwards the banked <b>PTS</b>. <b>xP</b> is what a finished performance deserved: goals as xG, assists as xA, clean sheets as the odds of one. Bonus is left out of xP.</p><p>A matchup reads the same way: predicted before the deadline, a projected final while games are on, the xP scoreline once the gameweek closes.</p>')
    + para('The matchup', '<p>Head to head pairs the two elevens position by position, the best projection against the best. A figure with a decimal is a projection for a player still to play; a whole number is his points. The link mark ' + LINK + ' between two players means they play in the same ' + UI.say('Premier League match', 'match') + ' on opposite sides, so a goal for one can cost the other.</p>')
    + para('Auto-subs', '<p>' + UI.say('As in FPL', 'As in the official game') + ': a starter who plays no minutes once his club’s games are over is replaced by the first bench player, in bench order, who did play and keeps the formation legal (one keeper, at least three defenders, two midfielders and one forward). Before that, a starter flagged 25% or less is marked as a likely sub.</p>')
    + para('Win chance and title odds', '<p>Win chance compares the two projected scores and how much each could swing. Title odds play out the rest of the season 5,000 times from the same projections; they move at full time, not mid-game.</p>')
    + para('Luck', '<p>Table points minus all-play points: the league points above or below what your scores would have earned against all ' + words(NTEAMS - 1) + ' managers every gameweek (win 3, draw 1). Above zero, the fixtures have helped you; below zero, they owe you. The same figure on the League table, in Stats and on My team.</p>')
    + '</div>')
    + (HAS_POT ? K.box('The money', '<div class="mn-ps">' + para('Prizes', moneyRows()) + '</div>', { aside: money(POT) }) : '')
    + K.box('League rules', '<div class="mn-ps">'
    + para('Format', '<p>Head to head over 38 gameweeks: 3 points for a win, 1 for a draw. Points for breaks ties.' + (NTEAMS % 2 ? ' With ' + words(NTEAMS) + ' teams, one manager plays the league average each gameweek, which scores the mean of every manager’s score that week.' : '') + (RULES() ? ' ' + esc(RULES()) : '') + ' Claims go in on ' + UI.say('FPL Draft', 'the official Draft game') + ' and run before each deadline, lowest in the table first; after the run, free agents are instant pickups until the deadline.</p>')
    + para('The data', '<p>' + UI.say('Scores and lineups come from the FPL Draft API on a rolling refresh.', 'Scores and lineups update on a rolling refresh.') + ' The app re-reads them whenever you open it, every 5 minutes, and every 90 seconds during games.</p>')
    + para('Privacy', UI.PRODUCT ? PRIVACY_PRODUCT : '<p>No ads, no tracking. The app counts how many times it is opened each gameweek and for which team (the team this phone follows), and the commissioner can see the opens per team. Nothing else is attached. This phone remembers the team you follow and, if you signed in, your sign-in. A claimed team’s colours, crest, photo and display name are saved to the league’s Google Sheet, which anyone with the link can view. PINs are kept only as hashes on the league’s server.</p>')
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
      const th = e.target.closest('[data-mn-theme]');
      if (th) {
        Pal.applyTheme(th.dataset.mnTheme, true); window.MW.render({ keepScroll: true });
        root.outerHTML = mainView(); this.mount(el, arg); return;   /* the managers' lanes in the menu are written per theme */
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
