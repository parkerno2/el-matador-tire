/* ucl/draft.js: the Draft tab (wave 17, 15 Dec 2026; the owner: "It should be a randomizer to do the order, but then
   people can select whoever they want"). Three states of one draft, kept on the phone (ucl/store.js):

   the wheel   A disc of the managers still to be drawn, each segment his colour and his name, a fixed pointer at the
               top. Spin decides first (the engine's rule: one of those left, every one as likely, from
               crypto.getRandomValues through the engine's rejection sampling), then turns the disc for SPIN_MS on an
               ease out so that manager stops under the pointer; he takes the next place in the order under the wheel
               and leaves it. Spin the rest runs the remaining draws one after another, FAST_MS each. The last manager
               is placed without a spin. With reduced motion asked for nothing turns: the result shows at once.
               Redo asks first. The draw is kept the moment it is decided, so leaving mid-spin changes nothing.
   the board   Who is on the clock (the manager, "Pick 7 of 24", the round), the strip of 24 places filling in his
               colour, and the pool as tiles (mark, short name, league phase place, Bye on the top eight, the price in
               the live season), sorted by place or by price; a taken club dimmed under its owner's chip. A tile opens
               the club's sheet (ucl:club:<id>, registered by ucl/sheet.js, drawn here): its place and record, its
               first opponent when known, and Pick for the manager on the clock. With the player rule on the sheet
               lists the club's players and one is chosen first (a search above a long list). Undo last pick; Start
               again asks first.
   done        The eight squads and the order of the draw. In the replay the sample draft stands here with Run your
               own, which opens the wheel on last season's 24 clubs; your own draft, once it is complete, is the one
               every tab runs on, and Use the sample draft asks first.

   Which draft is in hand: the replay's own (kept as "2025-26"), this season's real one once the 24 are known
   ("2026-27"), and before that a mock on the table as it stands ("2026-27-mock"), which the page marks MOCK and which
   goes when its 24 clubs are no longer the table's (the store hands back no draft whose pool is not the pool asked for).

   Every change is a plain function here (run, spin, spinRest, redo, pickClub, undoPick, startAgain, useSample), so
   tests/app-ucl.js drives a whole draft with a fixed source of chance; the taps below only call them and redraw. A tap
   that redraws at once stops there (stopPropagation, as on the rest of the page). Styles: src/css/63-ucl.css. */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as E from './engine.js';
import * as M from './marks.js';
import * as Store from './store.js';
import { prices, fold } from './feeds.js';
import { ST, teams, touch, view, liveSquad } from './model.js';
import { howRow, ord, pct } from './views.js';

export const SPIN_MS = 4000;   /* a spin: about four seconds, on an ease out */
export const FAST_MS = 650;    /* each draw of Spin the rest */
const esc = s => UI.esc(s);
const clubOf = (V, id) => V.clubs[id] || { id, abbr: '', short: '', name: '' };
const still = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const redraw = () => { if (typeof window !== 'undefined' && window.MW) window.MW.render({ keepScroll: true }); };
const onTab = () => typeof document !== 'undefined' && document.body.dataset.page === 'ucl' && document.body.dataset.sub === 'draft';
/* 32 random bits from the phone, and a whole number from 0 to n - 1 out of them without modulo bias */
const next32 = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; };
const chance = n => E.uniformInt(next32)(n);
/* the session's state: a spin in progress, Spin the rest running, the question that is open, a draw just finished
   (its order stays on show until Start picking), the club sheet's chosen player, the timer that ends a spin */
const S = { spin: null, rest: false, ask: '', linger: '', pick: { club: '', player: null }, timer: 0 };

/* ---------- the draft in hand ---------- */
const asDraft = d => ({ pool: d.pool, teams: d.drawn, picks: d.picks });
const blank = H => ({ pool: H.ids, drawn: [], picks: [] });
const keep = (H, d) => { Store.keepDraft(H.key, d); touch(); };
/* { key, pool, ids, teams, mock, kept, can }: the key it is kept under, its clubs, the league's managers, whether it is
   a mock, what the phone keeps of it, and whether there is anything to draft */
export function hand(V) {
  const t = teams(), pool = V.season.clubs || [], ids = pool.map(c => c.id);
  const mock = !V.replay && !V.season.poolFinal, key = V.id + (mock ? '-mock' : '');
  const can = t.length > 0 && ids.length >= t.length;
  return { key, pool, ids, teams: t, mock, kept: can ? Store.draftOf(key, ids, t) : null, can };
}
/* none (no pool to draft from), sample (the replay before a draft of your own), wheel, drawn (the order just drawn, on
   show until the picking starts), board, done */
export function phase(V, H) {
  const h = H || hand(V);
  if (!h.can) return 'none';
  if (!h.kept) return V.replay ? 'sample' : 'wheel';
  if (h.kept.drawn.length < h.teams.length) return 'wheel';
  if (E.complete(asDraft(h.kept), V.rules)) return 'done';
  return S.linger === h.key && !h.kept.picks.length ? 'drawn' : 'board';
}
const leftOf = H => { const d = H.kept ? H.kept.drawn : []; return H.teams.filter(t => d.indexOf(t) < 0); };

/* ---------- what a tap does ---------- */
/* one draw: who of those still in the wheel comes out next (every one as likely); when a single manager is left after
   it he takes the last place without a spin */
export function drawOne(left, randInt) {
  const who = left[left.length === 1 ? 0 : randInt(left.length)], rest = left.filter(t => t !== who);
  return { who, last: rest.length === 1 ? rest[0] : '' };
}
/* Run your own: an empty draft of the season on show, so the wheel opens */
export function run(V) { const H = hand(V); if (!H.can) return false; S.ask = ''; S.linger = ''; S.rest = false; keep(H, blank(H)); return true; }
/* a spin, decided and kept at once: { who, last, left, at, drawn } (left: the wheel before it, at: his place on it), or
   null when nobody is left to draw */
export function spin(V, randInt) {
  const H = hand(V), left = leftOf(H);
  if (!H.can || left.length < 1 || (H.kept && H.kept.picks.length)) return null;
  const r = drawOne(left, randInt || chance), drawn = (H.kept ? H.kept.drawn : []).concat(r.who, r.last ? [r.last] : []);
  keep(H, { pool: H.ids, drawn, picks: [] });
  if (drawn.length === H.teams.length) S.linger = H.key;
  return { who: r.who, last: r.last, left, at: left.indexOf(r.who), drawn };
}
/* the remaining draws, all at once (reduced motion; a test) */
export function spinRest(V, randInt) { let r = null, n = 0; while (n++ < 64) { const x = spin(view(), randInt); if (!x) break; r = x; } return r; }
export function redo(V) { const H = hand(V); if (!H.can) return false; S.ask = ''; S.linger = ''; S.rest = false; S.spin = null; keep(H, blank(H)); return true; }
/* the players of a club for the pick: its squad when the season has read one, else the players the season holds */
export function squadOf(V, club) {
  const sq = (V.season.squads || {})[club];
  return sq && sq.length ? sq : E.squad(V.season, club);
}
/* this season, with the player rule on, a club's sheet asks ESPN for its squad: once, and again only when asked to
   (Try again). SQUADS holds where each club's read stands: 'reading', 'failed', or nothing. The sheet is drawn again
   when the answer is in. True when a read was started. */
const SQUADS = {};
export function wantSquad(id, again) {
  const V = view();
  if (V.replay || !V.rules.players.on || !V.clubs[id] || ((V.season.squads || {})[id] || []).length) return false;
  if (SQUADS[id] === 'reading' || (SQUADS[id] === 'failed' && !again)) return false;
  SQUADS[id] = 'reading';
  const done = list => { SQUADS[id] = list && list.length ? '' : 'failed'; if (typeof window !== 'undefined' && window.MW) window.MW.refreshSheet(); };
  liveSquad(id).then(done, () => done(null));
  return true;
}
/* a pick for the manager on the clock: { ok, why } */
export function pickClub(V, club, player) {
  const H = hand(V); if (!H.kept) return { ok: false, why: 'done' };
  const D = asDraft(H.kept), T = E.turn(D, V.rules); if (!T) return { ok: false, why: 'done' };
  const r = E.pick(D, { team: T.team, club, player: player || null }, { rules: V.rules, squads: { [club]: squadOf(V, club) } });
  if (!r.ok) return { ok: false, why: r.why };
  S.linger = ''; S.ask = '';
  keep(H, { pool: r.draft.pool, drawn: r.draft.teams, picks: r.draft.picks });
  return { ok: true, why: '' };
}
export function undoPick(V) {
  const H = hand(V); if (!H.kept || !H.kept.picks.length) return false;
  S.ask = ''; keep(H, { pool: H.kept.pool, drawn: H.kept.drawn, picks: H.kept.picks.slice(0, -1) });
  return true;
}
/* Start again: the order and every pick go, and the wheel opens */
export function startAgain(V) { return redo(V); }
/* Use the sample draft (the replay): your own draft goes */
export function useSample(V) { const H = hand(V); S.ask = ''; S.linger = ''; S.rest = false; S.spin = null; Store.keepDraft(H.key, null); touch(); return true; }
/* this season's mock goes for good once the real 24 are known */
export function dropMock(V) { if (!V.replay && V.season.poolFinal && Store.draftOf(V.id + '-mock')) { Store.keepDraft(V.id + '-mock', null); return true; } return false; }

/* ---------- small parts ---------- */
const btn = (act, label, cls, off) => '<button type="button" class="btn' + (cls ? ' ' + cls : '') + '" data-ucl-do="' + act + '"' + (off ? ' disabled' : '') + '>' + label + '</button>';
const QUESTIONS = {
  redo: ['Redo the draw?', 'redo', 'Redo', 'Keep it'],
  again: ['Start again? The order and every pick go.', 'again', 'Start again', 'Keep going'],
  sample: ['Back to the sample draft? Your draft goes.', 'sample', 'Use the sample', 'Keep mine'],
};
/* the row of quiet actions under a state, or the question one of them asks first */
function actions(list) {
  const q = QUESTIONS[S.ask];
  if (q && list.some(a => a[0] === S.ask + '?')) return '<div class="ucl-ask" role="group" aria-label="' + esc(q[0]) + '"><b class="t-lab">' + esc(q[0]) + '</b><div class="ucl-acts">' + btn(q[1], q[2]) + btn('no', q[3], 'ghost') + '</div></div>';
  return list.length ? '<div class="ucl-acts quiet">' + list.map(a => btn(a[0], a[1], 'ghost', a[2])).join('') + '</div>' : '';
}
const slot = (t, i, me) => (t ? '<li class="ucl-ol-i' + (t === me ? ' you' : '') + '"><b class="t-sfig">' + (i + 1) + '</b>' + UI.crest(t, 24) + '<b class="t-lab">' + esc(UI.first(t)) + '</b></li>'
  : '<li class="ucl-ol-i open"><b class="t-sfig">' + (i + 1) + '</b><i class="ucl-tbd" aria-hidden="true"></i></li>');
/* the order of the draw, first to last down two columns; places still to be drawn stand open */
export function orderBox(V, drawn, n, opt) {
  const o = opt || {}, me = UI.you(), rows = Math.ceil(n / 2);
  let items = ''; for (let i = 0; i < n; i++) items += slot(drawn[i], i, me);
  return K.box({ title: o.title || 'Draw order', hero: !!o.hero, cls: 'ucl-ord', body: '<ol class="ucl-ol" style="grid-template-rows:repeat(' + rows + ',auto)">' + items + '</ol>' });
}
/* the squads, in the order of the draw: each manager's clubs in the order he picked them */
export function squadsBox(V, draft) {
  const me = UI.you(), on = !!V.rules.players.on;
  const body = draft.teams.map(t => {
    const picks = [];
    draft.picks.forEach((p, i) => { if (p.team === t) picks.push({ p, n: i + 1 }); });
    const lab = UI.first(t) + (t === me ? ' (you)' : '') + ', ' + t + ', picks ' + picks.map(x => x.n).join(', ');
    return '<div class="ucl-sq k-lane' + (t === me ? ' you' : '') + '"' + M.lane(t) + '>'
      + '<div class="ucl-sq-h" data-open="ucl:mgr:' + esc(t) + '" role="button" tabindex="0" aria-label="' + esc(lab) + '">' + UI.crest(t, 28)
      + '<span class="who"><b class="t-lab">' + esc(UI.first(t)) + '</b><span class="t-meta">' + esc(t.length > 20 ? UI.short(t) : t) + '</span></span>'
      + '<span class="ucl-pk t-meta">' + (picks.length === 1 ? 'Pick ' : 'Picks ') + picks.map(x => '<b>' + x.n + '</b>').join(', ') + '</span></div>'
      + picks.map(x => { const c = clubOf(V, x.p.club); return '<div class="ucl-sq-c">' + M.crest(c, 24) + '<b class="t-lab">' + esc(c.short || c.name) + '</b>' + (on && x.p.player ? '<span class="t-meta">' + esc(x.p.player.name) + '</span>' : '') + '</div>'; }).join('')
      + '</div>';
  }).join('');
  return K.box({ title: 'Squads', cls: 'ucl-sqs', hero: true, body });
}

/* ---------- the wheel ---------- */
const xy = (deg, r) => { const t = deg * Math.PI / 180; return (r * Math.sin(t)).toFixed(2) + ' ' + (-r * Math.cos(t)).toFixed(2); };
/* the disc: the managers still to be drawn clockwise from the top, the first under the pointer; turned by deg. A
   segment is its manager's colour set into the night with his name in white on it, the full colour a band at its rim
   (M.wheelColours); the separators are drawn last, over both */
const BAND = 7;
export function wheelSVG(left, deg) {
  const n = left.length, seg = 360 / Math.max(1, n), R = 138, r = R - BAND;
  let segs = '', bands = '', seps = '', names = '';
  left.forEach((t, i) => {
    const c = M.wheelColours(M.ownerHex(t)), name = UI.first(t), a = i * seg - seg / 2, b = i * seg + seg / 2, big = seg > 180 ? 1 : 0;
    segs += n === 1 ? '<circle r="' + R + '" style="fill:' + c.fill + '"/>' : '<path d="M0 0L' + xy(a, R) + 'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + xy(b, R) + 'Z" style="fill:' + c.fill + '"/>';
    bands += n === 1 ? '<circle r="' + (R - BAND / 2) + '" style="fill:none;stroke:' + c.band + ';stroke-width:' + BAND + '"/>'
      : '<path d="M' + xy(a, R) + 'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + xy(b, R) + 'L' + xy(b, r) + 'A' + r + ' ' + r + ' 0 ' + big + ' 0 ' + xy(a, r) + 'Z" style="fill:' + c.band + '"/>';
    if (n > 1) seps += '<path d="M0 0L' + xy(a, R) + '"/>';
    /* a name runs along its segment, from the hub out on the right half of the disc and from the rim in on the left, so none stands on its head while the wheel is at rest */
    names += '<text transform="rotate(' + (i * seg).toFixed(2) + ') translate(0 -80) rotate(' + (i * seg > 180 ? 90 : -90) + ')"' + (name.length > 9 ? ' textLength="88" lengthAdjust="spacingAndGlyphs"' : '') + '>' + esc(name) + '</text>';
  });
  return '<svg class="ucl-wh" viewBox="-160 -168 320 332" role="img" aria-label="' + esc('The wheel. Still to be drawn: ' + left.map(t => UI.first(t)).join(', ')) + '">'
    + '<circle class="halo" r="150"/><g class="ucl-wh-d"' + (deg ? ' style="transform:rotate(' + deg.toFixed(2) + 'deg)"' : '') + '><g class="segs">' + segs + '</g><g class="bands">' + bands + '</g><g class="seps">' + seps + '</g>' + names + '</g>'
    + '<circle class="rim" r="141"/><circle class="hub" r="23"/><circle class="pin" r="5"/><path class="ptr" d="M-12 -164H12L0 -134Z"/></svg>';
}
function wheelView(V, H) {
  const kept = H.kept || blank(H), n = H.teams.length, left = leftOf(H), shown = kept.drawn;
  const last = shown.length ? shown[shown.length - 1] : '';
  return '<div class="ucl-stage">' + M.sky('stage', 390, 344, 9, 8, 2027) + '<div class="ucl-wheel">' + wheelSVG(left, 0) + '</div></div>'
    + '<p class="sr" role="status">' + (last ? esc(UI.first(last) + ' picks ' + ord(shown.length)) : '') + '</p>'
    + '<div class="ucl-acts">' + btn('spin', 'Spin') + btn('rest', 'Spin the rest', 'ghost', left.length < 3) + '</div>'
    + orderBox(V, shown, n, { title: 'Pick order' })
    + actions((shown.length ? [['redo?', 'Redo']] : []).concat(V.replay ? [['sample?', 'Use the sample draft']] : []));
}
function drawnView(V, H) {
  return orderBox(V, H.kept.drawn, H.teams.length, { title: 'Pick order', hero: true })
    + '<div class="ucl-acts">' + btn('go', 'Start picking') + '</div>'
    + actions([['redo?', 'Redo']].concat(V.replay ? [['sample?', 'Use the sample draft']] : []));
}

/* ---------- the board ---------- */
/* the prices of the clubs in the pool, when this season has a market and the config shows it: { club id: price } */
function poolPrices(V, H) {
  const mk = !V.replay && V.rules.odds.show && V.season.odds && V.season.odds.market;
  return mk ? prices(mk, H.pool).by : null;
}
function strip(D, T, rules) {
  const n = D.teams.length, per = E.each(D, rules), seq = E.order(n, per, rules.draft.order);
  let out = '';
  for (let r = 0; r < per; r++) {
    out += '<span class="ucl-os-r">';
    for (let i = 0; i < n; i++) { const k = r * n + i, c = M.ownerColour(D.teams[seq[k]]); out += '<i class="' + (k < D.picks.length ? 'done' : T && k === T.n - 1 ? 'now' : '') + '"' + (c ? ' style="--c:' + c + '"' : '') + '></i>'; }
    out += '</span>';
  }
  return '<div class="ucl-os" role="img" aria-label="' + esc(D.picks.length + ' of ' + n * per + ' picks made') + '">' + out + '</div>';
}
function boardView(V, H) {
  const D = asDraft(H.kept), T = E.turn(D, V.rules), me = UI.you(), P = poolPrices(V, H);
  const owner = {}; D.picks.forEach(p => { owner[p.club] = p.team; });
  const byPrice = P && ST.sort === 'price';
  const list = H.pool.slice().sort((x, y) => (byPrice ? (typeof P[y.id] === 'number' ? P[y.id] : -1) - (typeof P[x.id] === 'number' ? P[x.id] : -1) : 0) || (x.rank || 99) - (y.rank || 99));
  const clock = K.box({ title: 'On the clock', hero: true, cls: 'ucl-clock', body: '<div class="ucl-oc k-lane' + (T.team === me ? ' you' : '') + '"' + M.lane(T.team) + '>' + UI.crest(T.team, 40)
    + '<span class="who"><b class="t-name">' + esc(UI.first(T.team)) + '</b><span class="t-meta">Pick <b>' + T.n + '</b> of <b>' + T.of + '</b> · Round <b>' + T.round + '</b></span></span></div>' + strip(D, T, V.rules) });
  const tiles = list.map(c => {
    const who = owner[c.id], price = P && typeof P[c.id] === 'number' ? pct(P[c.id]) : '';
    const lab = (c.name || c.short) + ', ' + ord(c.rank) + ' in the league phase' + (c.bye ? ', bye' : '') + (price ? ', ' + price + ' to win it' : '') + (who ? ', picked by ' + UI.first(who) : '');
    return '<button type="button" class="ucl-tile' + (who ? ' taken' : '') + '" data-open="ucl:club:' + esc(c.id) + '" aria-label="' + esc(lab) + '">' + M.crest(c, 30, { cls: who ? 'out' : '' })
      + '<span class="rk t-sfig">' + ord(c.rank) + '</span><b class="nm t-lab">' + esc(c.short || c.name) + '</b>'
      + '<span class="ft">' + (who ? M.ownerChip(who) : (c.bye ? '<span class="chip">Bye</span>' : '') + (price ? '<span class="t-meta"><b>' + price + '</b></span>' : '')) + '</span></button>';
  }).join('');
  const sort = P ? K.seg([{ id: 'place', label: 'Place', on: !byPrice }, { id: 'price', label: 'Price', on: byPrice }], { attr: 'ucl-sort', label: 'Sort the clubs', cls: 'ucl-sort' }) : '';
  return clock + K.box({ title: 'Clubs', aside: sort, cls: 'ucl-pool' + (sort ? ' sorted' : ''), body: '<div class="ucl-tiles">' + tiles + '</div>' })
    + actions([['undo', 'Undo last pick', !D.picks.length], ['again?', 'Start again']].concat(V.replay ? [['sample?', 'Use the sample draft']] : []));
}

/* ---------- the tab ---------- */
export function draftTab(V) {
  /* a spin turns the disc that is on the page, in place. A draw of the page while it turns (the tab left and come back
     to, the theme changed) puts a new disc there, so the spin is over: its draw was kept when it began, and it shows */
  if (S.spin) { clearTimeout(S.timer); S.spin = null; S.timer = 0; S.rest = false; }
  const H = hand(V), ph = phase(V, H);
  if (ph === 'none') return K.box({ label: 'Draft', hero: true, cls: 'ucl-none', body: '<div class="k-box-p"><b class="t-lab">' + (V.replay || V.season.loaded ? 'No clubs to draft yet' : 'The table has not been read yet') + '</b></div>' }) + howRow();
  if (ph === 'sample') return '<div class="ucl-acts">' + btn('own', 'Run your own') + '</div>' + squadsBox(V, V.draft) + orderBox(V, V.draft.teams, V.draft.teams.length) + howRow();
  if (ph === 'wheel') return wheelView(V, H) + howRow();
  if (ph === 'drawn') return drawnView(V, H) + howRow();
  if (ph === 'board') return boardView(V, H) + howRow();
  const D = asDraft(H.kept);
  return squadsBox(V, D) + orderBox(V, D.teams, D.teams.length) + actions([['undo', 'Undo last pick'], ['again?', 'Start again']].concat(V.replay ? [['sample?', 'Use the sample draft']] : [])) + howRow();
}

/* ---------- the spin on the page ---------- */
/* the wheel is turning, or between two turns of Spin the rest: nothing else may draw the page until it has stopped */
export const spinning = () => !!S.spin || !!S.rest;
function endSpin() {
  const more = S.rest;
  S.spin = null; S.timer = 0;
  if (!onTab()) { S.rest = false; return; }
  redraw();
  S.rest = more;
  if (more) S.timer = setTimeout(() => { const el = document.getElementById('ucl'); if (el && onTab() && S.rest) turnWheel(el, true); else S.rest = false; }, 160);
}
function turnWheel(el, fast) {
  const r = spin(view());
  if (!r) { S.rest = false; return; }
  if (still()) { if (S.rest) spinRest(view()); S.rest = false; redraw(); return; }
  if (r.drawn.length >= teams().length) S.rest = false;
  const seg = 360 / r.left.length, ms = fast ? FAST_MS : SPIN_MS, deg = (fast ? 2 : 5) * 360 - r.at * seg + (chance(1001) / 1000 - 0.5) * seg * 0.56;
  S.spin = { until: Date.now() + ms };
  const disc = el.querySelector('.ucl-wh-d');
  if (disc) { disc.style.transition = 'transform ' + ms + 'ms cubic-bezier(.13,.6,.1,1)'; disc.getBoundingClientRect(); disc.style.transform = 'rotate(' + deg.toFixed(2) + 'deg)'; }
  el.querySelectorAll('[data-ucl-do]').forEach(b => { b.disabled = true; });
  clearTimeout(S.timer); S.timer = setTimeout(endSpin, ms + 140);
}
const ACTS = {
  own: V => run(V), go: () => { S.linger = ''; }, no: () => { S.ask = ''; },
  redo: V => redo(V), again: V => startAgain(V), sample: V => useSample(V), undo: V => undoPick(V),
};
export function mountDraft(el) {
  el.addEventListener('click', e => {
    let b = e.target.closest('[data-ucl-do]');
    if (b) {
      e.stopPropagation();
      const act = b.getAttribute('data-ucl-do');
      if (b.disabled || (S.spin && Date.now() < S.spin.until)) return;
      if (act === 'spin' || act === 'rest') { S.ask = ''; S.rest = act === 'rest'; turnWheel(el, act === 'rest'); return; }
      if (/\?$/.test(act)) S.ask = act.slice(0, -1);
      else if (ACTS[act]) ACTS[act](view());
      redraw();
      return;
    }
    if ((b = e.target.closest('[data-ucl-sort]'))) { e.stopPropagation(); ST.sort = b.getAttribute('data-ucl-sort') === 'price' ? 'price' : 'place'; redraw(); }
  });
}

/* ---------- the club's sheet (ucl:club:<id>) ---------- */
/* a title that takes two lines breaks between its words, never inside one at its hyphen (Paris / Saint-Germain) */
const words = name => String(name).split(' ').filter(Boolean).map(w => '<span class="w">' + esc(w) + '</span>').join(' ');
const playerNote = p => (p.goals || p.assists ? 'League phase: <b>' + (p.goals || 0) + '</b> ' + (p.goals === 1 ? 'goal' : 'goals') + ', <b>' + (p.assists || 0) + '</b> ' + (p.assists === 1 ? 'assist' : 'assists')
  : [p.pos ? esc(p.pos) : '', p.num ? 'number <b>' + esc(p.num) + '</b>' : ''].filter(Boolean).join(', '));
export function clubSheet(V, id) {
  const c = V.clubs[id]; if (!c) return null;
  const H = hand(V), D = H.kept ? asDraft(H.kept) : null, T = D && D.teams.length === H.teams.length ? E.turn(D, V.rules) : null;
  const taken = D ? D.picks.filter(p => p.club === id)[0] : null, at = taken ? D.picks.indexOf(taken) + 1 : 0;
  const row = (V.season.table || []).filter(r => r.id === id)[0], P = poolPrices(V, H);
  if (S.pick.club !== id) S.pick = { club: id, player: null };
  const on = !!V.rules.players.on, can = !!T && !taken && H.ids.indexOf(id) > -1;
  const ft = E.firstTie(V.season, id, V.replay ? V.stops[0].asOf : null), opp = ft ? clubOf(V, ft.opp) : null, rd = ft ? E.ROUNDS.filter(r => r.id === ft.round)[0] : null;
  const fig = (name, v) => '<div class="ucl-row"><b class="t-lab">' + name + '</b><b class="t-sfig fg">' + v + '</b></div>';
  const head = '<header class="ucl-sh ucl-mh">' + M.crest(c, 40) + '<div class="who"><h2 class="ucl-sht">' + words(c.name || c.short) + '</h2><span class="t-meta"><b>' + ord(c.rank) + '</b> in the league phase</span></div>'
    + (c.bye || taken || H.mock ? '<div class="tags">' + (c.bye ? '<span class="chip">Bye</span>' : '') + (H.mock ? '<span class="chip">Mock</span>' : '') + (taken ? M.ownerChip(taken.team) + '<span class="t-meta">Pick <b>' + at + '</b>' + (taken.player ? ', with ' + esc(taken.player.name) : '') + '</span>' : '') + '</div>' : '') + '</header>';
  const record = row ? K.box({ title: 'League phase', body: fig('Won, drawn, lost', row.w + '-' + row.d + '-' + row.l) + fig('Goals for and against', row.gf + '-' + row.ga) + fig('Points', row.pts) }) : '';
  const first = opp ? K.box({ title: 'First opponent', body: '<div class="ucl-row opp">' + M.crest(opp, 24) + '<span class="who"><b class="t-lab">' + esc(opp.name || opp.short) + '</b><span class="t-meta">' + esc((rd ? rd.name : '') + ', ' + UI.day(new Date(E.ms(ft.date))) + (ft.home ? ', at home first' : ', away first')) + '</span></span></div>' }) : '';
  const price = P && typeof P[id] === 'number' ? K.box({ title: 'To win it', body: fig('Polymarket', pct(P[id])) }) : '';
  let players = '', bar = '';
  if (can) {
    if (on) {
      const sq = squadOf(V, id), sel = S.pick.player && sq.some(p => p.id === S.pick.player.id) ? S.pick.player.id : '';
      if (!sel) S.pick.player = null;
      const read = !V.replay && !((V.season.squads || {})[id] || []).length ? SQUADS[id] || 'reading' : '';
      if (read === 'reading') players = K.box({ title: 'Choose a player', cls: 'ucl-plrs', body: '<div class="k-box-p"><b class="t-lab">Reading the squad</b></div>' });
      else players = K.box({ title: 'Choose a player', cls: 'ucl-plrs', body: (read === 'failed' ? '<div class="ucl-row ucl-retry"><b class="t-lab">ESPN did not send the squad</b><button type="button" class="btn ghost" data-ucl-squad="' + esc(id) + '">Try again</button></div>' : '') + (sq.length > 8 ? '<label class="ucl-find">' + UI.icon('search', 18, 'var(--tx2)', 2.2) + '<input type="search" class="ucl-find-in" data-in="ucl-find" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Find a player" aria-label="Find a player"></label>' : '')
        + (sq.length ? '<div class="ucl-pls" role="radiogroup" aria-label="Player">' + sq.map(p => '<button type="button" class="ucl-pl" role="radio" aria-checked="' + (p.id === sel) + '" data-ucl-player="' + esc(p.id) + '" data-name="' + esc(p.name) + '" data-find="' + esc(fold(p.name)) + '"><span class="who"><b class="t-lab">' + esc(p.name) + '</b>' + (playerNote(p) ? '<span class="t-meta">' + playerNote(p) + '</span>' : '') + '</span><i class="ucl-rd" aria-hidden="true"></i></button>').join('') + '</div><p class="ucl-nf t-meta" hidden>No player by that name</p>'
          : read === 'failed' ? '' : '<div class="k-box-p"><b class="t-lab">No players to choose from</b></div>') });
    }
    bar = '<div class="ucl-pickbar"><button type="button" class="btn block" data-ucl-pick' + (on && !S.pick.player ? ' disabled' : '') + '>Pick ' + esc(c.short || c.name) + ' for ' + esc(UI.first(T.team)) + '</button></div>';
  }
  return '<div class="ucl-sheet ucl-club" data-club="' + esc(id) + '">' + head + record + first + price + players + bar + '</div>';
}
/* the sheet's taps: a player chosen in place (the list keeps its scroll and the search its caret), then Pick */
export function clubSheetTap(e, el) {
  const root = el.querySelector('.ucl-club'); if (!root) return false;
  const id = root.getAttribute('data-club'), p = e.target.closest('[data-ucl-player]');
  if (e.target.closest('[data-ucl-squad]')) { e.stopPropagation(); if (wantSquad(id, true) && typeof window !== 'undefined' && window.MW) window.MW.refreshSheet(); return true; }
  if (p) {
    S.pick = { club: id, player: { id: p.getAttribute('data-ucl-player'), name: p.getAttribute('data-name') } };
    root.querySelectorAll('[data-ucl-player]').forEach(x => x.setAttribute('aria-checked', String(x === p)));
    const go = root.querySelector('[data-ucl-pick]'); if (go) go.disabled = false;
    return true;
  }
  if (e.target.closest('[data-ucl-pick]')) {
    e.stopPropagation();
    const r = pickClub(view(), id, S.pick.club === id ? S.pick.player : null);
    if (!r.ok) return true;
    S.pick = { club: '', player: null };
    if (typeof window !== 'undefined' && window.MW) { window.MW.closeSheet(); window.MW.render({ keepScroll: true }); }
    /* back to who is on the clock, once the sheet has let go of the page */
    setTimeout(() => { const c = document.querySelector('#ucl .ucl-clock, #ucl .ucl-sqs'); if (!c || !onTab()) return; const y = c.getBoundingClientRect().top + window.pageYOffset - 120; if (window.pageYOffset > y) try { window.scrollTo({ top: Math.max(0, y), behavior: still() ? 'auto' : 'smooth' }); } catch (er) { window.scrollTo(0, Math.max(0, y)); } }, 320);
    return true;
  }
  return false;
}
/* the search: the rows whose name holds what was typed, accents and case aside */
export function clubSheetType(e, el) {
  if (!e.target.matches || !e.target.matches('.ucl-find-in')) return false;
  const q = fold(e.target.value), rows = el.querySelectorAll('[data-ucl-player]');
  let n = 0;
  rows.forEach(r => { const hit = !q || r.getAttribute('data-find').indexOf(q) > -1; r.hidden = !hit; if (hit) n++; });
  const nf = el.querySelector('.ucl-nf'); if (nf) nf.hidden = n > 0;
  return true;
}
