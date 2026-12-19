/* matchday/matchup.js: one matchup on one page (the redesign of 4 Dec 2026; wave 11). The header is the one home of the
   projected score, the live score, the win chance (with the draw) and the players to play; it stays pinned as a 56 px
   bar while the page scrolls, with the Head to head / Pitch switch stuck under it. Under it, a stack of bounded boxes
   (kit.js box): Head to head (both XIs on a position spine, card against card, the default) or Pitch (one XI at a time,
   yours first), the benches with the auto-subs, what is still to come, who is in form, the series, and the numbers
   behind the projection or the score. The arrows walk the matchups in the one order, yours first (model.js order).
   One colour rule for every bar between the two sides (the header's win bar, the pinned bar's, the series, still to
   come, the numbers): each manager's crest lane, you white (kit.js lane), set once on the page (md-mu). Every component
   is the kit's (src/kit.js); every number is the engine's (./model.js). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import * as M from './model.js';
import { inForm } from '../../data/form.js';

const esc = UI.esc;
/* view: h2h (both XIs on the position spine, the default) | pitch (one XI at a time). side: L (you, or the home side) | R. open: the folded sections that are open. at: the matchup
   the side belongs to (another matchup starts on its left side again) */
export const ST = { view: 'h2h', side: 'L', open: new Set(), at: -1 };
const POS = [['FWD', 'Forwards'], ['MID', 'Midfield'], ['DEF', 'Defence'], ['GKP', 'Goalkeeper']];
const nb = s => esc(s).replace(/ /g, ' ');

/* ---------- the chip under a pitch card ----------
   Parker, 4 Dec 2026: the opponent with his badge is what sits under a card, not the role or the kick-off. Roles
   (Rotation, Returning, Fringe, Doubt, Out) live in the Head to head view, the bench and To do; the card's own status badge still
   flags a doubt or an injury on the pitch. Kick-off times live on the Gameweek screen.
   One line, one height (Parker, 5 Dec 2026, after the review: chips wrapped and a row's cards stood uneven): the
   opponent club's badge and code with a quiet h or a, before his match and after it (no FT: the card's own badge says
   it is over); the green minute in place of h or a while he is on; "not on" while his match is on without him; "off"
   once he has been taken off. The event marks are not in the chip: they sit on their own line under it (marks), kept
   in every card of a row once one card has any, so the chips of a row stay level. */
const oppClub = x => { const f = x && x.fx; return !f ? '' : x.club === f.Home ? f.Away : f.Home; };
const notOn = x => x.st === 'bench' || (x.mins <= 0 && x.minute !== null);   /* M.statusLine's "not on yet" */
export function chip(x) {
  if (!x) return { html: '', say: '', marks: '' };
  const st = M.statusLine(x, true);
  if (x.blank) return { html: '<span class="md-sl">No match</span>', say: 'no match', marks: '' };
  const opp = M.oppOf(x), oc = oppClub(x), badge = K.clubBadge(oc, 16), code = '<b>' + esc(oc) + '</b>';
  const ha = '<i>' + (x.club === x.fx.Home ? 'h' : 'a') + '</i>';
  if (!x.started || x.st === 'pre') return { html: '<span class="md-sl"><span class="md-sl-o">' + badge + code + ha + '</span></span>', say: opp, marks: '' };
  const marks = K.eventMarks(M.events(x));
  if (x.finished) return { html: '<span class="md-sl ft"><span class="md-sl-o">' + badge + code + ha + '</span></span>', say: opp + ', full time', marks, dnp: !!st.dnp };
  if (notOn(x)) return { html: '<span class="md-sl no"><span class="md-sl-o">' + badge + '</span><span class="md-sl-t"><i>not on</i></span></span>', say: opp + ', not on yet', marks };
  if (x.st === 'off') return { html: '<span class="md-sl"><span class="md-sl-o">' + badge + code + '</span><span class="md-sl-t"><i>off</i></span></span>', say: opp + ', ' + st.t, marks };
  return { html: '<span class="md-sl' + (st.live ? ' lv' : '') + '"><span class="md-sl-o">' + badge + code + '</span><span class="md-sl-t">' + (st.live ? K.LIVE_DOT : '') + '<b class="n">' + nb(st.t) + '</b></span></span>', say: opp + ', ' + st.t, marks };
}

/* ---------- the eleven's state (wave 16): before the deadline each side's chip, LIKELY XI or (yours, while your plan is
   in force) YOUR PLAN; nothing after it ---------- */
const xiState = t => (UI.weekState() === 'pre' && !UI.isAvgT(t) ? K.xiChip(UI.planActive(t)) : '');
function xisRow(m) {
  if (UI.weekState() !== 'pre') return '';
  return '<div class="md-xis"><span>' + xiState(m.L) + '</span><span></span><span class="r">' + xiState(m.R) + '</span></div>';
}

/* ---------- the pitch: one XI ---------- */
function token(x, T, c = chip(x), evLine = false) {
  const st = M.statusLine(x, true), b = M.bubble(x);
  const sub = T.subs.find(s => String(s.inn.Code) === x.code);
  /* the card is the small Plate, untouched: the one status badge (UI.plateStatus; a sub outranks a doubt, and a doubt
     stops mattering once his match has started) and the bubble in its three states */
  const mark = sub ? (sub.kind === 'locked' ? 'in' : 'inl') : '';
  const title = sub ? (sub.kind === 'locked' ? 'On for ' : 'Likely on for ') + sub.out.Player : '';
  const badge = UI.plateStatus(x.p, mark, { title, flag: !x.started, dnp: !!st.dnp });
  const label = x.p.Player + ', ' + (b.cls === 'pj' ? 'projected ' + b.txt : b.txt + ' points') + (badge ? ', ' + badge.t : '') + (c.say ? ', ' + c.say : '');
  /* a double-figure haul turns the bubble gold, a banked blank goes quiet */
  /* below zero is neither: the bubble goes red by its own figure (UI.plateBubble, src/ui.js) */
  const pv = UI.val(b.txt), tone = (b.cls === 'bk' || b.cls === 'lv') && pv >= 10 ? 'haul' : b.cls === 'bk' && pv <= 1 && pv >= 0 ? 'blank' : '';
  return '<span class="md-tk" data-open="player:' + esc(x.code) + '" role="button" tabindex="0" aria-label="' + esc(label) + '"><span class="md-ph">'
    + UI.plateMini(x.p, 64, { noOpen: true, mark, title, flag: !x.started, dnp: !!st.dnp, bubble: { st: b.cls, txt: b.txt, cls: tone, live: x.live } }) + '</span>'
    + c.html + (evLine ? '<span class="md-ev">' + c.marks + '</span>' : '') + '</span>';
}
function pitch(m, T) {
  const rows = POS.map(([pos]) => {
    const g = T.players.filter(x => x.pos === pos), cs = g.map(chip), ev = cs.some(c => c.marks);
    return '<div class="md-row n' + Math.max(1, g.length) + '">' + g.map((x, k) => token(x, T, cs[k], ev)).join('') + '</div>';
  }).join('');
  /* before the deadline the XI is the likely one (FPL keeps lineups private until then), or your own plan: the chip
     beside the formation says which (wave 16, kit.js xiChip; it said "Likely XI" only when no lineup had been read,
     though the one read was last week's). The bubbles on the pitch wear no stamp (wave 11: "PROJ" read 4.9 px; the
     figure is now 13 px), so while every one of them is a projection the pitch's corner says so */
  const allPj = T.players.every(x => !x.started);
  return '<div class="md-pw"><div class="md-pitch"><div class="md-lines" aria-hidden="true"><i class="cc"></i><i class="hl"></i><i class="bx b"></i><i class="sx b"></i><i class="ar b"></i></div>'
    + '<div class="md-pk"><span class="n">' + esc(T.form) + '</span>' + xiState(T.t) + (allPj && M.hasProj() ? '<span class="md-pkp">Projected points</span>' : '') + '</div>'
    + '<div class="md-half">' + rows + '</div></div></div>';
}

/* ---------- Head to head: both XIs on a position spine (Parker, 5 Dec 2026: "like ESPN Fantasy: GK, DEF, DEF, DEF
   in the middle"; "keep the card designs on the left and right"; "projected or final points, no bubbles") ----------
   One row per slot, yours on the left. Each side is the gold card as it is (UI.plateMini, the bubble left off) and,
   between the card and the spine, his figure as plain type: the projection before his match (quiet), his points while
   it is on and after (white, bold). Under the figure the opponent with his badge, then the minute or FT with the
   event marks; a role exception sits there until his match starts. Within a position each side is ordered by its
   projection, best first, and stays in that order through the gameweek (the rows do not jump with live points). A
   position has as many rows as the side with more players there; the other side's slot is left blank. */
export const HH_W = 58;   /* the card's width in a row (15-kit.css --k-hh-w; 56 on a narrow phone) */
const HH_POS = [['GKP', 'GK', 'Goalkeeper'], ['DEF', 'DEF', 'Defence'], ['MID', 'MID', 'Midfield'], ['FWD', 'FWD', 'Forwards']];
const SAME_MATCH = 'Same match: a goal for one can cost the other';
export const byProj = l => l.slice().sort((a, b) => (b.proj === null ? -1 : b.proj) - (a.proj === null ? -1 : a.proj) || String(a.code).localeCompare(String(b.code)));
/* the two sides of a position, paired best with best: [{ l, r }], a missing side undefined */
export function pairs(m, pos) {
  const a = byProj(m.tl.players.filter(x => x.pos === pos)), b = byProj(m.tr.players.filter(x => x.pos === pos)), out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) out.push({ l: a[i], r: b[i] });
  return out;
}
/* a line's subtotal: the projections before a ball is kicked, the points after (a player yet to start has none) */
export function lineSum(m, list) {
  const pre = m.ph === 'pre' || m.ph === 'locked';
  if (pre) return M.hasProj() ? M.f1(list.reduce((s, x) => s + (x && x.proj !== null ? x.proj : 0), 0)) : null;
  return M.int(list.reduce((s, x) => s + (x && x.started ? x.pts : 0), 0));
}
/* once the line is under way: the projections still to come in it (its players yet to start), summed as their rows show
   them, so the points so far and this add up to the line's figures ("13 +4.3"); '' when nobody there is still to start */
export function lineRest(m, list) {
  if (m.ph === 'pre' || m.ph === 'locked') return '';
  const todo = list.filter(x => x && !x.started && !x.blank && x.proj !== null);
  return todo.length ? M.f1(todo.reduce((s, x) => s + UI.val(M.f1(x.proj)), 0)) : '';
}
export const sameMatch = (a, b) => !!(a && b && a.fx && a.fx === b.fx && a.club !== b.club);
/* one side of a row. opt.mark: the sub mark his card wears (in, inl on the pitch; out, outl on the bench) */
function hhSide(x, opt = {}) {
  if (!x) return null;
  const st = M.statusLine(x, true), b = M.bubble(x), mark = opt.mark || '', title = opt.title || '';
  const badge = UI.plateStatus(x.p, mark, { title, flag: !x.started, dnp: !!st.dnp });
  const opp = x.blank ? null : { club: oppClub(x), text: M.oppOf(x) };
  const begun = x.started && x.st !== 'pre';
  /* once the whole matchup is over FT goes without saying (the pill says FINAL): the marks stand alone */
  const when = !begun || (x.finished && opt.over) ? null : x.finished ? { t: 'FT', live: false } : { t: st.t, live: st.live };
  const tag = st.dnp ? '<span class="chip out">DID NOT PLAY</span>' : !x.started ? K.roleTag(x.code, { exceptions: true }) : '';
  const label = x.p.Player + ', ' + (b.cls === 'pj' ? 'projected ' + b.txt : b.txt + ' points') + (badge ? ', ' + badge.t : '') + (opp ? ', ' + opp.text : ', no match') + (x.finished ? ', full time' : when ? ', ' + when.t : '');
  return { code: x.code, label, fig: { txt: b.txt, kind: b.cls }, opp, none: x.blank ? 'No match' : '', when, marks: begun ? K.eventMarks(M.events(x)) : '', tag,
    card: UI.plateMini(x.p, HH_W, { noOpen: true, noBubble: true, mark, title, flag: !x.started, dnp: !!st.dnp }) };
}
function hhStarter(x, T, over) {
  if (!x) return null;
  const sub = T.subs.find(s => String(s.inn.Code) === x.code);
  return hhSide(x, sub ? { over, mark: sub.kind === 'locked' ? 'in' : 'inl', title: (sub.kind === 'locked' ? 'On for ' : 'Likely on for ') + sub.out.Player } : { over });
}
/* the XI's rows carry no position chip (Parker, 5 Dec 2026, after the review: the line's head says it); the spine keeps
   only the same-match link and its width goes to the two sides */
function headToHead(m) {
  const pre = m.ph === 'pre' || m.ph === 'locked';
  return '<div class="md-hh">' + HH_POS.map(([pos, , name]) => {
    const ps = pairs(m, pos);
    if (!ps.length) return '';
    /* a line of one row a side (the goalkeepers) has no subtotal: it would repeat the row's own figures */
    const one = ps.length < 2, L = ps.map(o => o.l), R = ps.map(o => o.r);
    /* "DEFENCE 12 v 5" on one baseline: the points so far, no projected remainder after them (the second review: "12
       +3.6 v 5 +11.3" read as arithmetic; each row still shows the projection of a player yet to start) */
    return K.h2hHead(name, one ? null : lineSum(m, L), one ? null : lineSum(m, R), { pj: pre })
      + ps.map(o => K.h2hRow({ l: hhStarter(o.l, m.tl, m.final), r: hhStarter(o.r, m.tr, m.final), link: sameMatch(o.l, o.r) ? SAME_MATCH : '' })).join('');
  }).join('') + '</div>';
}

export function fxData(f, timeOnly) {
  const done = fin(f.Finished), live = M.liveFx(f), sc = M.hasScore(f) && (done || live);
  return { home: f.Home, away: f.Away, ko: timeOnly ? M.tTime(M.koOf(f)) : M.tKo(M.koOf(f)), score: sc ? [num(f['Home goals']), num(f['Away goals'])] : null, state: done ? 'ft' : live ? 'live' : '', minute: live ? Math.round(num(f.Mins)) : null };
}
/* ---------- in form: the top three of each XI by points over their last five gameweeks ---------- */
export const inFormOf = T => inForm(T.xi.map(p => p.Code), { n: K.FORM_N, limit: 3 });
function inFormBlock(m) {
  const a = inFormOf(m.tl), b = inFormOf(m.tr), n = Math.max(a.length, b.length);
  if (!n) return '';
  const c = (o, side) => (o ? K.playerCell(UI.player(o.code), { side }) : K.playerCell(null, { side }));
  const tot = o => (o ? '<span class="md-ift"><b class="t-sfig">' + o.pts + '</b><em class="t-meta">pts</em></span>' : '');
  const rows = [];
  for (let i = 0; i < n; i++) rows.push(K.pairRow(c(a[i]), [tot(a[i]), tot(b[i])], c(b[i], 'r')));
  return K.box({ title: 'In form', aside: 'Last ' + K.FORM_N + ' gameweeks', cls: 'md-bx', body: '<div class="md-if">' + rows.join('') + '</div>' });
}

/* ---------- still to come (live): banked and to come a side (the players still to play are the Head to head rows above) ---------- */
function toCome(m) {
  if (m.ph !== 'live') return '';
  const A = m.tl.split, B = m.tr.split, max = Math.max(A.banked + A.rem, B.banked + B.rem, 1);
  const bar = (S, k) => '<span class="md-sb ' + k + '"><i style="width:' + (100 * Math.max(0, S.banked) / max).toFixed(1) + '%"></i><i class="h" style="width:' + (100 * Math.max(0, S.rem) / max).toFixed(1) + '%"></i></span>';
  /* each side in its manager's lane (the page's one colour rule, md-mu), the banked part solid and what is to come
     hatched; each label and its figure on one baseline */
  let h = '<div class="md-sbg"><span class="t-meta">' + esc(FIRSTOF(m.L)) + '</span>' + bar(A, 'l') + '<b class="t-sfig">+' + M.f1(Math.max(0, A.rem)) + '</b>'
    + '<span class="t-meta">' + esc(FIRSTOF(m.R)) + '</span>' + bar(B, 'r') + '<b class="t-sfig">+' + M.f1(Math.max(0, B.rem)) + '</b></div>';
  return K.box({ title: 'Still to come', cls: 'md-bx', body: '<div class="md-tc">' + h + '</div>' });
}

/* ---------- benches and auto-subs ---------- */
const ICON_UP = '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 L8.5 5.5 H6.2 V8.5 H3.8 V5.5 H1.5 Z"/></svg>';
export function subLines(T, kind) {
  return T.subs.filter(s => s.kind === kind).map(s => '<div class="md-asr' + (kind === 'likely' ? ' lk' : '') + '"><span class="md-asi">' + ICON_UP + '</span><span class="t-meta"><b>' + esc(s.inn.Player) + '</b> ' + (kind === 'locked' ? 'on' : 'likely on') + ' for <b>' + esc(s.out.Player) + '</b> (' + esc(M.subReason(s)) + ')</span></div>').join('');
}
/* a starter whose match finished without him and nobody came on (no fit cover on the bench) stays on the pitch with
   the red "!"; the bench says it in words, under the auto-sub lines */
export function dnpLines(T) {
  return T.players.filter(x => x.finished && !(x.mins > 0)).map(x => '<div class="md-asr no"><span class="md-asi"><i>!</i></span><span class="t-meta"><b>' + esc(x.p.Player) + '</b> did not play (' + esc(M.fxLabel(x.fx)) + ' finished, no cover on the bench)</span></div>').join('');
}
/* the bench in its slots: the goalkeeper, then the outfield subs in FPL's order. A sub who has come on (or is likely
   to) has left his slot to the starter he replaced, who sits there with the off mark on his card */
export function benchSlots(T) {
  const slots = benchOf(T.t).map(b => {
    const s = T.subs.find(o => String(o.inn.Code) === String(b.Code));
    return s ? { x: M.pl(s.out), mark: s.kind === 'locked' ? 'out' : 'outl', title: (s.kind === 'locked' ? 'Off for ' : 'Likely off for ') + s.inn.Player } : { x: M.pl(b) };
  }).filter(o => o.x);
  const gk = slots.find(o => o.x.pos === 'GKP') || null;
  return { gk, out: slots.filter(o => o !== gk) };
}
function benches(m) {
  const a = benchSlots(m.tl), b = benchSlots(m.tr), rows = [];
  const side = o => (o ? hhSide(o.x, Object.assign({ over: m.final }, o)) : null);
  if (a.gk || b.gk) rows.push(K.h2hRow({ pos: 'GK', l: side(a.gk), r: side(b.gk), cls: 'bn' }));
  for (let i = 0; i < Math.max(a.out.length, b.out.length); i++) rows.push(K.h2hRow({ pos: String(i + 1), l: side(a.out[i]), r: side(b.out[i]), cls: 'bn' }));
  const notes = subLines(m.tl, 'locked') + subLines(m.tr, 'locked') + subLines(m.tl, 'likely') + subLines(m.tr, 'likely') + dnpLines(m.tl) + dnpLines(m.tr);
  return '<div class="md-bench">' + K.h2hHead('Bench', null, null) + (rows.length ? rows.join('') : '<div class="md-none t-meta">No bench</div>') + (notes ? '<div class="md-asl">' + notes + '</div>' : '') + '</div>';
}

/* ---------- head to head: the series, the last three meetings, the next one ---------- */
function h2h(m) {
  const a = m.L, b = m.R, rec = M.record(a, b), mt = M.meetings(a, b);
  if (!rec) return '';
  const lead = rec.a > rec.b ? a : rec.b > rec.a ? b : null;
  /* the tally reads the way the line says it, the leader's wins first ("Ravi leads the series 5-4"), as on Home */
  const head = !rec.n ? 'First ever meeting' : lead ? (lead === m.me ? 'You lead the series' : FIRSTOF(lead) + ' leads the series') : 'The series is level';
  const t = rec.n || 1, pc = v => Math.round(100 * v / t);
  /* the series on one baseline: the line a label, the tally a figure, the draws a meta line */
  let h = '<div class="md-ser"><b class="t-lab">' + esc(head) + '</b>' + (rec.n ? (rec.d ? '<span class="t-meta"><b>' + rec.d + '</b> drawn</span>' : '') + '<span class="t-fig md-ser-n">' + Math.max(rec.a, rec.b) + '-' + Math.min(rec.a, rec.b) + '</span>' : '') + '</div>'
    + (rec.n ? '<div class="md-ser-b">' + K.winBar({ l: pc(rec.a), d: pc(rec.d), r: 100 - pc(rec.a) - pc(rec.d) }, { mine: m.mine }) + '</div>' : '');   /* in the two lanes, as the header's (md-mu) */
  const rows = mt.slice(-3).reverse().map(f => {
    const l = num(f.Home === a ? f['Home pts'] : f['Away pts']), r = num(f.Home === a ? f['Away pts'] : f['Home pts']);
    const res = l > r ? 'w' : l < r ? 'l' : 'd';
    /* one baseline: the gameweek and the score small figures (the winner's white), the names meta */
    return '<div class="md-mt"><span class="t-sfig md-gw">GW' + num(f.GW) + '</span><span class="md-mtx"><span class="t-meta">' + esc(FIRSTOF(a)) + '</span><b class="t-sfig' + (l < r ? '' : ' w') + '">' + l + '</b><i>-</i><b class="t-sfig' + (r < l ? '' : ' w') + '">' + r + '</b><span class="t-meta">' + esc(FIRSTOF(b)) + '</span></span>' + (m.mine ? '<span class="k-fs"><span class="k-fs-c"><i class="' + res + '">' + res.toUpperCase() + '</i></span></span>' : '') + '</div>';
  }).join('');
  const next = (D.fx || []).filter(f => num(f.GW) > D.gw && ((f.Home === a && f.Away === b) || (f.Home === b && f.Away === a))).sort((x, y) => num(x.GW) - num(y.GW))[0];
  h += rows + (next ? '<div class="md-mt"><span class="t-sfig md-gw">GW' + num(next.GW) + '</span><span class="md-mtx"><span class="t-meta">Next meeting</span></span></div>' : '');
  /* the derby's name is the header's eyebrow, never repeated here (wave 11, the audit's item 9); the box is the Series,
     as on Home's More (the switch above is Head to head) */
  return K.box({ title: 'Series', cls: 'md-bx', body: '<div class="md-h2h">' + h + '</div>' });
}

/* ---------- the numbers behind it, folded: the projection before kick-off, the match after ---------- */
const sumOf = (l, k) => l.reduce((s, x) => s + x[k], 0);
function lineVals(T, pos) {
  const g = T.players.filter(x => x.pos === pos);
  return { now: sumOf(g.filter(x => x.started), 'pts'), proj: sumOf(g, 'final') };
}
function rowsSum(T, fn) { return T.xiL.reduce((s, p) => { const r = (D.gwsCur || {})[String(p.Code)]; return s + (r && fxStarted(p.Club) ? fn(r, p) : 0); }, 0); }
function why(m) {
  const pre = m.ph === 'pre' || m.ph === 'locked', mine = m.mine;
  if (pre && !M.hasProj()) return '';
  const cr = (lab, a, b, fmt, opt) => K.compareRow(lab, a, b, Object.assign({ fmt, mine }, opt || {}));
  const d1 = v => M.f1(v), d2 = v => v.toFixed(2);
  const sub = t => '<div class="md-wh t-sec">' + esc(t) + '</div>';
  let body = '';
  if (pre) {
    const parts = T => { const o = { app: 0, goals: 0, assists: 0, cs: 0, gc: 0, saves: 0, defcon: 0, bonus: 0, cards: 0, emin: 0, ps: 0, n: 0 }; T.xi.forEach(p => { const h = hpPlayer(p, D.gw); Object.keys(h.parts || {}).forEach(k => { o[k] += h.parts[k]; }); o.emin += h.eMin || 0; o.ps += h.pStart || 0; o.n++; }); return o; };
    const a = parts(m.tl), b = parts(m.tr);
    body += sub('Projected points by line') + POS.map(([pos, lab]) => cr(lab, lineVals(m.tl, pos).proj, lineVals(m.tr, pos).proj, d1)).join('')
      + sub('Projected points from') + cr('Goals', a.goals, b.goals, d1) + cr('Assists', a.assists, b.assists, d1) + cr('Clean sheets', a.cs, b.cs, d1) + cr('Appearances', a.app, b.app, d1)
      + cr('Defensive contributions', a.defcon, b.defcon, d1) + cr('Saves', a.saves, b.saves, d1) + cr('Bonus', a.bonus, b.bonus, d1) + cr('Goals conceded', a.gc, b.gc, d1) + cr('Cards', a.cards, b.cards, d1)
      + sub('Minutes') + cr('Expected minutes', a.emin, b.emin) + cr('Average chance to start', a.n ? 100 * a.ps / a.n : 0, b.n ? 100 * b.ps / b.n : 0, v => Math.round(v) + '%');
  } else {
    const A = m.tl, B = m.tr, g = (T, k) => rowsSum(T, r => num(r[k]));
    const bonus = T => rowsSum(T, (r, p) => num(r.Bonus) || ((D.pbonus || {})[String(p.Code)] || 0));
    /* the score in the header counts bonus (FPL's, or the provisional one); xP never does, so the points beside it
       are the points before bonus, and the bonus row is the difference (the review's 18 v 17) */
    body += sub('Points by line') + POS.map(([pos, lab]) => cr(lab, lineVals(A, pos).now, lineVals(B, pos).now)).join('');
    body += sub('Where the points came from');
    if (D.hasXP && (A.done.length + B.done.length)) {
      const ax = T => { const rs = T.xiL.filter(p => fxStarted(p.Club)).map(p => (D.gwsCur || {})[String(p.Code)]).filter(r => r && num(r.Mins) > 0); return { act: rs.reduce((s, r) => s + num(r.Pts) - num(r.Bonus), 0), xp: rs.reduce((s, r) => s + xpOf(r), 0) }; };
      const a = ax(A), b = ax(B);
      body += cr('Points before bonus', a.act, b.act) + cr(m.final ? 'xP' : 'xP so far', a.xp, b.xp, d1);
    }
    body += cr('Bonus' + (Object.keys(D.pbonus || {}).length ? ', provisional' : ''), bonus(A), bonus(B))
      + cr('Goals', g(A, 'G'), g(B, 'G')) + cr('Assists', g(A, 'A'), g(B, 'A'))
      + cr('Expected goals (xG)', g(A, 'xG'), g(B, 'xG'), d2) + cr('Expected assists (xA)', g(A, 'xA'), g(B, 'xA'), d2)
      + cr('Clean sheets', rowsSum(A, (r, p) => (CSPTS[p.Pos] && num(r.CS) ? 1 : 0)), rowsSum(B, (r, p) => (CSPTS[p.Pos] && num(r.CS) ? 1 : 0)))
      + cr('Defensive contribution points', rowsSum(A, (r, p) => (num(r.DefCon) >= (DCTH[p.Pos] || 99) ? 2 : 0)), rowsSum(B, (r, p) => (num(r.DefCon) >= (DCTH[p.Pos] || 99) ? 2 : 0)))
      + cr('Saves', g(A, 'Saves'), g(B, 'Saves')) + cr('Yellow cards', g(A, 'YC'), g(B, 'YC'), null, { lowWins: true }) + cr('Minutes played', g(A, 'Mins'), g(B, 'Mins'));
  }
  const title = pre ? (m.win ? 'Why ' + Math.max(m.win.l, m.win.r) + '%' : 'Behind the projection') : 'Match stats';
  const open = ST.open.has('why');
  /* a bounded box whose header is the fold; its bars in the two lanes, as the header's (md-mu) */
  return '<section class="k-box md-bx md-why' + (open ? ' open' : '') + '"><button type="button" class="md-fold' + (open ? ' open' : '') + '" data-md-fold="why" aria-expanded="' + open + '"><h2 class="t-sec">' + esc(title) + '</h2>' + UI.icon('chev', 16, 'currentColor', 2.2) + '</button>'
    + (open ? '<div class="md-stats' + (mine ? ' md-mine' : '') + '"><div class="md-shd"><span class="t-lab">' + esc(FIRSTOF(m.L)) + '</span><span class="t-lab">' + esc(FIRSTOF(m.R)) + '</span></div>' + body + '</div>' : '') + '</section>';
}

/* ---------- the page body ---------- */
export function index(args) {
  const fx = M.gwFx();
  let i = args && args.length ? parseInt(args[0], 10) : NaN;
  if (!(i >= 0 && i < fx.length)) { const y = M.youIndex(); i = y >= 0 ? y : M.featuredIndex(); }
  return i;
}
export function render(args) {
  const fx = M.gwFx();
  if (!fx.length) return UI.empty('No matchups this gameweek', 'The fixtures for Gameweek ' + D.gw + ' aren’t in the sheet yet.');
  const i = index(args), m = M.mx(i), d = M.rowData(m), n = fx.length;
  if (ST.at !== i) { ST.at = i; ST.side = 'L'; }
  /* the eyebrow is a derby's name only (the second review, 5 Dec 2026: "Ravi leads 5-4" right above "16-17" read as a
     second score); the series lives in the Head to head block at the foot */
  d.kicker = m.derby || '';
  /* the arrows walk the one order, yours first ("1 of 4"; the audit: yours was "4 of 4"), the address the fixture's */
  const ord = M.order(), at = Math.max(0, ord.indexOf(i)), href = k => '#/matchday/matchup/' + ord[(k + n) % n];
  const head = K.matchupHeader(d, { id: 'md-mh', nav: n > 1 ? { i: at, n, prev: href(at - 1), next: href(at + 1) } : null }) + K.pinBar(d);
  /* against the average team (an odd league): your XI against League average, no opponent pitch and no switches; the
     bench is yours, Still to come sets your figure against the league's mean */
  if (m.avg) return '<div class="md-mu md-avg"' + (K.lane(m.L) ? ' style="--mcL:' + K.lane(m.L) + '"' : '') + '>' + head + pitch(m, m.tl)
    + K.box({ cls: 'md-bx md-bn', label: 'Bench', body: benches(m) }) + toCome(m) + '</div>';
  const T = ST.side === 'R' ? m.tr : m.tl;
  const pitchOn = ST.view === 'pitch', sc = !(m.ph === 'pre' || m.ph === 'locked');
  const controls = '<div class="md-ctl">' + K.seg([{ id: 'h2h', label: 'Head to head', on: !pitchOn }, { id: 'pitch', label: 'Pitch', on: pitchOn }], { attr: 'md-view', label: 'View' })
    /* the side switch carries each side's score once a ball is kicked ("Dec 16", "Ravi 17"; the second review) */
    + (!pitchOn ? '' : K.seg([{ id: 'L', label: FIRSTOF(m.L) + (sc ? ' ' + UI.int(m.sl) : ''), lead: UI.crest(m.L, 16), on: ST.side !== 'R' }, { id: 'R', label: FIRSTOF(m.R) + (sc ? ' ' + UI.int(m.sr) : ''), lead: UI.crest(m.R, 16), on: ST.side === 'R' }], { attr: 'md-side', label: 'Team', cls: 'md-sides' })) + '</div>';
  /* the one colour rule: the two lanes on the page, so every bar between the sides reads them (20-matchday.css) */
  const ln = [['--mcL', K.lane(m.L)], ['--mcR', K.lane(m.R)]].filter(x => x[1]).map(x => x[0] + ':' + x[1] + ';').join('');
  return '<div class="md-mu"' + (ln ? ' style="' + ln + '"' : '') + '>' + head + controls
    + (pitchOn ? pitch(m, T) : K.box({ cls: 'md-bx md-xi', label: 'Head to head', body: xisRow(m) + headToHead(m) }))
    + K.box({ cls: 'md-bx md-bn', label: 'Bench', body: benches(m) })
    + toCome(m) + inFormBlock(m) + h2h(m) + why(m) + '</div>';
}
