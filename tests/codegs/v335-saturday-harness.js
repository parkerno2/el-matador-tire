// v3.35 helper (not a suite: the CI loop skips *harness*): GW14's Saturday, 5 Dec 2026, through the real trigger
// functions (refreshAll, liveTick, liveFastTick, aiTick) on a virtual clock. The work each run does is stubbed with the
// time it costs, measured on the day (?health=1 data.runtime at 19:54 UTC: 682 runs, refreshAll 7.7 min, aiTick 16.6,
// liveTick 5.2, liveFastTick 45.8): a full refresh 23 s, an aiTick 12.45 s (the writers 11.7 s, the self-update 3 s once
// an hour), liveTick's sheet read 2 s and its trigger list 1 s, a Script Property read 50 ms and write 60 ms (an idle
// liveFastTick about 0.36 s). A light refresh costs opts.light seconds (a number, or a function of the time; TODAY is
// the day's: 5.2 s at 12:50, 8 s at 13:30, 10 s at 15:30, 11.5 s from 19:54). With TODAY, v3.34's code reaches 75.4
// measured minutes at 19:54 (liveFastTick 46.2, liveTick 5.0, aiTick 16.4, refreshAll 7.7), the day's own figures.
// Everything else, the cadence, when the 1-minute trigger goes on and off, the fallback, what aiTick does, is the
// code's own. opts.src runs another Code.gs (the v3.34 baseline).
//   const S = require('./v335-saturday-harness.js'); const r = S.simulate({ light: 5 });
const H = require('./harness.js');
const MIN = 60e3, HR = 3600e3, D0 = Date.UTC(2026, 11, 5), iso = ms => new Date(ms).toISOString();
const SAT = [[12, 30], [15, 0], [15, 0], [15, 0], [15, 0], [17, 30], [20, 0]].map(([h, m]) => D0 + (h * 60 + m) * MIN);
const LATER = [D0 + 24 * HR + 14 * HR, D0 + 24 * HR + 16.5 * HR, D0 + 48 * HR + 20 * HR];
const KOS = SAT.concat(LATER);
const CLUBS = [['MUN', 'WHU'], ['ARS', 'EVE'], ['AVL', 'LEE'], ['BOU', 'CHE'], ['FUL', 'CRY'], ['LIV', 'NEW'], ['BRE', 'MCI'], ['SUN', 'TOT'], ['NFO', 'WOL'], ['BHA', 'BUR']];
const WHISTLE = 112 * MIN;
/* the light refresh as it ran on the day (about 5.2 s at 12:50, 9 to 11.5 s later): straight lines between these */
const at = (h, m) => D0 + (h * 60 + m) * MIN, PTS = [[at(12, 50), 5.2], [at(13, 30), 8], [at(15, 30), 10], [at(19, 54), 11.5]];
const TODAY = t => { if (t <= PTS[0][0]) return PTS[0][1] * 1e3; for (let i = 1; i < PTS.length; i++) if (t <= PTS[i][0]) { const [a, x] = PTS[i - 1], [b, y] = PTS[i]; return (x + (y - x) * (t - a) / (b - a)) * 1e3; } return PTS[PTS.length - 1][1] * 1e3; };
const inPlay = t => SAT.some(k => t >= k - 2 * MIN && t <= k + WHISTLE);

function simulate(opts) {
  opts = opts || {};
  const C = Object.assign({ full: 23e3, ai: 11.7e3, self: 3e3, lw: 2e3, trig: 1e3, get: 50, set: 60, overhead: 400 }, opts.cost || {});
  const light = typeof opts.light === 'function' ? opts.light : () => (opts.light || 5) * 1e3;
  let NOW = D0;
  const adv = ms => { NOW += ms; };
  const T = H.make({ src: opts.src }), ctx = T.ctx, props = T.props;
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  ctx.Date = FD;
  ctx.Logger = { log() { } };
  ctx.console = { log() { }, warn() { }, error() { } };
  const P = { getProperty: k => { adv(C.get); return k in props ? props[k] : null; }, setProperty: (k, v) => { adv(C.set); props[k] = String(v); },
    deleteProperty: k => { adv(C.set); delete props[k]; }, getProperties: () => ({ ...props }), setProperties: o => { adv(C.set); Object.keys(o).forEach(k => { props[k] = String(o[k]); }); } };
  ctx.PropertiesService = { getScriptProperties: () => P };
  let TRIG = [];
  ctx.ScriptApp.getProjectTriggers = () => { adv(C.trig); return TRIG.slice(); };
  ctx.ScriptApp.newTrigger = fn => ({ timeBased: () => ({ everyMinutes: () => ({ create() { TRIG.push({ fn, getHandlerFunction: () => fn }); } }), everyHours: () => ({ create() { } }) }) });
  ctx.ScriptApp.deleteTrigger = t => { TRIG = TRIG.filter(x => x !== t); };
  const CFH = ['GW', 'Home', 'Away', 'Kickoff (UTC)', 'Finished', 'Home goals', 'Away goals', 'Started', 'Mins'];
  T.sheets['Club Fixtures'] = new H.Sheet('Club Fixtures', [CFH].concat(KOS.map((ko, i) => [14, CLUBS[i][0], CLUBS[i][1], "'" + iso(ko), false, '', '', false, 0])));
  T.sheets.Meta = new H.Sheet('Meta', [['League', 'Test'], ['Updated', "'" + iso(D0)], ['Pot', ''], ['Current GW', 14]]);
  const finish = () => T.sheets['Club Fixtures'].rows.slice(1).forEach(r => { if (NOW >= Date.parse(String(r[3]).replace(/^'/, '')) + WHISTLE) r[4] = true; });
  const lw = ctx.liveWindow; ctx.liveWindow = n => { adv(C.lw); return lw(n); };
  let SRC = '';
  const g = ctx.emtGuardedRefresh; ctx.emtGuardedRefresh = (s, w) => { SRC = s; return g(s, w); };
  const fulls = [], lights = [], ais = [];
  ctx.refreshCore = () => { adv(C.full); finish(); fulls.push({ at: NOW, src: SRC }); };
  ctx.emtLiveCore = () => {
    const l = light(NOW); adv(l); finish();
    const fx = KOS.map(ko => [ko, NOW >= ko + WHISTLE ? 1 : 0]);
    const play = fx.filter(f => !f[1] && NOW >= f[0] - 2 * MIN && NOW <= f[0] + 125 * MIN).length;
    props.EMT_FAST_PLAN = JSON.stringify({ at: NOW, gw: 14, fx });   /* v3.34 kept the plan from inside the core; v3.35 writes it after */
    lights.push({ at: NOW, play: play > 0 });
    return { at: NOW, gw: 14, play, rows: 700, fx, fetchMs: Math.round(l / 2), sheetMs: Math.round(l / 2), cells: 1 };
  };
  let lastSelf = -1e15, aiWhat = '';
  /* the writers' 11.7 s as measured on the day ride the first part aiTick runs (v3.36: the show writer; the Feed's
     aiWriterTick, gone, is a no-op for a source that still calls it) */
  ctx.aiWriterTick = () => { }; ctx.showWriterTick = () => { adv(C.ai); aiWhat = 'ran'; };
  ctx.showTick = () => { }; ctx.articleTick = () => { };
  ctx.selfUpdateTick = () => { if (NOW - lastSelf >= HR) { adv(C.self); lastSelf = NOW; } };
  const run = (t, f) => { NOW = Math.max(NOW, t); try { f(); } catch (e) { } };
  const ledger = () => { const d = JSON.parse(props.EMT_RUN_DAY || '{"ms":0,"n":0,"by":{}}'); return d; };
  const view = d => { const by = {}; Object.keys(d.by || {}).forEach(k => { by[k] = Math.round(d.by[k] / 6000) / 10; }); return { min: Math.round(d.ms / 6000) / 10, est: Math.round((d.ms + d.n * C.overhead) / 6000) / 10, runs: d.n, by }; };
  let at1954 = null;
  for (let m = 0; m < 1440; m++) {
    const t = D0 + m * MIN;
    if (m === 19 * 60 + 54) at1954 = view(ledger());
    if (m % 60 === 7) run(t + 10e3, () => ctx.refreshAll());
    if (m % 10 === 3) run(t + 20e3, () => ctx.liveTick());
    if (TRIG.some(x => x.fn === 'liveFastTick')) run(t + 30e3, () => ctx.liveFastTick());
    if (m % 15 === 5) { aiWhat = 'waited'; run(t + 40e3, () => ctx.aiTick()); ais.push({ at: t, play: inPlay(t), what: aiWhat }); }
  }
  const end = view(ledger());
  /* the cadence: for each hour, the gaps between light refreshes while a match is in play (median and longest, in
     minutes), the light refreshes, the fallback full refreshes liveTick ran, and what aiTick did */
  const hours = [];
  for (let h = 11; h < 24; h++) {
    const a = D0 + h * HR, b = a + HR, gaps = [];
    lights.forEach((x, i) => { if (i && x.at >= a && x.at < b && x.play && inPlay(lights[i - 1].at)) gaps.push((x.at - lights[i - 1].at) / MIN); });
    gaps.sort((p, q) => p - q);
    hours.push({ h, light: lights.filter(x => x.at >= a && x.at < b).length, gap: gaps.length ? Math.round(gaps[gaps.length >> 1]) : null, longest: gaps.length ? Math.round(gaps[gaps.length - 1]) : null,
      fallback: fulls.filter(x => x.src === 'liveTick' && x.at >= a && x.at < b).length, aiRan: ais.filter(x => x.at >= a && x.at < b && x.what === 'ran').length, aiWaited: ais.filter(x => x.at >= a && x.at < b && x.what === 'waited').length,
      inPlay: [0, 1, 2, 3, 4, 5].some(q => inPlay(a + q * 10 * MIN)) });
  }
  /* each Saturday match: its light refreshes in play and the longest gap between two (the last one is Brentford v Man City) */
  const matches = SAT.filter((k, i) => i === 0 || k !== SAT[i - 1]).map(k => {
    const xs = lights.filter(x => x.at >= k - 2 * MIN && x.at <= k + WHISTLE).map(x => x.at), gaps = xs.slice(1).map((x, i) => (x - xs[i]) / MIN);
    const fb = fulls.filter(x => x.at >= k && x.at <= k + WHISTLE).length;
    return { ko: iso(k).slice(11, 16), light: xs.length, longest: gaps.length ? Math.round(Math.max.apply(null, gaps) * 10) / 10 : null, median: gaps.length ? Math.round(gaps.sort((p, q) => p - q)[gaps.length >> 1]) : null, fullRefreshes: fb };
  });
  return { end, at1954, hours, matches, lights: lights.length, fallback: fulls.filter(x => x.src === 'liveTick').length, plan: (() => { try { return JSON.parse(props.EMT_FAST_STATE).plan; } catch (e) { return null; } })(), props, ctx };
}
/* ---------- the light refresh's own work (emtLiveCore, not stubbed) on a league of the real tabs' size ----------
   700 players in 20 clubs, GW Stats with 13 finished gameweeks (9,100 rows) and GW14's block, Rosters of 8 x 15, Club
   Fixtures of 38 x 10, and FPL's three feeds made up minute by minute for GW14's kick-offs (each side's eleven, three
   substitutes, a goal, bonus 40 minutes after the whistle). lightDay(opts) runs emtLiveCore at each of opts.at (minutes
   of 5 Dec) and returns, per run, the sheet calls and the cells read and written; the tabs and the cache are kept from
   run to run as the live script keeps them (opts.noCache: dropped before each run). opts.src: another Code.gs (the v3.34
   baseline). */
function league() {
  const els = [], teams = [];
  for (let c = 1; c <= 20; c++) teams.push({ id: c, short_name: CLUBS[Math.floor((c - 1) / 2)][(c - 1) % 2], code: c });
  for (let id = 1; id <= 700; id++) { const c = Math.ceil(id / 35), j = (id - 1) % 35; els.push({ id, code: 100000 + id, web_name: 'P' + id, element_type: j < 3 ? 1 : j < 13 ? 2 : j < 26 ? 3 : 4, team: c, j }); }
  return { els, teams, fx: KOS.map((ko, i) => ({ id: 140 + i, code: 9140 + i, h: 2 * i + 1, a: 2 * i + 2, ko })) };
}
/* a player's GW14 line at t: the eleven (squad numbers 0 to 10 after the keepers' 0) play, three substitutes come on */
function line(L, e, t) {
  const f = L.fx.find(x => x.h === e.team || x.a === e.team), z = { minutes: 0, total_points: 0, goals_scored: 0, assists: 0, clean_sheets: 0, goals_conceded: 0, own_goals: 0, penalties_saved: 0, penalties_missed: 0, yellow_cards: 0, red_cards: 0, saves: 0, bonus: 0, bps: 0, influence: '0.0', creativity: '0.0', threat: '0.0', ict_index: '0.0', starts: 0, expected_goals: '0.00', expected_assists: '0.00', expected_goals_conceded: '0.00' };
  if (!f || t < f.ko) return { st: z, ex: [], fx: f };
  const el = (t - f.ko) / MIN, clock = Math.max(0, Math.min(90, el <= 47 ? Math.min(45, el) : el < 62 ? 45 : 45 + (el - 62)));
  const slot = e.j === 0 ? 0 : e.j >= 3 && e.j < 13 ? e.j - 2 : e.j >= 13 && e.j < 26 ? e.j - 2 : -1, sub = e.j === 26 ? 60 : e.j === 27 ? 70 : e.j === 28 ? 80 : -1;
  let mins = 0;
  if (slot >= 0 && slot <= 10) mins = Math.round(sub >= 0 ? 0 : clock); else if (sub >= 0) mins = Math.max(0, Math.round(clock - sub));
  if (!mins) return { st: z, ex: [], fx: f };
  const goal = e.j === 12 && clock >= 30 ? 1 : 0, pts = (mins >= 60 ? 2 : 1) + goal * 5, done = t >= f.ko + WHISTLE, bonus = done && t >= f.ko + WHISTLE + 40 * MIN && e.j === 12 ? 3 : 0;
  const st = Object.assign({}, z, { minutes: mins, total_points: pts + bonus, goals_scored: goal, bonus, bps: 3 + Math.floor(mins / 10) + goal * 24, starts: slot >= 0 ? 1 : 0, influence: (mins / 9).toFixed(1), creativity: (mins / 15).toFixed(1), threat: (goal * 20 + mins / 30).toFixed(1), ict_index: (mins / 20).toFixed(1), expected_goals: (goal * 0.4).toFixed(2) });
  const ex = [{ stat: 'minutes', value: mins, points: mins >= 60 ? 2 : 1 }].concat(goal ? [{ stat: 'goals_scored', value: 1, points: 5 }] : []).concat(bonus ? [{ stat: 'bonus', value: 3, points: 3 }] : []);
  return { st, ex, fx: f };
}
function lightDay(opts) {
  opts = opts || {};
  let NOW = D0;
  const L = league(), T = H.make({ src: opts.src }), ctx = T.ctx, S = T.sheets;
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  ctx.Date = FD; ctx.Logger = { log() { } };
  const API = 'https://draft.premierleague.com/api/', CL = 'https://fantasy.premierleague.com/api/';
  const resp = b => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(b) });
  const feeds = {
    [API + 'event/14/live']: () => { const o = { elements: {}, fixtures: [] }; L.els.forEach(e => { const x = line(L, e, NOW); o.elements[e.id] = { stats: x.st, explain: x.ex.length ? [[x.ex, x.fx.id]] : [] }; }); return o; },
    [CL + 'event/14/live/']: () => ({ elements: L.els.map(e => { const x = line(L, e, NOW); return { id: 5000 + e.id, stats: x.st, explain: x.ex.length ? [{ fixture: x.fx.id, stats: x.ex.map(i => ({ identifier: i.stat, value: i.value, points: i.points })) }] : [] }; }) }),
    [CL + 'fixtures/?event=14']: () => L.fx.map(f => { const el = (NOW - f.ko) / MIN, on = el >= 0, done = NOW >= f.ko + WHISTLE;
      return { id: f.id, code: f.code, event: 14, team_h: f.h, team_a: f.a, kickoff_time: iso(f.ko).replace('.000Z', 'Z'), started: on, finished: done && NOW >= f.ko + WHISTLE + 60 * MIN, finished_provisional: done,
        team_h_score: on ? (el >= 30 ? 1 : 0) : null, team_a_score: on ? (el >= 75 ? 1 : 0) : null, minutes: on ? Math.min(90, Math.round(el <= 47 ? Math.min(45, el) : el < 62 ? 45 : 45 + el - 62)) : 0, stats: [] }; }),
  };
  const fetched = [];
  ctx.UrlFetchApp.fetch = url => { fetched.push(url); if (!feeds[url]) throw new Error('unexpected fetch ' + url); return resp(feeds[url]()); };
  ctx.UrlFetchApp.fetchAll = reqs => { fetched.push('fetchAll:' + reqs.length); return reqs.map(r => resp(feeds[r.url]())); };
  /* the tabs */
  const RH = ['Team', 'Manager', 'Player', 'Pos', 'Club', 'FPL rank', 'Proj pts', 'Best XI', 'Status', 'News', 'Drafted', 'Season pts', 'GW pts', 'GW mins', 'Code', 'Nation', 'OVR', 'TOTW', 'GW XI', 'Slot'];
  const owned = []; for (let i = 0; owned.length < 120; i++) { const id = 1 + (i * 37) % 700; if (!owned.includes(id)) owned.push(id); }
  S.Rosters = new H.Sheet('Rosters', [RH].concat(owned.map((id, i) => { const e = L.els[id - 1]; return ['Team ' + (i % 8 + 1), 'M', e.web_name, 'MID', 'X', 1, 1, 'XI', 'a', '', 'R1.1', 10, 0, 0, e.code, 'GB-ENG', 80, '', 'XI', 1]; })));
  const CFH = ['GW', 'Home', 'Away', 'Kickoff (UTC)', 'Finished', 'Home goals', 'Away goals', 'Started', 'Mins'];
  const cfRows = []; for (let g = 1; g <= 38; g++) for (let k = 0; k < 10; k++) { const f = L.fx[k], ko = g === 14 ? f.ko : D0 + (g - 14) * 7 * 864e5 + k * HR; cfRows.push([g, L.teams[f.h - 1].short_name, L.teams[f.a - 1].short_name, "'" + iso(ko), g < 14, g < 14 ? 1 : '', g < 14 ? 0 : '', g < 14, g < 14 ? 90 : 0]); }
  S['Club Fixtures'] = new H.Sheet('Club Fixtures', [CFH].concat(cfRows));
  const gws = [ctx.GWSTATS_HEAD.slice()];
  for (let g = 1; g <= 13; g++) L.els.forEach(e => gws.push([g, e.code, e.web_name, 'MID', 'X', '', 90, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 1, true, 1, 2, 3, 0.6, 'minutes:90:2']));
  S['GW Stats'] = new H.Sheet('GW Stats', gws);
  S.Meta = new H.Sheet('Meta', [['League', 'Test'], ['Updated', "'" + iso(D0)], ['Pot', ''], ['Current GW', 14]]);
  ctx.emtLiveIdsPut({ elements: L.els, teams: L.teams }, 14);
  const cmap = {}; L.els.forEach(e => { cmap[5000 + e.id] = e.code; }); ctx.emtClassicIdsPut(cmap);
  /* the counts: every getValues and setValues (cells and calls), clearContent too */
  const K = { reads: 0, readCalls: 0, writes: 0, writeCalls: 0, cleared: 0 };
  const base = H.Sheet.prototype.getRange;
  H.Sheet.prototype.getRange = function (r, c, nr, nc) {
    const R = base.call(this, r, c, nr, nc), gv = R.getValues, sv = R.setValues, sh = this; nr = nr || 1; nc = nc || 1;
    R.getValues = function () { K.reads += nr * nc; K.readCalls++; return gv.call(R); };
    R.setValues = function (v) { K.writes += v.length * (v[0] ? v[0].length : 0); K.writeCalls++; return sv.call(R, v); };
    R.clearContent = function () { K.cleared += nr * nc; for (let i = 0; i < nr; i++) { const row = sh.rows[r - 1 + i]; if (row) for (let j = 0; j < nc; j++) row[c - 1 + j] = ''; } while (sh.rows.length && sh.rows[sh.rows.length - 1].every(x => x === '' || x == null)) sh.rows.pop(); return R; };
    return R;
  };
  const out = [];
  try {
    (opts.at || []).forEach(m => {
      NOW = D0 + m * MIN; Object.keys(K).forEach(k => { K[k] = 0; }); fetched.length = 0;
      if (opts.noCache) { delete T.cache.EMT_LIVE_GWS; delete T.cache.EMT_LIVE_CF; }   /* every run as v3.34 ran it: the block found and written whole */
      if (opts.full && opts.full.includes(m)) {   /* the hourly full refresh's GW Stats write at this minute, before the light run */
        const live = feeds[API + 'event/14/live'](), owners = {};
        S.Rosters.rows.slice(1).forEach(r => { const e = L.els.find(x => x.code === r[14]); if (e) owners[e.id] = r[0]; });
        ctx.EMT_FPL_RUN = { ids: {}, live: {} };
        ctx.writeGwStats({ getSheetByName: n => S[n] || null, insertSheet: n => (S[n] = new H.Sheet(n)) }, { events: [{ id: 13, finished: true }, { id: 14, finished: false }], teams: L.teams, elements: L.els }, owners, live, 14);
        Object.keys(K).forEach(k => { K[k] = 0; });
      }
      const r = ctx.emtLiveCore();
      out.push({ m, hhmm: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), play: r.play, rows: r.rows, reads: K.reads, readCalls: K.readCalls, writes: K.writes, writeCalls: K.writeCalls, cleared: K.cleared, fetches: fetched.slice() });
    });
  } finally { H.Sheet.prototype.getRange = base; }
  return { out, sheets: S, ctx, T, L, feeds, setNow: m => { NOW = D0 + m * MIN; } };
}
module.exports = { simulate, lightDay, TODAY, D0, SAT, KOS };
