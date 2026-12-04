/* Matchday: what is happening in my matchup and this gameweek, now (the redesign of 4 Dec 2026). Three screens: Home
   (the tab's root), the Matchup page and the Gameweek screen, both pushed from Home with a back arrow. The old
   addresses still land: #/matchday/overview is Home, #/matchday/all, /pl and /week are the Gameweek screen, and
   #/matchday/matchup/N is unchanged. Numbers come from the engine through ./matchday/model.js; the components are the
   kit's (../kit.js). */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as Home from './matchday/home.js';
import * as Matchup from './matchday/matchup.js';
import * as Gameweek from './matchday/gameweek.js';
import { warm as warmFeed } from '../feed/index.js';

const SUBS = [{ id: 'home', label: 'Home' }, { id: 'matchup', label: 'Matchup' }, { id: 'gameweek', label: 'Gameweek' }];
const ROOT = '#/matchday/home';

let TIMER = 0, OBS = null;
/* the state pill's countdown moves while the page is open */
function tick() {
  const els = document.querySelectorAll('.md [data-k-pill]');
  if (!els.length) { clearInterval(TIMER); TIMER = 0; return; }
  els.forEach(el => { el.outerHTML = K.statePill({ gw: el.getAttribute('data-k-pill') !== '0' }); });
}
/* another matchup without a new history entry (the arrows and a sideways swipe of the header) */
function hop(href) { if (href) location.replace(href); }

export default {
  title: 'Matchday',
  subs: SUBS,
  alias: { overview: 'home', all: 'gameweek', pl: 'gameweek', week: 'gameweek' },
  render(sub, args) {
    let body = '', bar = '';
    try {
      if (sub === 'matchup') { bar = K.appBar({ title: 'Matchup', back: ROOT, search: false }); body = Matchup.render(args); }
      else if (sub === 'gameweek') { bar = K.appBar({ title: 'Gameweek', back: ROOT, search: false }); body = Gameweek.render(args); }
      else { bar = K.appBar({ title: 'GW' + D.gw, pill: { gw: false } }); body = Home.render(); }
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
    /* the Matchday tab, tapped while Matchday is showing, goes to its root */
    const tab = root.querySelector('.nav a[href="#/matchday"]');
    if (tab) tab.addEventListener('click', e => { e.preventDefault(); if (location.hash !== ROOT) location.hash = ROOT; else scrollTo(0, 0); });
    /* clicks that only change local view state */
    md.addEventListener('click', e => {
      const nav = e.target.closest('[data-k-nav]');
      if (nav) { e.preventDefault(); hop(nav.getAttribute('href')); return; }
      const v = e.target.closest('[data-md-view]');
      if (v) { Matchup.ST.view = v.getAttribute('data-md-view'); window.MW.render({ keepScroll: true }); return; }
      const s = e.target.closest('[data-md-side]');
      if (s) { Matchup.ST.side = s.getAttribute('data-md-side'); window.MW.render({ keepScroll: true }); return; }
      const f = e.target.closest('[data-md-fold]');
      if (f) { const k = f.getAttribute('data-md-fold'); Matchup.ST.open.has(k) ? Matchup.ST.open.delete(k) : Matchup.ST.open.add(k); window.MW.render({ keepScroll: true }); return; }
      const a = e.target.closest('[data-md-plall]');
      if (a) { Gameweek.PLS.all = !Gameweek.PLS.all; if (!Gameweek.PLS.all) Gameweek.PLS.open.clear(); window.MW.render({ keepScroll: true }); return; }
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
    if (OBS) { OBS.disconnect(); OBS = null; }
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
      if (pin && 'IntersectionObserver' in window) {
        OBS = new IntersectionObserver(ents => ents.forEach(en => pin.classList.toggle('on', !en.isIntersecting && en.boundingClientRect.top < 0)), { rootMargin: '-56px 0px 0px 0px', threshold: 0 });
        OBS.observe(head);
      }
    }
    if (!TIMER && md.querySelector('[data-k-pill]')) TIMER = setInterval(tick, 30e3);
  },
};
