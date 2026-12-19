/* ucl/sheet.js: the club draft's bottom sheets (wave 17, 15 Dec 2026), one registered kind with three faces:
     data-open="ucl:how"            How points work: every value read from the rules in force (ucl/engine.js RULES, never
                                    typed here), both ceilings and the season's total worked out from them, and the
                                    player rule's switch, kept on this phone and changing every figure at once
     data-open="ucl:mgr:<team>"     a manager: each of his clubs with its points and its log line by line, his player's
                                    goals and assists under the club, and a total at the foot that is the row's own
                                    (both come from the one list, ucl/model.js view())
     data-open="ucl:club:<id>"      a club on the pick board: ucl/draft.js draws it (clubSheet) and answers its taps
   main.js registers it beside the page (SHEETS.ucl), outside the product build. */
import * as UI from '../ui.js';
import * as K from '../kit.js';
import * as E from './engine.js';
import * as M from './marks.js';
import * as Store from './store.js';
import { view, touch } from './model.js';
import { ord } from './views.js';
import { clubSheet, clubSheetTap, clubSheetType, wantSquad } from './draft.js';

const esc = s => UI.esc(s);
const plus = n => '<b class="t-sfig fg">+' + n + '</b>';
const row = (name, fig) => '<div class="ucl-row"><b class="t-lab">' + esc(name) + '</b>' + fig + '</div>';

/* ---------- How points work ---------- */
function howSheet(V) {
  const R = V.rules, C = E.ceilings(R), T = E.seasonTotal(R), on = !!R.players.on;
  const two = E.ROUNDS.filter(r => r.legs === 2);
  const sw = '<div class="k-seg ucl-rule" role="radiogroup" aria-label="Player rule">' + [['on', 'On'], ['off', 'Off']].map(([v, l]) => '<button type="button" role="radio" data-ucl-rule="' + v + '" aria-checked="' + ((v === 'on') === on) + '"' + ((v === 'on') === on ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>';
  return '<div class="ucl-sheet ucl-how">'
    + '<header class="ucl-sh"><h2 class="ucl-sht">How points work</h2><p class="t-meta">Clubs score in the Champions League knockout rounds.</p></header>'
    + K.box({ title: 'A leg', body: row('Won', plus(R.leg.win)) + row('Drawn', plus(R.leg.draw)) })
    + K.box({ title: 'Winning a tie', body: two.map(r => row(r.name, plus(R.tie[r.id] || 0))).join('') })
    + K.box({ title: 'The final', body: row('Won', plus(R.final.win)) + row('The cup', plus(R.final.cup)),
      foot: R.final.shootout === 'draw' ? 'Level after extra time: both clubs take the draw, and the cup goes to the shootout’s winner.' : 'Level after extra time: the shootout’s winner takes the win and the cup.' })
    + K.box({ title: 'The bye', body: row('League phase top eight', plus(R.bye)) })
    + K.box({ title: 'The most a club can score', body: row('From the play-offs', '<b class="t-sfig fg">' + C.playoff + '</b>') + row('With the bye', '<b class="t-sfig fg">' + C.bye + '</b>')
      + row('A whole season hands out', '<b class="t-sfig fg">' + (T.min === T.max ? T.min : T.min + ' to ' + T.max) + '</b>') })
    + K.box({ title: 'Players', aside: sw, cls: 'ucl-plb' + (on ? '' : ' off'), body: row('A goal', plus(R.players.goal)) + row('An assist', plus(R.players.assist)), foot: 'Each club is picked with one of its players. Own goals and shootout kicks never count.' })
    + '</div>';
}

/* ---------- a manager ---------- */
function managerSheet(V, team) {
  const r = V.rows.filter(x => x.team === team)[0];
  if (!r) return '<div class="ucl-sheet"><div class="sk-miss">' + UI.empty('No draft to show', '') + '</div></div>';
  const on = !!V.rules.players.on, you = team === UI.you();
  const head = '<header class="ucl-sh ucl-mh">' + UI.crest(team, 40)
    + '<div class="who"><h2 class="ucl-sht">' + esc(UI.first(team)) + '</h2><span class="t-meta">' + esc(team) + '</span></div>'
    + '<div class="tags">' + (V.kind === 'sample' ? '<span class="chip">Sample draft</span>' : '') + (you ? '<span class="chip">You</span>' : '') + '<span class="t-meta"><b>' + ord(r.pos) + '</b> · <b>' + r.alive + '</b> of <b>' + r.of + '</b> still in</span></div></header>';
  const line = (text, pts) => '<div class="ucl-ln"><span class="t-meta">' + esc(text) + '</span><span class="t-meta fg"><b>+' + pts + '</b></span></div>';
  /* "yet" is said only while a club can still score: not once it is out, and of nobody once the final is played */
  const over = Object.keys(V.score.clubs).some(k => V.score.clubs[k].champion);
  const clubs = r.picks.map(p => {
    const c = V.clubs[p.club] || { id: p.club, name: '', short: '' }, S = V.score.clubs[p.club] || { pts: 0, club: 0, player: 0, log: [] };
    const own = S.log.filter(e => e.kind !== 'goal' && e.kind !== 'assist'), mine = S.log.filter(e => e.kind === 'goal' || e.kind === 'assist');
    const chip = S.champion ? '<span class="chip good">Champions</span>' : S.out ? '<span class="chip bad">Out</span>' : '';
    const yet = S.out || over ? '' : ' yet';
    let body = '<div class="ucl-ch">' + M.crest(c, 28) + '<span class="who"><b class="t-lab">' + esc(c.name || c.short) + '</b>' + (S.champion ? M.champ() : '') + chip + '</span><b class="t-sfig fg">' + S.club + '</b></div>'
      + (own.length ? own.map(e => line(E.lineText(e), e.pts)).join('') : '<div class="ucl-ln"><span class="t-meta">No points' + yet + '</span></div>');
    if (on) {
      const L = E.playerLines(mine);
      body += p.player ? '<div class="ucl-ch pl"><span class="who"><b class="t-lab">' + esc(p.player.name) + '</b></span><b class="t-sfig fg">' + S.player + '</b></div>'
        + (L.length ? L.map(l => line(l.text, l.pts)).join('') : '<div class="ucl-ln"><span class="t-meta">No goals or assists' + yet + '</span></div>')
        : '<div class="ucl-ln"><span class="t-meta">No player picked with this club</span></div>';
    }
    return K.box({ cls: 'ucl-cb1', label: c.name || 'Club', body });
  }).join('');
  const foot = '<div class="ucl-tot"><span class="who"><b class="t-lab">Total</b>' + (on ? '<span class="t-meta"><b>' + r.club + '</b> from clubs, <b>' + r.player + '</b> from players</span>' : '') + '</span><b class="t-fig">' + r.pts + '</b></div>';
  return '<div class="ucl-sheet ucl-mgr">' + head + clubs + foot + '</div>';
}

const part = arg => { const s = String(arg === null || arg === undefined ? '' : arg), i = s.indexOf(':'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; };
export default {
  cls: 'sk-ucl',
  render(arg) {
    const V = view(), [kind, rest] = part(arg);
    if (kind === 'how') return howSheet(V);
    if (kind === 'mgr') return managerSheet(V, rest);
    if (kind === 'club') return clubSheet(V, rest);
    return null;
  },
  mount(el, arg) {
    { const [kind, rest] = part(arg); if (kind === 'club') wantSquad(rest); }   /* this season: the club's squad from ESPN, asked once */
    if (el.__ucl) return;   /* a refresh mounts again on the same sheet: the listeners are already there */
    el.__ucl = true;
    el.addEventListener('error', e => { M.failed(e, view().clubs); }, true);
    el.addEventListener('input', e => { clubSheetType(e, el); });
    el.addEventListener('click', e => {
      if (clubSheetTap(e, el)) return;
      const b = e.target.closest('[data-ucl-rule]'); if (!b) return;
      e.stopPropagation();
      Store.keepRule(b.getAttribute('data-ucl-rule') === 'on'); touch();
      if (window.MW) { window.MW.render({ keepScroll: true }); window.MW.refreshSheet(); }
      const again = el.querySelector('[data-ucl-rule][aria-checked="true"]'); if (again) again.focus({ preventScroll: true });
    });
  },
};
