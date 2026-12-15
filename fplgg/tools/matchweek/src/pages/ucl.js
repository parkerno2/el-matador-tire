/* European Nights: the club draft (wave 17, 15 Dec 2026; the owner: "Build the Champions League club draft as a hidden
   page ... the wheel for the pick order, the pick board, standings, matches with owners, the bracket, favourites, and a
   replay of last season's knockouts so I can see it working now. Keep it unlinked until I approve screenshots").
   A hidden page: its address is typed, nothing in the app links to it, and the product build does not carry it
   (src/main.js registers it outside __MW_PRODUCT__; tests/app-ucl.js holds that).

   Five tabs, each with its address: table, matches, bracket, favourites, draft. Over them the page's head: the title,
   a state pill (REPLAY, MOCK or LIVE), the season switch (this season and last season's replay; the demo has the replay
   alone), the night sky over a rail of ten lights, one a stop of the knockouts, and under it the stop's name between a
   back and a forward arrow. Play walks the replay from where it stands (from the first stop when it stands at the
   last) to the last, PLAY_MS a stop; any tap stops it, and with reduced motion asked for it is not offered. Every tab
   shows the season as it stood at the stop (ucl/model.js view()).

   This season (the league's own app and the preview; the demo has none) is read in the browser by ucl/live.js while it
   is on show: watch() below asks its reader every BEAT_MS what is due. A source that does not answer is named under the
   head with the time of the copy on show.

   Always night: the page wears its own tokens in Midnight and in Daylight (src/css/63-ucl.css, under
   body[data-page="ucl"], which the router sets), so the tabs, the bottom bar, the strip under the status bar and a sheet
   opened over the page wear them too, and all of them return to the theme when the router shows another page. The
   browser's own bar is the one thing CSS cannot reach: mount() gives it the night's ground, and the watcher below gives
   it back to the theme on the way out.

   A tap that redraws the page at once stops there (stopPropagation, the lesson of src/pages/team.js, wave 16): the
   router's own click handler would otherwise look for its link in a page that has just been replaced. */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as Pal from '../palette.js';
import * as M from '../ucl/marks.js';
import { ST, view, seasons, setSeason, liveTick } from '../ucl/model.js';
import { tableTab, matchesTab, bracketTab, favouritesTab, liveStop } from '../ucl/views.js';
import { draftTab, mountDraft, phase, dropMock, spinning } from '../ucl/draft.js';

export const TITLE = 'European Nights';
export const SUBS = [{ id: 'table', label: 'Table' }, { id: 'matches', label: 'Matches' }, { id: 'bracket', label: 'Bracket' }, { id: 'favourites', label: 'Favourites' }, { id: 'draft', label: 'Draft' }];
export const PLAY_MS = 1500;
export const BEAT_MS = 15000;   /* how often this season's reader is asked what is due (it reads on its own clock: ucl/live.js) */
const esc = s => UI.esc(s);
const still = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const redraw = () => { if (typeof window !== 'undefined' && window.MW) window.MW.render({ keepScroll: true }); };
const onPage = () => typeof document !== 'undefined' && document.body.dataset.page === 'ucl';

/* ---------- the head ---------- */
/* the state pill of the top row: the replay says so; this season says LIVE while a match is in play and MOCK on a
   draft that is thrown away when the real 24 are known */
function pill(V, tab) {
  if (V.replay) return '<span class="state k-pill ucl-pill">REPLAY</span>';
  if ((V.season.matches || []).some(m => m.state === 'in')) return '<span class="state k-pill live ucl-pill" role="img" aria-label="A match is being played"><i></i>LIVE</span>';
  if (tab === 'draft' && !V.season.poolFinal && V.season.loaded) return '<span class="state k-pill ucl-pill">MOCK</span>';
  return '';
}
const KIND = { sample: 'Sample draft', own: 'Your draft' };
function rail(V) {
  const at = V.replay ? V.at : liveStop(V);
  return '<div class="ucl-rail">' + V.stops.map((s, i) => '<i' + (i < at ? ' class="past"' : i === at ? ' class="now"' : '') + '></i>').join('') + '</div>';
}
/* one fine silver arc under the title, fading out at both ends (a line, never a mark) */
const ARC = '<svg class="ucl-arc" viewBox="0 0 358 12" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><linearGradient id="ucl-arc-g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset=".22" stop-color="currentColor" stop-opacity=".7"/><stop offset=".5" stop-color="currentColor"/><stop offset=".78" stop-color="currentColor" stop-opacity=".7"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="M0 11Q179 -8 358 11" fill="none" stroke="url(#ucl-arc-g)" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>';
function hero(V, tab) {
  const all = seasons();
  const sw = all.length > 1 ? K.seg(all.map(s => ({ id: s.id, label: s.label, on: s.id === V.id })), { attr: 'ucl-season', label: 'Season', cls: 'ucl-seasons' })
    : '<span class="k-seg ucl-seasons one"><b>' + esc(all[0].label) + '</b></span>';
  /* on the Draft tab a draft of your own that is still being drawn or picked is the one on show */
  const mine = tab === 'draft' && V.replay && ['wheel', 'drawn', 'board'].indexOf(phase(V)) > -1;
  const kind = mine ? KIND.own : KIND[V.kind] || '', chip = kind ? '<span class="chip ucl-kind">' + kind + '</span>' : '';
  const play = V.replay && !still() ? '<button type="button" class="btn ucl-play" data-ucl-play aria-pressed="' + !!ST.playing + '">' + UI.icon(ST.playing ? 'pause' : 'play', 12) + '<span>' + (ST.playing ? 'Stop' : 'Play') + '</span></button>' : '';
  let step;
  if (V.replay) {
    const first = V.at <= 0, last = V.at >= V.stops.length - 1;
    step = '<div class="ucl-step" role="group" aria-label="Replay, stop ' + (V.at + 1) + ' of ' + V.stops.length + '">'
      + '<button type="button" class="ucl-sb" data-ucl-step="-1" aria-label="Back one stop"' + (first ? ' disabled' : '') + '>' + UI.icon('back', 18, 'currentColor', 2.4) + '</button>'
      + '<b class="ucl-sn t-lab">' + esc(V.stop.name) + '</b>'
      + '<button type="button" class="ucl-sb" data-ucl-step="1" aria-label="Forward one stop"' + (last ? ' disabled' : '') + '>' + UI.icon('chev', 18, 'currentColor', 2.4) + '</button></div>';
  } else {
    const at = liveStop(V);
    step = '<div class="ucl-step now"><b class="ucl-sn t-lab">' + esc(at < 0 ? 'League phase' : V.stops[at].name) + '</b></div>';
  }
  /* the rail of ten lights is the replay's, and this season's once a knockout stop has matches: before that there is
     nothing to step through (ten hollow lights read as a control that does not work), so the state's name stands alone */
  const lights = V.replay || V.stops.some(s => s.matches.length > 0);
  /* the sky is the head's ground: the season and the draft's chip stand on it as solid pills (nothing of the sky shows
     through a label), the rail of lights and Play at its foot */
  return '<section class="ucl-hero" aria-label="Season">' + ARC
    + '<div class="ucl-sky' + (lights ? '' : ' bare') + '">' + M.sky('hero', 390, 86, 15, 4, 1955) + '<div class="ucl-h1">' + sw + chip + '</div>' + (lights ? '<div class="ucl-rl">' + rail(V) + play + '</div>' : '') + '</div>'
    + step + '</section>';
}
/* what a source that did not answer leaves on the page: which one, and the time of the copy on show. A notice a
   line, worded to fit a phone's line; when neither answers and both copies are of one time (or neither has a copy) it
   is said once, for the two together. A notice is two sentences, each kept whole: one too long for the line (the two
   together on a narrow phone) breaks between them and nowhere else */
function notes(V) {
  const err = V.season.err || {}, at = V.season.at || {};
  const down = [['espn', 'ESPN'], ['odds', 'Polymarket']].filter(x => err[x[0]]).map(x => ({ name: x[1], copy: at[x[0]] ? UI.dayHm(new Date(at[x[0]])) : '' }));
  if (!down.length) return '';
  const say = (who, copy) => '<span><i>' + esc(who + ' did not answer.') + '</i> <i>' + esc(copy ? 'Copy from ' + copy + '.' : 'Nothing to show yet.') + '</i></span>';
  const out = down.length === 2 && down[0].copy === down[1].copy ? [say(down[0].name + ' and ' + down[1].name, down[0].copy)] : down.map(d => say(d.name, d.copy));
  return '<p class="ucl-note t-meta" role="status">' + out.join(' ') + '</p>';
}

/* ---------- Play ---------- */
let TIMER = 0, STOPPED = 0, REFOCUS = '', WATCH = null, TAPS = false;
function stopPlay() { clearTimeout(TIMER); TIMER = 0; ST.playing = false; }
function tick() {
  TIMER = 0;
  if (!ST.playing) return;
  if (!onPage()) { stopPlay(); return; }
  const V = view();
  if (!V.replay || ST.stop >= V.stops.length - 1) { stopPlay(); redraw(); return; }
  ST.stop++; ST.round = '';
  if (ST.stop >= V.stops.length - 1) ST.playing = false;   /* the last stop: Play has arrived */
  else TIMER = setTimeout(tick, PLAY_MS);
  redraw();
}
function play() {
  const V = view();
  if (!V.replay || still()) return;
  if (ST.stop >= V.stops.length - 1) ST.stop = 0;   /* from the first stop when it stands at the last */
  ST.round = ''; ST.playing = true;
  clearTimeout(TIMER); TIMER = setTimeout(tick, PLAY_MS);
  redraw();
}
/* any tap stops Play: the button is put back as it was in place (no redraw under the finger, so the tap still lands
   on what it touched), and the Play button's own click, a moment later, is this same tap and starts nothing */
function tapStops() {
  if (!ST.playing) return;
  stopPlay(); STOPPED = Date.now();
  const b = document.querySelector('#ucl [data-ucl-play]');
  if (b) { b.setAttribute('aria-pressed', 'false'); b.innerHTML = UI.icon('play', 12) + '<span>Play</span>'; }
}

/* ---------- this season's reader ----------
   While this season is on show and the phone shows the page, the reader is asked every BEAT_MS what is due: the first
   beat reads the year's scoreboard, the standings and the market, and from then on it keeps its own times. Nothing is
   asked before the page shows this season, nothing while the phone shows something else, and nothing in the demo
   (ucl/model.js liveTick). A change draws the page again, and a sheet that is open over it, with two things left
   alone: a wheel that is turning (its own end draws the page, on what was read) and a sheet whose search is in use
   (what was typed and where the list stands are the reader's last concern). */
let BEAT = 0;
const typing = () => { const f = document.querySelector('.sheet .ucl-find-in'); return !!f && (f.value !== '' || document.activeElement === f); };
function watch(on) {
  if (!on) { if (BEAT) { clearInterval(BEAT); BEAT = 0; } return; }
  if (BEAT) return;
  const beat = () => {
    if (!onPage()) { watch(false); return; }
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    liveTick(false).then(changed => {
      if (!changed || !onPage() || spinning()) return;
      redraw(); if (window.MW && !typing()) window.MW.refreshSheet();
    }, () => { });
  };
  BEAT = setInterval(beat, BEAT_MS); beat();
}

/* ---------- the page ---------- */
function body(V, tab) {
  switch (tab) {
    case 'matches': return matchesTab(V);
    case 'bracket': return bracketTab(V);
    case 'favourites': return favouritesTab(V);
    case 'draft': return draftTab(V);
    default: return tableTab(V);
  }
}
/* the browser's bar: the night's ground while the page is open, the theme's again once the router shows another page */
function nightBar() {
  try {
    const m = document.querySelector('meta[name="theme-color"]'), c = getComputedStyle(document.body).getPropertyValue('--base').trim();
    if (m && c) m.setAttribute('content', c);
    const sb = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]'); if (sb) sb.setAttribute('content', 'black-translucent');
  } catch (e) { }
}
function leave() {
  stopPlay(); watch(false);
  if (WATCH) { try { WATCH.disconnect(); } catch (e) { } WATCH = null; }
  try { Pal.applyTheme(Pal.themePick()); } catch (e) { }
}

export default {
  title: TITLE,
  subs: SUBS,
  settle: true,
  render(sub) {
    const V = view(), tab = SUBS.some(s => s.id === sub) ? sub : SUBS[0].id;
    let main;
    try { main = body(V, tab); }
    catch (e) { console.error(e); main = '<div class="err">Something went wrong drawing this tab. ' + esc(e.message) + '</div>'; }
    return '<div class="ucl" id="ucl">' + K.appBar({ title: TITLE, search: false, state: pill(V, tab) }) + hero(V, tab) + notes(V)
      + UI.pills(SUBS.map(s => ({ label: s.label, href: '#/ucl/' + s.id, on: s.id === tab })))
      + '<main class="ucl-main ucl-' + tab + '">' + main + '</main>'
      + '<div class="ucl-end" aria-hidden="true">' + M.sky('end', 390, 96, 11, 4, 1992) + '</div></div>';
  },
  mount(root, sub) {
    const el = root.querySelector('#ucl'); if (!el) return;
    nightBar();
    if (!WATCH && typeof MutationObserver !== 'undefined') {
      WATCH = new MutationObserver(() => { if (!onPage()) leave(); });
      WATCH.observe(document.body, { attributes: true, attributeFilter: ['data-page'] });
    }
    if (!TAPS) { TAPS = true; document.addEventListener('pointerdown', tapStops, true); }
    UI.showOn(root);
    el.addEventListener('error', e => { M.failed(e, view().clubs); }, true);
    el.addEventListener('click', e => {
      const t = e.target; let b;
      if ((b = t.closest('[data-ucl-play]'))) {
        e.stopPropagation();
        if (ST.playing) { stopPlay(); REFOCUS = '[data-ucl-play]'; redraw(); }
        else if (Date.now() - STOPPED > 700) { REFOCUS = '[data-ucl-play]'; play(); }
        return;
      }
      if ((b = t.closest('[data-ucl-step]'))) {
        e.stopPropagation();
        const V = view(), to = ST.stop + (+b.getAttribute('data-ucl-step') || 0);
        if (!V.replay || to < 0 || to >= V.stops.length) return;
        stopPlay(); ST.stop = to; ST.round = '';
        REFOCUS = '[data-ucl-step="' + b.getAttribute('data-ucl-step') + '"]'; redraw();
        return;
      }
      if ((b = t.closest('[data-ucl-season]'))) {
        e.stopPropagation();
        stopPlay(); setSeason(b.getAttribute('data-ucl-season'));
        REFOCUS = '[data-ucl-season="' + b.getAttribute('data-ucl-season') + '"]'; redraw();
        return;
      }
      if ((b = t.closest('[data-ucl-round]'))) {
        e.stopPropagation();
        ST.round = b.getAttribute('data-ucl-round');
        REFOCUS = '[data-ucl-round="' + ST.round + '"]'; redraw();
        return;
      }
    });
    if (sub === 'draft') mountDraft(el);
    dropMock(view());   /* this season's mock goes once the real 24 are known */
    watch(!view().replay);
    /* the control that was pressed is a new element after the redraw: the keyboard stays on it (its neighbour when it
       has just gone off at an end of the replay) */
    if (REFOCUS) {
      const sel = REFOCUS; REFOCUS = '';
      let f = el.querySelector(sel);
      if (f && f.disabled) f = el.querySelector('[data-ucl-step]:not([disabled])');
      if (f) try { f.focus({ preventScroll: true }); } catch (e) { }
    }
  },
};
