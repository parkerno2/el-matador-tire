// supabase/functions/ingest/index.ts — the Code.gs `refreshAll` trigger, as a Supabase Edge Function (Deno).
// Scheduled by pg_cron through net.http_post (hourly at :07, and every 10 minutes with ?mode=live), or called by
// hand. Deployed from this repo by .github/workflows/supabase.yml (docs/SUPABASE.md). The pure pipeline is
// ./transform.esm.js (tests/supabase.js runs it); everything Supabase-specific is in this file.
//
// 8 Dec 2026 (wave 13, the Matchweek beta): any league. A league's prizes, months and names come from its own row
// (../_shared/leaguecfg.js ingestOptions; the transform's defaults are neutral), a product league (no Sheet) keeps its
// owners and months in its own scope (../_shared/ingestplan.js writesFor), the run keeps the slim copy of FPL's league
// details the config is made from, and a cron call with more than one league fans out, one call per league
// (ingestplan.js fanout). FPL is asked once per address per call (a memo), and the draft per-gameweek fixtures only
// when the classic fixtures feed failed (build() reads the classic one first). The reply counts the FPL requests.
//
// 10 Dec 2026 (the GW Log's Sub column, Code.gs v3.40): a gameweek is logged with FPL's automatic substitutions, and a
// block stored before the column is filled in place, one gameweek a run (one more FPL request a team, named in the plan
// and the reply as subsBackfill), never on a live call and never while a match is in its window.
//
// 10 Oct 2026 (Q8, BUGS.md #29): the nation top-up reads pulselive's season players list (the endpoints the first
// version called answer empty since September, so nation_cache stayed empty); the Fixture BPS tab is written every
// run; the Specials tab keeps its rows and syncs the Player of the Month from the repo's potm.json on the release
// branch, as Code.gs v3.30 does.
//
// Freeze discipline, unchanged from the sheet:
//   Predictions — build() only ever emits the block for the next un-passed deadline; we upsert that
//                 block and never touch older ones → frozen forever after the deadline.
//   GW Stats    — final blocks written once (we pass the set of already-final GWs into build());
//                 the live block for the current GW is upserted every run.
//   GW Log      — appended once per finished GW (set of logged GWs passed in), never rewritten.
//                 (10 Dec 2026: but for its Sub column. A stored block gains that one cell a row from a later
//                 read of FPL's subs, subsFill, and nothing else in it changes.)
//   Ratings     — existing frozen OVRs are read back and passed in; same RATINGS_VERSION semantics.

import Ingest from './transform.esm.js';
import * as LC from '../_shared/leaguecfg.js';
import * as IP from '../_shared/ingestplan.js';
import { createClient } from 'npm:@supabase/supabase-js@2';

const DRAFT = 'https://draft.premierleague.com/api/';
const CLASSIC = 'https://fantasy.premierleague.com/api/';
const SEASON = Deno.env.get('FPL_SEASON') ?? '2026/27';
const FANOUT_GAP_MS = Number(Deno.env.get('INGEST_FANOUT_GAP_MS') ?? '1500');   // the space between two leagues' calls

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

/* The shared secret (S1, 11 Oct 2026): this function writes with the service-role key, so it answers only a call that
 * carries the secret the project holds as the function secret INGEST_SECRET (set through the Management API, never in
 * the repo; the cron jobs read the same value from Vault, supabase/migrations/20261011140000_ingest_secret.sql). No
 * secret set: every call is refused, so a fresh project is closed until someone opens it on purpose. */
function secretOk(req: Request): { ok: true } | { ok: false; status: number; error: string } {
  const want = Deno.env.get('INGEST_SECRET') ?? '';
  if (!want) return { ok: false, status: 503, error: 'INGEST_SECRET is not set' };
  const h = req.headers.get('x-ingest-secret') ?? (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const a = new TextEncoder().encode(h), b = new TextEncoder().encode(want);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);   // constant time
  return diff === 0 ? { ok: true } : { ok: false, status: 401, error: 'the secret is missing or wrong' };
}

/* one call's FPL reads: each address asked once (the live gate and the run share the classic fixtures), and counted */
type Run = { memo: Map<string, Promise<unknown>>; requests: number };
const newRun = (): Run => ({ memo: new Map(), requests: 0 });
async function getJson(url: string, optional = false, run?: Run) {
  if (run && run.memo.has(url)) { const j = await run.memo.get(url); if (j === null && !optional) throw new Error(`${url} → failed`); return j; }
  const p = (async () => {
    if (run) run.requests++;
    const r = await fetch(url, { headers: { 'User-Agent': 'matchweek-ingest/0.1' } });
    if (!r.ok) { if (optional) return null; throw new Error(`${url} → ${r.status}`); }
    return r.json();
  })();
  if (run) run.memo.set(url, p.catch(() => null));
  return p;
}

type Row = unknown[];
interface Tab { header: string[] | null; rows: Row[]; blocks?: { gw: number; final: boolean; rows: Row[] }[]; gw?: number | null; version?: string; fill?: { gw: number; cells: number; open: number; tries: number } | null }

/** Read a whole tab back as rows (all blocks concatenated) — same shape gviz gave the app. */
async function readTab(leagueId: string | null, tab: string): Promise<{ header: string[] | null; rows: Row[] }> {
  let q = sb.from('tab_snapshots').select('header, rows, block').eq('tab', tab).order('block');
  q = leagueId ? q.eq('league_id', leagueId) : q.is('league_id', null);
  const { data, error } = await q;
  if (error) throw error;
  const rows: Row[] = [];
  let header: string[] | null = null;
  for (const b of data ?? []) { header = header ?? (b.header as string[] | null); rows.push(...(b.rows as Row[])); }
  return { header, rows };
}

async function writeBlock(leagueId: string | null, tab: string, block: string, header: string[] | null, rows: Row[], extra: Record<string, unknown> = {}) {
  const { error } = await sb.from('tab_snapshots').upsert(
    { league_id: leagueId, season: SEASON, tab, block, header, rows, updated_at: new Date().toISOString(), ...extra },
    { onConflict: 'league_key,season,tab,block' });
  if (error) throw error;
}

/** Statics = what Code.gs read back from the sheet before computing. Here: from our own tables. A product league
 *  (o.own) counts its finished GW Stats blocks in its own scope, and reads no EA table (o.ea false: its Rosters OVR is
 *  the house curve; the app rates players itself in the clean mode). */
async function loadStatics(leagueId: string, cfg: Record<string, unknown>, o: { own: boolean; ea: boolean }) {
  const st: Record<string, unknown> = {};
  const ratings = await readTab(leagueId, 'Ratings');
  const existing: Record<string, number> = {};
  for (const r of ratings.rows) if (r[0]) existing[Ingest.normName(r[0]) + '|' + r[1]] = r[4] as number;
  st.existingRatings = existing;
  const { data: meta } = await sb.from('tab_snapshots').select('meta').eq('league_id', leagueId).eq('tab', 'Ratings').maybeSingle();
  st.ratingsVersion = meta?.meta?.version ?? null;
  // FC27 / EA Map: static uploads live in global tab_snapshots (league_id null) until house OVR replaces them (W6)
  const tbl = async (tab: string, codeH: string, ovrH: string) => {
    const t = await readTab(null, tab); const m: Record<string, number> = {};
    if (!t.header) return m;
    const ci = t.header.indexOf(codeH), oi = t.header.indexOf(ovrH);
    if (ci < 0 || oi < 0) return m;
    for (const r of t.rows) { const c = String(r[ci]).replace(/\.0$/, ''), o = parseFloat(String(r[oi])); if (c && o) m[c] = Math.round(o); }
    return m;
  };
  st.fc27 = o.ea ? await tbl('FC27', 'fpl_code', 'ea_ovr_fc27') : {};
  st.fc26 = o.ea ? await tbl('EA Map', 'fpl_code', 'ea_ovr_fc26') : {};
  const { data: nat } = await sb.from('nation_cache').select('code, iso');
  st.natMap = Object.fromEntries((nat ?? []).map((n: { code: number; iso: string }) => [String(n.code), n.iso]));
  let gq = sb.from('tab_snapshots').select('block, final').eq('tab', 'GW Stats');
  gq = o.own ? gq.eq('league_id', leagueId) : gq.is('league_id', null);
  const { data: gs } = await gq;
  st.gwStatsFinal = Object.fromEntries((gs ?? []).filter((b: { final: boolean }) => b.final).map((b: { block: string }) => [b.block, true]));
  const { data: gl } = await sb.from('tab_snapshots').select('block, header, meta').eq('tab', 'GW Log').eq('league_id', leagueId);
  st.gwLogLogged = Object.fromEntries((gl ?? []).map((b: { block: string }) => [b.block, true]));
  st.gwLogBlocks = IP.logBlocks(gl ?? []);   // which stored gameweeks still lack their Sub column (the transform's subsNext)
  void cfg;
  return st;
}

/** Nation map top-up (pulselive's season players list, as Code.gs getNationMap reads it since September 2026), only
 *  when a needed code is missing from nation_cache and the fallback table. Pages of 100, at most 20 pages, every
 *  (code, iso) pair upserted into nation_cache, so the next run's Players and Rosters carry the nation. */
async function topUpNations(codes: string[], have: Record<string, string>): Promise<{ missing: number; added: number; error?: string }> {
  const missing = codes.filter((c) => c && !have[c] && !(Ingest.NATFALLBACK as Record<string, string>)[c]);
  if (!missing.length) return { missing: 0, added: 0 };
  const season = Deno.env.get('PULSE_SEASON') ?? '841';
  const hdr = { Origin: 'https://www.premierleague.com', Referer: 'https://www.premierleague.com/' };
  const rows: { code: number; iso: string }[] = [];
  try {
    let page = 0, total = 1;
    while (page * 100 < total && page < 20) {
      const r = await fetch(Ingest.pulsePlayersUrl(season, page), { headers: hdr });
      if (!r.ok) throw new Error(`pulselive players page ${page} → ${r.status}`);
      const got = Ingest.pulseNations(await r.json()) as { rows: { code: number; iso: string }[]; total: number };
      total = got.total; rows.push(...got.rows); page++;
    }
    const seen = new Set<number>();
    const fresh = rows.filter((x) => !seen.has(x.code) && seen.add(x.code));
    if (fresh.length) { const { error } = await sb.from('nation_cache').upsert(fresh, { onConflict: 'code' }); if (error) throw error; }
    return { missing: missing.length, added: fresh.length };
  } catch (e) { console.warn('nation top-up failed', e); return { missing: missing.length, added: 0, error: String(e) }; }
}

/** The Player of the Month file on the release branch (Code.gs v3.30 EMT_POTM_SRC): { month, code, player } or null. */
const POTM_SRC = 'https://raw.githubusercontent.com/parkerno2/el-matador-tire/release/fplgg/tools/matchweek/data/potm.json';
async function readPotm(): Promise<{ month: string; code: string; player: string } | null> {
  try {
    const r = await fetch(`${POTM_SRC}?cb=${Date.now()}`);
    if (!r.ok) return null;
    const text = await r.text();
    if (text.length > 4000) return null;
    return Ingest.potmFile(JSON.parse(text)) as { month: string; code: string; player: string } | null;
  } catch { return null; }
}

/** Specials: the tab keeps every row it has (the API URL, hand edits) and the two POTM rows follow potm.json. */
async function syncSpecials(leagueId: string, players: Row[]): Promise<{ wrote: unknown; rows: number }> {
  const have = await readTab(leagueId, 'Specials');
  const file = await readPotm();
  const out = Ingest.specialsRows(have.rows, file, players) as { rows: Row[]; wrote: { month: string; player: string } | null };
  const changed = JSON.stringify(out.rows) !== JSON.stringify(have.rows) || have.header === null;
  if (changed) await writeBlock(leagueId, 'Specials', 'all', ['Setting', 'Value'], out.rows);
  return { wrote: out.wrote, rows: out.rows.length };
}

async function ingestLeague(league: { id: string; fpl_league_id: number; config: Record<string, unknown> }, global: { boot: unknown; classic: { fixtures?: unknown } }, run: Run, live = false) {
  const L = league.fpl_league_id;
  const asked = run.requests;
  // the league's own prizes, months and names (none: neutral), and whether it is the Sheet's league or a product one
  const o = LC.ingestOptions(league.config) as { own: boolean; ea: boolean; config: Record<string, unknown> };
  const details = await getJson(`${DRAFT}league/${L}/details`, false, run);
  const statics = await loadStatics(league.id, league.config, o);
  // the Sub backfill (one stored gameweek, one request a team) waits on a live call and while a match is in its window
  const subsBackfill = !live && !IP.liveWindow(global.classic.fixtures, Date.now());
  const plan = Ingest.fetchPlan(L, global.boot, details, statics, { classicFixtures: global.classic.fixtures != null, subsBackfill });
  if (plan.subsBackfill != null) {
    const { data: blk, error: blkErr } = await sb.from('tab_snapshots').select('header, rows, meta').eq('tab', 'GW Log').eq('league_id', league.id).eq('block', String(plan.subsBackfill)).maybeSingle();
    if (blkErr) throw blkErr;
    if (blk) statics.gwLogFill = { gw: plan.subsBackfill, header: blk.header, rows: blk.rows, tries: Number(blk.meta?.tries) || 0 };
  }
  const results = [];
  for (let i = 0; i < plan.plan.length; i += 6) {
    const batch = plan.plan.slice(i, i + 6);
    results.push(...await Promise.all(batch.map(async (it: { path: string; optional?: boolean }) => ({ item: it, json: await getJson(DRAFT + it.path, !!it.optional, run) }))));
  }
  const raw = Ingest.assemble(global.boot, details, results);
  raw.classic = global.classic;
  const T = Ingest.build(raw, statics, { now: new Date(), config: o.config }) as Record<string, Tab>;

  // every block, in order (ingestplan.js writesFor): the league's tabs, then the global ones (Fixture BPS: Code.gs v3.21,
  // the current gameweek only, left as it was when no feed lists the fixtures); a product league's owners and months in
  // its own scope; the slim details the config is made from
  for (const w of IP.writesFor(T, league.id, { own: o.own, lite: LC.liteOf(details) }))
    await writeBlock(w.league, w.tab, w.block, w.header, w.rows, w.extra);
  // Specials (the POTM rows and the web app's address) belong to the Sheet's league; the product reads no Specials
  const specials = o.own ? null : await syncSpecials(league.id, T.Players.rows as Row[]);

  const nations = await topUpNations((T.Players.rows as Row[]).map((r) => String(r[0])), statics.natMap as Record<string, string>);
  const meta = T._meta as { curEv: number; classicOverlay?: { used: number; seen: number } };
  const fill = T['GW Log'].fill;   // the stored gameweek whose Sub column this run filled, if it filled one
  return { league: L, curEv: meta.curEv, tabs: Object.keys(T).length, own: o.own, fplRequests: run.requests - asked, classicOverlay: meta.classicOverlay ?? null, fixtureBps: T['Fixture BPS'].rows ? T['Fixture BPS'].rows.length : null, specials, nations,
    subsBackfill: fill ? { gw: fill.gw, cells: fill.cells, open: fill.open, tries: fill.tries } : null };
}

Deno.serve(async (req) => {
  const gate = secretOk(req);
  if (!gate.ok) return Response.json({ ok: false, error: gate.error }, { status: gate.status });
  const started = new Date().toISOString();
  const out: unknown[] = [];
  const run = newRun();
  try {
    const url = new URL(req.url);
    const only = url.searchParams.get('league'); // optional: ingest one league by fpl id
    let q = sb.from('leagues').select('id, fpl_league_id, config').eq('status', 'active').eq('season', SEASON);
    if (only) q = q.eq('fpl_league_id', Number(only));
    const { data: leagues, error } = await q;
    if (error) throw error;
    // live-cadence gate: a ?mode=live call (the 10-minute cron) only proceeds while a PL fixture is
    // in its live window (kickoff −15 min … +2 h 45 min); otherwise it exits after one cheap fetch.
    // The hourly cron never passes mode=live, so deadline captures and freezes are unaffected.
    const mode = url.searchParams.get('mode');
    if (mode === 'live') {
      const fx = await getJson(`${CLASSIC}fixtures/`, true, run) ?? [];
      const now = Date.now();
      const live = (fx as { kickoff_time?: string; finished?: boolean; finished_provisional?: boolean }[]).some((f) =>
        f.kickoff_time && !f.finished &&
        now >= Date.parse(f.kickoff_time) - 15 * 60e3 && now <= Date.parse(f.kickoff_time) + 165 * 60e3);
      if (!live) return Response.json({ ok: true, mode: 'live', skipped: 'no fixtures in a live window' });
    }
    // more than one league and no league named: one call per league, spaced, each with its own time and CPU budget; this
    // call answers the cron at once (pg_net waits 8 s) and stays alive until the calls are made (EdgeRuntime.waitUntil)
    const fan = IP.fanout(leagues ?? [], only, `${Deno.env.get('SUPABASE_URL')}/functions/v1/ingest`, FANOUT_GAP_MS);
    if (fan) {
      const calls = Promise.all(fan.map((f) => new Promise((res) => setTimeout(res, f.delayMs))
        .then(() => fetch(f.url, { headers: { 'x-ingest-secret': Deno.env.get('INGEST_SECRET') ?? '' } }))   // the ingest requires the secret (S1)
        .then((r) => ({ league: f.league, status: r.status }), (e) => ({ league: f.league, error: String(e) }))))
        .then((r) => console.log(JSON.stringify({ fanout: r })));
      // deno-lint-ignore no-explicit-any
      const rt = (globalThis as any).EdgeRuntime;
      if (rt?.waitUntil) rt.waitUntil(calls); else await calls;
      return Response.json({ ok: true, started, mode: mode ?? 'hourly', fanout: fan.map((f) => f.league) });
    }
    // global fetches ONCE per cycle, shared by every league
    const boot = await getJson(`${DRAFT}bootstrap-static`, false, run);
    const cboot = await getJson(`${CLASSIC}bootstrap-static/`, true, run);
    const cfx = await getJson(`${CLASSIC}fixtures/`, true, run);
    const evs = boot.events.data ?? boot.events;
    const lastDone = evs.filter((e: { finished: boolean }) => e.finished).map((e: { id: number }) => e.id).pop();
    const dream = lastDone ? await getJson(`${CLASSIC}dream-team/${lastDone}/`, true, run) : null;
    // classic live overlay (v3.2 port): the classic event/{gw}/live feed repairs a frozen draft feed
    const curEvG = (evs.find((e: { finished: boolean }) => !e.finished) ?? {}).id ?? null;
    const clive = curEvG ? await getJson(`${CLASSIC}event/${curEvG}/live/`, true, run) : null;
    const global = { boot, classic: { boot: cboot, fixtures: cfx, dream, live: clive } };
    for (const lg of leagues ?? []) {
      try { out.push(await ingestLeague(lg, global, run, mode === 'live')); }
      catch (e) { out.push({ league: lg.fpl_league_id, error: String(e) }); }
    }
    await sb.from('ingest_runs').insert({ started_at: started, finished_at: new Date().toISOString(), ok: true, error: null });
    return Response.json({ ok: true, started, fplRequests: run.requests, leagues: out });
  } catch (e) {
    await sb.from('ingest_runs').insert({ started_at: started, finished_at: new Date().toISOString(), ok: false, error: String(e) });
    return Response.json({ ok: false, error: String(e), leagues: out }, { status: 500 });
  }
});
