/* kit.js: the shared component kit (the redesign of 4 Dec 2026; Matchday is the first area built on it, the other tabs
   follow). Every component is a function that returns an HTML string; the styles are src/css/15-kit.css (classes k-*).
   A component takes plain data, never a page's own model, so any page can call it. Engine globals (D, TEAMS, SHORTOF,
   num, fin, ORD, mpxRecord) come from core.js as bare names; form and roles come from src/data/form.js.

   Colour (15-kit.css): team colours on crests only. A win bar is --bar-you v --bar-them when you are in it, else
   --bar-hi (the favourite) v --bar-lo. Results are --win, --loss, --draw. Interaction is --acc with --acc-tx.

   THE COMPONENTS AND THEIR INPUTS

   section(title, opt)              The head of a section: a caps label, no container.
     opt.count   a number beside the title ("To do 3")          opt.link  { label, href } on the right
     opt.aside   quiet text on the right (HTML)                 opt.id    an id for the head (anchors)

   statePill(opt)                   The one home of the deadline and the week's state (the app bar).
     Reads the engine: before the deadline the day, time and countdown ("DEADLINE SAT 11AM · 19H"), then LOCKED, LIVE,
     PROVISIONAL, FINAL. opt.gw (default true) puts "GW14" in front of the state words.
     Carries data-k-pill, so a page can redraw it on a timer (the countdown).

   appBar(opt)                      The page's top row: back, title, state pill, search, your crest.
     opt.title   the h1                    opt.back  an href: a back chevron before the title (a pushed page)
     opt.search  false leaves the search button out (pushed pages)      opt.pill  statePill's opt

   formStrip(team, opt)             A manager's league position and last five results: "1st W W L W W", latest on
     the right and outlined. From mpxRecord(team).pos and teamForm(team, 5).
     opt.side 'r' mirrors it (the position at the right end)    opt.pos false leaves the position out

   winBar(win, opt)                 win = { l, d, r } in percent.   opt.mine: you v them, else favourite v the other
     opt.thin    a 3 px bar

   matchupRow(d, opt)               One matchup as a compact row (Home, the Gameweek screen, later every list of matchups).
   matchupHeader(d, opt)            The same anatomy at header size (the Matchup page, Home's own card).
     d = { href, mine, kicker, L, R, num, win, live }
       L, R   { team, name (the short name), mgr, you }
       num    { l, r, kind }: kind 'proj' (a projection, labelled), 'live', 'final' (the loser quiet), 'vs' (no numbers)
       win    { l, d, r } or null
       live   { proj: [l, r], toPlay: [l, r] } or null: the projected final and the players to play under each side
     matchupRow opt:     tag 'a' (default) or 'div'; form false leaves the FormStrips out
     matchupHeader opt:  nav { i, n, prev, next } draws the arrows and "1 of 4"; aside (HTML, the kicker's right end);
                         card: true makes the whole header one link to d.href; id; draw false hides the draw chance
   pinBar(d)                        The header's 56 px stand-in once it has scrolled away (aria-hidden; the page shows it).

   clubBadge(club, px)              A Premier League club's badge in a light circle (class sk-cb), its code when no badge.
   roleTag(code, opt)               STARTER (quiet), ROTATION, FRINGE (outlined), DOUBT 75% (amber), OUT (red), from
     playerRole(code). opt.exceptions: nothing for a starter (the chip under a pitch card). roleWord(role) is the label alone.
   formChips(code, opt)             A player's points in each of his last five gameweeks (playerForm(code, 5)), oldest
     first; a dash for a gameweek without minutes. opt.sm: the small size (two-sided rows). FORM_N is the 5.
   eventMarks(ev)                   Small SVG marks for a live or finished line: ev = { g, a, cs, hold, b, yc, rc }
     (goals, assists, clean sheet kept, clean sheet holding, bonus, yellow, red). Never emoji.
   bubble(b)                        The points bubble of a row: b = { cls: 'pj' | 'lv' | 'bk', txt } (projected, live, banked).

   playerRow(p, opt)                One player on a full-width row: face, name, RoleTag, a sub line, FormChips, bubble.
     p: a roster row (Code, Player, Club, Pos)     opt.sub (HTML under the name)   opt.bubble   opt.marks (HTML)
     The RoleTag shows the exceptions only (a starter is the default); opt.starter: true shows STARTER too.
     opt.lead (HTML before the face, a crest)      opt.extra (HTML after the RoleTag: a sub chip)   opt.end   opt.cls
   playerCell(p, opt)               One player as half of a two-sided row: name and RoleTag, a sub line, FormChips.
     opt.side 'r' mirrors it        opt.sub   opt.marks   opt.extra (HTML after the RoleTag: a sub chip)
   pairRow(left, mid, right, opt)   A two-sided row: a cell, the two figures, a cell. mid = [htmlL, htmlR].
   h2hRow(d)                        One slot of a head to head: a card and its figure, the position on the spine, the
     figure and the card of the other side (the Matchup page's Head to head view and its bench).
     d = { pos, l, r, link, cls }
       pos    the spine's label: GK, DEF, MID, FWD, or 1, 2, 3 on a bench
       l, r   a side, or null for a blank slot (the other side has more players there): a quiet outline, no figure
              { code, label (the aria-label), card (HTML: the card, UI.plateMini with noBubble),
                fig: { txt, kind: 'pj' a projection, quiet | 'lv' live points | 'bk' final points },
                opp: { club, text } the opponent as "SUN (H)" with the club's badge, or none: 'No match',
                when: { t, live } the minute or FT, marks (HTML: eventMarks), tag (HTML: a RoleTag or a chip) }
       link   a title: the two players are in the same Premier League match on opposite sides (a link mark on the spine)
       cls    'bn' for a bench row (the figures quiet: they do not count)
   h2hHead(label, a, b)             The slim row above a group of h2hRows: the line's name on the left, each side's
     subtotal over its column of figures, "v" on the spine. a, b: text (the larger is drawn brighter), or null for a
     head without figures (the bench).
   fixtureRow(fx, opt)              One Premier League fixture on one line: "CHE v LIV" with the kick-off, or the score
     and the minute. fx = { home, away, ko (text), score: [h, a] or null, state: '' | 'live' | 'ft', minute }
     opt.attrs (HTML attributes: a button's data-*)   opt.end (HTML at the right end)   opt.tag
   compareRow(label, a, b, opt)     Left value, label over a split bar, right value. a, b numbers; opt.fmt formats them;
     opt.lowWins; opt.bar false leaves the bar out; opt.mine picks the bar colours as winBar does.
   seg(items, opt)                  A segmented control. items [{ id, label, on }]; opt.attr names the data attribute
     each button carries (data-<attr>="<id>"); opt.label is the aria-label.
   pager(opt)                       Previous, current, next: opt = { prev: { label, href }, cur, next: { label, href } }. */
import * as UI from './ui.js';
import { playerForm, playerRole, teamForm } from './data/form.js';

const esc = UI.esc;
export const FORM_N = 5;
const CHEV_L = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const CHEV_R = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

/* ---------- Section ---------- */
export function section(title, opt = {}) {
  return '<div class="k-sec"' + (opt.id ? ' id="' + esc(opt.id) + '"' : '') + '><h2>' + esc(title) + (opt.count != null ? ' <span class="n">' + esc(opt.count) + '</span>' : '') + '</h2>'
    + (opt.link ? '<a class="k-sec-a" href="' + esc(opt.link.href) + '">' + esc(opt.link.label) + CHEV_R + '</a>' : opt.aside ? '<span class="k-sec-s">' + opt.aside + '</span>' : '') + '</div>';
}

/* ---------- StatePill ---------- */
const LOCK = '<svg class="k-lock" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
export function statePill(opt = {}) {
  const w = UI.week(), gw = opt.gw === false ? '' : 'GW' + w.gw + ' ';
  const fx = (D.fx || []).filter(f => num(f.GW) === D.gw), final = fx.length > 0 && fx.every(f => fin(f.Finished));
  const pill = (cls, body, label) => '<span class="state k-pill' + (cls ? ' ' + cls : '') + '" data-k-pill="' + (opt.gw === false ? '0' : '1') + '"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : '') + '>' + body + '</span>';
  if (final) return pill('ft', gw + 'FINAL');
  if (w.mode === 'prov') return pill('ft', gw + 'PROVISIONAL');
  if (w.mode === 'live') return pill('live', '<i></i>' + gw + 'LIVE');
  if (w.mode === 'locked') return pill('', LOCK + gw + 'LOCKED');
  if (!w.dl) return pill('', gw.trim() || 'GW' + w.gw);
  const far = w.dl.getTime() - Date.now() > 6 * 864e5;
  const at = (far ? UI.day(w.dl) : UI.dayHm(w.dl)).toUpperCase(), left = UI.untilText(w.dl);
  return pill('dl', LOCK + '<em>DEADLINE</em><span>' + esc(at) + '</span><u>·</u><span>' + esc(left) + '</span>', 'Deadline ' + (far ? UI.day(w.dl) : UI.dayHm(w.dl)) + ', ' + (left === 'now' ? 'now' : 'in ' + left.toLowerCase()));
}

/* ---------- AppBar ---------- */
export function appBar(opt = {}) {
  const me = UI.you();
  return '<header class="phead k-bar' + (opt.back ? ' k-pushed' : '') + '"><div class="abar">'
    + '<div class="pt">' + (opt.back ? '<a class="k-back" href="' + esc(opt.back) + '" aria-label="Back">' + CHEV_L + '</a>' : '') + '<h1 class="pt-t">' + esc(opt.title || '') + '</h1></div>'
    + '<span class="k-sp">' + statePill(opt.pill) + '</span>'
    + (opt.search === false ? '' : '<button class="ib" data-open="search" aria-label="Search players">' + UI.icon('search', 16, 'var(--tx2)', 2.2) + '</button>')
    + '<button class="me" data-open="menu" aria-label="' + (me ? esc(me) + ', settings' : 'Settings') + '">' + (me ? UI.crest(me, 32) : '<span class="ib">' + UI.icon('gear', 16, 'var(--tx2)') + '</span>') + '</button>'
    + '</div></header>';
}

/* ---------- FormStrip ---------- */
export function formStrip(team, opt = {}) {
  const rec = typeof mpxRecord === 'function' ? mpxRecord(team) : null;
  const res = teamForm(team, FORM_N);
  const pos = opt.pos !== false && rec && rec.played ? ORD(rec.pos) : '';
  if (!res.length && !pos) return '';
  const chips = [];
  for (let i = res.length; i < FORM_N; i++) chips.push('<i class="e"></i>');
  res.forEach((r, i) => chips.push('<i class="' + r.res.toLowerCase() + (i === res.length - 1 ? ' last' : '') + '">' + r.res + '</i>'));
  const label = (pos ? pos + ', ' : '') + (res.length ? 'last ' + res.length + ': ' + res.map(r => r.res).join(' ') : 'no results yet');
  const p = pos ? '<b class="n">' + pos + '</b>' : '';
  return '<span class="k-fs' + (opt.side === 'r' ? ' r' : '') + '" role="img" aria-label="' + esc(label) + '">' + (opt.side === 'r' ? '' : p) + '<span class="k-fs-c">' + chips.join('') + '</span>' + (opt.side === 'r' ? p : '') + '</span>';
}

/* ---------- WinBar ---------- */
export function winBar(win, opt = {}) {
  if (!win) return '';
  const fav = win.l >= win.r;
  const a = opt.mine ? 'you' : fav ? 'hi' : 'lo', b = opt.mine ? 'them' : fav ? 'lo' : 'hi';
  return '<span class="k-wb' + (opt.thin ? ' thin' : '') + '" aria-hidden="true"><i class="' + a + '" style="width:' + win.l + '%"></i><i class="d" style="width:' + win.d + '%"></i><i class="' + b + '" style="width:' + win.r + '%"></i></span>';
}

/* ---------- MatchupRow, MatchupHeader ---------- */
const numHTML = n => n.kind === 'vs' ? '<span class="k-vs">v</span>'
  : '<span' + (n.kind === 'final' && +n.l < +n.r ? ' class="lo"' : '') + '>' + esc(n.l) + '</span><i>-</i><span' + (n.kind === 'final' && +n.r < +n.l ? ' class="lo"' : '') + '>' + esc(n.r) + '</span>';
const numLabel = d => d.num.kind === 'vs' ? '' : (d.num.kind === 'proj' ? 'projected ' : '') + d.num.l + ' to ' + d.num.r;
const liveLine = (d, k) => '<span class="k-lv' + (k ? ' r' : '') + '">proj <b class="n">' + esc(d.live.proj[k]) + '</b><u>·</u><b class="n">' + esc(d.live.toPlay[k]) + '</b> to play</span>';
export function matchupRow(d, opt = {}) {
  const tag = opt.tag || 'a';
  const side = (s, r) => '<span class="k-mr-t' + (r ? ' r' : '') + '">' + UI.crest(s.team, 28, { full: true }) + '<b>' + esc(s.name) + '</b></span>';
  const form = opt.form === false ? '' : '<span class="k-mr-f">' + formStrip(d.L.team) + (d.num.kind === 'proj' ? '<em>proj</em>' : '<em></em>') + formStrip(d.R.team, { side: 'r' }) + '</span>';
  return '<' + tag + ' class="k-mr' + (d.mine ? ' mine' : '') + (opt.cls ? ' ' + opt.cls : '') + '"' + (tag === 'a' ? ' href="' + esc(d.href) + '"' : '') + ' aria-label="' + esc(d.L.name + ' v ' + d.R.name + (numLabel(d) ? ', ' + numLabel(d) : '')) + '">'
    + (d.kicker ? '<span class="k-mr-k">' + esc(d.kicker) + '</span>' : '')
    + '<span class="k-mr-g">' + side(d.L) + '<span class="k-mr-s"><b class="n' + (d.num.kind === 'proj' ? ' dec' : '') + '">' + numHTML(d.num) + '</b></span>' + side(d.R, 1) + '</span>' + form
    + (d.live ? '<span class="k-mr-l">' + liveLine(d, 0) + liveLine(d, 1) + '</span>' : '')
    + (d.win ? '<span class="k-mr-w"><b class="n">' + d.win.l + '%</b>' + winBar(d.win, { mine: d.mine }) + '<b class="n">' + d.win.r + '%</b></span>' : '')
    + '</' + tag + '>';
}
export function matchupHeader(d, opt = {}) {
  const nav = opt.nav;
  const side = (s, r) => '<div class="k-mh-t' + (r ? ' r' : '') + '"' + (opt.card ? '' : ' data-open="manager:' + esc(s.team) + '" role="button" tabindex="0" aria-label="' + esc(s.team) + ', manager sheet"') + '><span class="k-mh-c">' + UI.crest(s.team, 32)
    + '<span class="sub">' + (opt.card ? (s.you ? 'You' : '') : esc(s.mgr) + (s.you ? ' · you' : '')) + '</span></span><b>' + esc(opt.card ? s.name : (s.full || s.name)) + '</b>' + formStrip(s.team, { side: r ? 'r' : '' }) + '</div>';
  const kick = (d.kicker || nav || opt.aside) ? '<div class="k-mh-k' + (nav ? ' pg' : '') + '"><span class="k-mh-kt">' + esc(d.kicker || '') + '</span>'
    + (nav ? '<span class="k-mh-nav"><a class="k-mh-a' + (nav.prev ? '' : ' off') + '"' + (nav.prev ? ' href="' + esc(nav.prev) + '"' : ' aria-disabled="true"') + ' data-k-nav="prev" aria-label="Previous matchup">' + CHEV_L + '</a><span class="n">' + (nav.i + 1) + ' of ' + nav.n + '</span><a class="k-mh-a' + (nav.next ? '' : ' off') + '"' + (nav.next ? ' href="' + esc(nav.next) + '"' : ' aria-disabled="true"') + ' data-k-nav="next" aria-label="Next matchup">' + CHEV_R + '</a></span>' : '')
    + (opt.aside ? '<span class="k-mh-as">' + opt.aside + '</span>' : '') + '</div>' : '';
  const inner = kick
    + '<div class="k-mh-g">' + side(d.L) + '<div class="k-mh-s">' + (d.num.kind === 'proj' ? '<em>Projected</em>' : '') + '<b class="n' + (d.num.kind === 'proj' ? ' dec' : '') + '">' + numHTML(d.num) + '</b></div>' + side(d.R, 1) + '</div>'
    + (d.live ? '<div class="k-mh-l">' + liveLine(d, 0) + liveLine(d, 1) + '</div>' : '')
    + (d.win ? '<div class="k-mh-w"><b class="n">' + d.win.l + '%</b>' + winBar(d.win, { mine: d.mine }) + '<b class="n">' + d.win.r + '%</b></div>'
      + (opt.draw === false ? '' : '<div class="k-mh-d">draw <span class="n">' + d.win.d + '%</span></div>') : '');
  const cls = 'k-mh' + (d.mine ? ' mine' : '') + (opt.card ? ' card-link' : '');
  if (opt.card) return '<a class="' + cls + '"' + (opt.id ? ' id="' + esc(opt.id) + '"' : '') + ' href="' + esc(d.href) + '" aria-label="' + esc(d.L.name + ' v ' + d.R.name) + ', open the matchup">' + inner.replace(/<div /g, '<span ').replace(/<\/div>/g, '</span>') + '</a>';
  return '<header class="' + cls + '"' + (opt.id ? ' id="' + esc(opt.id) + '"' : '') + '>' + inner + '</header>';
}
export function pinBar(d) {
  const side = (s, r, k) => '<span class="k-pin-t' + (r ? ' r' : '') + '">' + UI.crest(s.team, 20, { full: true }) + '<span><b>' + esc(s.name) + '</b>' + (d.live ? '<em><span class="n">' + esc(d.live.toPlay[k]) + '</span> to play</em>' : '') + '</span></span>';
  return '<div class="k-pin" aria-hidden="true"><div class="k-pin-in' + (d.mine ? ' mine' : '') + '">' + side(d.L, 0, 0) + '<b class="n k-pin-s' + (d.num.kind === 'proj' ? ' dec' : '') + '">' + numHTML(d.num) + '</b>' + side(d.R, 1, 1)
    + (d.win ? winBar(d.win, { mine: d.mine, thin: true }) : '') + '</div></div>';
}

/* ---------- RoleTag, FormChips ---------- */
export function roleWord(role) {
  if (!role) return '';
  if (role.key === 'starter') return 'STARTER';
  if (role.key === 'rotation') return 'ROTATION';
  if (role.key === 'fringe') return 'FRINGE';
  if (role.key === 'doubt') return 'DOUBT' + (role.chance != null ? ' ' + role.chance + '%' : '');
  return 'OUT';   /* injured, suspended, unavailable */
}
const ROLE_CLS = { starter: 'st', rotation: 'ro', fringe: 'fr', doubt: 'db' };
/* a Premier League club's badge in a light circle, the same atom as the sheets' (sheets/kit.js cb, class sk-cb): the
   club's code shows only when the badge is missing or fails to load */
export function clubBadge(club, px = 16) {
  const img = UI.badge(club, Math.round(px * .72)).replace(/onerror="([^"]*)"/, (m, a) => 'onerror="' + a + ';this.parentNode.classList.remove(\'im\')"');
  return '<span class="sk-cb' + (img ? ' im' : '') + '" style="width:' + px + 'px;height:' + px + 'px;font-size:' + Math.max(6, Math.round(px * .3)) + 'px" title="' + esc(UI.club(club)) + '"><em>' + esc(club || '') + '</em>' + img + '</span>';
}
export function roleTag(code, opt = {}) {
  const role = code && typeof code === 'object' ? code : playerRole(code);
  if (!role || (opt.exceptions && role.key === 'starter')) return '';
  const tip = role.label + (role.why ? ': ' + role.why : '');
  return '<span class="k-rt ' + (ROLE_CLS[role.key] || 'out') + '" title="' + esc(tip) + '">' + roleWord(role) + '</span>';
}
export const ptsCls = v => (v >= 6 ? 'c3' : v >= 3 ? 'c2' : 'c1');   /* the app's points scale: green 6 or more, amber 3 to 5, red 0 to 2 */
export function formChips(code, opt = {}) {
  const f = playerForm(code, FORM_N);
  if (!f.gws.length) return '';
  const chips = [];
  for (let i = f.gws.length; i < FORM_N; i++) chips.push('<i class="e"></i>');
  f.gws.forEach(g => chips.push(g.played ? '<i class="n ' + ptsCls(g.pts) + '">' + g.pts + '</i>' : '<i class="z">-</i>'));
  return '<span class="k-fc' + (opt.sm ? ' sm' : '') + '" role="img" aria-label="' + esc('Last ' + f.gws.length + ': ' + f.gws.map(g => g.played ? g.pts : 'did not play').join(', ')) + '">' + chips.join('') + '</span>';
}

/* ---------- event marks ----------
   The goal is a ball and the assist a boot, the look every football app shares (Parker, 5 Dec 2026: "a bit confused at
   first ... make it look more like FotMob but same size"); two or three of one kind repeat the mark, four or more show
   it once with the count. Drawn here, not taken from any app. */
const EV = {
  g: '<svg class="k-e g" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><circle class="bl" cx="12" cy="12" r="11"/><path class="pt" d="M12 8.3 15.52 10.86 14.17 14.99H9.83L8.48 10.86ZM12 3.4 14.78 2.29 14.66 1.33A11 11 0 0 0 9.34 1.33L9.22 2.29ZM20.18 9.34 22.09 11.65 22.97 11.23A11 11 0 0 0 21.33 6.17L20.37 6.35ZM17.05 18.96 15.45 21.49 16.12 22.2A11 11 0 0 0 20.43 19.07L19.96 18.22ZM6.95 18.96 4.04 18.22 3.57 19.07A11 11 0 0 0 7.88 22.2L8.55 21.49ZM3.82 9.34 3.63 6.35 2.67 6.17A11 11 0 0 0 1.03 11.23L1.91 11.65Z"/><path class="sm" d="M12 8.3V3.4M15.52 10.86 20.18 9.34M14.17 14.99 17.05 18.96M9.83 14.99 6.95 18.96M8.48 10.86 3.82 9.34"/></svg>',
  a: '<svg class="k-e a" width="14" height="9" viewBox="1 4.6 23 14.8" aria-hidden="true"><path d="M2.2 7C3.6 6.2 6 5.8 8.2 6.2 9.4 7.8 11.2 8.8 13.4 9.4 16.6 10.2 19.8 10.6 21.6 11.6 22.9 12.3 23.4 13.4 23.2 14.8L23 15.8H1.6C1.3 12.6 1.4 9.4 2.2 7ZM2.8 15.8H5.8L5.4 18.2H3.2ZM10.8 15.8H13.8L13.4 18.2H11.2ZM18.2 15.8H21.2L20.8 18.2H18.6Z"/></svg>',
  cs: '<svg class="k-e cs" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .8 10.6 2.4v3.4c0 2.7-1.9 4.5-4.6 5.4C3.3 10.3 1.4 8.5 1.4 5.8V2.4Z"/></svg>',
  hold: '<svg class="k-e hold" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.6 9.8 2.9v2.9c0 2.2-1.5 3.7-3.8 4.5C3.7 9.5 2.2 8 2.2 5.8V2.9Z"/></svg>',
  b: '<svg class="k-e b" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .7 7.6 4l3.7.4-2.8 2.5.8 3.6L6 8.7l-3.3 1.8.8-3.6L.7 4.4 4.4 4Z"/></svg>',
  yc: '<svg class="k-e yc" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="1.2" width="6" height="9.6" rx="1.3"/></svg>',
  rc: '<svg class="k-e rc" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="1.2" width="6" height="9.6" rx="1.3"/></svg>',
};
export function eventMarks(ev) {
  if (!ev) return '';
  const out = [], say = [];
  const add = (k, n, one, many) => { if (!(n > 0)) return; out.push(n > 3 ? EV[k] + '<em class="n">' + n + '</em>' : EV[k].repeat(n)); say.push(n > 1 ? n + ' ' + many : one); };
  add('g', ev.g, 'goal', 'goals'); add('a', ev.a, 'assist', 'assists');
  if (ev.cs) { out.push(EV.cs); say.push('clean sheet'); } else if (ev.hold) { out.push(EV.hold); say.push('clean sheet so far'); }
  if (ev.b > 0) { out.push(EV.b + '<em class="n">' + ev.b + '</em>'); say.push(ev.b + ' bonus'); }
  if (ev.rc > 0) { out.push(EV.rc); say.push('red card'); } else if (ev.yc > 0) { out.push(EV.yc); say.push('yellow card'); }
  return out.length ? '<span class="k-ev" role="img" aria-label="' + esc(say.join(', ')) + '">' + out.join('') + '</span>' : '';
}
export const bubble = b => (b ? '<span class="pb ' + b.cls + (b.tone ? ' ' + b.tone : '') + '">' + esc(b.txt) + '</span>' : '');

/* ---------- PlayerRow, the two-sided cell and row ---------- */
const openP = p => ' data-open="player:' + esc(p.Code) + '" role="button" tabindex="0"';
export function playerRow(p, opt = {}) {
  if (!p) return '';
  return '<div class="k-pr' + (opt.cls ? ' ' + opt.cls : '') + '"' + openP(p) + '>' + (opt.lead || '') + UI.face(p, 32)
    + '<div class="k-pr-m"><div class="k-pr-n"><b>' + esc(p.Player) + '</b>' + roleTag(p.Code, { exceptions: !opt.starter }) + (opt.extra || '') + '</div>'
    + (opt.sub || opt.marks ? '<span class="sub">' + (opt.sub || '') + (opt.marks || '') + '</span>' : '') + '</div>'
    + formChips(p.Code) + (opt.bubble ? bubble(opt.bubble) : opt.end || '') + '</div>';
}
export function playerCell(p, opt = {}) {
  const r = opt.side === 'r';
  if (!p) return '<div class="k-pc none' + (r ? ' r' : '') + '"></div>';
  return '<div class="k-pc' + (r ? ' r' : '') + '"' + openP(p) + '><span class="k-pc-n"><b>' + esc(p.Player) + '</b>' + roleTag(p.Code, { exceptions: !opt.starter }) + '</span>'
    + (opt.extra || opt.sub || opt.marks ? '<span class="k-pc-s">' + (opt.extra || '') + (opt.sub ? '<span class="sub">' + opt.sub + '</span>' : '') + (opt.marks || '') + '</span>' : '')
    + formChips(p.Code, { sm: true }) + '</div>';
}
export function pairRow(left, mid, right, opt = {}) {
  return '<div class="k-pp' + (opt.cls ? ' ' + opt.cls : '') + '">' + left + '<div class="k-pp-m">' + (mid && mid[0] || '<span></span>') + (mid && mid[1] || '<span></span>') + '</div>' + right + '</div>';
}

/* ---------- Head to head rows ---------- */
const LINK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2"/><path d="M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2"/></svg>';
function h2hSide(s, r) {
  if (!s) { const c = '<span class="k-hh-c"><i class="k-hh-e"></i></span>', i = '<span class="k-hh-i"></span>'; return '<div class="k-hh-s none' + (r ? ' r' : '') + '">' + (r ? i + c : c + i) + '</div>'; }   /* the blank sits where that side's card sits */
  const f = s.fig || { txt: '-', kind: 'pj' };
  const info = '<span class="k-hh-i"><b class="n k-hh-f ' + esc(f.kind) + '">' + esc(f.txt) + '</b>'
    + (s.opp ? '<span class="k-hh-o">' + clubBadge(s.opp.club, 14) + '<b>' + esc(s.opp.text) + '</b></span>' : s.none ? '<span class="k-hh-o">' + esc(s.none) + '</span>' : '')
    + (s.when || s.marks ? '<span class="k-hh-t' + (s.when && s.when.live ? ' lv' : '') + '">' + (s.when ? '<b>' + esc(s.when.t) + '</b>' : '') + (s.marks || '') + '</span>' : '')
    + (s.tag || '') + '</span>';
  const card = '<span class="k-hh-c">' + s.card + '</span>';
  return '<div class="k-hh-s' + (r ? ' r' : '') + '" data-open="player:' + esc(s.code) + '" role="button" tabindex="0" aria-label="' + esc(s.label || '') + '">' + (r ? info + card : card + info) + '</div>';
}
export function h2hRow(d) {
  return '<div class="k-hh' + (d.cls ? ' ' + d.cls : '') + '">' + h2hSide(d.l) + '<span class="k-hh-p"><b>' + esc(d.pos) + '</b>'
    + (d.link ? '<i class="k-hh-l" role="img" title="' + esc(d.link) + '" aria-label="' + esc(d.link) + '">' + LINK + '</i>' : '') + '</span>' + h2hSide(d.r, 1) + '</div>';
}
export function h2hHead(label, a, b) {
  const has = a != null && b != null, x = parseFloat(a), y = parseFloat(b);
  const fig = (v, lead) => (has ? '<b class="n' + (lead ? ' lead' : '') + '">' + esc(v) + '</b>' : '<b></b>');
  return '<div class="k-hh-h"><span class="k-hh-hs"><span class="k-hh-hn">' + esc(label) + '</span>' + fig(a, x >= y) + '</span><span class="k-hh-v">' + (has ? 'v' : '') + '</span><span class="k-hh-hs r">' + fig(b, y >= x) + '<span class="k-hh-hn"></span></span></div>';
}

/* ---------- FixtureRow ---------- */
export function fixtureRow(fx, opt = {}) {
  const tag = opt.tag || 'div';
  const mid = fx.score ? '<b class="n k-fx-sc">' + fx.score[0] + '<i>-</i>' + fx.score[1] + '</b>' : '<span class="n k-fx-ko">' + esc(fx.ko || '') + '</span>';
  const st = fx.state === 'live' ? '<span class="k-fx-st lv n">' + esc(fx.minute) + '’</span>' : fx.state === 'ft' ? '<span class="k-fx-st">FT</span>' : '';
  return '<' + tag + ' class="k-fx' + (fx.state ? ' ' + fx.state : '') + (opt.cls ? ' ' + opt.cls : '') + '"' + (opt.attrs ? ' ' + opt.attrs : '') + '>'
    + '<span class="k-fx-c">' + UI.badge(fx.home, 18) + '<b>' + esc(fx.home) + '</b></span><span class="k-fx-m">' + mid + st + '</span><span class="k-fx-c r"><b>' + esc(fx.away) + '</b>' + UI.badge(fx.away, 18) + '</span>'
    + (opt.end || '') + '</' + tag + '>';
}

/* ---------- CompareRow ---------- */
export function compareRow(label, a, b, opt = {}) {
  const f = opt.fmt || (v => String(Math.round(v)));
  const lead = a === b ? 0 : (opt.lowWins ? (a < b ? -1 : 1) : (a > b ? -1 : 1));
  const t = Math.abs(a) + Math.abs(b) || 1, wa = (100 * Math.abs(a) / t).toFixed(1), wb = (100 * Math.abs(b) / t).toFixed(1);
  const ca = opt.mine ? 'you' : lead < 0 ? 'hi' : 'lo', cb = opt.mine ? 'them' : lead > 0 ? 'hi' : 'lo';
  return '<div class="k-cr"><b class="n' + (lead < 0 ? ' lead' : '') + '">' + f(a) + '</b><div class="k-cr-m"><span>' + esc(label) + '</span>'
    + (opt.bar === false ? '' : '<span class="k-wb thin" aria-hidden="true"><i class="' + ca + '" style="width:' + wa + '%"></i><i class="' + cb + '" style="width:' + wb + '%"></i></span>') + '</div><b class="n' + (lead > 0 ? ' lead' : '') + '">' + f(b) + '</b></div>';
}

/* ---------- Seg, Pager ---------- */
export function seg(items, opt = {}) {
  const attr = opt.attr || 'k-seg';
  return '<div class="k-seg' + (opt.cls ? ' ' + opt.cls : '') + '" role="tablist"' + (opt.label ? ' aria-label="' + esc(opt.label) + '"' : '') + '>'
    + items.map(i => '<button type="button" role="tab" data-' + attr + '="' + esc(i.id) + '" aria-selected="' + !!i.on + '"' + (i.on ? ' class="on"' : '') + '>' + (i.lead || '') + esc(i.label) + '</button>').join('') + '</div>';
}
export function pager(opt) {
  const end = (o, r) => o ? '<a class="k-pg-a' + (r ? ' r' : '') + '" href="' + esc(o.href) + '">' + (r ? '' : CHEV_L) + '<span>' + esc(o.label) + '</span>' + (r ? CHEV_R : '') + '</a>' : '<span class="k-pg-a off"></span>';
  return '<nav class="k-pg" aria-label="Gameweeks">' + end(opt.prev) + '<b class="k-pg-c">' + esc(opt.cur) + '</b>' + end(opt.next, 1) + '</nav>';
}
