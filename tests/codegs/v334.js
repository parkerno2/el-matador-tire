// v3.34 tests: live scores every minute. liveTick (the 10-minute trigger) keeps a 1-minute trigger, liveFastTick, on
// while the live window is open or a kick-off is close, and liveFastTick turns itself off; the light refresh
// (emtLiveRefresh) reads three feeds and writes only the live cells (Rosters GW pts and GW mins, the gameweek's Club
// Fixtures rows, its GW Stats block, Fixture BPS in a double gameweek, Meta's Updated); the full refresh stays hourly
// and comes back every 10 minutes when the light one fails; every trigger run counts toward the day's 90 minutes, and
// a heavy Saturday fits with room to spare.
//   node tests/codegs/v334.js
const H = require(__dirname + '/harness.js');
const T = H.make();
const { ctx, sheets, props, check, src, Sheet } = T;
const resp = T.resp;
const API = 'https://draft.premierleague.com/api/', CL = 'https://fantasy.premierleague.com/api/';
const MIN = 60e3, HR = 3600e3, iso = ms => new Date(ms).toISOString();

/* the Sheet mock as Sheets behaves for this file: clearContent on a range, and a log of every write */
const WRITES = [];
const baseRange = Sheet.prototype.getRange;
Sheet.prototype.getRange = function (r, c, nr, nc) {
  nr = nr || 1; nc = nc || 1;
  const sh = this, R = baseRange.call(sh, r, c, nr, nc), set = R.setValues;
  R.setValues = function (v) { WRITES.push({ sheet: sh.name, r, c, nr, nc }); return set.call(R, v); };
  R.clearContent = function () { for (let i = 0; i < nr; i++) { const row = sh.rows[r - 1 + i]; if (row) for (let j = 0; j < nc; j++) row[c - 1 + j] = ''; } while (sh.rows.length && sh.rows[sh.rows.length - 1].every(x => x === '' || x == null)) sh.rows.pop(); return R; };
  return R;
};

console.log('--- V the version');
check('V1 EMT_VERSION is v3.34 or later and the CHANGELOG has the entry', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.34') >= 0 && /\* v3\.34 · 4 Dec 2026\n \*   Live scores every minute/.test(src));
check('V2 the header line names v3.34', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.34 \(live scores every minute\)/.test(src));
check('V3 no em or en dash in the v3.34 entry or the new section', !/[–—]/.test(src.slice(src.indexOf(' * v3.34 · 4 Dec 2026'), src.indexOf(' * v3.33 · 4 Dec 2026'))) && !/[–—]/.test(src.slice(src.indexOf(' * v3.34 · LIVE SCORES EVERY MINUTE'), src.indexOf('/* ---------- GW Log: append-only'))));

console.log('--- S no hand step, no new permission');
const services = [...new Set(src.match(/\b(?:[A-Z][A-Za-z]*App|[A-Z][A-Za-z]*Service|Utilities|Logger|Session|Browser|MailApp|DriveApp|GmailApp)\b/g))].sort();
check('S1 the script uses the same Google services as v3.33, so no new scope to approve', services.join() === 'CacheService,ContentService,LockService,Logger,PropertiesService,ScriptApp,SpreadsheetApp,UrlFetchApp,Utilities', services.join());
check('S2 setup() is unchanged: refreshAll hourly, liveTick every 10 minutes, aiTick every 15 (the 1-minute trigger is liveTick\'s to make)', /ScriptApp\.newTrigger\('refreshAll'\)\.timeBased\(\)\.everyHours\(1\)\.create\(\);\n  ScriptApp\.newTrigger\('liveTick'\)\.timeBased\(\)\.everyMinutes\(10\)\.create\(\);[^\n]*\n  ScriptApp\.newTrigger\('aiTick'\)\.timeBased\(\)\.everyMinutes\(15\)\.create\(\);/.test(src));
check('S3 the trigger is made by the code the existing triggers run: liveTick calls emtFastTrigger, which makes liveFastTick every minute', /var fast = emtFastTrigger\(/.test(ctx.liveTick.toString()) && /ScriptApp\.newTrigger\(EMT_FAST_FN\)\.timeBased\(\)\.everyMinutes\(1\)\.create\(\)/.test(src) && ctx.EMT_FAST_FN === 'liveFastTick' && typeof ctx.liveFastTick === 'function');

/* ---------- a trigger list for ScriptApp ---------- */
let TRIG = [], made = [], gone = [];
const trig = (fn, every) => ({ fn, every, getHandlerFunction() { return fn; } });
ctx.ScriptApp.getProjectTriggers = () => TRIG.slice();
ctx.ScriptApp.newTrigger = fn => ({ timeBased: () => ({ everyMinutes: n => ({ create() { TRIG.push(trig(fn, n)); made.push(fn + '/' + n); } }), everyHours: n => ({ create() { TRIG.push(trig(fn, n * 60)); } }) }) });
ctx.ScriptApp.deleteTrigger = t => { TRIG = TRIG.filter(x => x !== t); gone.push(t.fn); };
const fastOn = () => TRIG.filter(t => t.fn === 'liveFastTick').length;

/* the Club Fixtures tab around now, and Meta's current gameweek */
const CFH = ['GW', 'Home', 'Away', 'Kickoff (UTC)', 'Finished', 'Home goals', 'Away goals', 'Started', 'Mins'];
function fixturesAt(list) {   /* [gw, home, away, kick-off ms, finished, hg, ag, started, mins] */
  sheets['Club Fixtures'] = new Sheet('Club Fixtures', [CFH].concat(list.map(f => [f[0], f[1], f[2], iso(f[3]), !!f[4], f[5] == null ? '' : f[5], f[6] == null ? '' : f[6], !!f[7], f[8] || 0])));
  sheets.Meta = new Sheet('Meta', [['League', 'Test League'], ['Updated', iso(Date.now() - 50 * MIN)], ['Pot', '$1200'], ['Current GW', 6]]);
}
let full = 0;
const realGuard = ctx.emtGuardedRefresh;
ctx.emtGuardedRefresh = (s, w) => { full++; return { ok: true, ran: true, ms: 1 }; };
const realLive = ctx.emtLiveRefresh;
ctx.emtLiveRefresh = (s, g) => ({ ok: true, ran: false, stubbed: true, gap: g });

console.log('--- T the 1-minute trigger');
{
  const now = Date.now();
  fixturesAt([[6, 'ARS', 'AVL', now + 3 * HR], [6, 'CHE', 'LIV', now + 5 * HR]]);
  let r = ctx.liveTick();
  check('T1 no match on and none within 15 minutes: nothing installed, no full refresh', r.idle === true && r.fast === 'off' && fastOn() === 0 && full === 0 && made.length === 0);
  fixturesAt([[6, 'ARS', 'AVL', now + 10 * MIN], [6, 'CHE', 'LIV', now + 5 * HR]]);
  r = ctx.liveTick();
  check('T2 a kick-off in 10 minutes: the 1-minute trigger goes on (liveFastTick, every 1 minute), EMT_FAST_ON set; no full refresh yet', r.fast === 'on' && fastOn() === 1 && made.join() === 'liveFastTick/1' && props.EMT_FAST_ON === '1' && full === 0);
  ctx.liveTick();
  check('T3 the next liveTick does not make a second one', fastOn() === 1 && made.length === 1);
  TRIG.push(trig('liveFastTick', 1));
  ctx.liveTick();
  check('T4 a duplicate (two made by hand) is removed', fastOn() === 1);
  fixturesAt([[6, 'ARS', 'AVL', now - 30 * MIN], [6, 'CHE', 'LIV', now + 5 * HR]]);
  props.EMT_FAST_OK = String(Date.now() - 40e3);
  r = ctx.liveTick();
  check('T5 in play with the light refresh working (40 s ago): liveTick keeps the trigger and skips the full refresh', r.ran === false && r.fast === 'on' && full === 0 && fastOn() === 1);
  props.EMT_FAST_OK = String(Date.now() - 13 * MIN);
  r = ctx.liveTick();
  check('T6 no light refresh for 13 minutes: liveTick runs the full refresh, as every 10 minutes before', full === 1);
  props.EMT_RUN_DAY = JSON.stringify({ d: new Date().toISOString().slice(0, 10), ms: 83 * MIN, n: 300, by: {} });   /* v3.35: the safety net is 84 estimated minutes (83 measured + 300 runs x 0.4 s), was 75 measured */
  props.EMT_LAST_REFRESH = String(Date.now() - 12 * MIN);
  r = ctx.liveTick();
  check('T7 past the safety net of the day\'s trigger time (v3.35: 84 estimated minutes, was 75): the fallback full refresh waits for 30 minutes since the last one', r.thrift === true && full === 1);
  props.EMT_LAST_REFRESH = String(Date.now() - 31 * MIN);
  ctx.liveTick();
  check('T8 ... and runs once 30 minutes have passed', full === 2);
  delete props.EMT_RUN_DAY;
  fixturesAt([[6, 'ARS', 'AVL', now - 5 * HR], [6, 'CHE', 'LIV', now + 5 * HR]]);
  r = ctx.liveTick();
  check('T9 the window closed and nothing close: liveTick turns the trigger off', r.idle === true && fastOn() === 0 && !props.EMT_FAST_ON && gone.includes('liveFastTick'));
  const lists0 = { n: 0 }, gpt = ctx.ScriptApp.getProjectTriggers; ctx.ScriptApp.getProjectTriggers = () => { lists0.n++; return gpt(); };
  ctx.liveTick();
  check('T10 off and staying off: the triggers are not even listed (a cheap idle tick)', lists0.n === 0);
  ctx.ScriptApp.getProjectTriggers = gpt;
  /* liveFastTick and the plan the light refresh keeps */
  TRIG = [trig('liveFastTick', 1)]; props.EMT_FAST_ON = '1';
  const t = Date.now(), plan = fx => { props.EMT_FAST_PLAN = JSON.stringify({ at: t, gw: 6, fx }); };
  plan([[t - 30 * MIN, 0]]);
  r = ctx.liveFastTick();
  check('T11 a match in play: liveFastTick asks for a light refresh at the 1-minute gap', r.stubbed && r.gap === ctx.EMT_FAST_PLAY_MS);
  plan([[t - 150 * MIN, 1]]);
  r = ctx.liveFastTick();
  check('T12 the match over, inside the 3-hour tail: every 5 minutes (bonus, late lines)', r.stubbed && r.gap === ctx.EMT_FAST_SLOW_MS);
  plan([[t + 10 * MIN, 0]]);
  r = ctx.liveFastTick();
  check('T13 a kick-off in 10 minutes: every 5 minutes until 2 minutes before it', r.stubbed && r.gap === ctx.EMT_FAST_SLOW_MS && ctx.emtFastState({ at: t, fx: [[t + MIN, 0]] }, t) === 'play');
  delete props.EMT_FAST_PLAN;
  r = ctx.liveFastTick();
  check('T14 no plan yet (just installed): a light refresh to make one', r.stubbed && r.gap === ctx.EMT_FAST_PLAY_MS);
  plan([[t - 4 * HR, 1]]);
  r = ctx.liveFastTick();
  check('T15 nothing in play or close and the tail over: liveFastTick turns itself off', r.off === true && fastOn() === 0 && !props.EMT_FAST_ON);
  TRIG = [trig('liveFastTick', 1)]; props.EMT_FAST_ON = '1'; props.EMT_FAST_OFF = 'yes'; plan([[t - 30 * MIN, 0]]); full = 0;
  ctx.emtGuardedRefresh = (s, w) => { full++; return { ok: true, ran: true, ms: 1 }; };
  fixturesAt([[6, 'ARS', 'AVL', Date.now() - 30 * MIN]]);
  r = ctx.liveFastTick();
  const offTick = r.off === true && fastOn() === 0;
  TRIG = [trig('liveFastTick', 1)]; props.EMT_FAST_ON = '1'; props.EMT_FAST_OK = String(Date.now() - 30e3);
  r = ctx.liveTick();
  check('T17 EMT_FAST_OFF = yes: liveFastTick turns itself off, liveTick keeps it off and refreshes fully as before', offTick && r.ran === true && !props.EMT_FAST_ON && fastOn() === 0 && full === 1, JSON.stringify([offTick, r, fastOn(), full]));
  delete props.EMT_FAST_OFF;
  check('T16 every trigger run counts toward the day: liveTick and liveFastTick in EMT_RUN_DAY', (() => { const d = JSON.parse(props.EMT_RUN_DAY); return d.n >= 6 && 'liveTick' in d.by && 'liveFastTick' in d.by; })(), props.EMT_RUN_DAY);
}
ctx.emtGuardedRefresh = realGuard;
ctx.emtLiveRefresh = realLive;

console.log('--- L the light refresh, FPL stubbed');
/* a small league: two clubs, five players, GW5 finished, GW6 in play (ARS-AVL, 70 minutes, 1-0) */
const boot = {
  events: [5, 6, 7].map(id => ({ id, finished: id <= 5, deadline_time: '2026-09-' + (12 + id) + 'T17:30:00Z' })),
  teams: [{ id: 1, short_name: 'ARS', name: 'Arsenal', code: 3 }, { id: 2, short_name: 'AVL', name: 'Aston Villa', code: 7 }],
  elements: [
    { id: 1, code: 1001, web_name: 'Raya', element_type: 1, team: 1 }, { id: 2, code: 1002, web_name: 'Saka', element_type: 3, team: 1 },
    { id: 3, code: 1003, web_name: 'Watkins', element_type: 4, team: 2 }, { id: 4, code: 1004, web_name: 'Rogers', element_type: 3, team: 2 },
    { id: 5, code: 1005, web_name: 'Nobody', element_type: 2, team: 2 } ],
};
const st = (mins, pts, g, extra) => Object.assign({ minutes: mins, total_points: pts, goals_scored: g || 0, assists: 0, clean_sheets: 0, goals_conceded: 0, bonus: 0, bps: 10 + pts, starts: mins ? 1 : 0, influence: '1.0', creativity: '2.0', threat: '3.0', ict_index: '0.6' }, extra || {});
const draftLive = { elements: { 1: { stats: st(70, 2), explain: [[[{ stat: 'minutes', value: 70, points: 2 }], 61]] }, 2: { stats: st(70, 7, 1), explain: [[[{ stat: 'goals_scored', value: 1, points: 5 }], 61]] }, 3: { stats: st(70, 2), explain: [] }, 4: { stats: st(10, 1), explain: [] }, 5: { stats: st(0, 0), explain: [] } }, fixtures: [] };
const classicLive = { elements: [{ id: 503, stats: st(72, 2), explain: [] }] };   /* Watkins two minutes fresher in the classic feed */
const kick = Date.now() - 75 * MIN;
const fxFeed = [{ id: 61, code: 9061, event: 6, team_h: 1, team_a: 2, kickoff_time: iso(kick).replace('.000Z', 'Z'), started: true, finished: false, finished_provisional: false, team_h_score: 1, team_a_score: 0, minutes: 72, stats: [] }];
const got = [];
let failDraft = false;
const base = ctx.UrlFetchApp.fetch;
ctx.UrlFetchApp.fetch = (url, o) => {
  got.push(url);
  if (url === API + 'event/6/live') return failDraft ? resp(503, 'down') : resp(200, JSON.parse(JSON.stringify(draftLive)));
  if (url === CL + 'event/6/live/') return resp(200, classicLive);
  if (url === CL + 'fixtures/?event=6') return resp(200, fxFeed);
  if (url === API + 'bootstrap-static') return resp(200, boot);
  return base(url, o);
};
function leagueSheets() {
  sheets.Rosters = new Sheet('Rosters', [['Team', 'Manager', 'Player', 'Pos', 'Club', 'FPL rank', 'Proj pts', 'Best XI', 'Status', 'News', 'Drafted', 'Season pts', 'GW pts', 'GW mins', 'Code', 'Nation', 'OVR', 'TOTW', 'GW XI', 'Slot'],
    ['Cold Palmers', 'P N', 'Saka', 'MID', 'ARS', 2, 150, 'XI', 'a', '', 'R1.1', 50, 2, 45, 1002, 'GB-ENG', 88, '', 'XI', 1],
    ['Team Jacob', 'J J', 'Watkins', 'FWD', 'AVL', 3, 140, 'XI', 'a', '', 'R1.2', 40, 2, 45, 1003, 'GB-ENG', 84, '', 'XI', 1],
    ['Team Jacob', 'J J', 'Rogers', 'MID', 'AVL', 9, 120, 'Bench', 'a', '', 'R2.1', 30, 0, 0, 1004, 'GB-ENG', 80, '', 'BEN', 12]]);
  const ko = "2026-09-26T14:00:00Z";
  sheets['Club Fixtures'] = new Sheet('Club Fixtures', [CFH, [5, 'AVL', 'ARS', '2026-09-20T14:00:00Z', true, 2, 2, true, 90], [6, 'ARS', 'AVL', ko, false, 0, 0, true, 45], [7, 'ARS', 'AVL', '2026-10-03T14:00:00Z', false, '', '', false, 0]]);
  const G5 = boot.elements.map(e => [5, e.code, e.web_name, 'X', 'ARS', '', 90, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 1, true, 1, 2, 3, 0.6, 'minutes:90:2']);
  const G6 = boot.elements.map(e => [6, e.code, e.web_name, 'X', 'ARS', '', 45, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 1, false, 1, 2, 3, 0.6, 'minutes:45:1']);
  sheets['GW Stats'] = new Sheet('GW Stats', [ctx.GWSTATS_HEAD.slice()].concat(G5, G6, [G6[0].slice()]));   /* one stray old GW6 row past the block's new length */
  sheets.Meta = new Sheet('Meta', [['League', 'Test League'], ['Updated', "'2026-09-26T14:00:00.000Z"], ['Pot', '$1200'], ['Current GW', 6]]);
}
{
  leagueSheets();
  ctx.emtLiveIdsPut(boot, 6);
  ctx.emtClassicIdsPut({ 501: 1001, 502: 1002, 503: 1003, 504: 1004, 505: 1005 });
  delete props.EMT_FAST_LAST; delete props.EMT_FAST_STATE; WRITES.length = 0; got.length = 0;
  const g5 = JSON.stringify(sheets['GW Stats'].rows.filter(r => r[0] === 5)), ko5 = sheets['Club Fixtures'].rows[1].slice(), ko7 = sheets['Club Fixtures'].rows[3].slice();
  const kickText = sheets['Club Fixtures'].rows[2][3];
  const t0 = Date.now(), r = vmCall('emtLiveRefresh', 'liveFastTick', ctx.EMT_FAST_PLAY_MS);
  check('L1 it ran: GW6, one match in play, five player lines', r.ok === true && r.ran === true && r.gw === 6 && r.play === 1 && r.rows === 5, JSON.stringify(r));
  check('L2 three reads only: the draft event live, the classic event live, the classic fixtures of GW6 (no bootstrap)', got.length === 3 && got.includes(API + 'event/6/live') && got.includes(CL + 'event/6/live/') && got.includes(CL + 'fixtures/?event=6'), got.join(' '));
  const R = sheets.Rosters.rows;
  check('L3 Rosters: GW pts and GW mins by Code, Watkins from the fresher classic line, nothing else changed', R[1][12] === 7 && R[1][13] === 70 && R[2][12] === 2 && R[2][13] === 72 && R[3][12] === 1 && R[3][13] === 10 && R[1][2] === 'Saka' && R[1][16] === 88 && WRITES.filter(w => w.sheet === 'Rosters').every(w => w.c === 13 && w.nc === 2), JSON.stringify(R.slice(1).map(x => x.slice(12, 15))));
  const C = sheets['Club Fixtures'].rows;
  check('L4 Club Fixtures: the GW6 row from Finished to Mins (1-0, 72 minutes), the kick-off text and the other gameweeks untouched', JSON.stringify(C[2]) === JSON.stringify([6, 'ARS', 'AVL', kickText, false, 1, 0, true, 72]) && JSON.stringify(C[1]) === JSON.stringify(ko5) && JSON.stringify(C[3]) === JSON.stringify(ko7) && WRITES.filter(w => w.sheet === 'Club Fixtures').every(w => w.c === 5 && w.nc === 5), JSON.stringify(C[2]));
  const G = sheets['GW Stats'].rows, g6 = G.filter(r => r[0] === 6);
  check('L5 GW Stats: GW5 untouched; the GW6 block rewritten in place (the stray row gone), 31 columns, not Final, Saka 70 minutes and his goal', JSON.stringify(G.filter(r => r[0] === 5)) === g5 && g6.length === 5 && G.length === 11 && g6.every(r => r.length === 31 && r[25] === false) && g6.find(r => r[1] === 1002)[6] === 70 && g6.find(r => r[1] === 1002)[8] === 1 && g6.find(r => r[1] === 1002)[5] === 'Cold Palmers' && g6.find(r => r[1] === 1003)[5] === 'Team Jacob', JSON.stringify(g6.find(r => r[1] === 1002)));
  const M = sheets.Meta.rows, at = Date.parse(String(M[1][1]).replace(/^'/, ''));
  check('L6 Meta: Updated is this run, written as text like the full refresh writes it; the other rows untouched', /^'\d{4}-/.test(String(M[1][1])) && at >= t0 && at <= Date.now() && M[0][1] === 'Test League' && M[3][1] === 6);
  const du = JSON.parse(props.EMT_DATA_UPDATED);
  check('L7 ?health=1 data.updated is the time Meta says, source liveFastTick; EMT_FAST_OK and the plan are set', du.at === at && du.source === 'liveFastTick' && Number(props.EMT_FAST_OK) >= t0 && JSON.parse(props.EMT_FAST_PLAN).fx.length === 1 && JSON.parse(props.EMT_FAST_PLAN).fx[0][1] === 0);
  const h = T.get({ health: '1' });
  check('L8 ?health=1 data.fast: on/at/ms/gw/play/rows/err, and data.runtime against the quota of 90', h.data.fast && h.data.fast.gw === 6 && h.data.fast.play === 1 && h.data.fast.rows === 5 && h.data.fast.err === '' && h.data.runtime && h.data.runtime.quota === 90 && typeof h.data.runtime.min === 'number', JSON.stringify([h.data.fast, h.data.runtime]));
  got.length = 0;
  let r2 = vmCall('emtLiveRefresh', 'liveFastTick', ctx.EMT_FAST_PLAY_MS);
  check('L9 at most once a gap: a second call straight after does nothing and reads nothing', r2.ran === false && got.length === 0 && r2.ageSec >= 0);
  props.EMT_FAST_LAST = String(Date.now() - 70e3);
  const lk = ctx.LockService.getScriptLock; ctx.LockService.getScriptLock = () => ({ tryLock() { return false; }, waitLock() { }, releaseLock() { } });
  r2 = vmCall('emtLiveRefresh', 'liveFastTick', ctx.EMT_FAST_PLAY_MS);
  ctx.LockService.getScriptLock = lk;
  check('L10 a full refresh holding the lock: skipped (busy), nothing read', r2.busy === true && got.length === 0);
  failDraft = true; props.EMT_FAST_LAST = String(Date.now() - 70e3); const okBefore = props.EMT_FAST_OK;
  r2 = vmCall('emtLiveRefresh', 'liveFastTick', ctx.EMT_FAST_PLAY_MS);
  check('L11 FPL down: ok false with the error, EMT_FAST_OK unchanged, the error in ?health=1', r2.ok === false && /503/.test(r2.error) && props.EMT_FAST_OK === okBefore && /503/.test(T.get({ health: '1' }).data.fast.err));
  failDraft = false; props.EMT_FAST_LAST = String(Date.now() - 70e3);
  r2 = vmCall('emtLiveRefresh', 'liveFastTick', ctx.EMT_FAST_PLAY_MS);
  check('L12 after a failure it waits 5 minutes, not 1, before trying again', r2.ran === false && r2.ageSec >= 60);
  /* the same feeds through the full refresh's writer give the same GW6 rows: one row builder */
  const light6 = JSON.stringify(sheets['GW Stats'].rows.filter(r => r[0] === 6));
  ctx.EMT_FPL_RUN = { ids: { 501: 1001, 502: 1002, 503: 1003, 504: 1004, 505: 1005 }, live: {} };
  const merged = ctx.mergeClassicLive(JSON.parse(JSON.stringify(draftLive)), boot, 6, { 501: 1001, 502: 1002, 503: 1003, 504: 1004, 505: 1005 });
  const owners = { 2: 'Cold Palmers', 3: 'Team Jacob', 4: 'Team Jacob' };
  ctx.writeGwStats({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)) }, boot, owners, merged, 6);
  check('L13 the full refresh writes the very same GW6 rows from the same feeds (emtGwStatsRow, one builder for both)', JSON.stringify(sheets['GW Stats'].rows.filter(r => r[0] === 6)) === light6.replace(/"Nobody","DEF","AVL","",/, '"Nobody","DEF","AVL","",'), light6.slice(0, 200));
  /* a double gameweek: Fixture BPS too */
  fxFeed.push({ id: 62, code: 9062, event: 6, team_h: 2, team_a: 1, kickoff_time: iso(kick + 2 * 86400e3).replace('.000Z', 'Z'), started: false, finished: false, finished_provisional: false, team_h_score: null, team_a_score: null, minutes: 0, stats: [] });
  props.EMT_FAST_LAST = '0'; delete props.EMT_FAST_STATE; got.length = 0;
  r2 = vmCall('emtLiveRefresh', 'liveFastTick', ctx.EMT_FAST_PLAY_MS);
  check('L14 a double gameweek: Fixture BPS is written too (its own classic fixtures read)', r2.ran === true && !!sheets['Fixture BPS'] && got.filter(u => u === CL + 'fixtures/?event=6').length === 2, got.join(' '));
  fxFeed.pop();
  /* no player map in the cache: the draft bootstrap once, and the cache filled */
  delete T.cache.EMT_LIVE_IDS; props.EMT_FAST_LAST = '0'; got.length = 0;
  r2 = vmCall('emtLiveRefresh', 'liveFastTick', ctx.EMT_FAST_PLAY_MS);
  check('L15 an empty cache: the draft bootstrap is read once and the map cached again', r2.ran === true && got.filter(u => u === API + 'bootstrap-static').length === 1 && JSON.parse(T.cache.EMT_LIVE_IDS).gw === 6);
  check('L17 the full refresh from a trigger waits 20 s for the lock, longer than a light refresh holds it; the light one waits 3 s and gives way', ctx.EMT_TRIGGER_LOCK_MS === 20000 && ctx.EMT_FAST_LOCK_MS === 3000 && /emtGuardedRefresh\('refreshAll', EMT_TRIGGER_LOCK_MS\)/.test(src) && /emtGuardedRefresh\('liveTick', EMT_TRIGGER_LOCK_MS\)/.test(src));
  check('L16 refreshCore fills that cache on every full refresh (emtLiveIdsPut with the current gameweek)', /curEv = evs\[i\]\.id; break; \} \}\n  emtLiveIdsPut\(boot, curEv\);/.test(src));
}
function vmCall(fn, ...a) { return ctx[fn](...a); }

console.log('--- B the budget: a heavy Saturday against the 90-minute quota');
{
  const V34 = { SOFT: 60 * MIN, HARD: 75 * MIN, FULL: 30 * MIN, STALE: 12 * MIN }, V34_GAP = used => used >= V34.HARD ? Infinity : used >= V34.SOFT ? 175e3 : 55e3;   /* v3.34's rules (v3.35 replaced them with the plan) */
  /* v3.35: the plan sets the cadence (tests/codegs/v335.js); emtFastGap is only the safety net, so the day below runs on
     v3.34's own rules (V34_GAP), which is what the v3.34 budget in the source describes */
  check('B1 the gaps by the day\'s trigger time (v3.34\'s rules, kept here; v3.35: emtFastGap is the safety net only, 1 minute below 84 estimated minutes, none past it)', V34_GAP(0) === 55e3 && V34_GAP(59 * MIN) === 55e3 && V34_GAP(60 * MIN) === 175e3 && V34_GAP(75 * MIN) === Infinity &&
    ctx.emtFastGap(0) === 55e3 && ctx.emtFastGap(83 * MIN) === 55e3 && ctx.emtFastGap(84 * MIN) === Infinity);
  delete props.EMT_RUN_DAY;
  ctx.emtRunAdd('x', 1500); ctx.emtRunAdd('y', 500);
  const td = ctx.emtRunToday();
  check('B2 the ledger: today\'s milliseconds, runs and kinds; yesterday\'s starts at zero', td.ms === 2000 && td.n === 2 && td.by.x === 1500 && (props.EMT_RUN_DAY = JSON.stringify({ d: '2020-01-01', ms: 9e9, n: 9, by: {} }), ctx.emtRunToday().ms === 0));
  /* the day minute by minute through v3.34's rules (emtFastState, V34_GAP); kick-offs 12:30, 15:00 (four), 17:30,
     20:00 UK = UTC in winter; a match is over 112 minutes after kick-off. Assumed costs: a light refresh L s, a full one
     30 s, liveTick idle or skipping 1.5 s, liveFastTick between light refreshes 0.3 s, aiTick 3 s. */
  function day(L) {
    const d0 = Date.UTC(2026, 11, 5), at = (h, m) => d0 + (h * 60 + m) * MIN, kos = [at(12, 30), at(15, 0), at(15, 0), at(15, 0), at(15, 0), at(17, 30), at(20, 0)];
    let used = 0, last = -1e15, lastFull = -1e15, n = { play: 0, slow: 0, idle: 0, full: 0, fallback: 0, tick: 0, ai: 0 }, soft = null;
    for (let m = 0; m < 1440; m++) {
      const t = d0 + m * MIN;
      const plan = { at: t, fx: kos.map(k => [k, t >= k + 112 * MIN ? 1 : 0]) }, s = ctx.emtFastState(plan, t);
      if (m % 60 === 0) { used += 30e3; n.full++; lastFull = t; }
      if (m % 15 === 0) { used += 3e3; n.ai++; }
      if (m % 10 === 0) {   /* liveTick: the fallback full refresh when the light one has stopped (past 75 minutes), every 30 minutes */
        used += 1.5e3; n.tick++;
        if (s !== 'over' && t - last > V34.STALE && t - lastFull >= (used >= V34.HARD ? V34.FULL : 0)) { used += 30e3; n.fallback++; lastFull = t; }
      }
      if (s === 'over') continue;
      const gap = s === 'window' ? ctx.EMT_FAST_SLOW_MS : V34_GAP(used);
      if (t - last >= gap) { used += L * 1e3; last = t; if (s === 'play') n.play++; else n.slow++; if (soft === null && used >= V34.SOFT) soft = m; }
      else { used += 300; n.idle++; }
    }
    return { min: used / MIN, n, soft: soft === null ? '' : String(Math.floor(soft / 60)).padStart(2, '0') + ':' + String(soft % 60).padStart(2, '0') };
  }
  const d5 = day(5), d8 = day(8), d12 = day(12);
  console.log('      5 s a light refresh: ' + d5.min.toFixed(1) + ' min (' + JSON.stringify(d5.n) + ')');
  console.log('      8 s a light refresh: ' + d8.min.toFixed(1) + ' min, 60 minutes reached at ' + (d8.soft || 'never'));
  console.log('     12 s a light refresh: ' + d12.min.toFixed(1) + ' min, 60 minutes reached at ' + (d12.soft || 'never') + ' (' + JSON.stringify(d12.n) + ')');
  check('B3 at 5 s a light refresh: every minute in play all day (60 minutes only reached after the last whistle, 21:52), about 62 minutes of the 90', d5.n.play === 456 && d5.min < 65 && (d5.soft === '' || d5.soft >= '21:52'), d5.min.toFixed(1) + ' (60 at ' + (d5.soft || 'never') + ')');
  check('B4 at 8 s: the evening slows to every 3 minutes and the day stays under 80', d8.min < 80 && d8.soft !== '', d8.min.toFixed(1) + ' (' + d8.soft + ')');
  check('B5 at 12 s, slower than any real run: still under the 90-minute quota', d12.min < 88, d12.min.toFixed(1));
  check('B6 the budget in the source says what this recomputes (456 light refreshes in play, 62.2 minutes all in; 74.5 at 8 s, 82.7 at 12 s)', /4 x 114 min = 456 light refreshes x 5 s              = 38\.0 min/.test(src) && /total                                                  ≈ 62\.2 min/.test(src) &&
    src.indexOf('the day reaches 60 minutes at ' + d8.soft + ' and the evening runs every 3 minutes: ' + d8.min.toFixed(1)) > -1 && src.indexOf('at 12 s, ' + d12.min.toFixed(1) + ' (the light refresh stops at 75') > -1 && d5.min.toFixed(1) === '62.2' && d5.n.slow === 37 && d5.n.idle === 153);
}

T.done();
