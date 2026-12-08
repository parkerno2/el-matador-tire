/* lock.js — the page behind a bottom sheet. While a sheet is open the page must not move, and it must come back at the
   position it had.
   Wave 11 (7 Dec 2026; Parker: "when you click on a stat page and then back, the nav bar moves up"; the audit's item 1):
   the lock of 10 Oct 2026 made the body a fixed box (position:fixed, top and bottom 0) and the unlock put the styles
   back and scrolled the window. On an iPhone home-screen app WebKit can keep the short viewport of that fixed body after
   the unlock (innerHeight, visualViewport and 100dvh all read 57 pt short; WebKit bugs 297779 and 301857), so the
   bottom bar, fixed to the bottom of that viewport, sat 57 pt up. The lock is now a class and nothing else:
   html.sheet-open{overflow:hidden} stops the page scrolling, the scrim takes no touch gestures (.scrim{touch-action:none})
   and the sheet contains its own scroll (overscroll-behavior). No body style is written and nothing is scrolled on the
   unlock, so the viewport is never resized. main.js heals a viewport that comes back short anyway (healViewport).
   pageY() and setPageY() are what main.js reads and writes instead of scrollY and scrollTo. */
let LOCK = null;
export const CLS = 'sheet-open';
export const locked = () => !!LOCK;
/* the page's position: the window's, which the lock never moves */
export function pageY() { return LOCK ? LOCK.y : (window.scrollY || 0); }
export function setPageY(y) {
  y = Math.max(0, Math.round(y || 0));
  if (LOCK) LOCK.y = y;
  /* a redraw that left the page where it was scrolls nothing: on an iPhone a scrollTo, even to the same place, stops a
     flick in mid-air and wakes Safari's toolbar (4 Dec 2026). Locked, the page is overflow hidden but a script may still
     place it, so a redraw behind a sheet keeps its position */
  if (Math.round(window.scrollY || 0) !== y) scrollTo(0, y);
}
export function lockPage() {
  if (LOCK) return LOCK.y;
  const y = Math.round(window.scrollY || 0);
  LOCK = { y };
  document.documentElement.classList.add(CLS);
  return y;
}
export function unlockPage() {
  if (!LOCK) return;
  LOCK = null;
  document.documentElement.classList.remove(CLS);
}

/* ---------- the viewport heal (wave 11, the audit's item 1) ----------
   The tallest innerHeight seen at this width is the viewport the home-screen app should have. After a sheet closes, on
   pageshow and when the app comes back to the front, a viewport more than 4 px short of it on a home-screen app is
   healed: #app is taken out of the layout and put back (display none, a read of offsetHeight, display restored), which
   makes WebKit lay the viewport out again, and the page goes back to its position. Safari's own toolbar changes the
   height in a browser tab, so only the installed app is healed; the readout (Menu > Data) shows the figures anywhere. */
export const VP = { w: 0, max: 0, heals: 0, why: '' };
export function vpNote() {
  if (typeof window === 'undefined') return VP;
  const w = Math.round(window.innerWidth || 0), h = Math.round(window.innerHeight || 0);
  if (w !== VP.w) { VP.w = w; VP.max = 0; }   /* a new width (a rotation) starts a new tallest */
  if (h > VP.max) VP.max = h;
  return VP;
}
export const standalone = () => { try { return !!(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)); } catch (e) { return false; } };
export function healViewport(app, why, opt = {}) {
  if (LOCK || !app) return false;
  vpNote();
  const short = VP.max - Math.round(window.innerHeight || 0);
  if (!(short > 4) || !(opt.any || standalone())) return false;
  const y = Math.round(window.scrollY || 0);
  app.style.display = 'none';
  void app.offsetHeight;   /* the layout without the page, read so the browser does it now */
  app.style.display = '';
  if (Math.round(window.scrollY || 0) !== y) scrollTo(0, y);
  VP.heals++; VP.why = why || '';
  return true;
}
/* one line for Menu > Data, so Parker can read it on the phone: the window's height, the visual viewport's height and
   offset, the screen's height, where the bottom bar ends, the tallest height seen and the heals so far */
export function vpReadout(doc) {
  vpNote();
  const v = window.visualViewport, nav = (doc || document).querySelector('.nav'), r = x => Math.round(x * 10) / 10;
  const nb = nav ? r(nav.getBoundingClientRect().bottom) : null;
  return 'Window ' + r(window.innerHeight) + ' · visual ' + (v ? r(v.height) + ' at ' + r(v.offsetTop) : 'none') + ' · screen ' + r((window.screen || {}).height || 0)
    + ' · bar ends ' + (nb === null ? 'none' : nb) + ' · tallest ' + VP.max + ' · heals ' + VP.heals;
}
