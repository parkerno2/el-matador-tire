// supabase/functions/register-league/index.ts: "Add your league" on matchweek.gg/join/ (v2, wave 13, the Matchweek beta).
//
//   POST /functions/v1/register-league   body: { inviteCode, leagueId }
//   -> 200 { ok: true, url, name, teams }     the league's address (https://matchweek.gg/l/<id>/), its name and teams
//   -> 4xx/5xx { ok: false, error, code }     bad code, not found, not drafted, not head-to-head, too many teams, FPL down
//
// The rules are ../_shared/register.js (pure, tested by tests/supabase.js): no wizard JSON any more, the server builds
// the league's config from FPL's league details (../_shared/leaguecfg.js), checks the invite (the `invites` table: a
// code with uses left, not expired), inserts the league, counts the invite's use and kicks the league's first ingest
// (with the shared secret, S1). A league already registered answers its address and uses no invite.
// Mint codes with:  insert into invites (code, max_uses) values ('friendly-league-1', 3);
// Deployed with JWT verification off (a public POST, gated by the invite code itself).

import { createClient } from 'npm:@supabase/supabase-js@2';
import { register, APP_BASE } from '../_shared/register.js';

const SEASON = Deno.env.get('FPL_SEASON') ?? '2026/27';
const DRAFT = 'https://draft.premierleague.com/api/';
const BASE = Deno.env.get('APP_BASE') ?? APP_BASE;
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'authorization, content-type' };
const json = (code: number, body: unknown) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS } });

const deps = {
  base: BASE,
  now: () => Date.now(),
  findLeague: async (id: number) => {
    const { data, error } = await sb.from('leagues').select('id, name, config, status').eq('fpl_league_id', id).eq('season', SEASON).maybeSingle();
    if (error) throw error;
    return data ?? null;
  },
  getInvite: async (code: string) => {
    const { data } = await sb.from('invites').select('code, max_uses, uses, expires_at').eq('code', code).maybeSingle();
    return data ?? null;
  },
  // counted only if nobody used it meanwhile (the same uses value), so two leagues cannot share one last use
  useInvite: async (inv: { code: string; uses: number | null }) => { await sb.from('invites').update({ uses: (inv.uses ?? 0) + 1 }).eq('code', inv.code).eq('uses', inv.uses ?? 0); },
  fetchDetails: async (id: number) => {
    const r = await fetch(`${DRAFT}league/${id}/details?_cb=${Date.now()}`, { headers: { 'User-Agent': 'matchweek-register/0.2' } });
    const text = await r.text();
    let j = null; try { j = JSON.parse(text); } catch { j = null; }
    return { status: r.status, json: j };
  },
  insertLeague: async (row: { fpl_league_id: number; name: string; config: unknown }) => {
    const { error } = await sb.from('leagues').insert({ ...row, season: SEASON, status: 'active' });
    return { error };
  },
  // the first ingest, so the league fills within a minute or two
  kick: async (id: number) => {
    const ingestUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/ingest?league=${id}`;
    const kick = fetch(ingestUrl, { headers: { 'x-ingest-secret': Deno.env.get('INGEST_SECRET') ?? '' } }).catch(() => {});   // the ingest requires the secret (S1, 11 Oct 2026)
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime;
    if (rt?.waitUntil) rt.waitUntil(kick);
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return json(405, { ok: false, error: 'POST only', code: 'bad-request' });
  let body: unknown;
  try { body = await req.json(); } catch { return json(400, { ok: false, error: 'The request must be JSON: { inviteCode, leagueId }.', code: 'bad-request' }); }
  try {
    const r = await register(body, deps);
    return json(r.status, r.body);
  } catch (e) {
    console.warn('register-league', e);
    return json(500, { ok: false, error: 'Something went wrong on our side. Try again in a minute.', code: 'server' });
  }
});
