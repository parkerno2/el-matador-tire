/* matchday/matchup.js: one matchup on one page (the redesign of 4 Dec 2026). The header is the one home of the
   projected score, the live score, the win chance (with the draw) and the players to play; it stays pinned as a 56 px
   bar while the page scrolls. Under it: Pitch (one XI at a time, yours first) or List (both XIs side by side), the
   shared fixtures, who is in form, the benches with the auto-subs, the head to head, and the numbers behind the
   projection or the score. Every component is the kit's (src/kit.js); every number is the engine's (./model.js). */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import * as M from './model.js';
import { inForm } from '../../data/form.js';

const esc = UI.esc;
/* view: pitch | list. side: L (you, or the home side) | R. open: the folded sections that are open. at: the matchup
   the side belongs to (another matchup starts on its left side again) */
export const ST = { view: 'pitch', side: 'L', open: new Set(), at: -1 };
const POS = [['FWD', 'Forwards'], ['MID', 'Midfield'], ['DEF', 'Defence'], ['GKP', 'Goalkeeper']];
const POSL = { GKP: 'Goalkeepers', DEF: 'Defenders', MID: 'Midfielders', FWD: 'Forwards' };
const nb = s => esc(s).replace(/ /g, ' ');

/* ---------- the chip under a pitch card ----------
   Parker, 4 Dec 2026: the opponent with his badge is what sits under a card, not the role or the kick-off. Before his
   match: the opponent club's badge and code with home or away ("[badge] SUN (H)"). Once it starts, a second line: the
   minute (or FT) and the event marks. Roles (Rotation, Fringe, Doubt, Out) live in the List view, the bench and To do;
   the card's own status badge still flags a doubt or an injury on the pitch. Kick-off times live in the List view and
   Fixtures. */
const oppClub = x => { const f = x && x.fx; return !f ? '' : x.club === f.Home ? f.Away : f.Home; };
export function chip(x) {
  if (!x) return { html: '', say: '' };
  const st = M.statusLine(x, true);
  if (x.blank) return { html: '<span class="md-sl">No match</span>', say: 'no match' };
  const opp = M.oppOf(x), oc = oppClub(x);
  const top = '<span class="md-sl-o">' + K.clubBadge(oc, 16) + '<b>' + nb(opp) + '</b></span>';
  if (!x.started || x.st === 'pre') return { html: '<span class="md-sl">' + top + '</span>', say: opp };
  const marks = K.eventMarks(M.events(x));
  if (x.finished) return { html: '<span class="md-sl ft">' + top + '<span class="md-sl-t"><b>FT</b>' + marks + '</span></span>', say: opp + ', full time', dnp: !!st.dnp };
  return { html: '<span class="md-sl' + (st.live ? ' lv' : '') + '">' + top + '<span class="md-sl-t"><b>' + nb(st.t) + '</b>' + marks + '</span></span>', say: opp + ', ' + st.t };
}

/* ---------- the pitch: one XI ---------- */
function token(x, T) {
  const st = M.statusLine(x, true), b = M.bubble(x), c = chip(x);
  const sub = T.subs.find(s => String(s.inn.Code) === x.code);
  /* the card is the small Plate, untouched: the one status badge (UI.plateStatus; a sub outranks a doubt, and a doubt
     stops mattering once his match has started) and the bubble in its three states */
  const mark = sub ? (sub.kind === 'locked' ? 'in' : 'inl') : '';
  const title = sub ? (sub.kind === 'locked' ? 'On for ' : 'Likely on for ') + sub.out.Player : '';
  const badge = UI.plateStatus(x.p, mark, { title, flag: !x.started, dnp: !!st.dnp });
  const label = x.p.Player + ', ' + (b.cls === 'pj' ? 'projected ' + b.txt : b.txt + ' points') + (badge ? ', ' + badge.t : '') + (c.say ? ', ' + c.say : '');
  /* a double-figure haul turns the bubble gold, a banked blank goes quiet */
  const pv = parseFloat(b.txt), tone = (b.cls === 'bk' || b.cls === 'lv') && pv >= 10 ? 'haul' : b.cls === 'bk' && pv <= 1 ? 'blank' : '';
  return '<span class="md-tk" data-open="player:' + esc(x.code) + '" role="button" tabindex="0" aria-label="' + esc(label) + '"><span class="md-ph">'
    + UI.plateMini(x.p, 64, { noOpen: true, mark, title, flag: !x.started, dnp: !!st.dnp, bubble: { st: b.cls, txt: b.txt, cls: tone, live: x.live } }) + '</span>'
    + c.html + '</span>';
}
function pitch(m, T) {
  const rows = POS.map(([pos]) => {
    const g = T.players.filter(x => x.pos === pos);
    return '<div class="md-row n' + Math.max(1, g.length) + '">' + g.map(x => token(x, T)).join('') + '</div>';
  }).join('');
  /* before the deadline the XI is the likely one (the engine leaves out players FPL has flagged) */
  const likely = m.ph === 'pre' && !lineupsLocked();
  return '<div class="md-pw"><div class="md-pitch"><div class="md-lines" aria-hidden="true"><i class="cc"></i><i class="hl"></i><i class="bx b"></i><i class="sx b"></i><i class="ar b"></i></div>'
    + '<div class="md-pk"><span class="n">' + esc(T.form) + '</span>' + (likely ? '<span>Likely XI</span>' : '') + '</div>'
    + '<div class="md-half">' + rows + '</div></div></div>';
}

/* ---------- two-sided rows: the List, the fixtures, the bench ---------- */
function cell(x, T, side, opt = {}) {
  if (!x) return K.playerCell(null, { side });
  const st = M.statusLine(x, true), sub = T.subs.find(s => String(s.inn.Code) === x.code);
  const extra = (sub ? UI.subChip(sub.kind === 'locked' ? 'in' : 'inl') : '') + (st.dnp ? '<span class="chip out">DID NOT PLAY</span>' : '') + (opt.extra || '');
  const where = opt.noFx || x.blank ? '' : nb(M.oppOf(x));
  const when = x.blank ? 'No match' : opt.noFx && !x.started ? '' : '<span class="' + (st.live ? 'live-c' : '') + '">' + nb(st.t) + '</span>';
  return K.playerCell(x.p, { side, extra, sub: [where, when].filter(Boolean).join(' '), marks: K.eventMarks(M.events(x)) });
}
const bub = x => (x ? K.bubble(Object.assign({}, M.bubble(x))) : '');
function pairRows(m, pos) {
  const sort = l => l.slice().sort((a, b) => b.final - a.final);
  const a = sort(m.tl.players.filter(x => x.pos === pos)), b = sort(m.tr.players.filter(x => x.pos === pos));
  const n = Math.max(a.length, b.length), out = [];
  for (let i = 0; i < n; i++) out.push(K.pairRow(cell(a[i], m.tl), [bub(a[i]), bub(b[i])], cell(b[i], m.tr, 'r')));
  return out.join('');
}
function list(m) {
  return '<div class="md-list">' + ['GKP', 'DEF', 'MID', 'FWD'].map(pos => '<div class="md-lg">' + POSL[pos] + '</div>' + pairRows(m, pos)).join('') + '</div>';
}

/* ---------- fixtures: the Premier League matches both sides have a starter in ---------- */
export function sharedFixtures(m) {
  const inFx = (T, f) => T.players.filter(x => x.fxs.includes(f)).sort((a, b) => b.final - a.final);
  return M.gwCf().map(f => ({ f, l: inFx(m.tl, f), r: inFx(m.tr, f) })).filter(o => o.l.length && o.r.length);
}
export function fxData(f, timeOnly) {
  const done = fin(f.Finished), live = M.liveFx(f), sc = M.hasScore(f) && (done || live);
  return { home: f.Home, away: f.Away, ko: timeOnly ? M.tTime(M.koOf(f)) : M.tKo(M.koOf(f)), score: sc ? [num(f['Home goals']), num(f['Away goals'])] : null, state: done ? 'ft' : live ? 'live' : '', minute: live ? Math.round(num(f.Mins)) : null };
}
function fixtures(m) {
  const sh = sharedFixtures(m), all = M.gwCf().length;
  if (!sh.length) return '';
  return K.section('Fixtures', { link: { label: 'All ' + all, href: '#/matchday/gameweek' } })
    + '<div class="md-fxl">' + sh.map(o => {
      const n = Math.max(o.l.length, o.r.length), rows = [];
      for (let i = 0; i < n; i++) rows.push(K.pairRow(cell(o.l[i], m.tl, '', { noFx: true }), [bub(o.l[i]), bub(o.r[i])], cell(o.r[i], m.tr, 'r', { noFx: true })));
      return '<div class="md-fxb">' + K.fixtureRow(fxData(o.f)) + rows.join('') + '</div>';
    }).join('') + '</div>';
}

/* ---------- in form: the top three of each XI by points over their last five gameweeks ---------- */
export const inFormOf = T => inForm(T.xi.map(p => p.Code), { n: K.FORM_N, limit: 3 });
function inFormBlock(m) {
  const a = inFormOf(m.tl), b = inFormOf(m.tr), n = Math.max(a.length, b.length);
  if (!n) return '';
  const c = (o, side) => (o ? K.playerCell(UI.player(o.code), { side }) : K.playerCell(null, { side }));
  const tot = o => (o ? '<span class="md-ift"><b class="n">' + o.pts + '</b><em>pts</em></span>' : '');
  const rows = [];
  for (let i = 0; i < n; i++) rows.push(K.pairRow(c(a[i]), [tot(a[i]), tot(b[i])], c(b[i], 'r')));
  return K.section('In form') + '<div class="md-if">' + rows.join('') + '</div>';
}

/* ---------- still to come (live): banked and to come, then the biggest still to kick off ---------- */
function toCome(m) {
  if (m.ph !== 'live') return '';
  const A = m.tl.split, B = m.tr.split, max = Math.max(A.banked + A.rem, B.banked + B.rem, 1);
  const bar = (S, k) => '<span class="md-sb ' + k + '"><i style="width:' + (100 * Math.max(0, S.banked) / max).toFixed(1) + '%"></i><i class="h" style="width:' + (100 * Math.max(0, S.rem) / max).toFixed(1) + '%"></i></span>';
  const kL = m.mine ? 'you' : 'hi', kR = m.mine ? 'them' : 'lo';
  let h = '<div class="md-sbg"><span>' + esc(FIRSTOF(m.L)) + '</span>' + bar(A, kL) + '<b class="n">+' + M.f1(Math.max(0, A.rem)) + '</b>'
    + '<span>' + esc(FIRSTOF(m.R)) + '</span>' + bar(B, kR) + '<b class="n">+' + M.f1(Math.max(0, B.rem)) + '</b></div>';
  const big = m.tl.players.map(x => ({ x, t: m.L })).concat(m.tr.players.map(x => ({ x, t: m.R })))
    .filter(o => !o.x.started && !o.x.blank).sort((a, b) => b.x.final - a.x.final).slice(0, 3);
  h += big.map(o => K.playerRow(o.x.p, { lead: UI.crest(o.t, 16), sub: nb(M.oppOf(o.x)) + ' ' + nb(M.tKo(o.x.ko)), bubble: M.bubble(o.x) })).join('');
  return K.section('Still to come') + '<div class="md-tc">' + h + '</div>';
}

/* ---------- benches and auto-subs ---------- */
const ICON_UP = '<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 L8.5 5.5 H6.2 V8.5 H3.8 V5.5 H1.5 Z"/></svg>';
export function subLines(T, kind) {
  return T.subs.filter(s => s.kind === kind).map(s => '<div class="md-asr' + (kind === 'likely' ? ' lk' : '') + '"><span class="md-asi">' + ICON_UP + '</span><span><b>' + esc(s.inn.Player) + '</b> ' + (kind === 'locked' ? 'on' : 'likely on') + ' for ' + esc(s.out.Player) + ' <span class="sub">(' + esc(M.subReason(s)) + ')</span></span></div>').join('');
}
/* a starter whose match finished without him and nobody came on (no fit cover on the bench) stays on the pitch with
   the red "!"; the bench says it in words, under the auto-sub lines */
export function dnpLines(T) {
  return T.players.filter(x => x.finished && !(x.mins > 0)).map(x => '<div class="md-asr no"><span class="md-asi"><b>!</b></span><span><b>' + esc(x.p.Player) + '</b> did not play <span class="sub">(' + esc(M.fxLabel(x.fx)) + ' finished, no cover on the bench)</span></span></div>').join('');
}
function benches(m) {
  const col = T => {
    const outL = new Set(T.subs.filter(s => s.kind === 'locked').map(s => String(s.out.Code))), outK = new Set(T.subs.filter(s => s.kind === 'likely').map(s => String(s.out.Code)));
    return T.bench.map(p => ({ x: M.pl(p), extra: outL.has(String(p.Code)) ? UI.subChip('out') : outK.has(String(p.Code)) ? UI.subChip('outl') : '' }));
  };
  const a = col(m.tl), b = col(m.tr), n = Math.max(a.length, b.length), rows = [];
  for (let i = 0; i < n; i++) rows.push(K.pairRow(a[i] ? cell(a[i].x, m.tl, '', { extra: a[i].extra, noFx: true }) : K.playerCell(null, {}), [a[i] ? bub(a[i].x) : '', b[i] ? bub(b[i].x) : ''], b[i] ? cell(b[i].x, m.tr, 'r', { extra: b[i].extra, noFx: true }) : K.playerCell(null, { side: 'r' })));
  const notes = subLines(m.tl, 'locked') + subLines(m.tr, 'locked') + subLines(m.tl, 'likely') + subLines(m.tr, 'likely') + dnpLines(m.tl) + dnpLines(m.tr);
  return K.section('Bench') + '<div class="md-bench">' + (n ? rows.join('') : '<div class="md-none sub">No bench</div>') + (notes ? '<div class="md-asl">' + notes + '</div>' : '') + '</div>';
}

/* ---------- head to head: the series, the last three meetings, the next one ---------- */
function h2h(m) {
  const a = m.L, b = m.R, rec = M.record(a, b), mt = M.meetings(a, b);
  if (!rec) return '';
  const lead = rec.a > rec.b ? a : rec.b > rec.a ? b : null;
  /* the tally reads the way the line says it, the leader's wins first ("Ravi leads the series 5-4"), as on Home */
  const head = !rec.n ? 'First ever meeting' : lead ? (lead === m.me ? 'You lead the series' : FIRSTOF(lead) + ' leads the series') : 'The series is level';
  const t = rec.n || 1, pc = v => Math.round(100 * v / t);
  let h = '<div class="md-ser"><b>' + esc(head) + '</b>' + (rec.n ? '<span class="n md-ser-n">' + Math.max(rec.a, rec.b) + '-' + Math.min(rec.a, rec.b) + '</span>' + (rec.d ? '<span class="sub"><span class="n">' + rec.d + '</span> drawn</span>' : '') : '') + '</div>'
    + (rec.n ? '<div class="md-ser-b">' + K.winBar({ l: pc(rec.a), d: pc(rec.d), r: 100 - pc(rec.a) - pc(rec.d) }, { mine: m.mine }) + '</div>' : '');
  const rows = mt.slice(-3).reverse().map(f => {
    const l = num(f.Home === a ? f['Home pts'] : f['Away pts']), r = num(f.Home === a ? f['Away pts'] : f['Home pts']);
    const res = l > r ? 'w' : l < r ? 'l' : 'd';
    return '<div class="md-mt"><span class="n md-gw">GW' + num(f.GW) + '</span><span class="md-mtx">' + esc(FIRSTOF(a)) + ' <b class="n">' + l + '-' + r + '</b> ' + esc(FIRSTOF(b)) + '</span>' + (m.mine ? '<span class="k-fs"><span class="k-fs-c"><i class="' + res + '">' + res.toUpperCase() + '</i></span></span>' : '') + '</div>';
  }).join('');
  const next = (D.fx || []).filter(f => num(f.GW) > D.gw && ((f.Home === a && f.Away === b) || (f.Home === b && f.Away === a))).sort((x, y) => num(x.GW) - num(y.GW))[0];
  h += rows + (next ? '<div class="md-mt"><span class="n md-gw">GW' + num(next.GW) + '</span><span class="md-mtx sub">Next meeting</span></div>' : '');
  return K.section('Head to head', { aside: m.derby ? esc(m.derby) : '' }) + '<div class="md-h2h">' + h + '</div>';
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
  const sub = t => '<div class="md-wh">' + esc(t) + '</div>';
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
  return '<button type="button" class="md-fold' + (open ? ' open' : '') + '" data-md-fold="why" aria-expanded="' + open + '"><h2>' + esc(title) + '</h2>' + UI.icon('chev', 16, 'currentColor', 2.2) + '</button>'
    + (open ? '<div class="md-stats' + (mine ? ' md-mine' : '') + '"><div class="md-shd"><span>' + esc(FIRSTOF(m.L)) + '</span><span>' + esc(FIRSTOF(m.R)) + '</span></div>' + body + '</div>' : '');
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
  d.kicker = 'GW' + D.gw + (m.derby ? ' · ' + m.derby : '');
  const href = k => '#/matchday/matchup/' + ((k + n) % n);
  const head = K.matchupHeader(d, { id: 'md-mh', nav: n > 1 ? { i, n, prev: href(i - 1), next: href(i + 1) } : null }) + K.pinBar(d);
  const T = ST.side === 'R' ? m.tr : m.tl;
  const controls = '<div class="md-ctl">' + K.seg([{ id: 'pitch', label: 'Pitch', on: ST.view !== 'list' }, { id: 'list', label: 'List', on: ST.view === 'list' }], { attr: 'md-view', label: 'View' })
    + (ST.view === 'list' ? '' : K.seg([{ id: 'L', label: FIRSTOF(m.L), lead: UI.crest(m.L, 16), on: ST.side !== 'R' }, { id: 'R', label: FIRSTOF(m.R), lead: UI.crest(m.R, 16), on: ST.side === 'R' }], { attr: 'md-side', label: 'Team', cls: 'md-sides' })) + '</div>';
  return head + controls
    + (ST.view === 'list' ? list(m) : pitch(m, T))
    + toCome(m) + fixtures(m) + inFormBlock(m) + benches(m) + h2h(m) + why(m);
}
