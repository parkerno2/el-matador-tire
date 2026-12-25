/* kit.js: the shared component kit (the redesign of 4 Dec 2026; Matchday is the first area built on it, the other tabs
   follow). Every component is a function that returns an HTML string; the styles are src/css/15-kit.css (classes k-*).
   A component takes plain data, never a page's own model, so any page can call it. Engine globals (D, TEAMS, SHORTOF,
   num, fin, ORD, mpxRecord) come from core.js as bare names; form and roles come from src/data/form.js.

   Colour (15-kit.css; design D, 7 Dec 2026): a team's colour is its crest, and with a palette on its lane as an accent
   (lane(): a stat row's 3 px tab, its half of a win bar, a faint wash on a hero card), you always white. A win bar is
   --bar-you v --bar-them when you are in it, else --bar-lead (the favourite) v --bar-trail, unless the card hands it
   the two lanes (--mcL, --mcR). Results are --win, --loss, --draw. Interaction is --acc with --acc-tx.

   Type (the second review, 5 Dec 2026; design D): every text is one of the five roles of 02-components.css (.t-sec
   section, .t-lab label, .t-meta meta, .t-fig figure, .t-sfig small figure) or chrome (the page title, pills, chips,
   circles, the Plate cards). One line, one baseline: a line that mixes roles aligns on the baseline; only crests,
   circles, chips and chevrons are centred. White is the subject, the one grey (--tx2) is context: in a win chance the
   leader is white and the trailer grey, yours too (colour only for win, loss and live); both scores white, and in a
   result the losing one regular weight (.lost). A record is "4-0-9", a small figure, on the name's baseline.

   THE COMPONENTS AND THEIR INPUTS

   box(opt)                         The bounded box (wave 11; Parker: "clear swim lanes for information, bounded boxes"):
     every screen is a stack of these. A card (E1, the card level) with a header that says what it is, then its body.
     opt.title  the header (a section label)      opt.count a number beside it      opt.link { label, href } or
     opt.aside  (HTML) on the header's right      opt.body  the box's content (HTML: boxRows, or a .k-box-p block)
     opt.foot   a meta line under a hairline       opt.hero  the screen's one hero (E2: lifted most, the raised surface)
     opt.id, opt.cls, opt.label (aria-label; a box without a title should have one). No title: no header.
   boxRow(o)                        One row of a box, in fixed zones so every screen lines up the same way:
     [lane tab][lead][identity ......][figure][context]. The lane tab is the manager's 3 px crest tab (o.team; you white).
     o.lead     HTML before the identity, centred (a crest, a face, a rank)
     o.name     the identity's label (text; o.nameHTML for markup)   o.sub   a meta line under it (HTML)
     o.fig      the figure (text), a .t-fig (o.small: .t-sfig; o.lost: a losing score's regular weight); o.figHTML for
                markup; on the name's baseline, right-aligned in a column of its own (o.figW: its min width, px)
     o.ctx      HTML after the figure, centred (form, a chip, a result circle; a chevron for a link)
     o.href (an a) or o.open (a data-open value: a button)    o.you (your row: white tab, a step lighter)   o.cls, o.label
   tab(team)                        The crest lane: ' style="--mc:<lane>"' for any row that carries class k-lane (a 3 px
     tab in the manager's colour at the row's left edge, 15-kit.css); '' for an unknown team. lane(team) is the colour.

   section(title, opt)              The head of a section: the one section header style (.t-sec on a 32 px line).
     opt.count   a number beside the title ("To do 3")          opt.link  { label, href } on the right
     opt.aside   quiet text on the right (HTML)                 opt.id    an id for the head (anchors)

   statePill(opt)                   The one home of the deadline and the week's state (the app bar): UI.statePill,
     the one builder every page's top row uses. Reads UI.weekState(), the one function that decides the week: before the
     deadline the day, time and countdown, compact with the lock for the word ("SAT 11AM · 3D"; within 24 hours the time
     alone, "11AM · 19H"), opt.full (Home) with the word ("DEADLINE SAT 11AM · 3D"); then LOCKED, LIVE, PROVISIONAL,
     FINAL, the state words alone on every page. Carries data-k-pill ("full" or "1"), so a timer redraws it as it was;
     UI.fitBar() drops the word, then the countdown, when the row has no room (the title is never covered).

   appBar(opt)                      The page's top row: back, title, state pill, search, your crest.
     opt.title   the h1                    opt.back  an href: a back chevron before the title (a pushed page)
     opt.search  false leaves the search button out (pushed pages)      opt.pill  statePill's opt

   formStrip(team, opt)             A manager's league position and last five results: "1st W W L W W", latest on
     the right. From mpxRecord(team).pos and teamForm(team, 5). The app's one form indicator (the consistency pass,
     5 Dec 2026): solid circles, a white letter, no outlined variant; every team's form on every screen is this.
     opt.side 'r' mirrors it (the position at the right end)    opt.pos false leaves the position out
     opt.sm the 15 px circles of a table row (the League table)
   resultDot(res)                   One result as the FormStrip draws it (W, D or L in its circle): a results list.

   winBar(win, opt)                 win = { l, d, r } in percent.   opt.mine: you v them, else the favourite (leader) v the
     other (trailer). 6 px, the two sides split by a 2 px gap (no draw notch; the draw has its own line in the header)

   matchupCard(d, opt)              The one matchup card (wave 11): Home's hero (opt.hero: your matchup), Home's other
     matchups and the Gameweek screen's rows (compact); it expands in place to the More panel, whose rows follow the
     week's state (MORE_ORDER). Documented where it is defined.
   matchupRow(d, opt)               One matchup as a row (the Gameweek screen; opt.compact draws matchupCard instead).
   matchupHeader(d, opt)            The same anatomy at header size (the Matchup page, Home's own card).
     d = { href, mine, kicker, L, R, num, win, live }
       kicker the eyebrow: text, or its parts ([derby, series]) for the header, which breaks a line only between them
       L, R   { team, name (the short name), mgr, you, rec (the record "4-0-9"; read from the table when left out) }
       num    { l, r, kind }: kind 'proj' (a projection, labelled, quiet), 'live', 'final' (the trailer quiet), 'vs' (no numbers)
       win    { l, d, r } or null
       live   { proj: [l, r], toPlay: [l, r] } or null: the projected final and the players to play under each side
     A projection is never drawn like a score (Parker, 5 Dec 2026): a live or final score is a figure, the leader white
     and the trailer grey; a projection is a small figure, grey, with its label kept.
     matchupRow opt:     tag 'a' (default) or 'div'; form false leaves the FormStrips out; cls (extra classes);
                         compact: true is the short row (Home's other matchups, about 60 px): crest, first name and the
                         score on one line, each side's five results under it with no position, the win bar between
                         them, no record, no projected final or players to play, a derby's name as a small caps line
                         above. The full row (Gameweek) carries the record on the name line: "Dec 4-0-9", mirrored
                         "9-0-4 Ravi"; the record goes under the name when the line has no room
     matchupHeader opt:  nav { i, n, prev, next } draws the arrows and "1 of 4"; aside (HTML, the kicker's right end);
                         card: true makes the whole header one link to d.href; id; cls (extra classes); draw false hides
                         the draw chance, which shows only when it is 10% or more; form false leaves the FormStrips
                         out (a past matchup, wave 14: today's form would read as that week's). The Matchup page's header: the
                         crest, the full team name (two lines at most, never cut), the manager line under it with the
                         record ("Dec · 4-0-9"), the form. The card (Home, My team, the manager sheet): the crest, the
                         first name with the record ("Dec 4-0-9", mirrored "9-0-4 Ravi"), the form
   pinBar(d)                        The header's 56 px stand-in once it has scrolled away (aria-hidden; the page shows it,
     solid, once it has stuck at the top: its box ends where the header does, so it sticks just as the view switch under
     it does, and the two never overlap; the hands-on review of 8 Dec 2026).
   matchupHref(f)                   The address of a matchup's page (wave 14): this gameweek's Matchup page
     (#/matchday/matchup/<i>), a finished one of an earlier gameweek its past matchup page (#/matchday/matchup/<gw>/<i>,
     pages/matchday/past.js); '' for a gameweek still to come. f is a row of H2H Fixtures (D.fx).

   clubBadge(club, px)              A Premier League club's badge in a light circle (class sk-cb), its code when no badge.
   roleTag(code, opt)               STARTER (quiet), ROTATION (amber), RETURNING (amber, as ROTATION: not an alarm),
     FRINGE (neutral), DOUBT 75% (amber), OUT (red), the app's one chip (.chip) in its tones, from playerRole(code).
     opt.exceptions: nothing for a starter (the chip under a pitch card). roleWord(role) is the label alone.
   formChips(code, opt)             A player's points in each of his last five gameweeks (playerForm(code, 5)), oldest
     first; a dash for a gameweek without minutes. opt.sm: the small size (two-sided rows). FORM_N is the 5.
   eventMarks(ev)                   Small marks for a live or finished line, 12 px high: ev = { g, a, cs, hold, b, yc, rc }
     (goals, assists, clean sheet kept, clean sheet holding, bonus, yellow, red). The ball, the boot and the cards are
     SVG; the clean sheet and the bonus are text marks ("CS", "B2"), never a shield or a star. Never emoji.
   bubble(b)                        The points bubble of a row: b = { cls: 'pj' | 'lv' | 'bk', txt } (projected, live, banked).

   playerRow(p, opt)                One player on a full-width row: face, name, RoleTag, a sub line, FormChips, bubble.
     p: a roster row (Code, Player, Club, Pos)     opt.sub (HTML under the name)   opt.bubble   opt.marks (HTML)
     The RoleTag shows the exceptions only (a starter is the default); opt.starter: true shows STARTER too.
     opt.lead (HTML before the face, a crest)      opt.extra (HTML after the RoleTag: a sub chip)   opt.end   opt.cls
   playerCell(p, opt)               One player as half of a two-sided row: name and RoleTag, a sub line, FormChips.
     opt.side 'r' mirrors it        opt.sub   opt.marks   opt.extra (HTML after the RoleTag: a sub chip)
   pairRow(left, mid, right, opt)   A two-sided row: a cell, the two figures, a cell. mid = [htmlL, htmlR].
   h2hRow(d)                        One slot of a head to head: a card and its figure, the spine, the figure and the card
     of the other side (the Matchup page's Head to head view and its bench).
     d = { pos, l, r, link, cls }
       pos    the spine's label on a bench: GK, 1, 2, 3 (the sub order); none in the XI, where the line's head names it
              and the spine stays narrow, its width given to the two sides
       l, r   a side, or null for a blank slot (the other side has more players there): a quiet outline, no figure
              { code, label (the aria-label), card (HTML: the card, UI.plateMini with noBubble),
                fig: { txt, kind: 'pj' a projection, quiet | 'lv' live points | 'bk' final points },
                opp: { club, text } the opponent as "SUN (H)" with the club's badge, or none: 'No match',
                when: { t, live } the minute or FT, marks (HTML: eventMarks), tag (HTML: a RoleTag or a chip) }
       link   a title: the two players are in the same Premier League match on opposite sides (a link mark on the spine)
       cls    'bn' for a bench row (the figures quiet: they do not count)
   h2hHead(label, a, b, opt)        The slim row above a group of h2hRows, on one baseline: the line's name on the left,
     each side's subtotal over its column of figures, "v" on the spine ("DEFENCE 12 v 5"). a, b: text (the leader
     white, the trailer grey), or null for a head without figures (the bench). opt.pj: the subtotals are projections
     (both grey). No projected remainder: a "+3.6" after the points read as arithmetic (the second review).
   fixtureRow(fx, opt)              One Premier League fixture on one line: "CHE v LIV" with the kick-off, or the score
     and the minute. fx = { home, away, ko (text), score: [h, a] or null, state: '' | 'live' | 'ft', minute }
     opt.attrs (HTML attributes: a button's data-*)   opt.end (HTML at the right end)   opt.tag
   compareRow(label, a, b, opt)     Left value, label over a split bar, right value. a, b numbers; opt.fmt formats them;
     opt.lowWins; opt.bar false leaves the bar out; opt.mine picks the bar colours as winBar does.
   seg(items, opt)                  A segmented control. items [{ id, label, on }]; opt.attr names the data attribute
     each button carries (data-<attr>="<id>"); opt.label is the aria-label.
   pager(opt)                       Previous, current, next: opt = { prev: { label, href }, cur, next: { label, href } }.
   xiChip(plan)                     The eleven's state before the deadline (wave 16): LIKELY XI, the app's neutral chip
     (FPL keeps lineups private until the deadline, so the eleven drawn is the likely one), or with plan true YOUR PLAN in
     the accent (your own plan, kept on this phone: src/plan.js). Its aria-label says what it means; no line explains it.
     The page draws it only while UI.weekState() is 'pre': My team > Lineup under the toolbar, the Matchup page's Pitch
     beside the formation and its Head to head over each side, the manager sheet's Lineup beside the formation. */
import * as UI from './ui.js';
import { playerForm, playerRole, teamForm } from './data/form.js';

const esc = UI.esc;
export const FORM_N = 5;
const CHEV_L = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const CHEV_R = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

/* ---------- a manager's colour as an accent (design D, 7 Dec 2026) ----------
   His crest's mark one notch quieter for the navy (palette.js: a slot's fourth colour, its lane, through
   UI.teamColors): the 3 px tab on a stat-sheet row, his half of a win bar, the faint wash on a hero card; never a band
   along a matchup card's sides, never a fill, never text. You are white (var(--you)) whatever your crest; a purple
   crest's lane is a cool silver-blue and a white crest's its steel, so nobody else is ever white. '' for an unknown
   team or with no palette on (the bars keep their lead and trail colours) */
export function lane(team) {
  if (!team || typeof TEAMS === 'undefined' || !TEAMS[team] || !UI.palOn()) return '';
  if (team === UI.you()) return 'var(--you)';
  try { return UI.teamColors(team).lane || ''; } catch (e) { return ''; }
}
/* the style attribute that hands the two lanes of a face-off to its win bar (and the hero's wash) */
const lanes = (a, b) => { const x = lane(a), y = lane(b); return x || y ? ' style="' + (x ? '--mcL:' + x + ';' : '') + (y ? '--mcR:' + y + ';' : '') + '"' : ''; };

/* ---------- the crest lane (wave 11): a 3 px tab in the manager's colour on every manager row app-wide ---------- */
export const tab = team => { const c = lane(team); return c ? ' style="--mc:' + c + '"' : ''; };

/* ---------- Box and BoxRow: the bounded box and its zones (wave 11) ---------- */
export function box(opt = {}) {
  const link = opt.link ? '<a class="k-box-a" href="' + esc(opt.link.href) + '">' + esc(opt.link.label) + CHEV_R + '</a>' : opt.aside ? '<span class="k-box-s t-meta">' + opt.aside + '</span>' : '';
  const head = opt.title ? '<header class="k-box-h"><h2 class="t-sec">' + esc(opt.title) + (opt.count != null ? ' <span class="k-sec-n">' + esc(opt.count) + '</span>' : '') + '</h2>' + link + '</header>' : '';
  return '<section class="k-box' + (opt.hero ? ' hero' : '') + (opt.cls ? ' ' + opt.cls : '') + '"' + (opt.id ? ' id="' + esc(opt.id) + '"' : '') + (opt.label ? ' aria-label="' + esc(opt.label) + '"' : '') + '>'
    + head + '<div class="k-box-b">' + (opt.body || '') + '</div>' + (opt.foot ? '<footer class="k-box-f t-meta">' + opt.foot + '</footer>' : '') + '</section>';
}
export function boxRow(o = {}) {
  const tag = o.href ? 'a' : 'div';
  const attrs = (o.href ? ' href="' + esc(o.href) + '"' : o.open ? ' data-open="' + esc(o.open) + '" role="button" tabindex="0"' : '') + (o.label ? ' aria-label="' + esc(spoken(o.label)) + '"' : '');
  const fig = o.figHTML != null ? o.figHTML : o.fig != null && o.fig !== '' ? '<b class="' + (o.small ? 't-sfig' : 't-fig') + (o.lost ? ' lost' : '') + '">' + esc(o.fig) + '</b>' : '';
  const style = (o.team ? (lane(o.team) ? '--mc:' + lane(o.team) + ';' : '') : '') + (o.figW ? '--k-fw:' + (+o.figW) + 'px;' : '');
  return '<' + tag + ' class="k-row k-lane' + (o.you ? ' you' : '') + (o.cls ? ' ' + o.cls : '') + '"' + (style ? ' style="' + style + '"' : '') + attrs + '>'
    + (o.lead ? '<span class="k-row-l">' + o.lead + '</span>' : '')
    + '<span class="k-row-i"><b class="t-lab">' + (o.nameHTML != null ? o.nameHTML : esc(o.name || '')) + '</b>' + (o.sub ? '<span class="t-meta">' + o.sub + '</span>' : '') + '</span>'
    + '<span class="k-row-f">' + fig + '</span>'
    + (o.ctx ? '<span class="k-row-c">' + o.ctx + '</span>' : '')
    + '</' + tag + '>';
}

/* ---------- Section ---------- */
export function section(title, opt = {}) {
  /* the count is part of the header ("TO DO 3"), in its own type, so the line has one baseline */
  return '<div class="k-sec"' + (opt.id ? ' id="' + esc(opt.id) + '"' : '') + '><h2 class="t-sec">' + esc(title) + (opt.count != null ? ' <span class="k-sec-n">' + esc(opt.count) + '</span>' : '') + '</h2>'
    + (opt.link ? '<a class="k-sec-a" href="' + esc(opt.link.href) + '">' + esc(opt.link.label) + CHEV_R + '</a>' : opt.aside ? '<span class="k-sec-s t-meta">' + opt.aside + '</span>' : '') + '</div>';
}

/* ---------- StatePill ---------- */
export function statePill(opt) { return UI.statePill(opt); }

/* ---------- AppBar ---------- */
/* opt.state (wave 17): a page that has a state of its own hands over its own pill's HTML in place of the gameweek's
   ('' for none); every other page leaves it out and gets the gameweek's pill as before */
export function appBar(opt = {}) {
  const me = UI.you();
  return '<header class="phead k-bar' + (opt.back ? ' k-pushed' : '') + '"><div class="abar">'
    + '<div class="pt">' + (opt.back ? '<a class="k-back" href="' + esc(opt.back) + '" aria-label="Back">' + CHEV_L + '</a>' : '') + '<h1 class="pt-t">' + esc(opt.title || '') + '</h1></div>'
    + '<span class="k-sp">' + (opt.state == null ? statePill(opt.pill) : opt.state) + '</span>'
    + (opt.search === false ? '' : '<button class="ib" data-open="search" aria-label="Search players">' + UI.icon('search', 16, 'var(--tx2)', 2.2) + '</button>')
    + '<button class="me" data-open="menu" aria-label="' + (me ? esc(me) + ', settings' : 'Settings') + '">' + (me ? UI.crest(me, 32) : '<span class="ib">' + UI.icon('gear', 16, 'var(--tx2)') + '</span>') + '</button>'
    + '</div></header>';
}

/* ---------- FormStrip ---------- */
export function formStrip(team, opt = {}) {
  if (UI.isAvgT(team)) return '';   /* the average team has no form of its own (an odd league) */
  const rec = typeof mpxRecord === 'function' ? mpxRecord(team) : null;
  const res = teamForm(team, FORM_N);
  const pos = opt.pos !== false && rec && rec.played ? ORD(rec.pos) : '';
  if (!res.length && !pos) return '';
  const chips = [];
  for (let i = res.length; i < FORM_N; i++) chips.push('<i class="e"></i>');
  res.forEach(r => chips.push('<i class="' + r.res.toLowerCase() + '">' + r.res + '</i>'));
  const label = (pos ? pos + ', ' : '') + (res.length ? 'last ' + res.length + ': ' + res.map(r => r.res).join(' ') : 'no results yet');
  const p = pos ? '<b class="t-sfig">' + pos + '</b>' : '';
  return '<span class="k-fs' + (opt.side === 'r' ? ' r' : '') + (opt.sm ? ' sm' : '') + '" role="img" aria-label="' + esc(label) + '">' + (opt.side === 'r' ? '' : p) + '<span class="k-fs-c">' + chips.join('') + '</span>' + (opt.side === 'r' ? p : '') + '</span>';
}
const RES_WORD = { W: 'won', D: 'drew', L: 'lost' };
export function resultDot(res) {
  const r = String(res || '').toUpperCase();
  if (!RES_WORD[r]) return '';
  return '<i class="k-rd ' + r.toLowerCase() + '" role="img" aria-label="' + RES_WORD[r] + '">' + r + '</i>';
}

/* ---------- WinBar ---------- */
/* 6 px everywhere, the two sides split by a 2 px gap (the second review, 5 Dec 2026: no draw notch; the 3 px bars of the
   other matchups let a 13% side disappear): you white v them #6F82B5 in your matchup, the leader white v the trailer
   #6F82B5 in the others. Each side keeps 3 px however small its chance */
export function winBar(win, opt = {}) {
  if (!win) return '';
  const lead = win.l >= win.r;
  const a = opt.mine ? 'you' : lead ? 'lead' : 'trail', b = opt.mine ? 'them' : lead ? 'trail' : 'lead';
  return '<span class="k-wb" aria-hidden="true"><i class="' + a + '" style="flex-grow:' + (+win.l || 0) + '"></i><i class="' + b + '" style="flex-grow:' + (+win.r || 0) + '"></i></span>';
}
/* a win chance's colour: yours green at 55% or more, red at 45% or less, white between; anyone else's white when it
   leads, grey when it trails (the second review: colour follows meaning, not side) */
export function winCls(win, k, mine) {
  /* design D (7 Dec 2026): colour only for win, loss and live; a chance is neither, so yours reads like anyone's */
  const v = k ? win.r : win.l, o = k ? win.l : win.r;
  return v >= o ? '' : 'lo';
}
/* the win chance as a line: the figures either side, the bar under its label (the first-look review, 7 Dec 2026: a
   bare percentage read as anything) */
const winLine = (win, mine, cls) => '<' + cls.tag + ' class="' + cls.c + '"><b class="t-sfig ' + winCls(win, 0, mine) + '">' + win.l + '%</b><span class="k-wl"><em class="t-sec">Win chance</em>' + winBar(win, { mine }) + '</span><b class="t-sfig ' + winCls(win, 1, mine) + '">' + win.r + '%</b></' + cls.tag + '>';
/* the record a name line carries: "4-0-9", always three parts */
export function recOf(team) {
  if (UI.isAvgT(team)) return '';   /* the average team keeps no record */
  const r = typeof mpxRecord === 'function' ? mpxRecord(team) : null;
  return r && r.played ? r.w + '-' + r.d + '-' + r.l : '';
}

/* ---------- MatchupRow, MatchupHeader ---------- */
/* live and at full time both scores are white (Parker, 6 Dec 2026: "keep both scores light"; the trailer's had gone grey,
   which dimmed your own score whenever you were behind); a projection is grey */
/* design D (7 Dec 2026; Parker: "if I lost to Owen 37 to 60, my 37 should not be bold"): in a result (final, or
   provisional) the losing score is regular weight (.lost), the winner's bold, both white; a draw is bold on both sides.
   A live score is not a result yet: both bold */
const lostL = n => (n.kind === 'final' || n.kind === 'prov') && val(n.l) < val(n.r), lostR = n => (n.kind === 'final' || n.kind === 'prov') && val(n.r) < val(n.l);
/* one half of a score: regular weight when it lost, the one red when it is below zero (src/ui.js, 19 Dec 2026; a team
   whose only man on the pitch has been sent off is on \u22122, and the hyphen between the halves is not its sign) */
const halfCls = (n, lost, txt) => { const c = (lost ? 'lost' : '') + (n.kind !== 'proj' ? negCls(txt) : ''); return c ? ' class="' + c.trim() + '"' : ''; };
/* the kit writes the figure itself (minus): a caller that hands it a raw "-3" is drawn like every other */
const numHTML = n => { if (n.kind === 'vs') return '<span class="k-vs">v</span>'; const l = minus(n.l), r = minus(n.r);
  return '<span' + halfCls(n, lostL(n), l) + '>' + esc(l) + '</span><i>-</i><span' + halfCls(n, lostR(n), r) + '>' + esc(r) + '</span>'; };
/* Parker's change 4 (7 Dec 2026): once the week is over (provisional or final) each score is joined by what was
   projected for him at the deadline, light grey, so a glance says who beat his projection; it stays until the next
   gameweek takes over. d.frozen: { l, r } (model.js frozenProj), or null */
const frozenOn = d => !!(d.frozen && (d.num.kind === 'final' || d.num.kind === 'prov'));
/* the full row (the Gameweek screen) says it where the live line was, under each side: "proj 39.4" (a record that wraps
   under its name would otherwise share a line with a projection under the score) */
const frozenLine = (d, k) => '<span class="k-lv t-meta' + (k ? ' r' : '') + '">proj <b>' + esc(k ? d.frozen.r : d.frozen.l) + '</b></span>';
const frozenHTML = d => (frozenOn(d) ? '<span class="k-fz" aria-label="' + esc('projected ' + minus(d.frozen.l) + ' to ' + minus(d.frozen.r)) + '"><b>' + esc(minus(d.frozen.l)) + '</b><em>proj</em><b>' + esc(minus(d.frozen.r)) + '</b></span>' : '');
const numLabel = d => d.num.kind === 'vs' ? '' : (d.num.kind === 'proj' ? 'projected ' : '') + minus(d.num.l) + ' to ' + minus(d.num.r);
/* a score's figures: a projection quiet (pj), a live or final score a figure */
const numCls = n => 'n' + (n.kind === 'proj' ? ' pj' : '');
/* one meta line: the numbers in the sentence's own font at 600, so nothing jumps off the baseline ("proj 43.7 · 7 to play") */
const liveLine = (d, k) => '<span class="k-lv t-meta' + (k ? ' r' : '') + '">proj <b>' + esc(d.live.proj[k]) + '</b><u>·</u><b>' + esc(d.live.toPlay[k]) + '</b> to play</span>';
/* a name line: the name and its record on one baseline; mirrored on the right ("9-0-4 Ravi"); the record wraps under the
   name when the line has no room, never cut */
const nameLine = (name, rec, cls) => '<span class="k-nm' + (cls ? ' ' + cls : '') + '"><b class="t-lab">' + esc(name) + '</b>' + (rec ? '<span class="t-sfig">' + esc(rec) + '</span>' : '') + '</span>';
const recFor = s => (s.rec != null ? s.rec : recOf(s.team));

/* ---------- MatchupCard (design D, 7 Dec 2026; wave 11: the one card): your matchup on Home (hero), each other
   matchup on Home and on the Gameweek screen (compact) ----------
   One anatomy at two sizes, in fixed lanes so every card lines up: [crest][name][score][name][crest], the form under
   each name, and the score's hyphen on the card's centre line (each half of the score the same width). Barlow for
   every figure (the audit, 7 Dec 2026: the hero's win chance was Barlow 17/600 and the compact card's Archivo 13/600).
   The hero (E2, the most light on the screen): the crest with "You" on your side, the first name (18/600), a context
   line (record · place), the form on its own row, then a recessed table: the value left, its label in the centre lane,
   the value right ("3  TO PLAY  3", "29.6  PROJECTED  31.2", "33%  WIN CHANCE  60%" and the win bar in the two
   managers' colours). The compact card (E1, one step quieter: 28 px score, 15 px names): its foot says who is still
   to play on each side with the derby's name between them, then the win chance beside a 4 px bar in the two colours.
   Every card expands in place (Parker's change 1): More opens the matchup's own rows, by the week's state, then Full
   matchup; the top of the card (names, score, form) still opens the Matchup page. src/pages/matchday.js toggles .open
   (data-md-more) and remembers it for the visit (home.js OPEN).
   d = rowData (pages/matchday/model.js): { i, href, mine, kicker, L, R, num, win, live, frozen, ph, xt, more }.
   opt: hero (your matchup), open, id, rec (compact: the record on each name line, "Dec 4-0-9"), more: false (no
   table and no More: a week with nothing to open)

   THE MORE PANEL (wave 11, the audit's item 2: "More shows only the head-to-head wins"). Its rows follow the week's
   state, in this order, each a two-sided row on the card's well (no crest-lane tabs at the well's edges since 8 Dec
   2026: every player carries his club's badge instead):
     pre    In form (the top two of each XI over the last five), Biggest projection (each side), Doubts (by role),
            the series on one line
     live   Playing now, Still to come, Top scorer so far, Bench points
     final  Top scorer (each side), Score v projection, Bench points, the series on one line
   d.more = { rows: { <id>: row } }, ids as MORE_ORDER names them; a row left out is not drawn. A row is one of:
     { l, r }                      two figures (text): "3  PLAYING NOW  2"
     { l: [p, ..], r: [p, ..] }    players a side, p = { name, fig, code, club }: the label on its own line over the
                                   two sides, then one line each, his club's badge, the name and its figure, the code
                                   making it open the player sheet ("IN FORM" over "[ARS] Saka 32 ... 41 Palmer [CHE]");
                                   p.club is his club's code (from the player's own row when left out); p.role (a
                                   playerRole) puts its chip where the figure goes (Doubts); an empty side says None
     { text }                      one line across the well (the series: "You lead 5-4")
     label                         optional: the row's label in place of MORE_LABEL's
   Without d.more the card reads what d already carries: the series, Playing now, Still to come, Bench points and
   Score v projection (moreOf below); Matchday's model.js (moreRows) fills every row, and rowData hands it over. */
export const MORE_ORDER = {
  pre: ['inform', 'proj', 'doubts', 'series'],
  live: ['playing', 'toCome', 'top', 'bench'],
  final: ['top', 'vsProj', 'bench', 'series'],
};
export const MORE_LABEL = { inform: 'In form', proj: 'Biggest projection', doubts: 'Doubts', series: 'Series', playing: 'Playing now', toCome: 'Still to come', top: 'Top scorer', bench: 'Bench points', vsProj: 'Score v projection' };
/* the week's state for a card: pre (deadline ahead or locked), live, final (provisional or final) */
export const moreState = d => (d.ph === 'live' ? 'live' : d.ph === 'prov' || d.ph === 'ft' || (d.num && (d.num.kind === 'final' || d.num.kind === 'prov')) ? 'final' : 'pre');
const sgn = UI.sgn, val = UI.val, minus = UI.minus, int = UI.int, negCls = UI.negCls, spoken = UI.spoken;   /* one home for a written number (ui.js, 19 Dec 2026) */
/* what a card can say from its own data (rowData), before model.js hands it the rest */
export function moreOf(d) {
  const x = d.xt || {}, st = moreState(d), rows = {};
  if (x.series) rows.series = { text: x.series };
  if (st === 'live') {
    if (x.playing) rows.playing = { l: String(x.playing[0]), r: String(x.playing[1]) };
    if (d.live) rows.toCome = { l: String(d.live.toPlay[0]), r: String(d.live.toPlay[1]) };
  }
  if (x.bench && st !== 'pre') rows.bench = { l: minus(String(x.bench[0])), r: minus(String(x.bench[1])), pts: true };   /* points: below zero they wear the one red */
  if (st === 'final' && d.frozen && d.num && d.num.kind !== 'vs' && d.num.kind !== 'proj') rows.vsProj = { l: sgn(val(d.num.l) - val(d.frozen.l)), r: sgn(val(d.num.r) - val(d.frozen.r)) };
  return { rows };
}
const cmpRow = (label, a, b, cls, pts) => {
  const x = val(a), y = val(b);
  const lo = (v, o) => (!isNaN(v) && !isNaN(o) && v < o ? ' lo' : '');
  /* pts: the two figures are points (Bench points), so one below zero wears the one red; a signed difference never does */
  const ng = v => (pts ? negCls(v) : '');
  return '<span class="k-xr' + (cls ? ' ' + cls : '') + '"><b class="n' + lo(x, y) + ng(a) + '">' + esc(a) + '</b><em>' + esc(label) + '</em><b class="n' + lo(y, x) + ng(b) + '">' + esc(b) + '</b></span>';
};
/* one side's players: a line each, his club's badge, the name (a label) and its figure (a small figure), mirrored on the
   right, the badge at the card's edge as the fixture bands carry theirs; p.role (a playerRole) puts the role's chip
   where the figure goes (Doubts); a side with nobody says None (wave 11, Matchday), the average team's side (null, an odd
   league) nothing. 8 Dec 2026 (Parker, on the crest-lane bars down both sides: "it should probably be either their image
   or their club, probably their club"): the club's
   badge (clubBadge: the light circle, the club's code when the badge is missing), sized to the 22 px line. The badge
   and the name hold together (k-xpn), so a chip that goes under the name (UI.fitMore) starts where the name does */
export const MORE_BADGE = 18;
const clubOfP = p => p.club || (p.code && typeof UI.player === 'function' ? (UI.player(p.code) || {}).Club : '') || '';
const morePl = (list, r) => '<span class="k-xs' + (r ? ' r' : '') + '">' + (list === null ? '' : (list || []).length ? list.map(p => {
  const fg = p.fig == null ? '' : minus(p.fig), f = p.role ? roleTag(p.role) : '<b class="t-sfig' + negCls(fg) + '">' + esc(fg) + '</b>';
  const c = clubOfP(p), bd = c ? clubBadge(c, MORE_BADGE) : '', nm = '<b class="t-lab">' + esc(p.name) + '</b>';
  const who = '<span class="k-xpn">' + (r ? nm + bd : bd + nm) + '</span>';
  return '<span class="k-xp"' + (p.code ? ' data-open="player:' + esc(p.code) + '" role="button" tabindex="0"' : '') + '>' + (r ? f + who : who + f) + '</span>'; }).join('') : '<span class="k-xn t-meta">None</span>') + '</span>';
function moreRow(id, row, st) {
  const label = row.label || (id === 'top' && st === 'live' ? 'Top scorer so far' : MORE_LABEL[id] || id);
  if (row.text != null) return '<span class="k-xr ln one" data-more="' + esc(id) + '"><em>' + esc(label) + '</em><b class="t-meta">' + esc(row.text) + '</b></span>';
  if (Array.isArray(row.l) || Array.isArray(row.r)) return '<span class="k-xr ln pl" data-more="' + esc(id) + '">' + morePl(row.l, 0) + '<em>' + esc(label) + '</em>' + morePl(row.r, 1) + '</span>';
  return cmpRow(label, row.l, row.r, 'ln', !!row.pts).replace('<span class="k-xr ln">', '<span class="k-xr ln" data-more="' + esc(id) + '">');
}
/* the base rows: to play and projected while it is live, the win chance (and its bar) while it is open */
function cmpBase(d) {
  return (d.live ? cmpRow('To play', d.live.toPlay[0], d.live.toPlay[1]) + cmpRow('Projected', d.live.proj[0], d.live.proj[1]) : '')
    + (d.win ? cmpRow('Win chance', d.win.l + '%', d.win.r + '%', 'win') + '<span class="k-xb">' + winBar(d.win, { mine: d.mine }) + '</span>' : '');
}
/* the rows More opens, by the week's state (MORE_ORDER), then the way into the full page */
function cmpMore(d) {
  const st = moreState(d), m = d.more || moreOf(d), rows = (m && m.rows) || {};
  return MORE_ORDER[st].filter(id => rows[id]).map(id => moreRow(id, rows[id], st)).join('')
    + (d.href ? '<a class="k-xf" href="' + esc(d.href) + '"><span>Full matchup</span>' + CHEV_R + '</a>' : '');
}
const XP_TOGGLE = (i, open) => '<button type="button" class="k-mc-tg" data-md-more="' + esc(i) + '" aria-expanded="' + !!open + '" aria-controls="k-xt-' + esc(i) + '"><span class="k-mc-m">More</span><span class="k-mc-l">Less</span>'
  + '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>';
export function matchupCard(d, opt = {}) {
  const hero = !!opt.hero, open = !!opt.open, i = d.i != null ? d.i : 0, canMore = opt.more !== false;
  const aria = d.L.name + ' v ' + d.R.name + (numLabel(d) ? ', ' + numLabel(d) : '') + (d.href ? ', open the matchup' : '');
  /* a projection is labelled where the frozen projection sits once the week is over (never drawn like a score) */
  const score = '<b class="' + numCls(d.num) + ' k-sc">' + numHTML(d.num) + '</b>' + (d.num.kind === 'proj' ? '<em class="k-pjl t-sec">Projected</em>' : frozenHTML(d));
  let top;
  if (hero) {
    /* the sides: crest (with You), the name on the score's baseline, the context line; the form on a row of its own */
    const side = (s, r) => '<span class="k-mh-t' + (r ? ' r' : '') + '"><span class="k-mh-c">' + UI.crest(s.team, 30) + (s.you ? '<span class="chip k-you">You</span>' : '') + '</span>'
      + '<span class="k-nm"><b class="t-name">' + esc(s.name) + '</b></span>'
      + '<span class="k-cx t-meta">' + [recFor(s), (() => { const r = typeof mpxRecord === 'function' ? mpxRecord(s.team) : null; return r && r.played ? ORD(r.pos) : ''; })()].filter(Boolean).map(v => '<span class="n">' + esc(v) + '</span>').join('<u>·</u>') + '</span></span>';
    top = '<span class="k-mh-g">' + side(d.L) + '<span class="k-mh-s">' + score + '</span>' + side(d.R, 1) + '</span>'
      + '<span class="k-mc-f">' + formStrip(d.L.team, { pos: false }) + formStrip(d.R.team, { side: 'r', pos: false }) + '</span>';
  } else {
    /* opt.rec: the record on the name line ("Dec 4-0-9", mirrored "9-0-4 Ravi"; the Gameweek screen), wrapping under the
       name when the line has no room */
    const side = (s, r) => '<span class="k-mr-t' + (r ? ' r' : '') + '">' + UI.crest(s.team, 24, { full: true }) + nameLine(s.name, opt.rec ? recFor(s) : '') + '</span>';
    top = '<span class="k-mr-g">' + side(d.L) + '<span class="k-mr-s">' + score + '</span>' + side(d.R, 1) + '</span>'
      + (opt.form === false ? '' : '<span class="k-mc-f">' + formStrip(d.L.team, { pos: false }) + formStrip(d.R.team, { side: 'r', pos: false }) + '</span>');
  }
  /* the compact card's foot (closed): who is still to play, the derby's name between, the win chance on its bar under its
     label (the first-look review, 7 Dec 2026: a bare percentage read as anything); the figures Barlow, as the hero's */
  const tp = (k, r) => (d.live ? '<span class="k-ft-tp t-meta' + (r ? ' r' : '') + '"><b>' + esc(d.live.toPlay[k]) + '</b> to play</span>' : '<span></span>');
  const foot = hero ? '' : (d.live || d.kicker ? '<span class="k-ft-r">' + tp(0) + '<span class="k-ft-k">' + esc(d.kicker || '') + '</span>' + tp(1, 1) + '</span>' : '')
    + (d.win ? '<span class="k-ft-w" aria-label="' + esc('Win chance ' + d.win.l + '% to ' + d.win.r + '%') + '"><b class="t-sfig' + (d.win.l < d.win.r ? ' lo' : '') + '">' + d.win.l + '%</b><span class="k-wl"><em class="t-sec">Win chance</em>' + winBar(d.win, { mine: d.mine }) + '</span><b class="t-sfig' + (d.win.r < d.win.l ? ' lo' : '') + '">' + d.win.r + '%</b></span>' : '');
  /* the table: the hero's base rows always; a compact card's only when open, its derby's name heading it */
  const kick = !hero && d.kicker ? '<span class="k-xk">' + esc(d.kicker) + '</span>' : '';
  const base = cmpBase(d);
  const table = canMore || hero ? '<div class="k-xt' + (base || kick ? '' : ' nb') + '" id="k-xt-' + esc(i) + '">' + kick + base + (canMore ? '<div class="k-xm" data-state="' + moreState(d) + '">' + cmpMore(d) + '</div>' : '') + '</div>' : '';
  const cls = 'k-mc' + (hero ? ' hero' : ' cp') + (d.mine ? ' mine' : '') + (open && canMore ? ' open' : '') + (canMore ? '' : ' nm');
  const topTag = d.href ? 'a' : 'span';
  return '<div class="' + cls + '"' + (opt.id ? ' id="' + esc(opt.id) + '"' : '') + ' data-mx="' + esc(i) + '"' + lanes(d.L.team, d.R.team) + '>'
    + (hero && d.kicker ? '<span class="k-mc-k t-sec">' + esc(d.kicker) + '</span>' : '')
    + '<' + topTag + ' class="k-mc-top' + (d.href && d.go ? ' go' : '') + '"' + (d.href ? ' href="' + esc(d.href) + '"' : '') + ' aria-label="' + esc(aria) + '">' + top + (d.href && d.go ? '<i class="k-go" aria-hidden="true">' + CHEV_R + '</i>' : '') + '</' + topTag + '>'
    + (foot ? '<span class="k-mc-ft">' + foot + '</span>' : '') + table + (canMore ? XP_TOGGLE(i, open) : '') + '</div>';
}

export function matchupRow(d, opt = {}) {
  if (opt.compact) return matchupCard(d, { open: opt.open });
  const tag = opt.tag || 'a', cp = !!opt.compact;
  /* one grid line on one baseline: crest, name (and record), score, name, crest; the crests centred, the rest on the
     score's baseline (the second review: the names sat 4.6 to 6.6 px off the score) */
  const side = (s, r) => '<span class="k-mr-t' + (r ? ' r' : '') + '">' + UI.crest(s.team, cp ? 24 : 28, { full: true }) + nameLine(s.name, cp ? '' : recFor(s)) + '</span>';
  const grid = '<span class="k-mr-g">' + side(d.L) + '<span class="k-mr-s"><b class="' + numCls(d.num) + '">' + numHTML(d.num) + '</b></span>' + side(d.R, 1) + '</span>';
  /* the compact row: the five results a side with no position, the projection's label and the win bar between them */
  const body = cp
    ? grid + '<span class="k-mr-f">' + formStrip(d.L.team, { pos: false }) + '<span class="k-mr-m">' + (d.num.kind === 'proj' ? '<em class="t-sec">proj</em>' : '') + (d.win ? winBar(d.win, { mine: d.mine }) : '') + '</span>' + formStrip(d.R.team, { side: 'r', pos: false }) + '</span>'
    : grid + (opt.form === false ? '' : '<span class="k-mr-f">' + formStrip(d.L.team) + (d.num.kind === 'proj' ? '<em class="t-sec">proj</em>' : '<em></em>') + formStrip(d.R.team, { side: 'r' }) + '</span>')
      + (d.live ? '<span class="k-mr-l">' + liveLine(d, 0) + liveLine(d, 1) + '</span>' : frozenOn(d) ? '<span class="k-mr-l">' + frozenLine(d, 0) + frozenLine(d, 1) + '</span>' : '')
      + (d.win ? winLine(d.win, d.mine, { tag: 'span', c: 'k-mr-w' }) : '');
  return '<' + tag + ' class="k-mr' + (cp ? ' cp' : '') + (d.mine ? ' mine' : '') + (opt.cls ? ' ' + opt.cls : '') + '"' + lanes(d.L.team, d.R.team) + (tag === 'a' ? ' href="' + esc(d.href) + '"' : '') + ' aria-label="' + esc(d.L.name + ' v ' + d.R.name + (numLabel(d) ? ', ' + numLabel(d) : '')) + '">'
    + (d.kicker ? '<span class="k-mr-k t-sec">' + esc(d.kicker) + '</span>' : '') + body
    + '</' + tag + '>';
}
/* the Matchup page's team name on two lines whenever it has two words or more, split where the two lines come out most
   even, the top line the longer on a tie (Parker, 6 Dec 2026: "Isak" and "Newton" on the first and second line even
   though they would fit on one, "unless you have a one word name"); a one-word name stays one line, centred in the box */
export function twoLines(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (w.length < 2) return esc(String(name || '').trim());
  let at = 1, worst = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' ').length, b = w.slice(i).join(' ').length, m = Math.max(a, b);
    if (m < worst || (m === worst && a >= b)) { worst = m; at = i; }
  }
  return esc(w.slice(0, at).join(' ')) + '<br>' + esc(w.slice(at).join(' '));
}
export function matchupHeader(d, opt = {}) {
  const nav = opt.nav;
  /* the Matchup page: the crest, the full team name, the manager under it with the record (Parker, 4 Dec 2026: the
     team name big, the manager as its subtitle; the second review: "you can't see the records of people"), the form.
     The card: the crest (with "You" on your side), the first name and the record on one line, the form */
  const side = (s, r) => '<div class="k-mh-t' + (r ? ' r' : '') + '"' + (opt.card || !TEAMS[s.team] ? '' : ' data-open="manager:' + esc(s.team) + '" role="button" tabindex="0" aria-label="' + esc(s.team) + ', manager sheet"') + '><span class="k-mh-c">' + UI.crest(s.team, 26)
    + (opt.card && s.you ? '<span class="t-meta">You</span>' : '') + '</span>'
    + (opt.card ? nameLine(s.name, recFor(s))
      : '<span class="k-mh-nb"><b class="k-mh-n t-lab">' + twoLines(s.full || s.name) + '</b></span>' + (s.mgr || recFor(s) ? '<span class="k-nm k-mh-m"><span class="t-meta">' + esc(s.mgr) + '</span>' + (recFor(s) ? '<u>·</u><span class="t-sfig">' + esc(recFor(s)) + '</span>' : '') + '</span>' : ''))
    + (opt.form === false ? '' : formStrip(s.team, { side: r ? 'r' : '' })) + '</div>';
  /* the kicker may come in parts ([the derby, the series]): a line breaks between them, never inside the last */
  const kparts = (Array.isArray(d.kicker) ? d.kicker : [d.kicker]).filter(Boolean);
  const kt = kparts.map((t, i) => (i && i === kparts.length - 1 ? '<span class="k-nw">' + esc(t) + '</span>' : esc(t))).join(' · ');
  const kick = (kparts.length || nav || opt.aside) ? '<div class="k-mh-k' + (nav ? ' pg' : '') + '"><span class="k-mh-kt t-sec">' + kt + '</span>'
    + (nav ? '<span class="k-mh-nav"><a class="k-mh-a' + (nav.prev ? '' : ' off') + '"' + (nav.prev ? ' href="' + esc(nav.prev) + '"' : ' aria-disabled="true"') + ' data-k-nav="prev" aria-label="Previous matchup">' + CHEV_L + '</a><span class="t-meta"><b>' + (nav.i + 1) + ' of ' + nav.n + '</b></span><a class="k-mh-a' + (nav.next ? '' : ' off') + '"' + (nav.next ? ' href="' + esc(nav.next) + '"' : ' aria-disabled="true"') + ' data-k-nav="next" aria-label="Next matchup">' + CHEV_R + '</a></span>' : '')
    + (opt.aside ? '<span class="k-mh-as t-meta">' + opt.aside + '</span>' : '') + '</div>' : '';
  const inner = kick
    + '<div class="k-mh-g">' + side(d.L) + '<div class="k-mh-s">' + (d.num.kind === 'proj' ? '<em class="t-sec">Projected</em>' : '') + '<b class="' + numCls(d.num) + '">' + numHTML(d.num) + '</b>' + frozenHTML(d) + '</div>' + side(d.R, 1) + '</div>'
    + (d.live ? '<div class="k-mh-l">' + liveLine(d, 0) + liveLine(d, 1) + '</div>' : '')
    + (d.win ? winLine(d.win, d.mine, { tag: 'div', c: 'k-mh-w' })
      /* the draw has its own line only when it is a real outcome, 10% or more */
      + (opt.draw === false || !(d.win.d >= 10) ? '' : '<div class="k-mh-d t-meta">draw <b>' + d.win.d + '%</b></div>') : '');
  const cls = 'k-mh' + (d.mine ? ' mine' : '') + (opt.cls ? ' ' + opt.cls : '');
  if (opt.card) return matchupCard(d, { hero: true, id: opt.id, open: opt.open });
  return '<header class="' + cls + '"' + (opt.id ? ' id="' + esc(opt.id) + '"' : '') + lanes(d.L.team, d.R.team) + '>' + inner + '</header>';
}
/* i is the fixture's place among its gameweek's rows of H2H Fixtures, as the Matchup page counts them */
export function matchupHref(f) {
  if (!f || typeof D === 'undefined' || !D) return '';
  const g = num(f.GW), i = (D.fx || []).filter(x => num(x.GW) === g).indexOf(f);
  if (i < 0 || !(g >= 1) || g > D.gw) return '';
  return '#/matchday/matchup/' + (g === D.gw ? '' : g + '/') + i;
}
export function pinBar(d) {
  const side = (s, r, k) => '<span class="k-pin-t' + (r ? ' r' : '') + '">' + UI.crest(s.team, 20, { full: true }) + '<span><b class="t-lab">' + esc(s.name) + '</b>' + (d.live ? '<em class="t-meta"><b>' + esc(d.live.toPlay[k]) + '</b> to play</em>' : '') + '</span></span>';
  return '<div class="k-pin" aria-hidden="true"><div class="k-pin-in' + (d.mine ? ' mine' : '') + '">' + side(d.L, 0, 0) + '<b class="' + numCls(d.num) + ' k-pin-s">' + numHTML(d.num) + '</b>' + side(d.R, 1, 1)
    + (d.win ? winBar(d.win, { mine: d.mine }) : '') + '</div></div>';
}

/* ---------- RoleTag, FormChips ---------- */
export function roleWord(role) {
  if (!role) return '';
  if (role.key === 'starter') return 'STARTER';
  if (role.key === 'rotation') return 'ROTATION';
  if (role.key === 'returning') return 'RETURNING';
  if (role.key === 'fringe') return 'FRINGE';
  if (role.key === 'doubt') return 'DOUBT' + (role.chance != null ? ' ' + role.chance + '%' : '');
  return 'OUT';   /* injured, suspended, unavailable */
}
const ROLE_CLS = { starter: 'st', rotation: 'chip warn', returning: 'chip warn', fringe: 'chip', doubt: 'chip warn' };
/* a Premier League club's badge in a light circle, the same atom as the sheets' (sheets/kit.js cb, class sk-cb); when the
   badge is missing or fails to load, our club mark fills the circle (core's CMFAIL, wave 12) */
export function clubBadge(club, px = 16) {
  const img = UI.badge(club, Math.round(px * .72));
  /* no badge to load (brand.images 'own', none for this club, or it failed this session): our club mark fills the circle */
  if (!/^<img /.test(img)) return '<span class="sk-cb cmk" style="width:' + px + 'px;height:' + px + 'px" title="' + esc(UI.club(club)) + '">' + UI.badge(club, px) + '</span>';
  return '<span class="sk-cb im" style="width:' + px + 'px;height:' + px + 'px;font-size:' + Math.max(6, Math.round(px * .3)) + 'px" title="' + esc(UI.club(club)) + '"><em>' + esc(club || '') + '</em>' + img + '</span>';
}
export function roleTag(code, opt = {}) {
  const role = code && typeof code === 'object' ? code : playerRole(code);
  if (!role || (opt.exceptions && role.key === 'starter')) return '';
  const tip = role.label + (role.why ? ': ' + role.why : '');
  return '<span class="k-rt ' + (ROLE_CLS[role.key] || 'chip bad') + '" title="' + esc(tip) + '">' + roleWord(role) + '</span>';
}
export const ptsCls = v => (v >= 6 ? 'c3' : v >= 3 ? 'c2' : 'c1');   /* the app's points scale: green 6 or more, amber 3 to 5, red 0 to 2 */
export function formChips(code, opt = {}) {
  const f = playerForm(code, FORM_N);
  if (!f.gws.length) return '';
  const chips = [];
  for (let i = f.gws.length; i < FORM_N; i++) chips.push('<i class="e"></i>');
  f.gws.forEach(g => chips.push(g.played ? '<i class="n ' + ptsCls(g.pts) + '">' + int(g.pts) + '</i>' : '<i class="z">-</i>'));
  return '<span class="k-fc' + (opt.sm ? ' sm' : '') + '" role="img" aria-label="' + esc('Last ' + f.gws.length + ': ' + f.gws.map(g => g.played ? int(g.pts) : 'did not play').join(', ')) + '">' + chips.join('') + '</span>';
}

/* ---------- event marks ----------
   The goal is a ball and the assist a boot, the look every football app shares (Parker, 5 Dec 2026: "a bit confused at
   first ... make it look more like FotMob but same size"); two or three of one kind repeat the mark, four or more show
   it once with the count. Drawn here, not taken from any app. The clean sheet and the bonus are short words in a 12 px
   box (Parker, 5 Dec 2026, after the review: the shield read as a manager's crest and the star as a rating): "CS" filled
   green once it is kept, outlined while it is holding in a live match, and "B" with the bonus points ("B2") in a neutral
   box. */
const EV = {
  g: '<svg class="k-e g" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><circle class="bl" cx="12" cy="12" r="11"/><path class="pt" d="M12 8.3 15.52 10.86 14.17 14.99H9.83L8.48 10.86ZM12 3.4 14.78 2.29 14.66 1.33A11 11 0 0 0 9.34 1.33L9.22 2.29ZM20.18 9.34 22.09 11.65 22.97 11.23A11 11 0 0 0 21.33 6.17L20.37 6.35ZM17.05 18.96 15.45 21.49 16.12 22.2A11 11 0 0 0 20.43 19.07L19.96 18.22ZM6.95 18.96 4.04 18.22 3.57 19.07A11 11 0 0 0 7.88 22.2L8.55 21.49ZM3.82 9.34 3.63 6.35 2.67 6.17A11 11 0 0 0 1.03 11.23L1.91 11.65Z"/><path class="sm" d="M12 8.3V3.4M15.52 10.86 20.18 9.34M14.17 14.99 17.05 18.96M9.83 14.99 6.95 18.96M8.48 10.86 3.82 9.34"/></svg>',
  a: '<svg class="k-e a" width="14" height="9" viewBox="1 4.6 23 14.8" aria-hidden="true"><path d="M2.2 7C3.6 6.2 6 5.8 8.2 6.2 9.4 7.8 11.2 8.8 13.4 9.4 16.6 10.2 19.8 10.6 21.6 11.6 22.9 12.3 23.4 13.4 23.2 14.8L23 15.8H1.6C1.3 12.6 1.4 9.4 2.2 7ZM2.8 15.8H5.8L5.4 18.2H3.2ZM10.8 15.8H13.8L13.4 18.2H11.2ZM18.2 15.8H21.2L20.8 18.2H18.6Z"/></svg>',
  cs: '<span class="k-e k-et cs">CS</span>',
  hold: '<span class="k-e k-et hold">CS</span>',
  yc: '<svg class="k-e yc" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="1.2" width="6" height="9.6" rx="1.3"/></svg>',
  rc: '<svg class="k-e rc" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="3" y="1.2" width="6" height="9.6" rx="1.3"/></svg>',
};
export function eventMarks(ev) {
  if (!ev) return '';
  const out = [], say = [];
  const add = (k, n, one, many) => { if (!(n > 0)) return; out.push(n > 3 ? EV[k] + '<em class="n">' + n + '</em>' : EV[k].repeat(n)); say.push(n > 1 ? n + ' ' + many : one); };
  add('g', ev.g, 'goal', 'goals'); add('a', ev.a, 'assist', 'assists');
  if (ev.cs) { out.push(EV.cs); say.push('clean sheet'); } else if (ev.hold) { out.push(EV.hold); say.push('clean sheet so far'); }
  if (ev.b > 0) { out.push('<span class="k-e k-et b">B' + esc(ev.b) + '</span>'); say.push(ev.b + ' bonus'); }
  if (ev.rc > 0) { out.push(EV.rc); say.push('red card'); } else if (ev.yc > 0) { out.push(EV.yc); say.push('yellow card'); }
  return out.length ? '<span class="k-ev" role="img" aria-label="' + esc(say.join(', ')) + '">' + out.join('') + '</span>' : '';
}
export const bubble = b => { if (!b) return ''; const t = minus(b.txt); return '<span class="pb ' + b.cls + (b.tone ? ' ' + b.tone : '') + (b.cls !== 'pj' ? negCls(t) : '') + '">' + esc(t) + '</span>'; };

/* ---------- PlayerRow, the two-sided cell and row ---------- */
const openP = p => ' data-open="player:' + esc(p.Code) + '" role="button" tabindex="0"';
export function playerRow(p, opt = {}) {
  if (!p) return '';
  return '<div class="k-pr' + (opt.cls ? ' ' + opt.cls : '') + '"' + openP(p) + '>' + (opt.lead || '') + UI.face(p, 32)
    + '<div class="k-pr-m"><div class="k-pr-n"><b class="t-lab">' + esc(p.Player) + '</b>' + roleTag(p.Code, { exceptions: !opt.starter }) + (opt.extra || '') + '</div>'
    + (opt.sub || opt.marks ? '<span class="sub t-meta">' + (opt.sub || '') + (opt.marks || '') + '</span>' : '') + '</div>'
    + formChips(p.Code) + (opt.bubble ? bubble(opt.bubble) : opt.end || '') + '</div>';
}
export function playerCell(p, opt = {}) {
  const r = opt.side === 'r';
  if (!p) return '<div class="k-pc none' + (r ? ' r' : '') + '"></div>';
  return '<div class="k-pc' + (r ? ' r' : '') + '"' + openP(p) + '><span class="k-pc-n"><b class="t-lab">' + esc(p.Player) + '</b>' + roleTag(p.Code, { exceptions: !opt.starter }) + '</span>'
    + (opt.extra || opt.sub || opt.marks ? '<span class="k-pc-s">' + (opt.extra || '') + (opt.sub ? '<span class="sub t-meta">' + opt.sub + '</span>' : '') + (opt.marks || '') + '</span>' : '')
    + formChips(p.Code, { sm: true }) + '</div>';
}
export function pairRow(left, mid, right, opt = {}) {
  return '<div class="k-pp' + (opt.cls ? ' ' + opt.cls : '') + '">' + left + '<div class="k-pp-m">' + (mid && mid[0] || '<span></span>') + (mid && mid[1] || '<span></span>') + '</div>' + right + '</div>';
}

/* the green live dot beside the minute of a player who is on (Parker's change 2, 7 Dec 2026: "it shows that my
   Palmer's in the 30th minute. We could have a green dot next to the minute, and maybe it flashes"): a gentle pulse,
   still under prefers-reduced-motion (01-tokens.css stops every animation there) */
export const LIVE_DOT = '<i class="k-ld" aria-hidden="true"></i>';

/* ---------- Head to head rows ---------- */
const LINK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2"/><path d="M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2"/></svg>';
function h2hSide(s, r) {
  if (!s) { const c = '<span class="k-hh-c"><i class="k-hh-e"></i></span>', i = '<span class="k-hh-i"></span>'; return '<div class="k-hh-s none' + (r ? ' r' : '') + '">' + (r ? i + c : c + i) + '</div>'; }   /* the blank sits where that side's card sits */
  const f = s.fig || { txt: '-', kind: 'pj' }, ft = minus(f.txt);
  /* the figure on a 28 px strut, so the two sides of a row share one baseline whatever their figures' sizes; under it
     the opponent and the minute or FT, meta lines (a number in them at 600) */
  const info = '<span class="k-hh-i"><span class="k-hh-fl"><b class="n k-hh-f ' + esc(f.kind) + (f.kind !== 'pj' ? negCls(ft) : '') + '">' + esc(ft) + '</b></span>'
    + (s.opp ? '<span class="k-hh-o t-meta">' + clubBadge(s.opp.club, 14) + '<span>' + esc(s.opp.text) + '</span></span>' : s.none ? '<span class="k-hh-o t-meta">' + esc(s.none) + '</span>' : '')
    + (s.when || s.marks ? '<span class="k-hh-t t-meta' + (s.when && s.when.live ? ' lv' : '') + '">' + (s.when ? (/\d/.test(s.when.t) ? (s.when.live ? LIVE_DOT : '') + '<b>' + esc(s.when.t) + '</b>' : '<span>' + esc(s.when.t) + '</span>') : '') + (s.marks || '') + '</span>' : '')
    + (s.tag || '') + '</span>';
  const card = '<span class="k-hh-c">' + s.card + '</span>';
  return '<div class="k-hh-s' + (r ? ' r' : '') + '" data-open="player:' + esc(s.code) + '" role="button" tabindex="0" aria-label="' + esc(spoken(s.label || '')) + '">' + (r ? info + card : card + info) + '</div>';
}
export function h2hRow(d) {
  return '<div class="k-hh' + (d.cls ? ' ' + d.cls : '') + '">' + h2hSide(d.l) + '<span class="k-hh-p">' + (d.pos ? '<b>' + esc(d.pos) + '</b>' : '')
    + (d.link ? '<i class="k-hh-l" role="img" title="' + esc(d.link) + '" aria-label="' + esc(d.link) + '">' + LINK + '</i>' : '') + '</span>' + h2hSide(d.r, 1) + '</div>';
}
export function h2hHead(label, a, b, opt = {}) {
  const has = a != null && b != null, x = val(a), y = val(b);
  const fig = (v, lead) => (has ? '<span class="k-hh-hf"><b class="t-sfig' + (opt.pj ? ' pj' : '') + (lead ? ' lead' : '') + (opt.pj ? '' : negCls(minus(v))) + '">' + esc(minus(v)) + '</b></span>' : '<b></b>');
  return '<div class="k-hh-h"><span class="k-hh-hs"><span class="k-hh-hn t-sec">' + esc(label) + '</span>' + fig(a, x >= y) + '</span><span class="k-hh-v">' + (has ? 'v' : '') + '</span><span class="k-hh-hs r">' + fig(b, y >= x) + '<span class="k-hh-hn"></span></span></div>';
}

/* ---------- FixtureRow ---------- */
export function fixtureRow(fx, opt = {}) {
  const tag = opt.tag || 'div';
  /* one baseline: the club codes (labels) and the score or the kick-off (small figures); the badges centred, the minute
     or FT a meta line under the score (the second review: the scores sat 3.2 to 3.7 px under the codes) */
  const mid = fx.score ? '<b class="t-sfig k-fx-sc">' + fx.score[0] + '<i>-</i>' + fx.score[1] + '</b>' : '<span class="t-sfig k-fx-ko">' + esc(fx.ko || '') + '</span>';
  const st = fx.state === 'live' ? '<span class="k-fx-st t-meta lv"><b>' + esc(fx.minute) + '’</b></span>' : fx.state === 'ft' ? '<span class="k-fx-st t-meta">FT</span>' : '';
  return '<' + tag + ' class="k-fx' + (fx.state ? ' ' + fx.state : '') + (opt.cls ? ' ' + opt.cls : '') + '"' + (opt.attrs ? ' ' + opt.attrs : '') + '>'
    + '<span class="k-fx-c">' + UI.badge(fx.home, 18) + '<b class="t-lab">' + esc(fx.home) + '</b></span><span class="k-fx-m">' + mid + st + '</span><span class="k-fx-c r"><b class="t-lab">' + esc(fx.away) + '</b>' + UI.badge(fx.away, 18) + '</span>'
    + (opt.end || '') + '</' + tag + '>';
}

/* ---------- CompareRow ---------- */
export function compareRow(label, a, b, opt = {}) {
  const f = opt.fmt || int;
  const lead = a === b ? 0 : (opt.lowWins ? (a < b ? -1 : 1) : (a > b ? -1 : 1));
  const t = Math.abs(a) + Math.abs(b) || 1, wa = (100 * Math.abs(a) / t).toFixed(1), wb = (100 * Math.abs(b) / t).toFixed(1);
  /* a quiet chart: you (or the leader) white, the other #6F82B5; the figures small, the leader's white */
  const ca = opt.mine ? 'you' : lead <= 0 ? 'lead' : 'trail', cb = opt.mine ? 'them' : lead > 0 ? 'lead' : 'trail';
  return '<div class="k-cr"><b class="t-sfig' + (lead <= 0 ? ' lead' : '') + '">' + f(a) + '</b><div class="k-cr-m"><span class="t-meta">' + esc(label) + '</span>'
    + (opt.bar === false ? '' : '<span class="k-wb" aria-hidden="true"><i class="' + ca + '" style="flex-grow:' + wa + '"></i><i class="' + cb + '" style="flex-grow:' + wb + '"></i></span>') + '</div><b class="t-sfig' + (lead >= 0 ? ' lead' : '') + '">' + f(b) + '</b></div>';
}

/* ---------- Seg, Pager ---------- */
export function seg(items, opt = {}) {
  const attr = opt.attr || 'k-seg';
  return '<div class="k-seg' + (opt.cls ? ' ' + opt.cls : '') + '" role="tablist"' + (opt.label ? ' aria-label="' + esc(opt.label) + '"' : '') + '>'
    + items.map(i => '<button type="button" role="tab" data-' + attr + '="' + esc(i.id) + '" aria-selected="' + !!i.on + '"' + (i.on ? ' class="on"' : '') + '>' + (i.lead || '') + esc(i.label) + '</button>').join('') + '</div>';
}
export function xiChip(plan) {
  return plan ? '<span class="chip acc k-xic" role="note" aria-label="Your plan, kept on this phone only">YOUR PLAN</span>'
    : '<span class="chip k-xic" role="note" aria-label="Likely eleven until the deadline">LIKELY XI</span>';
}
export function pager(opt) {
  const end = (o, r) => o ? '<a class="k-pg-a' + (r ? ' r' : '') + '" href="' + esc(o.href) + '">' + (r ? '' : CHEV_L) + '<span>' + esc(o.label) + '</span>' + (r ? CHEV_R : '') + '</a>' : '<span class="k-pg-a off"></span>';
  return '<nav class="k-pg" aria-label="Gameweeks">' + end(opt.prev) + '<b class="k-pg-c t-lab">' + esc(opt.cur) + '</b>' + end(opt.next, 1) + '</nav>';
}
