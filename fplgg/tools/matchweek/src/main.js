/* main.js — boot, routing, sheets, refresh. Pages and sheets register here. */
import * as UI from './ui.js';
import * as Pal from './palette.js';
import matchday from './pages/matchday.js';
import team from './pages/team.js';
import league from './pages/league.js';
import stats from './pages/stats.js';   /* the Stats tab (5 Dec 2026): in place of the Feed on the bottom bar */
import article from './pages/article.js';   /* a recap or preview, #/article/<recap|preview>/<id> (the Feed is cut, 5 Dec 2026) */
import ucl from './pages/ucl.js';   /* European Nights, the club draft (wave 17, 15 Dec 2026): a hidden page, registered below */
import uclSheet from './ucl/sheet.js';   /* its sheets: How points work, a manager, a club on the pick board */
import { SHEETS } from './sheets/index.js';
import { maybeSendFacts, maybeSendRecapFacts, computeFacts, computeRecapFacts } from './feed/showfacts.js';
import { articlesWanted, artHref } from './feed/articles.js';   /* new articles reach Home and their gameweek without opening one */
import { installErrorReporting, flushErrors } from './errors.js';   /* phones report script errors to the backend (A4) */
import { installReadTab, readMeta, staleInfo, matchOn, dataSource, dataReport, settingUp, DEMO, PREVIEW } from './data/tabs.js';   /* the sheet reader with a header guard, the stale banner (A5), the data source behind a flag (B3), the demo (Q2) */
import { lockPage, unlockPage, pageY, setPageY, locked, vpNote, healViewport } from './sheets/lock.js';
import { swapHTML } from './swap.js';   /* a redraw keeps the pictures that had loaded (Parker, 11 Oct 2026: photos disappearing on live refreshes) */
import { showIntro } from './intro.js';   /* the one-time intro on a device that has never used the app (P1, 11 Oct 2026) */   /* the page behind a sheet: locked in place, back exactly where it was */
import { countOpen } from './usage.js';   /* one anonymous hit per app open, per gameweek (4 Dec 2026) */
import * as form from './data/form.js';   /* player form, roles, the in-form list, a manager's results (4 Dec 2026); window.MW.form */
import { openPicker, wanted as pickWanted } from './pick.js';   /* the product's "Which team is yours?" (wave 13) */
import * as Plan from './plan.js';   /* your lineup plan, on this phone only (wave 16): in force or cleared before every draw */
if (!DEMO && !PREVIEW) installErrorReporting();   /* the demo has no backend to report to; the preview keeps its errors out of the league's count */
installReadTab();
/* the trial palettes (4 Dec 2026): with one on, the engine's own team colours follow it, once, before the first render;
   the browser's bar takes the palette's page colour */
UI.setPalette(Pal);
try { if (Pal.applyEngine(TEAMS, CREST, Object.keys(TEAMS), UI.ownColors)) { const m = document.querySelector('meta[name="theme-color"]'), c = getComputedStyle(document.documentElement).getPropertyValue('--base').trim(); if (m && c) m.setAttribute('content', c); } } catch (e) { }
/* the theme (Daylight, 8 Dec 2026): the inline script showed the kept pick before the first paint (index.template.html);
   on Auto the app follows the phone while it is open, and a change redraws the page and an open sheet, whose crest
   lanes are written per theme (src/palette.js) */
Pal.watchTheme(() => { try { render({ keepScroll: true }); if (STACK.length) refreshSheet(); } catch (e) { } });
/* the demo league (Q2): nobody is signed in, whatever an older page on this origin left in localStorage; the engine's
   authRead is a classic-script global, so the window property is what its own calls resolve to */
if (DEMO) try { window.authRead = () => null; } catch (e) { }
/* Matchweek, the product (wave 13): nobody signs in for the beta, and the team this phone follows is kept for this league
   alone (UI.lsKey: emt-<id>-myteam), so the engine's two readers (classic-script globals, like readTab) read that */
if (UI.PRODUCT) try {
  window.authRead = () => null;
  window.myTeam = () => { const t = UI.keptTeam(); return t && TEAMS[t] ? t : null; };
} catch (e) { }

/* the product (wave 13; AI articles are off for beta leagues, and a product league has no web app to write any): no
   article page for a league whose config carries none, so an article address lands on Home */
export const ARTICLES = !UI.PRODUCT || (typeof RECAPS !== 'undefined' && RECAPS.length > 0) || (typeof PREVIEWS !== 'undefined' && PREVIEWS.length > 0);
const PAGES = { matchday, team, league, stats, article };
if (!ARTICLES) delete PAGES.article;
/* European Nights (wave 17): the page and its sheet, in the league's app, the preview and the demo. Linked from nowhere:
   its address is typed. Never in the product build: with __MW_PRODUCT__ defined true this block is dead code, so the
   bundler drops it and, with it, every module only the page reads (the modules under src/ucl/ run nothing when they
   load, which is what lets them go); tests/app-ucl.js builds the product's bundle and holds that. */
if (typeof __MW_PRODUCT__ === 'undefined' || !__MW_PRODUCT__) { PAGES.ucl = ucl; SHEETS.ucl = uclSheet; }
const app = document.getElementById('app');
/* the one-time intro (src/intro.js): a device that has never used the app has no emt- key yet. Read before the first write below */
const FRESH = (() => { try { return !Object.keys(localStorage).some(k => k.indexOf('emt-') === 0); } catch (e) { return false; } })();
const LAST = {};
try { Object.assign(LAST, JSON.parse(localStorage.getItem(UI.lsKey('emt-subs')) || '{}')); } catch (e) { }
/* the Feed is cut (Parker, 5 Dec 2026): an old address lands on Home, an old article address on the article */
export function feedGone(h = location.hash) {
  const m = /^#\/?feed(?:\/|$)(?:articles\/([^/]+))?/.exec(h || '');
  if (!m) return null;
  return m[1] ? artHref(decodeURIComponent(m[1])) : '#/matchday/home';
}

/* addresses that moved to another tab (wave 6, 5 Dec 2026, the lanes): League > Stats is the Stats tab; a link or a
   bookmark to the old one lands on the new one, which replaces it in the history. Wave 8 (6 Dec 2026): the Players
   tab went, so League > Players (My team > Players since wave 6) lands on My team > Season, and My team > Transfers
   (Jive's "Transfers" links) on Squad's Transfer scout (a third part is the page's own argument) */
export const MOVED = { 'league/players': ['team', 'season'], 'team/transfers': ['team', 'squad', 'claims'], 'league/stats': ['stats'] };
export function parse(h = location.hash) {
  const parts = (h || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const to = parts.length > 1 && MOVED[parts[0] + '/' + parts[1]];
  if (to) parts.splice(0, 2, ...to);
  let page = parts[0] && PAGES[parts[0]] ? parts[0] : 'matchday';
  const mod = PAGES[page];
  /* a sub-page folded into another keeps its old address (#/team/fixtures is now part of Season) */
  let sub = parts[1] ? (mod.alias && mod.alias[parts[1]]) || parts[1] : '';
  const subs = (mod.subs || []).map(s => s.id);
  /* a page with no sub-pages is one address (Stats from wave 8 to wave 15, when its four groups took addresses of their
     own, #/stats/<group>: src/pages/stats.js; its old views land on a group through its alias) */
  if (!subs.length) return { page, sub: '', args: [], moved: !!to };
  /* the remembered sub-page goes through the alias too (wave 11b: a phone that last left League on Moves opens Transfers) */
  const last = LAST[page] && ((mod.alias && mod.alias[LAST[page]]) || LAST[page]);
  if (!sub || !subs.includes(sub)) sub = (!parts[1] && last && subs.includes(last)) ? last : subs[0];
  return { page, sub, args: parts.slice(2), moved: !!to };
}

let CUR = null, RENDERING = false, VIA_POP = false, SETUP_T;   /* SETUP_T: the product's setting-up retry (setupScreen) */
const SCROLLS = {};
/* tappable divs and spans get a keyboard role, so every [data-open] / [data-go] can be reached and pressed */
function a11y(root) {
  root.querySelectorAll('[data-open],[data-go]').forEach(el => {
    if (/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.hasAttribute('tabindex')) return;
    el.setAttribute('tabindex', '0'); if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
  });
}
addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches && e.target.matches('[role=button][data-open],[role=button][data-go]')) { e.preventDefault(); e.target.click(); }
});
let ST;
addEventListener('scroll', () => { clearTimeout(ST); ST = setTimeout(() => { if (!locked()) SCROLLS[location.hash] = scrollY; }, 120); }, { passive: true });
export function render(opt = {}) {
  if (settingUp()) { setupScreen(); return; }   /* the product's league before its first ingest (wave 13): the calm screen, retried on its own */
  clearTimeout(SETUP_T);
  if (!D || !D.ro || !D.ro.length) return;
  try { Plan.sync(); } catch (e) { console.error(e); }
  { const moved = feedGone(); if (moved) history.replaceState(history.state, '', moved); }
  const r = parse();
  const mod = PAGES[r.page];
  /* a bad or partial address settles on the page it shows, without adding history */
  { const canon = '#/' + r.page + (r.sub ? '/' + r.sub : '') + (r.args.length ? '/' + r.args.map(encodeURIComponent).join('/') : '');
    const raw = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    if (location.hash !== canon && (r.moved || !raw.length || !PAGES[raw[0]] || (raw[1] && !(mod.subs || []).some(s => s.id === raw[1])))) history.replaceState(history.state, '', canon);
    /* Stats (wave 15; a page that asks, settle): its plain address settles on the tab it shows, in place, so the
       address always names the lit tab and Back from the next tab returns to this one (the remembered tab would have
       kept the new one on show under the plain address) */
    else if (mod.settle && raw.length === 1 && location.hash !== canon) history.replaceState(history.state, '', canon); }
  LAST[r.page] = r.sub; try { localStorage.setItem(UI.lsKey('emt-subs'), JSON.stringify(LAST)); } catch (e) { }
  const same = CUR && CUR.page === r.page && CUR.sub === r.sub && CUR.args.join('/') === r.args.join('/');
  const y = same ? pageY() : 0;
  RENDERING = true;
  let html;
  try { html = mod.render(r.sub, r.args); }
  catch (e) { console.error(e); html = UI.pageHead(mod.title || '') + '<div class="err">Something went wrong drawing this page. ' + UI.esc(e.message) + '</div>'; }
  swapHTML(app, staleBanner() + demoTag() + html + UI.navBar(mod.tab || r.page));
  document.body.dataset.page = r.page; document.body.dataset.sub = r.sub;
  document.title = (mod.title || 'Matchweek') + (DEMO ? ' · Matchweek demo' : PREVIEW ? ' · ' + UI.leagueName() + ' · preview' : ' · ' + UI.leagueName());
  try { mod.mount && mod.mount(app, r.sub, r.args); } catch (e) { console.error(e); }
  UI.fitBar(app);   /* the top row's pill fits beside the title (wave 11) */
  RENDERING = false;
  a11y(app);
  const back = VIA_POP && !same && SCROLLS[location.hash] != null; VIA_POP = false;
  if (back) setPageY(SCROLLS[location.hash]); else if (!opt.keepScroll) setPageY(same ? y : 0); else setPageY(y);
  CUR = r;
}

/* ---------- sheets ---------- */
const STACK = [];
/* the sheet's head (wave 11): the grab bar and the close button in one strip that stays at the sheet's top, clear over
   the sheet's own top and solid once it scrolls (.sc), so the close is always in reach and never floats over a figure */
const CHROME = () => '<div class="sheet-hd"><div class="grab"><i></i></div><button class="sheet-x" data-close aria-label="Close">' + UI.icon('close', 15, 'var(--tx)', 2.6) + '</button></div>';
export function openSheet(kind, arg, opt = {}) {
  const S = SHEETS[kind]; if (!S) return;
  let body;
  try { body = S.render(arg); } catch (e) { console.error(e); body = '<div class="err">Couldn’t open this. ' + UI.esc(e.message) + '</div>'; }
  if (body == null) return;
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const sh = document.createElement('div'); sh.className = 'sheet' + (S.cls ? ' ' + S.cls : ''); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = CHROME() + body;
  document.body.append(scrim, sh);
  const entry = { kind, arg, scrim, sh, opener: document.activeElement };
  sh.tabIndex = -1; app.inert = true; STACK.forEach(x => { x.sh.inert = true; });
  STACK.push(entry);
  scrim.onclick = () => history.back();
  try { S.mount && S.mount(sh, arg); } catch (e) { console.error(e); }
  a11y(sh);
  /* the history entry first, while the page still reads its true position (the browser restores that position on Back);
     then the lock: the page behind stays exactly where it is (iOS scrolls it otherwise) and comes back there on close */
  if (!opt.noHistory) history.pushState({ sheet: STACK.length }, '');
  lockPage();
  sh.getBoundingClientRect();   /* lay the whole sheet out off screen first, so the slide-in paints a finished sheet, never a half one */
  requestAnimationFrame(() => { scrim.classList.add('in'); sh.classList.add('in'); });
  swipeToClose(sh);
  sh.addEventListener('scroll', () => { const on = sh.scrollTop > 4; if (on !== sh.classList.contains('sc')) sh.classList.toggle('sc', on); }, { passive: true });
  requestAnimationFrame(() => { if (sh.contains(document.activeElement)) return; const x = sh.querySelector('.sheet-x'); x && x.focus({ preventScroll: true }); });
  return sh;
}
function dropTop() {
  const e = STACK.pop(); if (!e) return;
  e.scrim.classList.remove('in'); e.sh.classList.remove('in');
  setTimeout(() => { e.scrim.remove(); e.sh.remove(); }, 240);
  if (!STACK.length) { unlockPage(); app.inert = false; setTimeout(() => healViewport(app, 'sheet'), 260); } else STACK[STACK.length - 1].sh.inert = false;
  try { e.opener && e.opener.isConnected && e.opener.focus({ preventScroll: true }); } catch (er) { }
  const S = SHEETS[e.kind]; S && S.unmount && S.unmount(e.sh);
}
export function closeSheet() { if (STACK.length) history.back(); }
/* a refresh redraws the top sheet; whatever field the manager is typing in keeps its value, focus and caret */
function typingIn(sh) {
  const f = document.activeElement;
  if (!f || !sh.contains(f) || !/^(INPUT|TEXTAREA)$/.test(f.tagName) || /^(range|checkbox|radio|file|button)$/.test(f.type)) return null;
  const sel = f.id ? '#' + CSS.escape(f.id) : f.dataset.in ? '[data-in="' + f.dataset.in + '"]' : f.tagName.toLowerCase() + '[type="' + f.type + '"]';
  return { sel, v: f.value, a: f.selectionStart, b: f.selectionEnd };
}
export function refreshSheet() {
  const e = STACK[STACK.length - 1]; if (!e) return; const S = SHEETS[e.kind];
  const t = typingIn(e.sh);
  try { const b = S.render(e.arg); swapHTML(e.sh, CHROME() + b); S.mount && S.mount(e.sh, e.arg); a11y(e.sh); } catch (er) { console.error(er); }
  const n = t && e.sh.querySelector(t.sel);
  if (n) { if (n.value !== t.v) { n.value = t.v; n.dispatchEvent(new Event('input', { bubbles: true })); } n.focus({ preventScroll: true }); try { n.setSelectionRange(t.a, t.b); } catch (er) { } }
}
let NAV_AFTER = null;
function closeAllThen(h) {
  const n = STACK.length;
  if (!n) { location.hash = h; return; }
  for (let k = 0; k < n; k++) dropTop();
  NAV_AFTER = h; history.go(-n);   /* rewind the sheets' own entries, then navigate (one popstate arrives for the whole traversal) */
}
addEventListener('popstate', () => {
  VIA_POP = true; setTimeout(() => { VIA_POP = false; }, 400);
  if (NAV_AFTER !== null) { const h = NAV_AFTER; NAV_AFTER = null; if (location.hash !== h) location.hash = h; else render(); return; }
  if (STACK.length) dropTop();   /* a route change also fires hashchange, which renders once */
});
addEventListener('keydown', e => { if (e.key === 'Escape' && STACK.length) history.back(); });
/* swipe down to close (Parker, 5 Dec 2026: "swiping down off a team is not super snappy"). From the top of a sheet the
   finger moves the whole sheet, one to one, and the scrim fades with it; the sheet never rubber-bands inside itself
   (overscroll-behavior-y none, 02-components.css). Let go past 90 px, or flick down faster than 0.45 px a millisecond,
   and it slides out from where it is in 180 ms; otherwise it springs back. A drag that starts upward is a scroll.
   The head is a handle (wave 14, the hands-on review: "the grab bar is not a handle once a sheet is scrolled"): a drag
   that starts on the sheet's 44 px head strip (CHROME; the search sheet's bar, its head) moves the sheet however far it
   has scrolled. Once the sheet has scrolled, the strip takes the touch and pans nothing (60-sheets.css), so the content
   stays put under the finger while the sheet moves. */
const SWIPE = { far: 90, flick: 0.45, out: 180, back: 200, head: 44 };
export function onSheetHead(sh, y, target) {
  if (target && target.closest && target.closest('.sheet-hd, .sr-bar')) return true;
  return y - sh.getBoundingClientRect().top <= SWIPE.head;
}
function swipeToClose(sh) {
  let y0 = null, x0 = 0, dy = 0, on = false, pts = [], head = false;
  const scrim = () => { const e = STACK.find(x => x.sh === sh); return e && e.scrim; };
  sh.addEventListener('touchstart', e => {
    if (e.touches.length > 1) { y0 = null; return; }
    head = onSheetHead(sh, e.touches[0].clientY, e.target);
    if (sh.scrollTop > 0 && !head) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; on = false; pts = [[performance.now(), y0]];
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (y0 === null) return;
    const y = e.touches[0].clientY, t = performance.now();
    dy = y - y0;
    /* a drag that starts sideways is a swipe to the next stat (the stat sheet, wave 8), never a close */
    if (!on) { if (dy < -2 || (sh.scrollTop > 0 && !head) || Math.abs(e.touches[0].clientX - x0) > Math.max(6, dy)) { y0 = null; return; } if (dy < 4) return; on = true; sh.style.transition = 'none'; }
    pts.push([t, y]); if (pts.length > 12) pts.shift();
    const d = Math.max(0, dy);
    sh.style.transform = 'translate3d(0,' + d + 'px,0)';
    const s = scrim(); if (s) { s.style.transition = 'none'; s.style.opacity = String(Math.max(0, 1 - d / Math.max(1, sh.offsetHeight))); }
  }, { passive: true });
  const end = () => {
    if (y0 === null) return; y0 = null;
    if (!on) return; on = false;
    /* the speed over the last 100 ms of the drag (px a millisecond, down positive) */
    const now = performance.now(), last = pts[pts.length - 1], first = pts.find(p => now - p[0] <= 100) || last, v = last && last[0] > first[0] ? (last[1] - first[1]) / (last[0] - first[0]) : 0;
    const s = scrim();
    if (dy > SWIPE.far || (v > SWIPE.flick && dy > 24)) {
      sh.style.transition = 'transform ' + SWIPE.out + 'ms cubic-bezier(.3,.6,.4,1)'; sh.style.transform = 'translate3d(0,100%,0)';
      if (s) { s.style.transition = 'opacity ' + SWIPE.out + 'ms linear'; s.style.opacity = '0'; }
      history.back();
    } else {
      sh.style.transition = 'transform ' + SWIPE.back + 'ms cubic-bezier(.2,.8,.2,1)'; sh.style.transform = '';
      if (s) { s.style.transition = ''; s.style.opacity = ''; }
      setTimeout(() => { if (!on) sh.style.transition = ''; }, SWIPE.back + 20);
    }
  };
  sh.addEventListener('touchend', end);
  sh.addEventListener('touchcancel', end);
}

/* ---------- global taps ---------- */
document.addEventListener('click', e => {
  const c = e.target.closest('[data-close]'); if (c) { e.preventDefault(); closeSheet(); return; }
  const o = e.target.closest('[data-open]');
  if (o) {
    e.preventDefault();
    const v = o.getAttribute('data-open'), i = v.indexOf(':');
    const kind = i < 0 ? v : v.slice(0, i), arg = i < 0 ? '' : v.slice(i + 1);
    if (o.closest('.sheet') && SHEETS[kind] && SHEETS[kind].replace) { history.back(); setTimeout(() => openSheet(kind, arg), 230); return; }
    openSheet(kind, arg); return;
  }
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); closeAllThen(g.getAttribute('data-go')); return; }
  /* the product's Switch team (Menu) and Pick your team (Home): "Which team is yours?", over the page once any sheet has gone */
  const pk = e.target.closest('[data-pickteam]');
  if (pk) {
    e.preventDefault();
    const n = STACK.length;
    if (!n) { openPicker(); return; }
    for (let k = 0; k < n; k++) dropTop();
    history.go(-n); setTimeout(() => openPicker(), 260);
    return;
  }
  /* the bottom bar's lit tab, tapped on a page scrolled down, takes the page back to its top (wave 14, the iPhone habit);
     at the top it does nothing on the page it names (no second history entry for the same page), and from a page pushed
     under it (a matchup, an article) it is the link it always was */
  const nv = e.target.closest('#app > .nav a.on');
  if (nv && !STACK.length) {
    if (pageY() > 0) { e.preventDefault(); toTop(); return; }
    const r = parse(nv.getAttribute('href'));
    if (CUR && r.page === CUR.page && r.sub === CUR.sub && r.args.join('/') === CUR.args.join('/')) { e.preventDefault(); return; }
  }
  const a = e.target.closest('a[href^="#/"]');
  if (a && STACK.length) { e.preventDefault(); closeAllThen(a.getAttribute('href')); }
});
export function toTop() {
  let smooth = true;
  try { smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  try { window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' }); } catch (e) { setPageY(0); }
}
addEventListener('hashchange', () => render());
addEventListener('resize', () => { vpNote(); UI.fitBar(app); UI.fitMore(app); });
/* the viewport heal (wave 11, src/sheets/lock.js): the tallest height seen, and a short one healed when the app comes back */
vpNote();
addEventListener('pageshow', () => healViewport(app, 'pageshow'));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => healViewport(app, 'visible'), 60); });
try { document.fonts && document.fonts.ready.then(() => UI.fitBar(app)); } catch (e) { }

/* ---------- data ---------- */
let BUSY = false;
export function reload(quiet) {
  if (BUSY) return Promise.resolve(true);
  BUSY = true;
  const meta = readMeta();   /* the Meta tab's refresh time, read alongside the data; never holds up the first paint */
  meta.then(t => { D.updated = t || 0; if (D.ro && D.ro.length && !RENDERING && !!document.querySelector('#app > .stale') !== !!staleBanner()) render({ keepScroll: true }); });
  return loadData(quiet).then(() => { BUSY = false; flushErrors(); render({ keepScroll: true }); showIntro(FRESH); countOpen(); if (STACK.length) refreshSheet(); scheduleEdge(); setTimeout(() => idle(warmImages), 2500); if (!DEMO && !PREVIEW) setTimeout(() => idle(() => { maybeSendRecapFacts(); maybeSendFacts(); articlesWanted(); }), 9000); return true; })
    .catch(e => {
      BUSY = false;
      if (D.ro && D.ro.length) return false;   /* keep what's on screen; the caller says so */
      if (settingUp()) { setupScreen(); return false; }   /* the product's league before its first ingest: never the "couldn't reach" screen */
      console.error(e);
      app.innerHTML = '<div class="boot">' + UI.leagueCrest(44) + '<div class="err" style="text-align:center">Couldn’t reach the league data. Check your connection and try again.</div><button class="btn" id="retry">Try again</button></div>';
      const b = document.getElementById('retry'); b && (b.onclick = () => { boot(); });
      return false;
    });
}
/* the product's league before its first ingest has finished (wave 13: no Standings rows yet, src/data/tabs.js settingUp):
   one calm screen in the loading screen's place, and the data asked for again every SETUP_RETRY_MS on its own; the first
   read with rows draws the app over it */
export const SETUP_RETRY_MS = 30e3;
export const setupText = () => 'Setting up ' + UI.leagueName() + '. Back in a minute.';
function setupScreen() {   /* the two sentences a line each, so the league's name is never split across them */
  if (!document.querySelector('#app > .mw-setup')) app.innerHTML = '<div class="boot mw-setup" role="status">' + UI.leagueCrest(44) + UI.mwMark(30) + '<span class="mw-setup-t">' + setupText().split(/(?<=\.) (?=Back in a minute\.$)/).map(s => '<span>' + UI.esc(s) + '</span>').join(' ') + '</span></div>';
  clearTimeout(SETUP_T); SETUP_T = setTimeout(() => reload(true), SETUP_RETRY_MS);
}
let EDGE_T;
function scheduleEdge() {
  clearTimeout(EDGE_T);
  if (!D || !D.ro || !D.ro.length) return;
  const now = Date.now(), t = [];
  const dl = gwDeadline(D.gw); if (dl && dl.getTime() > now) t.push(dl.getTime());
  (D.cf || []).forEach(f => { if (num(f.GW) !== D.gw || fin(f.Started)) return; const k = dt(f['Kickoff (UTC)']); if (k && k.getTime() > now) t.push(k.getTime()); });
  if (!t.length) return;
  const ms = Math.min(...t) - now + 20e3;
  if (ms < 2 ** 31 - 1) EDGE_T = setTimeout(() => reload(true), ms);
}
/* the stale-data banner (A5): the Meta tab's refresh time against 2 hours, or 20 minutes while a match is on */
function staleBanner() {
  try {
    const st = staleInfo(D && D.updated, Date.now(), matchOn(D && D.cf, Date.now()));
    return st ? '<div class="stale" role="status">' + UI.esc(st.text) + '</div>' : '';
  } catch (e) { return ''; }
}
/* the demo league's label (Q2): a small line at the top of every page, so nobody takes the frozen data for a live league */
function demoTag() { return DEMO ? '<div class="demo-tag" role="note"><b>Demo league</b><span>Frozen data, fictional managers. The players and clubs are real.</span></div>' : PREVIEW ? '<div class="demo-tag" role="note"><b>Preview</b><span>A preview build on the live league data. The league\u2019s own app is unchanged.</span></div>' : ''; }
/* the Sheet re-read: every minute while a match is on (Code.gs v3.34 refreshes the live cells every minute in play), every
   5 minutes otherwise; checked every 10 seconds so a read is never more than 10 seconds late */
function cadence() { return D && D.liveNow ? 60e3 : 300e3; }
setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - (LOADED_AT || 0) > cadence()) reload(true); }, 10e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - (LOADED_AT || 0) > 60e3) reload(true); });
setInterval(() => { if (D && D.ro && D.ro.length) { document.querySelectorAll('#app [data-k-pill]').forEach(p => { p.outerHTML = UI.statePill({ full: p.getAttribute('data-k-pill') === 'full' }); }); UI.fitBar(app); } const b = document.querySelector('#app > .stale'), want = staleBanner(); if (!!b !== !!want && D && D.ro && D.ro.length && !RENDERING) render({ keepScroll: true }); }, 30e3);

function boot() {
  app.innerHTML = '<div class="boot">' + UI.leagueCrest(44) + UI.mwMark(30) + '<div class="bar"><i></i></div><span>' + (DEMO ? 'Loading the demo league' : 'Loading ' + UI.esc(UI.leagueName())) + '</span></div>';
  if (pickWanted()) openPicker({ first: true });   /* the product's first open of a league: which team is yours (the teams are in LEAGUE, so it asks while the data loads) */
  reload(false);
}
window.MW = { render, openSheet, closeSheet, reload, refreshSheet, UI, facts: { preview: computeFacts, recap: computeRecapFacts }, data: { source: dataSource, report: dataReport }, form };
window.MW.pick = openPicker;   /* the product's "Which team is yours?" (wave 13; Menu's Switch team, the tools' walks) */
/* pinch-to-zoom is on (P1, 11 Oct 2026): no viewport cap, no gesture handler; touch-action:manipulation keeps double-tap quiet */
/* warm the image cache once the first page is up: every club badge, every rostered player's flag and face (FC cutout or FPL photo, yours first).
   The service worker keeps them across deploys, so sheets and pitches draw at once */
function warmImages() {
  if (warmImages.done || !D || !D.ro || !D.ro.length) return; warmImages.done = 1;
  const me = UI.you(), ro = D.ro.slice().sort((a, b) => (b.Team === me) - (a.Team === me));
  const urls = [];
  if (!UI.ownImages()) Object.values(D.clubs || {}).forEach(c => { if (c) urls.push('https://resources.premierleague.com/premierleague/badges/50/t' + c + '.png'); });   /* brand.images 'own' draws our club marks: nothing to fetch */
  [...new Set(ro.map(p => UI.flagSrc(p.Nation)).filter(Boolean))].forEach(u => urls.push(u));   /* the app's own flags (icons/flags/) */
  ro.forEach(p => { const u = UI.faceSrcs(p.Code)[0]; if (u) urls.push(u); });
  let i = 0, live = 0;
  const next = () => {
    while (live < 3 && i < urls.length) {
      const img = new Image(); live++;
      try { img.fetchPriority = 'low'; } catch (e) { }
      img.onload = img.onerror = () => { live--; setTimeout(next, 30); };
      img.src = urls[i++];
    }
  };
  next();
}
/* A picture that failed is never pinned (Parker, 4 Dec 2026: "Ezri Konsa still doesn't have a player image"). A photo
   from another site reaches the service worker as an opaque answer, so a 403 or 404 (FPL publishes some photos late) used
   to be kept in its image cache for good, and the engine's FACEBAD kept the address out of every card until the app was
   closed. Now the page tells the worker which picture failed (it forgets its copy and asks the network next time), and
   FACEBAD is emptied every ten minutes and whenever the phone comes back online, so the photo is tried again. */
function imgFailed(e) {
  const t = e && e.target; if (!t || t.tagName !== 'IMG') return;
  const u = t.currentSrc || t.src; if (!u || u.indexOf('data:') === 0) return;
  try { const c = navigator.serviceWorker && navigator.serviceWorker.controller; c && c.postMessage({ type: 'img-bad', url: u }); } catch (er) { }
}
document.addEventListener('error', imgFailed, true);
const retryFaces = () => { try { if (typeof FACEBAD !== 'undefined' && FACEBAD.size) FACEBAD.clear(); if (typeof BADGEBAD !== 'undefined' && BADGEBAD.size) BADGEBAD.clear(); } catch (e) { } };   /* and the badges that failed (core's BADGEBAD, wave 12) */
setInterval(retryFaces, 600e3);
addEventListener('online', retryFaces);
const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 300));
if (history.state && history.state.sheet) history.replaceState(null, '');   /* a reload with a sheet open leaves no dead Back */
boot();
if (!DEMO && !PREVIEW && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });   /* the demo and the preview ship no service worker */
