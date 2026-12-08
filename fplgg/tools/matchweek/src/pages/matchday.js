/* Matchday: what is happening in my matchup and this gameweek, now (the redesign of 4 Dec 2026). Three screens: Home
   (the tab's root), the Matchup page and the Gameweek screen, both pushed from Home with a back arrow. The old
   addresses still land: #/matchday/overview is Home, #/matchday/all, /pl and /week are the Gameweek screen, and
   #/matchday/matchup/N is unchanged. A finished matchup of an earlier gameweek is #/matchday/matchup/<gw>/<i>
   (./matchday/past.js, wave 14); <gw> this gameweek is the Matchup page. Numbers come from the engine through
   ./matchday/model.js; the components are the kit's (../kit.js). */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as Home from './matchday/home.js';
import * as Matchup from './matchday/matchup.js';
import * as Gameweek from './matchday/gameweek.js';
import * as Past from './matchday/past.js';   /* a finished matchup of an earlier gameweek (wave 14) */
import { warm as warmFeed } from '../feed/index.js';

const SUBS = [{ id: 'home', label: 'Home' }, { id: 'matchup', label: 'Matchup' }, { id: 'gameweek', label: 'Gameweek' }];
const ROOT = '#/matchday/home';

let TIMER = 0, PIN = null;
/* the Matchup header's pinned bar: on once the header has gone under it, off otherwise. Read on every scroll (a scroll
   event runs before the frame is painted, so neither a jump to the top nor a screenshot catches the bar in the wrong
   state, the review of 5 Dec 2026), on a resize and when the page is drawn. The bar's box ends where the header does
   (15-kit.css .k-pin), so it is on exactly when that box has stuck at the top, which is when the view switch under it
   sticks at 56 px: the bar is never drawn over the switch (the hands-on review of 8 Dec 2026). The switch is marked
   stuck with it. Capture on the document hears the window and the body (the page behind a sheet scrolls the body). */
function unpin() { if (PIN) { document.removeEventListener('scroll', PIN, true); removeEventListener('resize', PIN); PIN = null; } }
const barH = ctl => (ctl && parseFloat(getComputedStyle(ctl).top)) || 56;   /* the bar's height: 56 px and the notch */
function pinWatch(head, pin, ctl) {
  unpin();
  if (!head || !pin) return;
  let first = true;
  const f = () => {
    if (!head.isConnected) { unpin(); return; }
    const on = pin.getBoundingClientRect().top <= 0.5;
    if (pin.classList.contains('on') !== on || first) {
      /* drawn again while scrolled (a refresh, a switch of view): the bar is there at once, no slide */
      pin.classList.toggle('now', first && on); pin.classList.toggle('on', on);
      if (ctl) ctl.classList.toggle('stuck', on);
    }
    first = false;
  };
  PIN = f;
  document.addEventListener('scroll', f, { passive: true, capture: true });
  addEventListener('resize', f, { passive: true });
  f(); requestAnimationFrame(f);
}
/* switching the view while scrolled down starts the new view right under the stuck switch */
function toViewTop() {
  const head = document.querySelector('.md #md-mh'), ctl = document.querySelector('.md .md-ctl');
  if (!head || !ctl) return;
  const y = Math.round(head.getBoundingClientRect().bottom + scrollY - barH(ctl));
  if (scrollY > y) scrollTo(0, y);
}
/* a team name in the Matchup header takes two lines at most: a longer one steps down a pixel at a time (never cut) */
function fitNames(md) {
  md.querySelectorAll('.k-mh-t .k-mh-n').forEach(b => {
    b.style.fontSize = '';
    for (let px = parseFloat(getComputedStyle(b).fontSize); px > 13; px--) {
      const lh = parseFloat(getComputedStyle(b).lineHeight) || px * 1.12;
      if (b.getBoundingClientRect().height <= 2 * lh + 1 && b.scrollWidth <= b.clientWidth + 1) break;
      b.style.fontSize = (px - 1) + 'px';
    }
  });
}
/* the state pill's countdown moves while the page is open */
function tick() {
  const els = document.querySelectorAll('.md [data-k-pill]');
  if (!els.length) { clearInterval(TIMER); TIMER = 0; return; }
  els.forEach(el => { el.outerHTML = K.statePill({ full: el.getAttribute('data-k-pill') === 'full' }); });
  UI.fitBar();
}
/* Back goes back (wave 14): the Matchup page's arrow (this gameweek's and a past one's) returns to where you came from
   when the app has an entry behind it, and goes up (Home, or the past matchup's gameweek) only on a cold open. Each entry
   the app shows is marked (history.state.mwb) with whether it has one of the app's entries behind it: one a tap pushed
   has, a cold open's has not, one the arrows put in place of another keeps that one's mark; a traversal (Back, Forward,
   a reload) reads the mark it left. Read before main.js draws the page (this module's listener is added first). */
let BEHIND = false, HOP = null, NOTED = false;
function noteEntry(cold) {
  if (typeof history === 'undefined') return;
  const s = history.state;
  NOTED = true;
  if (s && typeof s.mwb === 'boolean') { BEHIND = s.mwb; HOP = null; return; }
  BEHIND = cold ? false : HOP !== null ? HOP : true; HOP = null;
  try { history.replaceState(Object.assign({}, s, { mwb: BEHIND }), ''); } catch (e) { }
}
if (typeof addEventListener === 'function') addEventListener('hashchange', () => noteEntry(false));
/* another matchup without a new history entry (the arrows and a sideways swipe of the header) */
function hop(href) { if (href) { HOP = BEHIND; location.replace(href); } }

export default {
  title: 'Matchday',
  subs: SUBS,
  alias: { overview: 'home', all: 'gameweek', pl: 'gameweek', week: 'gameweek' },
  render(sub, args) {
    let body = '', bar = '';
    try {
      if (sub === 'matchup') {
        /* #/matchday/matchup/<gw>/<i>: an earlier gameweek's is the past matchup page, this one's the Matchup page */
        const past = Past.wanted(args);
        if (past) { bar = K.appBar({ title: 'Matchup', back: '#/matchday/gameweek/' + past.g, search: false }); body = Past.render(past.g, past.i); }
        else { bar = K.appBar({ title: 'Matchup', back: ROOT, search: false }); body = Matchup.render(args && args.length > 1 && +args[0] === D.gw ? args.slice(1) : args); }
      }
      else if (sub === 'gameweek') { bar = K.appBar({ title: 'Gameweek', back: ROOT, search: false }); body = Gameweek.render(args); }
      else { bar = K.appBar({ title: 'GW' + D.gw, pill: { full: true } }); body = Home.render(); }
    } catch (e) {
      console.error(e);
      bar = bar || K.appBar({ title: 'Matchday' });
      body = '<div class="err">Something went wrong drawing this part of Matchday. ' + UI.esc(e.message) + '</div>';
    }
    return '<div class="md md-' + sub + '">' + bar + body + '<div class="md-end"></div></div>';
  },
  mount(root, sub) {
    try { warmFeed(); } catch (e) { }
    root.onclick = null;
    const md = root.querySelector('.md'); if (!md) return;
    if (!NOTED) noteEntry(true);   /* the first page the app draws: a cold open, unless a reload finds its mark */
    /* the Matchup page's back arrow: history back when the app has an entry behind it, else up to its href */
    const up = sub === 'matchup' && md.querySelector('.k-back');
    if (up) up.addEventListener('click', e => { if (BEHIND) { e.preventDefault(); history.back(); } });
    /* the Matchday tab, tapped while Matchday is showing, goes to its root */
    const tab = root.querySelector('.nav a[href="#/matchday"]');
    if (tab) tab.addEventListener('click', e => { e.preventDefault(); if (location.hash !== ROOT) location.hash = ROOT; else scrollTo(0, 0); });
    /* clicks that only change local view state */
    md.addEventListener('click', e => {
      const nav = e.target.closest('[data-k-nav]');
      if (nav) { e.preventDefault(); hop(nav.getAttribute('href')); return; }
      const v = e.target.closest('[data-md-view]');
      if (v) { Matchup.ST.view = v.getAttribute('data-md-view'); window.MW.render({ keepScroll: true }); toViewTop(); return; }
      const s = e.target.closest('[data-md-side]');
      if (s) { Matchup.ST.side = s.getAttribute('data-md-side'); window.MW.render({ keepScroll: true }); toViewTop(); return; }
      const f = e.target.closest('[data-md-fold]');
      if (f) { const k = f.getAttribute('data-md-fold'); Matchup.ST.open.has(k) ? Matchup.ST.open.delete(k) : Matchup.ST.open.add(k); window.MW.render({ keepScroll: true }); return; }
      /* a matchup card's More and Less (design D, Parker's change 1): opens in place, remembered for the visit */
      const x = e.target.closest('[data-md-more]');
      if (x) { const k = +x.getAttribute('data-md-more'), card = x.closest('.k-mc'), open = !Home.OPEN.has(k); open ? Home.OPEN.add(k) : Home.OPEN.delete(k); if (card) { card.classList.toggle('open', open); if (open) UI.fitMore(card); } x.setAttribute('aria-expanded', String(open)); return; }
      const a = e.target.closest('[data-md-plall]');
      if (a) { Gameweek.PLS.all = a.getAttribute('data-md-plall') === 'all'; Gameweek.PLS.open.clear(); window.MW.render({ keepScroll: true }); return; }
      const p = e.target.closest('[data-md-pl]');
      if (p) { const k = p.getAttribute('data-md-pl'); if (Gameweek.PLS.all) { Gameweek.PLS.all = false; Gameweek.PLS.open.clear(); } Gameweek.PLS.open.has(k) ? Gameweek.PLS.open.delete(k) : Gameweek.PLS.open.add(k); window.MW.render({ keepScroll: true }); return; }
    });
    /* keyboard: role=button / role=link rows act on Enter and Space */
    md.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target.closest('[role="button"],[role="link"]');
      if (!el || el.tagName === 'BUTTON' || el.tagName === 'A' || el.hasAttribute('data-open') || el.hasAttribute('data-go')) return;
      e.preventDefault(); el.click();
    });
    /* the matchup header: a sideways swipe goes to the next or the previous matchup, and its 56 px stand-in appears
       once it has scrolled away */
    unpin();
    fitNames(md); UI.fitMore(md);
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (md.isConnected) { fitNames(md); UI.fitMore(md); } });
    const head = md.querySelector('#md-mh'), pin = md.querySelector('.k-pin');
    if (head && sub === 'matchup') {
      let x0 = null, y0 = 0;
      head.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      head.addEventListener('touchend', e => {
        if (x0 === null) return;
        const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        const a = head.querySelector('[data-k-nav="' + (dx < 0 ? 'next' : 'prev') + '"]');
        if (a) hop(a.getAttribute('href'));
      }, { passive: true });
      pinWatch(head, pin, md.querySelector('.md-ctl'));
    }
    if (!TIMER && md.querySelector('[data-k-pill]')) TIMER = setInterval(tick, 30e3);
  },
};
