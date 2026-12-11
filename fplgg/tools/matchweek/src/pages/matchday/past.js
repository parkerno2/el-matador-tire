/* matchday/past.js: a finished matchup of an earlier gameweek (wave 14, 8 Dec 2026; the hands-on review's finding 9: "A
   finished matchup cannot be opened ... This is the one thing the official app has that is missing here"). Every
   finished result opens it: the Gameweek screen's cards, League > Table's results, My team > Season's results and the
   manager sheet's results (kit.js matchupHref). The address is #/matchday/matchup/<gw>/<i>.
   The same page as the live Matchup page, on the same kit, with that week's final figures only (no projection, no win
   chance, no record or form of today's):
     the header      the final score (kit.js matchupHeader, the record and the form left out: today's would read as that
                     week's), the gameweek and a derby's name its eyebrow, the arrows walking that week's matchups
                     (yours first); pinned as a 56 px bar on scroll, as the live page's
     Top scorer      each side's best points that week (a tie: the higher BPS), on one Head to head row
     Head to head    both XIs on the position spine (kit.js h2hRow, as matchup.js draws them): the card, his points, the
                     opponent and the event marks; within a line the best first; each line's points over its column;
                     a man FPL brought on wears a small neutral SUB chip
     Auto subs       FPL's automatic substitutions that week (wave 15, 10 Dec 2026; the GW Log's Sub column, Code.gs
                     v3.40): one row a sub on the kit's crest-lane row (kit.js boxRow: the manager's lane and crest,
                     "<In> on for <Out>", what the man who came on scored), yours first. Drawn only for a team whose
                     week the log has checked (model.js subsKnown) and only when there is one: a week without the
                     column shows nothing and claims nothing
     Bench           each bench, its points over its column, every man with what he scored; under it, an XI man who
                     did not play with nobody FPL could bring on (the log is the lineup after FPL's auto subs, so a
                     sub who came on is in the XI and the man he replaced on the bench)
   Every number is model.js pastMx's (the GW Log, GW Stats, Club Fixtures, H2H Fixtures). A gameweek older than the
   league's log says so in words. */
import * as UI from '../../ui.js';
import * as K from '../../kit.js';
import * as M from './model.js';
import { HH_W, sameMatch } from './matchup.js';

const esc = UI.esc;
const POS = [['GKP', 'Goalkeeper'], ['DEF', 'Defence'], ['MID', 'Midfield'], ['FWD', 'Forwards']];

/* which past matchup an address names ([gw, i]); null when it is not one (this gameweek's is the live page) */
export function wanted(args) {
  if (!args || args.length < 2) return null;
  const g = parseInt(args[0], 10);
  if (!(g >= 1 && g < D.gw) || !M.fxOfGw(g).length) return null;
  const n = M.fxOfGw(g).length;
  let i = parseInt(args[1], 10);
  if (!(i >= 0 && i < n)) i = M.pastOrder(g)[0];
  return { g, i };
}
export const hrefOf = (g, i) => '#/matchday/matchup/' + g + '/' + i;

/* one side of a Head to head row: the card (no bubble: the figure sits beside it), his points as a final figure, the
   opponent with his badge, the event marks; a man without minutes the red "!" and DID NOT PLAY, as the live page's; a
   man FPL brought on (model.js onFor) a neutral SUB chip that names who he came on for (opt.sub false leaves it out:
   the Top scorer row) */
export function side(x, opt = {}) {
  if (!x) return null;
  const dnp = !x.blank && !(x.mins > 0), opp = x.blank ? '' : M.pastOpp(x), on = opt.sub !== false && x.onFor ? x.onFor.p.Player : '';
  const label = x.p.Player + ', ' + x.pts + (x.pts === 1 ? ' point' : ' points') + (dnp ? ', did not play' : '') + (on ? ', came on for ' + on : '') + (opp ? ', ' + opp : ', no match');
  return { code: x.code, label, fig: { txt: String(x.pts), kind: 'bk' }, opp: opp ? { club: x.fx && (x.club === x.fx.Home ? x.fx.Away : x.fx.Home), text: opp } : null,
    none: x.blank ? 'No match' : '', when: null, marks: K.eventMarks(M.pastEvents(x)),
    tag: dnp ? '<span class="chip out">DID NOT PLAY</span>' : on ? '<span class="chip md-subc" title="' + esc('On for ' + on) + '">SUB</span>' : '',
    card: UI.plateMini(x.p, HH_W, { noOpen: true, noBubble: true, mark: '', flag: false, dnp }) };
}
/* a position's two columns paired best with best: [{ l, r }] */
export function pairs(m, pos) {
  const by = T => T.xi.filter(x => x.pos === pos).sort((a, b) => b.pts - a.pts || String(a.p.Player).localeCompare(String(b.p.Player)));
  const a = by(m.tl), b = by(m.tr), out = [];
  for (let k = 0; k < Math.max(a.length, b.length); k++) out.push({ l: a[k], r: b[k] });
  return out;
}
const sum = list => list.reduce((s, x) => s + (x ? x.pts : 0), 0);
function headToHead(m) {
  return '<div class="md-hh">' + POS.map(([pos, name]) => {
    const ps = pairs(m, pos);
    if (!ps.length) return '';
    /* a line of one row a side (the goalkeepers) has no subtotal: it would repeat the row's own figures */
    const one = ps.length < 2, L = ps.map(o => o.l), R = ps.map(o => o.r);
    return K.h2hHead(name, one ? null : String(sum(L)), one || m.avg ? null : String(sum(R)))
      + ps.map(o => K.h2hRow({ l: side(o.l), r: side(o.r), link: sameMatch(o.l, o.r) ? 'Same match: a goal for one can cost the other' : '' })).join('');
  }).join('') + '</div>';
}
/* the bench: the goalkeeper's slot, then the outfield men by position (the log keeps no bench order, so the spine says
   only GK), each with what he scored; the line's head is each bench's points */
function benchOf(T) {
  const gk = T.bench.find(x => x.pos === 'GKP') || null, ord = { DEF: 0, MID: 1, FWD: 2 };
  return { gk, out: T.bench.filter(x => x !== gk).sort((a, b) => (ord[a.pos] - ord[b.pos]) || b.pts - a.pts || String(a.p.Player).localeCompare(String(b.p.Player))) };
}
const NO_COVER = '<span class="md-asi"><i>!</i></span>';
function benches(m) {
  const a = benchOf(m.tl), b = benchOf(m.tr), rows = [];
  if (a.gk || b.gk) rows.push(K.h2hRow({ pos: 'GK', l: side(a.gk), r: side(b.gk), cls: 'bn' }));
  for (let k = 0; k < Math.max(a.out.length, b.out.length); k++) rows.push(K.h2hRow({ l: side(a.out[k]), r: side(b.out[k]), cls: 'bn' }));
  const notes = m.tl.noCover.concat(m.tr.noCover).map(x => '<div class="md-asr no">' + NO_COVER + '<span class="t-meta"><b>' + esc(x.p.Player) + '</b> did not play (no cover on the bench)</span></div>').join('');
  return '<div class="md-bench">' + K.h2hHead('Bench', m.tl.logged ? String(m.tl.benchPts) : null, m.tr.logged ? String(m.tr.benchPts) : null)
    + (rows.length ? rows.join('') : '<div class="md-none t-meta">No bench</div>') + (notes ? '<div class="md-asl">' + notes + '</div>' : '') + '</div>';
}
/* FPL's automatic substitutions that week: one crest-lane row a sub, the left side's first (yours when you are in it).
   The two names are the row's label and "on for" between them is meta, on the one baseline (two of the five roles, no
   style of its own). The figure is what the man who came on scored (his GW pts in the log); the row opens his sheet */
export function subRows(m) {
  return [m.tl, m.tr].flatMap(T => T.subs.map(s => ({ t: T.t, inn: s.inn, out: s.out })));
}
function autoSubs(m) {
  const rows = subRows(m).map(s => K.boxRow({ team: s.t, you: s.t === m.me, cls: 'md-sub', lead: UI.crest(s.t, 24),
    nameHTML: esc(s.inn.p.Player) + ' <span class="t-meta">on for</span> ' + esc(s.out.p.Player), fig: String(s.inn.pts), open: 'player:' + s.inn.code,
    label: s.inn.p.Player + ' on for ' + s.out.p.Player + ', ' + s.inn.pts + (s.inn.pts === 1 ? ' point' : ' points') })).join('');
  return rows ? K.box({ title: 'Auto subs', cls: 'md-bx md-subs', body: rows }) : '';
}
/* each side's top scorer that week, one Head to head row (the figure his points) */
function topScorers(m) {
  if (!m.tl.top && !m.tr.top) return '';
  return K.box({ title: 'Top scorer', cls: 'md-bx md-top', body: '<div class="md-tsc">' + K.h2hRow({ l: side(m.tl.top, { sub: false }), r: side(m.tr.top, { sub: false }) }) + '</div>' });
}

/* the header's data (the kit's MatchupHeader and pinned bar read it): the final score, you (or the home side) on the left */
export function headData(m) {
  const sd = t => (UI.isAvgT(t) ? M.avgSide(t) : { team: t, name: FIRSTOF(t), full: t.length > 20 ? UI.short(t) : t, mgr: FIRSTOF(t), you: m.me === t, rec: '' });
  return { i: m.i, href: '', mine: m.mine, kicker: ['Gameweek ' + m.g, m.derby || ''].filter(Boolean), L: sd(m.L), R: sd(m.R),
    num: { l: String(m.sl), r: String(m.sr), kind: 'final' }, ph: 'ft', win: null, live: null, frozen: null };
}

export function render(g, i) {
  const m = M.pastMx(g, i);
  if (!m) return UI.empty('No matchup here', 'Gameweek ' + g + ' has no matchup ' + (i + 1) + '.');
  const d = headData(m), ord = M.pastOrder(g), n = ord.length, at = Math.max(0, ord.indexOf(i)), href = k => hrefOf(g, ord[(k + n) % n]);
  const head = K.matchupHeader(d, { id: 'md-mh', form: false, nav: n > 1 ? { i: at, n, prev: href(at - 1), next: href(at + 1) } : null }) + K.pinBar(d);
  const ln = [['--mcL', K.lane(m.L)], ['--mcR', K.lane(m.R)]].filter(x => x[1]).map(x => x[0] + ':' + x[1] + ';').join('');
  const open = '<div class="md-mu md-past' + (m.avg ? ' md-avg' : '') + '"' + (ln ? ' style="' + ln + '"' : '') + '>';
  /* an older gameweek than the league's log: the score stands, the lineups were never kept */
  if (!m.logged) return open + head + K.box({ cls: 'md-bx md-nolog', label: 'Lineups', body: UI.empty('No lineups for Gameweek ' + g,
    m.logFrom ? 'The league’s log starts at Gameweek ' + m.logFrom + '.' : 'The league’s log starts with the next gameweek to finish.') }) + '</div>';
  return open + head + topScorers(m)
    + K.box({ cls: 'md-bx md-xi', label: 'Head to head', body: headToHead(m) })
    + autoSubs(m)
    + K.box({ cls: 'md-bx md-bn', label: 'Bench', body: benches(m) }) + '</div>';
}
