/* ucl/store.js: what the club draft keeps on this phone (wave 17, 15 Dec 2026). Two keys, both through UI.lsKey like
   every other key of the app. The draft lives on the phone for now; saving it for everyone comes after the owner's
   feedback, so nothing here writes to the Sheet, the web app or any server. A phone that refuses storage keeps nothing
   and the page still works (the replay opens on the sample draft every time).
   emt-ucl        what was made on this phone
     { v: 1, players: 'on' | 'off',                    the player rule's switch (How points work); unset means the
                                                       season's own setting
       drafts: { '<season>': D, '<season>-mock': D } } one draft a season, and the mock made before the real pool is known
     D { pool: [club id], drawn: [team, in the order the wheel drew them], picks: [{ team, club, player }] }
   emt-ucl-live   the last good copy of what this season's reader read (ucl/live.js): the parsed scoreboard, the table,
                  the market, the summaries (kept for good) and the squads, each with its time. A key of its own, so a
                  copy too big for the phone to keep costs the draft nothing. */
import * as UI from '../ui.js';

const KEY = 'emt-ucl', LIVE_KEY = 'emt-ucl-live';
function read() {
  try { const v = JSON.parse(localStorage.getItem(UI.lsKey(KEY)) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
}
function write(o) { try { localStorage.setItem(UI.lsKey(KEY), JSON.stringify(o)); return true; } catch (e) { return false; } }

/* the player rule on this phone: 'on', 'off' or '' when the switch was never touched */
export function ruleKept() { const v = read().players; return v === 'on' || v === 'off' ? v : ''; }
export function keepRule(on) { const o = read(); o.v = 1; o.players = on ? 'on' : 'off'; return write(o); }

const clean = d => (d && typeof d === 'object' && Array.isArray(d.pool) && Array.isArray(d.drawn) && Array.isArray(d.picks) ? {
  pool: d.pool.map(String), drawn: d.drawn.map(String),
  picks: d.picks.filter(p => p && p.team && p.club !== undefined && p.club !== null).map(p => ({ team: String(p.team), club: String(p.club), player: p.player && p.player.id !== undefined && p.player.id !== null && p.player.id !== '' ? { id: String(p.player.id), name: String(p.player.name || '') } : null })),
} : null);
/* a kept draft, or null: one whose clubs are not the pool handed in, or whose managers are not the league's teams (a
   renamed team, another league's phone), is no draft */
export function draftOf(id, pool, teams) {
  const d = clean((read().drafts || {})[id]); if (!d) return null;
  const inPool = {}, isTeam = {}; (pool || d.pool).forEach(c => { inPool[String(c)] = 1; }); (teams || d.drawn).forEach(t => { isTeam[t] = 1; });
  if (pool && (d.pool.length !== pool.length || !d.pool.every(c => inPool[c]))) return null;
  if (!d.drawn.every(t => isTeam[t]) || new Set(d.drawn).size !== d.drawn.length) return null;
  if (!d.picks.every(p => inPool[p.club] && d.drawn.indexOf(p.team) > -1)) return null;
  return d;
}
export function keepDraft(id, d) {
  const o = read(), all = Object.assign({}, o.drafts);
  if (d) all[id] = clean(d); else delete all[id];
  o.v = 1; o.drafts = all;
  return write(o);
}

/* the reader's last good copy (ucl/live.js): null when there is none or it cannot be read */
export function liveCopy() { try { const v = JSON.parse(localStorage.getItem(UI.lsKey(LIVE_KEY)) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
export function keepLiveCopy(o) { try { localStorage.setItem(UI.lsKey(LIVE_KEY), JSON.stringify(o)); return true; } catch (e) { return false; } }
