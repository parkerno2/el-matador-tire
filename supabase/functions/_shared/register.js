/* supabase/functions/_shared/register.js: "Add your league" (register-league v2, wave 13, the Matchweek beta). Pure
   ESM: register-league/index.ts gives it the database, FPL and the ingest kick, tests/supabase.js gives it stubs.

     POST { inviteCode, leagueId }  ->  200 { ok: true, url, name, teams }    teams: the team names, FPL's order
                                    ->  4xx/5xx { ok: false, error, code }

   In order: the league id (a whole number; a pasted Draft link is the page's job, digits in a string are taken); a
   league already registered answers its address at once and uses no invite (the same call twice is safe); the invite
   (a code with uses left and not expired); FPL's league details (the league exists, has drafted, is head-to-head and
   has 2 to 16 teams, odd sizes too: FPL adds an average team); the config made from FPL's details
   (leaguecfg.js toLeagueConfig, sound by problems()); the row inserted; the invite's use counted; the first ingest
   kicked. code says which, for the page's own words: bad-request, invite, not-found, not-drafted, scoring, size, fpl,
   paused, server. No message has a dash or claims more than is true. */
import { toLeagueConfig, problems, entriesOf, drafted, MIN_TEAMS, MAX_TEAMS } from './leaguecfg.js';

export const APP_BASE = 'https://matchweek.gg';
export const leagueUrl = (id, base) => (base || APP_BASE) + '/l/' + id + '/';
const fail = (status, code, error) => ({ status, body: { ok: false, error, code } });

/* deps: { findLeague(id) -> { id, name, config, status } | null, getInvite(code) -> { code, max_uses, uses, expires_at }
   | null, useInvite(invite) -> void, fetchDetails(id) -> { status, json } (json null when not JSON; throws when FPL
   cannot be reached), insertLeague({ fpl_league_id, name, config }) -> { error: { message } | null },
   kick(id) -> void, now() -> ms, base } */
export async function register(body, deps) {
  const b = body && typeof body === 'object' ? body : {};
  const raw = typeof b.leagueId === 'string' ? b.leagueId.trim() : b.leagueId;
  const id = typeof raw === 'number' ? raw : (/^\d{1,12}$/.test(String(raw == null ? '' : raw)) ? Number(raw) : NaN);
  if (!Number.isInteger(id) || id <= 0) return fail(400, 'bad-request', 'That is not a league id. It is the number in your league\'s Draft link.');
  const answer = row => {
    const teams = Object.keys((row.config && row.config.teams && !Array.isArray(row.config.teams) ? row.config.teams : null) || {});
    const list = teams.length ? teams : (Array.isArray(row.config && row.config.teams) ? row.config.teams.map(t => String(t && t.name || '')).filter(Boolean) : []);
    return { status: 200, body: { ok: true, url: leagueUrl(id, deps.base), name: row.name, teams: list } };
  };

  /* already on Matchweek: its address, no invite used */
  const have = await deps.findLeague(id);
  if (have) return have.status === 'active' ? answer(have) : fail(409, 'paused', 'This league is on Matchweek but switched off for now. Ask Matchweek to switch it back on.');

  /* the invite */
  const code = String(b.inviteCode == null ? '' : b.inviteCode).trim();
  if (!code) return fail(400, 'invite', 'An invite code is needed during the beta.');
  const inv = code.length <= 100 ? await deps.getInvite(code) : null;
  const now = deps.now ? deps.now() : Date.now();
  if (!inv || (inv.expires_at && Date.parse(inv.expires_at) < now) || (Number(inv.uses) || 0) >= (inv.max_uses == null ? 20 : Number(inv.max_uses)))
    return fail(403, 'invite', 'That invite code is not valid, or it has been used up. Ask Matchweek for a fresh one.');

  /* FPL's league */
  let r;
  try { r = await deps.fetchDetails(id); } catch (e) { return fail(502, 'fpl', 'FPL is not answering right now. Try again in a minute.'); }
  if (r.status === 404) return fail(404, 'not-found', 'There is no FPL Draft league with the id ' + id + '.');
  if (r.status < 200 || r.status >= 300 || !r.json || typeof r.json !== 'object') return fail(502, 'fpl', 'FPL is not answering right now. Try again in a minute.');
  const d = r.json;
  if (!drafted(d)) return fail(422, 'not-drafted', 'This league has not drafted yet. Add it once the draft is done.');
  if (d.league && d.league.scoring != null && d.league.scoring !== 'h') return fail(422, 'scoring', 'Matchweek is built for head-to-head leagues, and this one is scored on points.');
  const n = entriesOf(d).length;
  if (n < MIN_TEAMS || n > MAX_TEAMS) return fail(422, 'size', 'Matchweek takes leagues of ' + MIN_TEAMS + ' to ' + MAX_TEAMS + ' teams, and this one has ' + n + '.');

  /* the config */
  const config = toLeagueConfig(d, null, { id });
  const bad = problems(config);
  if (bad.length) return fail(500, 'server', 'This league\'s details could not be turned into settings: ' + bad.slice(0, 2).join('; '));

  /* the row, then the invite's use, then the first ingest */
  const ins = await deps.insertLeague({ fpl_league_id: id, name: config.name, config });
  if (ins && ins.error) {
    if (/duplicate|unique/i.test(String(ins.error.message || ''))) { const again = await deps.findLeague(id); if (again && again.status === 'active') return answer(again); }
    return fail(500, 'server', 'The league could not be saved. Try again in a minute.');
  }
  await deps.useInvite(inv);
  await deps.kick(id);
  return { status: 200, body: { ok: true, url: leagueUrl(id, deps.base), name: config.name, teams: Object.keys(config.teams) } };
}
