/* My team · Lineup: before the deadline, To do (your XI's starters who are not plain starters, Home's list until wave 11;
   since wave 15 a benched player who out-projects a starter at his position, src/data/bench.js);
   then small Plate cards on a pitch in your colours (or a list with the numbers alone), the bench in auto-sub order,
   Jive's selection call. Wave 11: the Plates and the pitch keep their character; their small figures read (the
   projection bubble's figure from 10.7 to 15 px, its 4.9 px PROJ stamp gone: the dashed bubble is the projection, the
   toolbar names it; the names at 11 px or more, 30-team.css). Wave 16 (12 Dec 2026): before the deadline the eleven is
   the likely one (FPL keeps lineups private until then) and says so, a chip under the toolbar (LIKELY XI); the toolbar's
   Plan lets you tap two players to swap them (src/plan.js keeps it on this phone, data/plan.js says which swaps hold),
   and while your plan is in force the chip says YOUR PLAN, with Reset and the link out to FPL Draft beside it. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import { jiveCall } from '../../feed/index.js';
import { playerRole } from '../../data/form.js';
import { mediaHTML } from '../../feed/render.js';
import { benchSwaps } from '../../data/bench.js';   /* the bench call (wave 15) */
import { esc, safe, frame, f1, words, list, plateMarked, subMarks, gwFix, oppChip, curFx, chanceOf, chanceTxt, POSN, asOf, projOfTeam, shownProj } from './bits.js';
import { gwState } from './overview.js';
import * as Plan from '../../plan.js';                /* your lineup plan, on this phone only (wave 16) */
import { options as swapOptions } from '../../data/plan.js';

export const VIEW = { lineup: 'pitch' };
/* Plan mode (wave 16): on, and the code of the first player tapped (null until then). Kept for the session, never stored */
export const EDIT = { on: false, sel: null };
export const planMode = team => EDIT.on && Plan.editable(team);
try { const v = localStorage.getItem(UI.lsKey('emt-tm-lview')); if (v === 'list' || v === 'pitch') VIEW.lineup = v; } catch (e) { }

const ORDER = { GKP: 0, DEF: 1, MID: 2, FWD: 3 };

/* lines from the back: GK, DEF, MID, FWD, one row per line; a five-man line stays on one row (Parker, 8 Oct 2026), the cards shrink to fit */
function lines(xi) {
  const out = [];
  ['FWD', 'MID', 'DEF', 'GKP'].forEach(pos => {
    const g = xi.filter(p => p.Pos === pos);
    if (g.length) out.push({ pos, ps: g });
  });
  return out;
}

export function lineupData(team) {
  /* in Plan mode the page draws the lineup as you set it (the eleven and the bench in FPL's order, no likely auto-sub
     moved onto the pitch), so a tap swaps the two players you see; out of it the page draws it as always */
  const editing = planMode(team);
  const as = editing ? { xi: xiOf(team), subs: [] } : asOf(team, true);
  const xi = as.xi.slice().sort((a, b) => ORDER[a.Pos] - ORDER[b.Pos]);
  const marks = subMarks(as);
  const bench0 = benchOf(team);
  const innSet = new Set(as.subs.map(s => s.inn.Code));
  const f = curFx(team);
  const st = f ? gwState(team, f) : null;
  const fm = ['DEF', 'MID', 'FWD'].map(p => xi.filter(x => x.Pos === p).length).join('-');
  /* doubts that still matter: flagged starters whose match hasn't begun */
  const doubts = xi.filter(p => p.Status === 'd' && !flaggedOut(p) && !fxStarted(p.Club));
  const lu = editing ? { xi: as.xi, bench: bench0 } : null;
  if (editing && EDIT.sel && !as.xi.concat(bench0).some(p => String(p.Code) === EDIT.sel)) EDIT.sel = null;
  const opts = editing && EDIT.sel ? swapOptions(lu, EDIT.sel) : null;
  return { as, xi, marks, bench0, innSet, st, fm, doubts, editing, opts };
}

/* ---------- To do (wave 11; the audit's item 3: Home's list moved here, before the deadline only) ----------
   The starters of your XI who are not plain starters (out, a doubt, fringe, rotation, returning: playerRole, the one
   role every screen reads), whose match has not started, worst first and then the biggest projection: what to look at
   before the lineup locks. Each row opens the player; his role's line says why. Home keeps the Doubts row in its More */
const RANK = { injured: 0, suspended: 0, unavailable: 0, doubt: 1, fringe: 2, rotation: 3, returning: 3 };
export function todoList(team) {
  if (UI.weekState() !== 'pre') return [];
  return asOf(team, true).xi.filter(p => !fxStarted(p.Club)).map(p => ({ p, role: playerRole(p.Code), e: epOf(String(p.Code)) }))
    .filter(o => o.role && o.role.key !== 'starter')
    .sort((a, b) => RANK[a.role.key] - RANK[b.role.key] || (b.e || 0) - (a.e || 0));
}
/* ---------- the bench call (wave 15, 10 Dec 2026; the hands-on review: "Raya 4.1 on the bench, Petrović 3.2 in goal") ----------
   Before the deadline, To do gains a row when a bench player's projection beats a starter's at the same position
   (src/data/bench.js: the rules and the half point it asks). The eleven and the bench are the ones this page draws
   (asOf(team, true): a bench player the page already shows coming on is a starter here), and both figures are the
   cards' own (shownProj: UI.plateNum, the bubble on each Plate and the list's number), so the row quotes two numbers
   the manager can see below it. Matchweek does not set lineups: the row is a link out to FPL Draft's own lineup page,
   and the box's foot, right under these rows (they come last), says so in the words My team's other link out uses.
   The row is a To do row like the others (the face, the name and a chip, one line, his projection in the figures'
   column), so it carries no chevron of its own: one would push its figure out of the column. Gone from the deadline,
   like the rest of To do. */
export const DRAFT_TEAM = 'https://draft.premierleague.com/team/my';
const SPOT = { GKP: 'in goal', DEF: 'in defence', MID: 'in midfield', FWD: 'up front' };
const CHEV = UI.icon('chev', 14, 'currentColor', 2.2);
const outWords = () => UI.say('Opens FPL Draft', 'Opens the Draft game');
export function swapList(team) {
  if (UI.weekState() !== 'pre') return [];
  const as = asOf(team, true), on = new Set(as.subs.map(s => String(s.inn.Code)));
  return benchSwaps({
    xi: as.xi, bench: benchOf(team).filter(p => !on.has(String(p.Code))), proj: shownProj,
    flagged: p => String(p.Status || 'a') !== 'a', blank: p => !!gwFix(p).blank,
  });
}
function swapRow(s) {
  return K.boxRow({
    cls: 'tm-tdr tm-tdb', href: DRAFT_TEAM, lead: UI.face(s.inn, 32),
    nameHTML: esc(s.inn.Player) + '<span class="chip">BENCH</span>',
    /* the word and its figure never part at the line's end (a no-break space) */
    sub: esc(s.out.Player) + ' starts ' + SPOT[s.pos] + ', proj&#160;<b class="n">' + f1(s.b) + '</b>',
    figHTML: '<span class="t-meta tm-tdpj">proj</span><b class="t-sfig">' + f1(s.a) + '</b>',
    label: s.inn.Player + ' is on the bench, projected ' + f1(s.a) + '. ' + s.out.Player + ' starts ' + SPOT[s.pos] + ', projected ' + f1(s.b) + '. ' + outWords(),
  }).replace('<a class="k-row', '<a target="_blank" rel="noopener" class="k-row');
}
function todoStrip(team) {
  const list = todoList(team), swaps = safe(() => swapList(team), []);
  if (!list.length && !swaps.length) return '';
  return K.box({
    title: 'To do', count: list.length + swaps.length, cls: 'tm-todo-s',
    body: list.map(o => K.boxRow({
      cls: 'tm-tdr', open: 'player:' + o.p.Code, lead: UI.face(o.p, 32, o.role.key === 'doubt' ? { ring: 'var(--doubt)' } : RANK[o.role.key] === 0 ? { ring: 'var(--loss)' } : {}),
      nameHTML: esc(o.p.Player) + K.roleTag(o.role), sub: esc(o.role.why),
      figHTML: o.e === null || o.e === undefined ? '' : '<span class="t-meta tm-tdpj">proj</span><b class="t-sfig">' + f1(o.e) + '</b>',
      label: o.p.Player + ', ' + o.role.label + ': ' + o.role.why + (o.e === null || o.e === undefined ? '' : ', projected ' + f1(o.e)),
    })).join('') + swaps.map(swapRow).join(''),
    foot: swaps.length ? '<a class="tm-ext t-lab" href="' + DRAFT_TEAM + '" target="_blank" rel="noopener">' + outWords() + CHEV + '</a>' : '',
  });
}

function toolbar(team, L) {
  let val;
  if (!L.st) val = '<span class="sub">No match</span>';
  else if (L.st.st === 'pred') val = '<span class="sub">' + 'Projected' + ' <b class="n">' + UI.minus(L.st.me) + '</b></span>';
  else if (L.st.st === 'live') val = '<span class="sub"><span class="live-c">Live</span> <b class="n' + UI.negCls(UI.minus(L.st.me)) + '">' + UI.minus(L.st.me) + '</b> · proj <b class="n sm">' + f1(projOfTeam(team)) + '</b></span>';
  else val = '<span class="sub">' + (L.st.st === 'prov' ? 'Provisional' : 'Final') + ' <b class="n' + UI.negCls(UI.minus(L.st.me)) + '">' + UI.minus(L.st.me) + '</b></span>';
  let chip = '';
  if (L.doubts.length) {
    const ch = [...new Set(L.doubts.map(chanceOf))];
    chip = '<span class="chip doubt">' + L.doubts.length + (ch.length === 1 && ch[0] !== null ? ' AT ' + ch[0] + '%' : L.doubts.length > 1 ? ' DOUBTS' : ' DOUBT') + '</span>';
  }
  const seg = '<span class="seg" role="tablist" aria-label="View"><button data-lview="pitch" role="tab" aria-selected="' + (VIEW.lineup === 'pitch') + '"' + (VIEW.lineup === 'pitch' ? ' class="on"' : '') + '>Pitch</button><button data-lview="list" role="tab" aria-selected="' + (VIEW.lineup === 'list') + '"' + (VIEW.lineup === 'list' ? ' class="on"' : '') + '>List</button></span>';
  /* Plan (wave 16), beside Pitch and List before the deadline: it turns Plan mode on and off (Done) */
  const plan = Plan.editable(team) ? '<button type="button" class="btn ghost tm-planb' + (L.editing ? ' on' : '') + '" data-plan-mode aria-pressed="' + L.editing + '" aria-label="' + (L.editing ? 'Done planning' : 'Plan your lineup') + '">' + (L.editing ? 'Done' : 'Plan') + '</button>' : '';
  return '<div class="tm-bar"><span class="tm-fmn n">' + L.fm + '</span><i class="tm-vr"></i>' + val + chip + seg + plan + '</div>';
}

/* ---------- the eleven's state (wave 16) ----------
   Before the deadline the eleven on this page is the likely one: the chip says so (LIKELY XI, neutral), or YOUR PLAN
   (in the accent) while your plan is in force, with two buttons on the right: Reset (back to the likely eleven) and
   the link out to FPL Draft's own lineup page in a new tab, where the plan becomes real (Matchweek writes nothing to
   FPL). After the deadline the eleven is FPL's own and nothing is drawn. The chips' aria-labels say what they mean;
   no line explains them */
const openWords = () => UI.say('Open FPL Draft', 'Open the Draft game');
function stateRow(team) {
  if (UI.weekState() !== 'pre') return '';
  const mine = Plan.active(team);
  const acts = mine ? '<span class="tm-xia"><button type="button" class="btn ghost tm-pbtn" data-plan-reset aria-label="Reset to the likely eleven">Reset</button>'
    + '<a class="btn ghost tm-pbtn tm-pout" href="' + DRAFT_TEAM + '" target="_blank" rel="noopener" aria-label="' + openWords() + ' to set this lineup">' + openWords() + CHEV + '</a></span>' : '';
  return '<div class="tm-xis">' + K.xiChip(mine) + acts + '</div>';
}

/* a card or a row in Plan mode: a tap picks him (no player sheet); after the first tap the one picked is lit and the
   players a swap with him would make illegal are unavailable (aria-disabled: one goalkeeper, 3 DEF, 2 MID and 1 FWD,
   the goalkeeper only for the other goalkeeper, data/plan.js) */
function planState(p, L) {
  const c = String(p.Code), sel = EDIT.sel === c, no = !!EDIT.sel && !sel && !(L.opts && L.opts.has(c));
  return { c, sel, no, aria: ' aria-pressed="' + sel + '"' + (no ? ' aria-disabled="true"' : '') };
}
function planCard(h, p, L) {
  if (!L.editing) return h;
  const s = planState(p, L);
  return h.replace(' data-open="player:' + esc(s.c) + '"', ' data-plan="' + esc(s.c) + '"')
    .replace('<span class="plate mini"', '<span class="plate mini tm-pp' + (s.sel ? ' sel' : s.no ? ' no' : '') + '"')
    .replace('<button class="fc mini', '<button type="button"' + s.aria + ' class="fc mini');
}

function pitch(team, L) {
  const F = frame(team), ls = lines(L.xi), n = Math.max(3, ...ls.map(l => l.ps.length));
  const rows = ls.map(l => '<div class="tm-prow' + (l.pos === 'GKP' ? ' gk' : '') + '">' + (l.pos === 'GKP' ? '<i class="tm-mk-a" aria-hidden="true"></i>' : '') + l.ps.map(p => planCard(plateMarked(p, 100, L.marks, true), p, L)).join('') + '</div>').join('');
  return '<div class="tm-pitch" style="--s1:' + F.s1 + ';--s2:' + F.s2 + ';--mk:' + F.mark + ';--edge:' + F.edge + ';--n:' + n + ';--gap:' + (n > 4 ? 6 : n > 3 ? 8 : 12) + 'px">'
    + '<i class="tm-mk-c" aria-hidden="true"></i><i class="tm-mk-o" aria-hidden="true"></i>'
    + '<span class="tm-pwm" aria-hidden="true">' + UI.crest(team, 200) + '</span>'
    + '<div class="tm-rows">' + rows + '</div></div>';
}

/* the bench: as set (auto-sub order); a bench player who comes on is shown on the pitch, the starter he replaces takes his slot here */
function benchSlots(L) {
  const swap = {}; L.as.subs.forEach(s => { swap[s.inn.Code] = s.out; });
  let k = 0;
  return L.bench0.map(p => {
    const lab = p.Pos === 'GKP' ? 'GK' : ['1st', '2nd', '3rd', '4th'][k++] || '';
    const shown = swap[p.Code] || p;
    return { lab, p: shown, swapped: !!swap[p.Code], orig: p };
  });
}
function coverNote(L) {
  const bench = L.bench0.filter(p => !L.innSet.has(p.Code));
  const dOut = L.doubts.filter(p => p.Pos !== 'GKP'), dGk = L.doubts.find(p => p.Pos === 'GKP');
  const bOut = bench.filter(p => p.Pos !== 'GKP');
  const can = bOut.filter(p => !flaggedOut(p) && !(fxStarted(p.Club) && fxFinished(p.Club) && !num(p['GW mins'])));
  const gone = bOut.filter(p => flaggedOut(p));
  const notes = [];
  if (dOut.length && can.length < dOut.length) {
    const ch = [...new Set(dOut.map(chanceOf))];
    const who = can.map(p => esc(p.Player) + (p.Status === 'd' ? ' (' + chanceTxt(p) + ')' : ''));
    const starters = dOut.length === 1 ? esc(dOut[0].Player) + ' (' + chanceTxt(dOut[0]) + ')' : 'your ' + words(dOut.length) + ' ' + (ch.length === 1 && ch[0] !== null ? ch[0] + '% ' : 'doubtful ') + 'starters';
    const lead = gone.length ? '<b>' + esc(list(gone.map(p => p.Player))) + (gone.length > 1 ? ' are' : ' is') + ' out</b>, so ' : '';
    notes.push(lead + (can.length ? (lead ? 'only ' : 'Only ') + list(who) + ' can come on for ' + starters + '.' : (lead ? 'nobody' : 'Nobody') + ' on your bench can come on for ' + starters + '.'));
  }
  if (dGk) {
    const gk = bench.find(p => p.Pos === 'GKP');
    if (!gk || flaggedOut(gk)) notes.push('<b>' + esc(dGk.Player) + ' is ' + chanceTxt(dGk) + '</b> and ' + (gk ? esc(gk.Player) + ' is out' : 'there is no keeper on your bench') + ', so no keeper can come on.');
  }
  return notes.map(t => '<div class="tm-cover">' + t.replace(/^./, c => c.toUpperCase()) + '</div>').join('');
}
function benchBlock(L, asList) {
  const slots = benchSlots(L);
  if (!slots.length) return '';
  const subs = L.as.subs;
  const subLine = subs.length ? '<div class="tm-subs">' + subs.map(s => '<span><b>' + esc(s.inn.Player) + '</b> on for ' + esc(s.out.Player) + (s.kind === 'likely' ? ' <i class="doubt-c">if he misses out</i>' : '') + '</span>').join('') + '</div>' : '';
  const body = asList
    ? slots.map(s => listRow(s.p, L, s.lab, s.swapped)).join('')
    : '<div class="tm-bslots">'
      + slots.map(s => {
        const p = s.p;
        return '<div class="tm-bs"><span class="tm-bl n">' + (s.swapped ? (L.marks[s.p.Code] === 'outl' ? 'Likely off' : 'Off') : s.lab) + '</span><span class="tm-bc">' + planCard(plateMarked(p, 80, L.marks, true), p, L) + '</span></div>';
      }).join('') + '</div>';
  /* the bench, one box (wave 11): the cards (or the rows), then who comes on and the cover warning under a hairline */
  const foot = subLine + coverNote(L);
  return K.box({ title: 'Bench', cls: 'tm-bench' + (asList ? ' ls' : ''), body: body + (foot ? '<div class="tm-bfoot">' + foot + '</div>' : '') });
}

/* list view row: face, name, position, the club's crest and short name, this week's opponent (its crest and short name:
   the difficulty chip, the live score or the final score; a blank gameweek has neither), the number alone (no pill:
   projection muted, live points green, banked points bold; UI.plateNum, the same number the small Plate wears), status.
   The crests (Parker, 8 Oct 2026) are the PL badges the Plates wear (UI.badge over the engine's badgeImg); one that fails
   to load hides itself and the short name stays, so a row never shows a broken image. */
const CREST = 16, OPP_CREST = 14;
/* a name in the list is never cut (22 Dec 2026: "Fernandez-Pardo" lost 20 px beside a bench slot on a 360 px phone,
   and the gallery stopped the build): it wraps at a space or a hyphen (30-team.css), and a single word of twelve
   letters or more, which has nowhere to wrap, steps down to the 13 px role. The hyphen carries a <wbr>: WebKit was
   still cutting the name after the first fix (it breaks a line at a hyphen less readily than Chromium), and a <wbr>
   is a place to wrap in every browser */
export const nameCls = n => (String(n == null ? '' : n).replace(/-/g, '- ').split(/\s+/).some(w => w.length >= 12) ? ' l' : '');
function listRow(p, L, lab, off) {
  const g = gwFix(p);
  let opp = '<span class="tm-fd blank">BLANK</span>', pts;
  if (!g.blank) {
    if (g.started) opp = '<span class="tm-lsc' + (g.done ? '' : ' on') + '">' + UI.badge(g.opp, OPP_CREST) + '<b>' + esc(g.opp) + '</b> ' + (g.home ? 'H' : 'A') + ' <span class="n">' + g.sc + '</span>' + (g.done ? '' : ' <span class="live-c n">' + g.min + '′</span>') + '</span>';
    else opp = oppChip(p.Club, g.f, { crest: OPP_CREST }) + (g.dbl ? '<span class="tm-dgw">DGW</span>' : '');
  }
  const pn = UI.plateNum(p);
  pts = '<span class="tm-lpts n ' + pn.st + '" title="' + (pn.st === 'bk' ? 'Points' : pn.st === 'live' ? 'Live points' : 'Projected points') + '">' + pn.txt + '</span>';
  const mk = L.marks[p.Code] || '';
  const tag = UI.subChip(mk) || UI.statusChip(p);   /* one chip: green SUB ON, amber LIKELY SUB, LIKELY OFF or the chance, red SUBBED OFF or OUT (Parker, 10 Oct 2026); a sub state outranks availability */
  const ps = L.editing ? planState(p, L) : null;
  const at = ps ? ' tm-pp' + (ps.sel ? ' sel' : ps.no ? ' no' : '') + '" data-plan="' + esc(ps.c) + '" role="button" tabindex="0"' + ps.aria : '" data-open="player:' + esc(p.Code) + '" role="button" tabindex="0"';
  return '<div class="row tap tm-lr' + (off ? ' off' : '') + at + '>'
    + (lab ? '<span class="tm-lslot n">' + esc(off ? 'Off' : lab) + '</span>' : '')
    + UI.face(p, 36, p.Status === 'd' ? { ring: 'var(--doubt)' } : flaggedOut(p) ? { ring: 'var(--loss)' } : {})
    + '<span class="tm-lm"><b class="ell' + nameCls(p.Player) + '">' + esc(p.Player).replace(/-/g, '-<wbr>') + '</b><span class="sub tm-lmeta">' + POSN[p.Pos] + ' · ' + UI.badge(p.Club, CREST) + esc(p.Club) + tag + '</span></span>'
    + '<span class="tm-lopp">' + opp + '</span>' + pts + '</div>';
}

export function lineupPage(team) {
  const L = lineupData(team);
  if (!L.xi.length) return UI.empty('No lineup yet', 'Your squad shows here once the draft is in.');
  const asList = VIEW.lineup === 'list';
  /* the deadline's time is the state pill's alone (its one home); whether the eleven is the likely one, your plan or
     FPL's own is the chip's (stateRow, wave 16: in place of the line "Likely lineup until the deadline") */
  const body = asList
    ? K.box({ title: 'Starting XI', cls: 'tm-list', body: L.xi.map(p => listRow(p, L)).join('') })
    : pitch(team, L);
  const call = safe(() => jiveCall(team), null);
  const callHtml = call ? safe(() => mediaHTML(call, false), '') : '';
  return todoStrip(team) + toolbar(team, L) + stateRow(team) + body
    + benchBlock(L, asList)
    + (callHtml ? K.section('From Jive') + '<div class="tm-post">' + callHtml + '</div>' : '');
}
