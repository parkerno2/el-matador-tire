/* ucl/live.js: this season of the club draft, read in the browser (wave 17, 15 Dec 2026). One reader that is handed
   its fetch, its clock and its storage, so tests/app-ucl.js runs it on fixtures in ESPN's and Polymarket's own shapes
   and the page (ucl/model.js) runs it on the phone's. It writes nowhere but the storage it is handed. Nothing runs
   when this module loads, and the demo's bundle does not carry it (ucl/model.js names it only behind the demo flag).

   WHAT IT READS (the three hosts the club draft may ask, and no other)
     the year's scoreboard   site.api.espn.com .../scoreboard?dates=<year>&limit=500: every event of a calendar year in
                             one answer (the knockouts, and the league phase's last matchdays with all 36 clubs)
     the standings           site.api.espn.com .../standings: the league phase table
     a day's scoreboard      .../scoreboard?dates=<YYYYMMDD>: a few events, for the minutes a match is being played
     a match's summary       .../summary?event=<id>: its rosters, the only source of assists
     a club's squad          .../teams/<id>/roster: for the pick board, when a club's sheet asks
     the title market        gamma-api.polymarket.com/events/<event>: the prices Favourites shows

   WHEN (tick() is called every few seconds while the page shows this season and the phone shows the page; it reads
   only what is due)
     on the first call, and every EVERY.board (10 minutes): the year's scoreboard, the standings and, when the config
       shows odds, the market
     every EVERY.day (a minute) while a knockout match is being played (ESPN says so, or its kick-off was within the
       last four hours and it has no result yet): that day's scoreboard, laid over the year's
     once for each completed knockout match, while the player rule is in force: its summary, kept for good
     a read that failed is tried again after EVERY.retry (a minute), never sooner

   EVERY READ has a time limit (LIMIT), and a good one becomes the last good copy on the phone (env.save): a phone that
   comes back with no network shows that copy with its time. A source that does not answer leaves its name in err
   (espn, odds) and the copy stays on show; the page says which (pages/ucl.js).

   season()   what the engine and the screens read: { id, label, replay: false, loaded, poolFinal, table (36 rows), all
              (every club of the table), clubs (the first 24 as the table stands: the real pool once every club has
              played eight, a mock before that), matches, goals, fixtures (league phase), assists, players, scorers,
              squads, odds: { market, at } | null, at: { espn, odds }, err: { espn, odds }, stamp } */
import { RULES, SEASON, fromEvents, ms, sid } from './engine.js';
import { fromStandings, leagueDone, poolOf, fromSummary, fromRoster, fromMarket } from './feeds.js';

export const HOSTS = { espn: 'https://site.api.espn.com', odds: 'https://gamma-api.polymarket.com' };
const SPORT = 'soccer/uefa.champions';
export const URLS = {
  year: y => HOSTS.espn + '/apis/site/v2/sports/' + SPORT + '/scoreboard?dates=' + y + '&limit=500',
  day: ymd => HOSTS.espn + '/apis/site/v2/sports/' + SPORT + '/scoreboard?dates=' + ymd,
  table: () => HOSTS.espn + '/apis/v2/sports/' + SPORT + '/standings',
  summary: id => HOSTS.espn + '/apis/site/v2/sports/' + SPORT + '/summary?event=' + encodeURIComponent(id),
  squad: id => HOSTS.espn + '/apis/site/v2/sports/' + SPORT + '/teams/' + encodeURIComponent(id) + '/roster',
  market: ev => HOSTS.odds + '/events/' + encodeURIComponent(ev),
};
export const EVERY = { board: 600e3, table: 600e3, market: 600e3, day: 60e3, retry: 60e3, squad: 24 * 3600e3 };
export const LIMIT = { board: 20e3, table: 10e3, market: 10e3, day: 10e3, summary: 15e3, squad: 10e3 };
export const PLAY_WINDOW = 4 * 3600e3;   /* a match with no result yet counts as being played for four hours from its kick-off */
export const SUMMARIES_A_TICK = 3;

const ymd = t => { const d = new Date(t), p = n => (n < 10 ? '0' : '') + n; return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()); };
const same3 = (a, b) => JSON.stringify([a.matches, a.goals, a.fixtures]) === JSON.stringify([b.matches, b.goals, b.fixtures]);
const byDate = (x, y) => (ms(x.date) || 0) - (ms(y.date) || 0) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
/* a day's read laid over the year's: its matches and fixtures replace the ones they are, a match's goals with it */
export function overlay(board, part) {
  const b = board || { matches: [], goals: [], fixtures: [], players: {}, clubs: {} }, got = {};
  part.matches.forEach(m => { got[m.id] = 1; });
  const lay = (old, fresh) => { const o = {}; fresh.forEach(x => { o[x.id] = 1; }); return old.filter(x => !o[x.id]).concat(fresh).sort(byDate); };
  return { matches: lay(b.matches, part.matches), fixtures: lay(b.fixtures, part.fixtures), goals: b.goals.filter(g => !got[g.match]).concat(part.goals),
    players: Object.assign({}, b.players, part.players), clubs: Object.assign({}, b.clubs, part.clubs) };
}

/* env: { fetch(url, options) -> Promise<Response>, now() -> ms, load() -> the last good copy or null, save(copy),
          rules() -> the rules in force (odds.show, odds.event, players.on), limit: { ...LIMIT } to shorten a limit } */
export function reader(env) {
  const now = () => env.now(), rules = () => (env.rules ? env.rules() : RULES), limit = Object.assign({}, LIMIT, env.limit);
  const S = { board: null, table: null, market: null, sums: {}, squads: {}, tried: {}, fail: {}, busy: {}, stamp: 1, memo: null, asked: 0 };
  const kept = env.load ? env.load() : null;
  if (kept && kept.id === SEASON.id) {
    if (kept.board && kept.board.at && Array.isArray(kept.board.matches)) S.board = kept.board;
    if (kept.table && kept.table.at && Array.isArray(kept.table.rows)) S.table = kept.table;
    if (kept.market && kept.market.at && kept.market.market) S.market = kept.market;
    if (kept.sums && typeof kept.sums === 'object') S.sums = kept.sums;
    if (kept.squads && typeof kept.squads === 'object') S.squads = kept.squads;
  }
  const bump = () => { S.stamp++; S.memo = null; };
  let fresh = false;   /* something good has been read since the copy was last kept */
  const save = () => { fresh = false; if (env.save) env.save({ v: 1, id: SEASON.id, board: S.board, table: S.table, market: S.market, sums: S.sums, squads: S.squads }); };

  /* one read: JSON within its time limit, or an error that says what happened */
  async function get(url, within) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = 0;
    const late = new Promise((yes, no) => { timer = setTimeout(() => { if (ac) try { ac.abort(); } catch (e) { } no(new Error('no answer in ' + Math.round(within / 1000) + ' s')); }, within); });
    S.asked++;
    try {
      const r = await Promise.race([env.fetch(url, ac ? { signal: ac.signal } : {}), late]);
      if (!r || !r.ok) throw new Error('HTTP ' + (r ? r.status : 0));
      return await Promise.race([r.json(), late]);
    } finally { clearTimeout(timer); }
  }
  async function readBoard() {
    let events = [];
    for (let i = 0; i < SEASON.years.length; i++) { const j = await get(URLS.year(SEASON.years[i]), limit.board); if (!j || !Array.isArray(j.events)) throw new Error('no events in the answer'); events = events.concat(j.events); }
    const b = fromEvents(events), old = S.board, same = !!old && same3(old, b);
    S.board = { at: now(), matches: b.matches, goals: b.goals, fixtures: b.fixtures, players: b.players, clubs: b.clubs };
    if (!same) bump(); else S.memo = null;   /* the same answer again moves the copy's time and nothing on show */
  }
  async function readTable() {
    const rows = fromStandings(await get(URLS.table(), limit.table));
    if (!rows.length) throw new Error('no table in the answer');
    const same = !!S.table && JSON.stringify(S.table.rows) === JSON.stringify(rows);
    S.table = { at: now(), rows };
    if (!same) bump(); else S.memo = null;
  }
  async function readMarket() {
    const m = fromMarket(await get(URLS.market(rules().odds.event), limit.market));
    if (!m.markets.length) throw new Error('no prices in the answer');
    S.market = { at: now(), market: m }; bump();
  }
  /* the knockout matches being played at t: ESPN says so, or the kick-off was within the window and no result yet */
  const playing = t => (S.board ? S.board.matches : []).filter(m => m.state === 'in' || (!m.completed && m.state !== 'post' && t >= ms(m.date) - 60e3 && t <= ms(m.date) + PLAY_WINDOW));
  async function readDay() {
    const days = {}; playing(now()).forEach(m => { days[ymd(ms(m.date))] = 1; });
    for (const d of Object.keys(days)) {
      const j = await get(URLS.day(d), limit.day); if (!j || !Array.isArray(j.events)) throw new Error('no events in the answer');
      const next = overlay(S.board, fromEvents(j.events)), same = same3(S.board, next);
      S.board = Object.assign({ at: S.board.at }, next);
      if (!same) bump(); else S.memo = null;   /* a minute in which nothing moved draws nothing again */
    }
  }
  /* the summaries still to read: completed knockout matches, the latest first; a few a tick, each kept for good */
  async function readSummaries() {
    const want = (S.board ? S.board.matches : []).filter(m => m.completed && !S.sums[m.id]).sort((x, y) => byDate(y, x)).slice(0, SUMMARIES_A_TICK);
    for (const m of want) {
      try { const s = fromSummary(await get(URLS.summary(m.id), limit.summary), m.id); S.sums[m.id] = { assists: s.assists, players: s.players }; fresh = true; bump(); }
      catch (e) { break; }   /* the next tick asks again */
    }
  }
  /* a job under its name: one at a time, its failure remembered (and cleared by its next success) */
  function run(key, f) {
    S.busy[key] = true; S.tried[key] = now();
    return f().then(() => { fresh = true; if (S.fail[key]) { S.fail[key] = ''; bump(); } }, e => { const m = String((e && e.message) || e).slice(0, 80) || 'failed'; if (S.fail[key] !== m) { S.fail[key] = m; bump(); } }).then(() => { S.busy[key] = false; });
  }
  const due = (key, every, t, force) => !S.busy[key] && (force || S.tried[key] === undefined || t - S.tried[key] >= (S.fail[key] ? Math.min(every, EVERY.retry) : every));
  /* read what is due; true when anything on show has changed */
  async function tick(force) {
    const t = now(), R = rules(), before = S.stamp, jobs = [];
    const year = due('board', EVERY.board, t, force);
    if (year) { jobs.push(run('board', readBoard)); S.tried.day = t; }   /* the year's read is the day's too: the day's next is a minute on */
    if (due('table', EVERY.table, t, force)) jobs.push(run('table', readTable));
    if (R.odds && R.odds.show && due('market', EVERY.market, t, force)) jobs.push(run('market', readMarket));
    await Promise.all(jobs);
    if (year) { if (S.fail.day) { S.fail.day = ''; bump(); } }
    else if (playing(now()).length && due('day', EVERY.day, now(), false)) await run('day', readDay);
    if (R.players && R.players.on && !S.busy.sums) { S.busy.sums = true; try { await readSummaries(); } finally { S.busy.sums = false; } }
    if (fresh) save();   /* a good read is the last good copy, new or not (its time is the copy's); a failed one never rewrites it */
    return S.stamp !== before;
  }
  /* a club's squad for the pick board: asked once a day at most; null when it cannot be read */
  async function squad(id) {
    const k = sid(id), have = S.squads[k];
    if (have && now() - have.at < EVERY.squad) return have.list;
    try {
      const list = fromRoster(await get(URLS.squad(k), limit.squad));
      if (!list.length) throw new Error('no players in the answer');
      S.squads[k] = { at: now(), list }; bump(); save();
      return list;
    } catch (e) { return have ? have.list : null; }
  }
  function season() {
    if (S.memo) return S.memo;
    const B = S.board || { matches: [], goals: [], fixtures: [], players: {}, clubs: {} }, table = S.table ? S.table.rows : [], info = B.clubs || {};
    const all = table.map(r => { const c = info[r.id] || {}; return { id: r.id, abbr: r.abbr || c.abbr || '', short: c.short || r.short || r.name, name: r.name || c.name || '', color: c.color || '', alt: c.alt || '', rank: r.rank, bye: false }; });
    const assists = [], players = Object.assign({}, B.players), squads = {};
    Object.keys(S.sums).forEach(id => { (S.sums[id].assists || []).forEach(a => assists.push(a)); Object.assign(players, S.sums[id].players); });
    Object.keys(S.squads).forEach(id => { squads[id] = S.squads[id].list; });
    const espn = [S.board, S.table].filter(Boolean).map(x => x.at);
    S.memo = { id: SEASON.id, label: SEASON.label, replay: false, loaded: table.length > 0, poolFinal: leagueDone(table), table, all, clubs: poolOf(table, info),
      matches: B.matches, goals: B.goals, fixtures: B.fixtures, assists, players, scorers: {}, squads, odds: S.market ? { market: S.market.market, at: S.market.at } : null,
      at: { espn: espn.length ? Math.min.apply(null, espn) : 0, odds: S.market ? S.market.at : 0 }, err: { espn: S.fail.board || S.fail.table || S.fail.day || '', odds: S.fail.market || '' }, stamp: S.stamp, start: '' };
    return S.memo;
  }
  return { season, tick, squad, playing: () => playing(now()), state: S };
}
