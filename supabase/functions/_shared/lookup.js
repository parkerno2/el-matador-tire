/* supabase/functions/_shared/lookup.js: league-lookup's rules (wave 13; a team's link since wave 15, 10 Dec 2026). Pure
   ESM: league-lookup/index.ts gives it FPL (two read-only GETs), tests/supabase.js gives it stubs and fixtures.

     GET ?id=<league id>      the league a page asks about
       200 { ok: true, league: { id, name, draftStatus, scoring, size, transactionMode, average }, teams: [{ fplEntryId,
             name, manager, firstName }], warnings: [...] }
       4xx/5xx { ok: false, error, code }      code: bad-request, not-found, not-drafted, size, fpl
                                               (register-league's codes; not-drafted and size also carry
                                               league: { id, name })
     GET ?entry=<team id>     the league a team plays in (matchweek.gg takes a team's link: site/public/league-id.js)
       FPL Draft's public team endpoint (/api/entry/<id>/public) says which league the team is in (entryLeague below),
       then the answer is exactly what ?id= answers for that league, plus via: { entryId, team }:
       200 { ...the ?id= answer, via }
       422 { ok: false, error, code: not-drafted | size, league: { id, name }, via }   the league is found, and it is
                                               not one Matchweek takes yet
       4xx/5xx { ok: false, error, code }      code: bad-request, team-none (no such team, or a team in no league),
                                               team-many (a team in more than one: we do not pick), fpl
     ?entry= wins when both are given.

   Never a guess: the league is named only when FPL's team body has the shape below, lists exactly one league, and that
   league's own details list the team. Anything else is a 502 with code fpl. manager is the first name and the last
   initial (S1: no full names). No message has a dash. */
import { entriesOf, drafted, shortMgr, MIN_TEAMS, MAX_TEAMS } from './leaguecfg.js';

export const MAX_ID = 99999999;   /* eight digits, the same bound as the page's reader (league-id.js) */
const whole = v => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_ID;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const str = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const fail = (status, code, error, extra) => ({ status, body: Object.assign({ ok: false, error, code }, extra || {}) });
const FPL_DOWN = 'FPL is not answering right now. Try again in a minute.';
const FPL_ODD = 'FPL answered something Matchweek did not expect for that team. Use the league\'s link or id for now.';

/* a query value as an id: digits only, in range */
export function idOf(v) {
  const s = String(v == null ? '' : v).trim();
  if (!/^\d{1,12}$/.test(s)) return null;
  const n = Number(s);
  return whole(n) ? n : null;
}

/* The one reader of FPL Draft's public team body (GET /api/entry/<id>/public).
   Shape verified against the live API on 10 Dec 2026: { entry: { id, name, league_set: [<league id>], ... } }, a 404
   with "No such entry" for an id that is no team (tests/fixtures/fpl-entry-public.json holds the keys, with made-up
   values). This reads exactly that and nothing looser:
     entry                 an object
     entry.id              when present, the team asked for
     entry.league_set      an array of whole numbers, the ids of the team's leagues
     entry.name            the team's name (optional here: the league's details name the team too)
   -> { ok: true, leagueId, team }                    exactly one league
   -> { ok: false, code: 'team-none', team }          an empty league_set
   -> { ok: false, code: 'team-many', team, leagues } more than one league: which is theirs is not ours to pick
   -> { ok: false, code: 'fpl' }                      any other shape: no league is read from it */
export function entryLeague(body, entryId) {
  const e = isObj(body) ? body.entry : null;
  if (!isObj(e)) return { ok: false, code: 'fpl' };
  if (e.id != null && e.id !== entryId) return { ok: false, code: 'fpl' };
  if (!Array.isArray(e.league_set) || !e.league_set.every(whole)) return { ok: false, code: 'fpl' };
  const ids = Array.from(new Set(e.league_set)), team = str(e.name).slice(0, 80);
  if (!ids.length) return { ok: false, code: 'team-none', team };
  if (ids.length > 1) return { ok: false, code: 'team-many', team, leagues: ids.length };
  return { ok: true, leagueId: ids[0], team };
}

/* FPL's league details as the page's answer: { status, body, entries } (entries: the league's real entries when the
   details could be read, for the entry path's own check) */
async function leagueAnswer(id, deps) {
  let r;
  try { r = await deps.fetchDetails(id); } catch (e) { return fail(502, 'fpl', FPL_DOWN); }
  if (r.status === 404) return fail(404, 'not-found', 'There is no FPL Draft league with the id ' + id + '.');
  if (r.status < 200 || r.status >= 300) return fail(502, 'fpl', 'FPL answered ' + r.status + '. Try again in a minute.');
  const d = r.json;
  if (!isObj(d) || !isObj(d.league)) return fail(502, 'fpl', 'FPL answered something that is not a league (status ' + r.status + ').');
  const entries = entriesOf(d), league = { id: d.league.id, name: d.league.name };
  const warnings = [];
  /* the draft done: FPL's draft_status regressed on 31 Aug 2026 (it reads 'pre' for drafted leagues), so also a closed
     league or any match already started (leaguecfg.js drafted) */
  if (!drafted(d)) return Object.assign(fail(422, 'not-drafted', 'This league has not drafted yet. Come back once the draft is done.', { league }), { entries });
  if (entries.length < MIN_TEAMS || entries.length > MAX_TEAMS) return Object.assign(fail(422, 'size', 'Matchweek takes leagues of ' + MIN_TEAMS + ' to ' + MAX_TEAMS + ' teams, and this one has ' + entries.length + '.', { league }), { entries });
  const average = entries.length % 2 === 1;
  if (average) warnings.push(entries.length + ' teams: FPL adds an average team that scores the league\'s gameweek average, so every manager has a match each gameweek, and Matchweek shows it as Average.');
  if (d.league.scoring !== 'h') warnings.push('This league is scored on points, not head-to-head, and Matchweek is built for head-to-head.');
  return {
    status: 200,
    body: {
      ok: true,
      league: { id: d.league.id, name: d.league.name, draftStatus: d.league.draft_status, scoring: d.league.scoring, size: entries.length, transactionMode: d.league.transaction_mode, average },
      teams: entries.map(e => ({ fplEntryId: e.entry_id, name: e.entry_name, manager: shortMgr(e.player_first_name, e.player_last_name), firstName: e.player_first_name == null ? '' : e.player_first_name })),
      warnings,
    },
    entries,
  };
}
const out = a => ({ status: a.status, body: a.body });

/* query: { id, entry } as the URL gave them (strings or null)
   deps: { fetchDetails(leagueId) -> { status, json }, fetchEntry(entryId) -> { status, json } }: json null when the
   body is not JSON; both throw when FPL cannot be reached
   -> { status, body } */
export async function lookup(query, deps) {
  const q = query || {};
  const given = v => v != null && String(v).trim() !== '';
  if (!given(q.entry)) {
    const id = idOf(q.id);
    if (id == null) return fail(400, 'bad-request', 'id must be a whole number: the number in your league\'s Draft link.');
    return out(await leagueAnswer(id, deps));
  }
  const entryId = idOf(q.entry);
  if (entryId == null) return fail(400, 'bad-request', 'entry must be a whole number: the number in your team\'s Draft link.');
  let r;
  try { r = await deps.fetchEntry(entryId); } catch (e) { return fail(502, 'fpl', FPL_DOWN); }
  if (r.status === 404) return fail(404, 'team-none', 'There is no FPL Draft team with the id ' + entryId + '.');
  if (r.status < 200 || r.status >= 300) return fail(502, 'fpl', 'FPL answered ' + r.status + '. Try again in a minute.');
  const found = entryLeague(r.json, entryId);
  if (!found.ok) {
    if (found.code === 'team-none') return fail(404, 'team-none', 'That team is not in a Draft league.');
    if (found.code === 'team-many') return fail(422, 'team-many', 'That team is in more than one league. Use the league\'s link or id.');
    return fail(502, 'fpl', FPL_ODD);
  }
  const a = await leagueAnswer(found.leagueId, deps);
  /* the league FPL named must be read, be that league, and list the team: otherwise the team's body did not mean what
     we took it to mean, and no league is named */
  if (!a.entries) return a.status === 404 ? fail(502, 'fpl', FPL_ODD) : out(a);
  const mine = a.entries.find(le => le && le.entry_id === entryId);
  if (!mine || a.body.league.id !== found.leagueId) return fail(502, 'fpl', FPL_ODD);
  const via = { entryId, team: str(mine.entry_name).slice(0, 80) || found.team };
  return { status: a.status, body: Object.assign({}, a.body, { via }) };
}
