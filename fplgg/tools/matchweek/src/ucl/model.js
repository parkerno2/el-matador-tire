/* ucl/model.js: what the page shows, worked out once a draw (wave 17, 15 Dec 2026). The season on show (last season's
   replay, or this season in the league's own app), the stop the replay stands at, the draft in use, the rules in force
   (the config, with the player rule's switch of this phone over it) and from them the managers' table and every
   club's log (ucl/engine.js). The screens (ucl/views.js, ucl/draft.js, ucl/sheet.js) read view() and nothing else, so a
   figure on a tab and the same figure in a sheet come from one list.

   The page opens on 2025/26 at The final until a real 2026/27 draft exists on the phone. The demo is the replay alone:
   it has no other season and reads nothing from any network. Managers are the engine's own teams (TEAMS, the source the
   League table uses), never a name written here. */
import * as UI from '../ui.js';
import * as E from './engine.js';
import * as Store from './store.js';
import { replaySeason } from './record.js';
import { reader } from './live.js';

export const REPLAY = '2025-26';
/* The demo is last season's replay and nothing else. Its build defines __MW_DEMO__ true, which makes each test of it
   below a constant, so the bundler drops this season's whole data layer (ucl/live.js: the readers, their addresses)
   from the demo's bundle; tests/app-ucl.js builds it and looks. The flag is tested where it is used, in full, because
   a constant folds only where it stands. */
/* the seasons the switch offers, newest first */
export const seasons = () => (typeof __MW_DEMO__ !== 'undefined' && __MW_DEMO__ ? [{ id: REPLAY, label: '2025/26' }] : [{ id: E.SEASON.id, label: E.SEASON.label }, { id: REPLAY, label: '2025/26' }]);
/* this season's reader on this phone: the browser's fetch and clock, the last good copy in the phone's storage, the
   rules in force. Made the first time the page looks at this season; making it reads the storage and asks nothing */
let LIVE = null;
const live = () => LIVE || (LIVE = reader({ fetch: (u, o) => window.fetch(u, o), now: () => Date.now(), load: Store.liveCopy, save: Store.keepLiveCopy, rules: () => rulesNow(false) }));
/* this season as the phone has it; in the demo there is none, and the replay stands in so nothing is ever read */
const thisSeason = () => (typeof __MW_DEMO__ !== 'undefined' && __MW_DEMO__ ? replaySeason() : live().season());
/* read what is due of this season (pages/ucl.js calls it every few seconds while the season is on show): a promise of
   true when anything changed. The demo reads nothing. */
export function liveTick(force) { return typeof __MW_DEMO__ !== 'undefined' && __MW_DEMO__ ? Promise.resolve(false) : live().tick(force).then(changed => { if (changed) touch(); return changed; }); }
/* a club's squad for the pick board, from ESPN: a promise of the list, or of null when it cannot be read */
export function liveSquad(club) { return typeof __MW_DEMO__ !== 'undefined' && __MW_DEMO__ ? Promise.resolve(null) : live().squad(club).then(list => { touch(); return list; }); }
/* the session's state: the season on show, the replay's stop, whether it is playing, the bracket's round, the pool's sort */
export const ST = { season: '', stop: -1, playing: false, round: '', sort: 'place' };

/* the league's managers, as the engine has them (an odd league's average team is nobody) */
export const teams = () => (typeof TEAMS === 'undefined' ? [] : Object.keys(TEAMS).filter(t => !UI.isAvgT(t)));
const poolIds = season => (season.clubs || []).map(c => c.id);
const asDraft = d => (d ? { pool: d.pool, teams: d.drawn, picks: d.picks } : null);

/* the rules in force: the config, and over its player rule this phone's switch; the replay opens with the rule on */
export function rulesNow(replay) {
  const kept = Store.ruleKept(), on = kept ? kept === 'on' : replay ? true : !!E.RULES.players.on;
  return on === !!E.RULES.players.on ? E.RULES : Object.assign({}, E.RULES, { players: Object.assign({}, E.RULES.players, { on }) });
}
/* the draft a season's screens run on: { draft, kind }.
   replay: your own once it is complete ('own'), else the sample ('sample'); live: the real one once the real pool is
   drafted ('real'), else none */
export function draftInUse(season) {
  const t = teams();
  if (season.replay) {
    const own = asDraft(Store.draftOf(season.id, poolIds(season), t));
    if (own && own.teams.length === t.length && E.complete(own)) return { draft: own, kind: 'own' };
    return { draft: E.sampleDraft(season, t), kind: 'sample' };
  }
  const real = season.poolFinal ? asDraft(Store.draftOf(season.id, poolIds(season), t)) : null;
  return real && real.teams.length === t.length && E.complete(real) ? { draft: real, kind: 'real' } : { draft: null, kind: 'none' };
}
export function seasonId() {
  const all = seasons();
  if (!all.some(s => s.id === ST.season)) {
    /* the first look: this season once its real draft is on the phone, else last season's replay */
    const live = all.filter(s => s.id !== REPLAY)[0], L = live ? thisSeason() : null;
    ST.season = L && draftInUse(L).kind === 'real' ? live.id : REPLAY;
  }
  return ST.season;
}
export function setSeason(id) { if (seasons().some(s => s.id === id) && id !== ST.season) { ST.season = id; ST.stop = -1; ST.round = ''; ST.playing = false; } }

let MEMO = { key: '', v: null };
export function view() {
  const id = seasonId(), replay = id === REPLAY, season = replay ? replaySeason() : thisSeason();
  const stops = E.stops(season);
  if (ST.stop < 0 || ST.stop >= stops.length) ST.stop = stops.length - 1;
  const rules = rulesNow(replay), D = draftInUse(season);
  const key = [id, replay ? ST.stop : 'live', rules.players.on ? 1 : 0, D.kind, D.draft ? JSON.stringify(D.draft.picks) : '', season.stamp || '', UI.you() || ''].join('|');
  if (MEMO.key === key && MEMO.v) return MEMO.v;
  const stop = replay ? stops[ST.stop] : null, asOf = replay ? stop.asOf : null;
  const table = D.draft ? E.standings(season, D.draft, { asOf, rules }) : null;
  const score = table ? table.score : E.score(season, { asOf, rules });
  const owner = {}, pickOf = {}, clubs = {};
  if (D.draft) D.draft.picks.forEach(p => { owner[p.club] = p.team; pickOf[p.club] = p; });
  (season.all || []).forEach(c => { clubs[c.id] = c; });
  (season.clubs || []).forEach(c => { clubs[c.id] = c; });
  const v = { id, replay, season, stops, at: ST.stop, stop, asOf, rules, draft: D.draft, kind: D.kind, rows: table ? table.rows : [], score, owner, pickOf, clubs, bracket: E.bracket(season, asOf) };
  MEMO = { key, v };
  return v;
}
/* forget the memo (a draft was changed on the phone, the live data moved) */
export function touch() { MEMO = { key: '', v: null }; }
