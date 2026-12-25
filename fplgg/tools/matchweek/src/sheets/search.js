/* Search: data-open="search": every player (D.plr + D.ro) and the eight teams, instant, with recent searches. The team
   tiles show the team's name over the manager's first name (wave 14, as Menu's Switch team: the short name could repeat
   the first name, "Jacob / Jacob"; the first-impression pass of 7 Dec 2026 had the first name over the short name).
   Wave 11 (7 Dec 2026): each group a bounded box (sheets/kit.js box), every text one of the five type roles: a player's
   name a label, his position and club the meta line, his owner the manager's first name under the crest (meta), his
   season points a small figure; a team row its name over the manager, the place and the record, in its crest lane. */
import * as UI from '../ui.js';
import * as K from './kit.js';
import { tab } from '../kit.js';

const esc = UI.esc;
const LS = UI.lsKey('emt-recent');   /* the product: one list a league (wave 13) */
let Q = '';

function recent() { try { const a = JSON.parse(localStorage.getItem(LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function remember(kind, v) {
  try { const a = recent().filter(x => !(x.k === kind && x.v === v)); a.unshift({ k: kind, v }); localStorage.setItem(LS, JSON.stringify(a.slice(0, 8))); } catch (e) { }
}
function pool() {
  return K.memo('srpool', () => {
    const seen = new Set(), out = [];
    (D.plr || []).forEach(p => { seen.add(String(p.Code)); out.push(p); });
    (D.ro || []).forEach(p => { if (!seen.has(String(p.Code))) out.push(p); });
    return out;
  });
}
const ownerOf = p => {
  const ro = (D.ro || []).find(r => String(r.Code) === String(p.Code));
  if (ro && TEAMS[ro.Team]) return ro.Team;
  return p.Owner && TEAMS[p.Owner] ? p.Owner : null;
};
function findPlayers(q, n) {
  const list = pool();
  let rk = list.map(p => ({ p, r: nameRank(p, q) })).filter(o => o.r < Infinity);
  if (!rk.length) rk = list.filter(p => nameMatch(p, q)).map(p => ({ p, r: 5 }));
  if (!rk.length) { const cq = normN(q); if (cq.length > 2) rk = list.filter(p => normN(String(p.Player) + ' ' + String(p['Full name'] || '')).includes(cq)).map(p => ({ p, r: 6 })); }
  return rk.sort((a, b) => a.r - b.r || num(b.p['Season pts']) - num(a.p['Season pts'])).slice(0, n).map(o => o.p);
}
function findTeams(q) {
  const w = normW(q); if (!w) return [];
  return Object.keys(TEAMS).filter(t => { const hay = normW(t + ' ' + UI.short(t) + ' ' + (TEAMS[t].mgr || '') + ' ' + K.nameOf(t)); return w.split(' ').every(x => hay.split(' ').some(h => h.startsWith(x))); });
}
function findClub(q) {
  const w = normW(q); if (w.length < 3) return null;
  return Object.keys(typeof CLUBNAME !== 'undefined' ? CLUBNAME : {}).find(c => c.toLowerCase() === w || normW(CLUBNAME[c]).startsWith(w)) || null;
}

function playerRow(p) {
  const own = ownerOf(p), status = (D.plr || []).find(x => String(x.Code) === String(p.Code)) || p;
  return '<button type="button" class="sr-r" data-open="player:' + esc(p.Code) + '" data-rk="p" data-rv="' + esc(p.Code) + '" aria-label="' + esc(p.Player + ', ' + (own ? UI.first(own) + '\u2019s' : 'free agent') + ', ' + UI.int(num(p['Season pts'])) + ' points') + '">' + UI.face(p, 40)
    + '<span class="sr-m"><b class="t-lab">' + esc(p.Player) + '</b><span class="sr-m2">' + UI.statusChip(status) + '<span class="t-meta">' + esc(p.Pos) + ' · ' + esc(K.clubName(p.Club)) + '</span></span></span>'
    + (own ? '<span class="sr-o" title="' + esc(own) + '">' + UI.crest(own, 20) + '<i class="t-meta">' + esc(UI.first(own)) + '</i></span>' : '<span class="chip free">FREE</span>')
    + '<span class="sr-p"><b class="t-sfig' + UI.negCls(UI.int(num(p['Season pts']))) + '">' + UI.int(num(p['Season pts'])) + '</b><i class="t-meta">pts</i></span></button>';
}
function teamRow(t) {
  const s = K.standOf(t);
  return '<button type="button" class="sr-r k-lane" data-open="manager:' + esc(t) + '" data-rk="t" data-rv="' + esc(t) + '"' + tab(t) + '>' + UI.crest(t, 34)
    + '<span class="sr-m"><b class="t-lab">' + esc(t) + '</b><span class="t-meta">' + esc(K.nameOf(t)) + (s.has ? '<u>·</u><span class="n">' + K.ord(s.pos) + '</span><u>·</u><span class="n">' + K.rec(s) + '</span>' : '') + '</span></span>'
    + '<span class="sr-ch">' + UI.icon('chev', 16, 'var(--tx2)') + '</span></button>';
}
function results(q) {
  q = (q || '').trim();
  if (!q) {
    const rec = recent().map(x => x.k === 't' ? (TEAMS[x.v] ? teamRow(x.v) : '') : (UI.player(x.v) ? playerRow(UI.player(x.v)) : '')).filter(Boolean);
    return (rec.length ? K.box('Recent', rec.join(''), { aside: '<button type="button" class="sr-clr" data-clear-recent>Clear</button>' }) : '')
      + K.box('Teams', '<div class="sr-teams">' + Object.keys(TEAMS).map(t => '<button type="button" data-open="manager:' + esc(t) + '" data-rk="t" data-rv="' + esc(t) + '" aria-label="' + esc(UI.first(t) + ', ' + t) + '">' + UI.crest(t, 36) + '<b class="t-lab sr-tm">' + esc(t) + '</b><span class="t-meta sr-tt">' + esc(UI.first(t)) + '</span></button>').join('') + '</div>')
      + (rec.length ? '' : '<p class="t-meta sr-hint">' + UI.say('Search any Premier League player by name', 'Search any player by name') + ', a club like “Brighton”, or a manager.</p>');
  }
  const ts = findTeams(q), ps = findPlayers(q, 30), club = !ps.length || ps.length < 3 ? findClub(q) : null;
  let html = '';
  if (ts.length) html += K.box('Teams', ts.map(teamRow).join(''));
  if (ps.length) html += K.box('Players', ps.map(playerRow).join(''), { aside: ps.length === 30 ? 'top 30' : '<span class="n">' + ps.length + '</span>' });
  if (club) {
    const cp = pool().filter(p => p.Club === club).sort((a, b) => num(b['Season pts']) - num(a['Season pts'])).slice(0, 12);
    if (cp.length) html += K.box(K.clubName(club), cp.map(playerRow).join(''), { aside: 'top ' + cp.length + ' by points' });
  }
  return html || '<div style="height:16px"></div>' + UI.empty('No one matches “' + q + '”', 'Try a surname, a shorter spelling, or a club name.');
}

export default {
  cls: 'sk-search',
  render() {
    return '<div class="sr-wrap"><div class="sr-bar"><label class="sr-in">' + UI.icon('search', 18, 'var(--tx3)', 2.2)
      + '<input type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Players and teams" aria-label="Search players and teams" value="' + esc(Q) + '">'
      + '<button type="button" class="sr-x"' + (Q ? '' : ' hidden') + ' aria-label="Clear search">' + UI.icon('close', 14, 'var(--tx2)', 2.4) + '</button></label></div>'
      + '<div class="sr-res" data-r="res" aria-live="polite">' + results(Q) + '</div></div>';
  },
  mount(el) {
    const root = el.querySelector('.sr-wrap'); if (!root) return;
    const inp = root.querySelector('input'), res = root.querySelector('[data-r="res"]'), clr = root.querySelector('.sr-x');
    const upd = () => { Q = inp.value; res.innerHTML = results(Q); clr.hidden = !Q; };
    inp.addEventListener('input', upd);
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const f = res.querySelector('[data-open]'); if (f) { e.preventDefault(); inp.blur(); f.click(); } }
    });
    clr.addEventListener('click', e => { e.preventDefault(); inp.value = ''; upd(); inp.focus(); });
    root.addEventListener('click', e => {
      if (e.target.closest('[data-clear-recent]')) { try { localStorage.removeItem(LS); } catch (er) { } upd(); return; }
      const r = e.target.closest('[data-rk]'); if (r) remember(r.dataset.rk, r.dataset.rv);
    });
    if (!el.dataset.srOpen) { el.dataset.srOpen = '1'; try { inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) { } }
  },
  unmount() { Q = ''; },
};
