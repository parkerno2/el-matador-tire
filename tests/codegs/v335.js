// v3.35 tests. (A) The live refresh plans its day: the in-play cadence (1, 2, 3 or 5 minutes) from the trigger minutes
// left under 80 estimated minutes and the in-play minutes left today, aiTick waiting while a match is in play, liveTick
// reading nothing while the light refresh works, the light refresh writing only what changed and reading its three feeds
// at once, ?health=1 data.fast.plan, EMT_FAST_OFF; GW14's Saturday (5 Dec 2026) simulated through the real triggers with
// light runs of 5 s, 11 s and the day's own. (B) The Gameweek Show's claims: the cause of "meeting for the first time"
// at GW14 (the Facts bot's series computed before the app had built it), the series checked when facts come in, and the
// script's claims about the series, the form, the table and the model's favourite checked against FACTS.
//   node tests/codegs/v335.js
const fs = require('fs'), vm = require('vm');
const H = require(__dirname + '/harness.js'), SAT = require(__dirname + '/v335-saturday-harness.js');
const T = H.make();
const { ctx, props, check, src, Sheet } = T;
const MIN = 60e3, HR = 3600e3, D0 = SAT.D0, at = (h, m) => D0 + (h * 60 + (m || 0)) * MIN, iso = ms => new Date(ms).toISOString();
let NOW = at(16, 0);
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
ctx.Date = FD;

console.log('--- V the version');
check('V1 EMT_VERSION is v3.35 or later and the CHANGELOG has the entry', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.35') >= 0 && /\* v3\.35 · 5 Dec 2026\n \*   The live refresh plans its day/.test(src));
check('V2 the header line names v3.35', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.35 \(the live refresh plans its day; the show's claims checked\) · v3\.34/.test(src));
const sect = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
check('V3 no em or en dash in the v3.35 entry or its two sections', !/[–—]/.test(sect(' * v3.35 · 5 Dec 2026', ' * v3.34 · 4 Dec 2026')) && !/[–—]/.test(sect(' * v3.35 · THE LIVE REFRESH PLANS ITS DAY', '/* ---------- GW Log: append-only')) &&
  !/[–—]/.test(sect(' * v3.35 · WHAT THE SHOW CLAIMS, CHECKED', 'function emtOrd(')));
const services = [...new Set(src.match(/\b(?:[A-Z][A-Za-z]*App|[A-Z][A-Za-z]*Service|Utilities|Logger|Session|Browser|MailApp|DriveApp|GmailApp)\b/g))].sort();
check('V4 the same Google services as v3.34 (fetchAll is UrlFetchApp, setProperties PropertiesService): no new scope, no hand step', services.join() === 'CacheService,ContentService,LockService,Logger,PropertiesService,ScriptApp,SpreadsheetApp,UrlFetchApp,Utilities', services.join());

/* ============================== A. the plan ============================== */
console.log('--- P the plan (emtLivePlan, emtPlaySpans)');
const KOS = SAT.KOS, FX = KOS.map(k => [k, 0]), END = D0 + 24 * HR;
const day = o => Object.assign({ d: '2026-12-05', ms: 0, n: 0, by: {}, c: {}, fl: 0, fi: 0, fq: 0 }, o);
/* the morning of the day as measured: 49 aiTicks at 12.45 s, 12 refreshAlls at 23 s, 74 idle liveTicks at 2.2 s */
const MORNING = { ms: (49 * 12.45 + 12 * 23 + 74 * 2.2) * 1e3, n: 135, by: { aiTick: 49 * 12450, refreshAll: 12 * 23000, liveTick: 74 * 2200 }, c: { aiTick: 49, refreshAll: 12, liveTick: 74 }, fi: 300, fq: 300 };
{
  const s1 = ctx.emtPlaySpans(FX, at(12, 0), END);
  check('P1 the in-play minutes from noon: four matches of 117 minutes (2 before kick-off to 115 after), the four 15:00 games counted once; the window (15 minutes before a kick-off to 3 hours after one) is the other 177', Math.round(s1.play) === 468 && Math.round(s1.window) === 177, JSON.stringify(s1));
  const s2 = ctx.emtPlaySpans(KOS.map(k => [k, k === at(12, 30) ? 1 : 0]), at(14, 30), END), s3 = ctx.emtPlaySpans(FX, at(20, 30), END);
  check('P2 a finished match leaves the plan (351 in play from 14:30), and at 20:30 only the last match is left (85 minutes); Sunday\'s games are tomorrow\'s', Math.round(s2.play) === 351 && Math.round(s3.play) === 85, JSON.stringify([s2, s3]));
  const P = (now, o, fx) => ctx.emtLivePlan(now, fx === undefined ? FX : fx, day(Object.assign({}, MORNING, o)));
  const p5 = P(at(12, 20), { fl: 5000 }), p11 = P(at(12, 20), { fl: 11000 }), late = P(at(12, 20), { fl: 11000, ms: 77 * MIN }), net = P(at(12, 20), { ms: 84 * MIN }), none = P(at(12, 20), { fl: 11000 }, null);
  check('P3 light runs of 5 s at 12:20: every minute (the day ends at ' + (p5.est + p5.reserve + p5.cost).toFixed(1) + ' of 80)', p5.cadence === 1 && p5.gap === 55e3 && p5.est + p5.reserve + p5.cost <= 80.1, JSON.stringify(p5));
  check('P4 light runs of 11 s at 12:20: every 3 minutes, the shortest that fits (2 would end the day past 80)', p11.cadence === 3 && p11.gap === 175e3 && p11.room >= -0.1, JSON.stringify(p11));
  check('P5 nothing fits (77 measured minutes at 12:20): stopped (cadence 0, no gap), saying why; past the safety net of 84 estimated minutes: stopped whatever the costs', late.cadence === 0 && late.gap === Infinity && /no cadence fits under 80/.test(late.why) && net.cadence === 0 && /safety net of 84/.test(net.why), JSON.stringify([late.why, net.why]));
  check('P6 no kick-off plan yet: one light refresh to make one (every minute)', none.cadence === 1 && /no kick-off plan/.test(none.why));
  const cads = [3000, 5000, 7000, 9000, 11000, 14000, 20000].map(fl => P(at(12, 20), { fl }).cadence);
  check('P7 a dearer light run never gets a shorter cadence', cads.every((c, i) => !i || c === 0 || cads[i - 1] === 0 || c >= cads[i - 1]) && cads[0] === 1, cads.join());
  const last = P(at(20, 30), { ms: 50 * MIN, n: 600, fl: 11000 });
  check('P8 at 20:30 with 50 measured minutes and 11 s runs, the last match gets every minute and the plan has room for aiTick in play', last.cadence === 1 && last.ai === true && last.inPlay === 85, JSON.stringify(last));
  check('P9 at 12:20 with 5 s runs it fits every minute but has no room for aiTick\'s runs in play (they wait)', p5.ai === false);
  check('P10 the plan\'s numbers for ?health=1: minutes to one decimal, seconds, why', typeof p5.est === 'number' && p5.ceil === 80 && p5.inPlay === 468 && p5.window === 172 && p5.lightS === 5.4 && p5.idleS === 0.7 && typeof p5.reserve === 'number' && typeof p5.why === 'string');
}

console.log('--- R the ledger (emtRunToday, emtRunAdd, emtRunEst)');
{
  NOW = at(16, 0); delete props.EMT_RUN_DAY;
  ctx.emtRunAdd('liveFastTick', 6000, 'light'); ctx.emtRunAdd('liveFastTick', 8000, 'light'); ctx.emtRunAdd('liveFastTick', 300, 'idle'); ctx.emtRunAdd('liveTick', 250, 'quick'); ctx.emtRunAdd('aiWait', 400);
  const t = ctx.emtRunToday();
  check('R1 runs by kind (c) beside their time, and the light, idle and quick runs as moving averages (the newest weighs 0.3)', t.c.liveFastTick === 3 && t.c.liveTick === 1 && t.c.aiWait === 1 && t.fl === 6600 && t.fi === 300 && t.fq === 250 && t.ms === 14950 && t.n === 5, JSON.stringify(t));
  check('R2 the estimate Google counts: the measured time plus 0.4 s a run', ctx.emtRunEst(t) === 14950 + 5 * 400 && ctx.EMT_RUN_OVERHEAD_MS === 400);
  NOW = at(16, 0) + 24 * HR;
  const t2 = ctx.emtRunToday();
  check('R3 a new UTC day starts at zero but keeps the averages', t2.ms === 0 && t2.n === 0 && !Object.keys(t2.c).length && t2.fl === 6600 && t2.fi === 300 && t2.fq === 250);
  NOW = at(16, 0); delete props.EMT_RUN_DAY;
}

console.log('--- T the triggers (liveTick, liveFastTick) and the kill switch');
let TRIG = [], lists = 0, cfReads = 0, full = 0;
const trig = fn => ({ fn, getHandlerFunction() { return fn; } });
ctx.ScriptApp.getProjectTriggers = () => { lists++; return TRIG.slice(); };
ctx.ScriptApp.newTrigger = fn => ({ timeBased: () => ({ everyMinutes: () => ({ create() { TRIG.push(trig(fn)); } }), everyHours: () => ({ create() { } }) }) });
ctx.ScriptApp.deleteTrigger = t => { TRIG = TRIG.filter(x => x !== t); };
const CFH = ['GW', 'Home', 'Away', 'Kickoff (UTC)', 'Finished', 'Home goals', 'Away goals', 'Started', 'Mins'];
function saturday() {
  const sh = new Sheet('Club Fixtures', [CFH].concat(KOS.map((k, i) => [14, 'H' + i, 'A' + i, "'" + iso(k), NOW >= k + 112 * MIN, '', '', NOW >= k, 0])));
  const gdr = sh.getDataRange.bind(sh); sh.getDataRange = () => { cfReads++; return gdr(); };
  T.sheets['Club Fixtures'] = sh;
  T.sheets.Meta = new Sheet('Meta', [['League', 'Test'], ['Updated', "'" + iso(NOW)], ['Pot', ''], ['Current GW', 14]]);
}
const realGuard = ctx.emtGuardedRefresh, realLive = ctx.emtLiveRefresh;
ctx.emtGuardedRefresh = () => { full++; return { ok: true, ran: true, ms: 1 }; };
ctx.emtLiveRefresh = (s, g, p) => ({ ok: true, ran: false, stubbed: true, gap: g, plan: p });
{
  NOW = at(16, 0); saturday();
  TRIG = [trig('liveFastTick')]; props.EMT_FAST_ON = '1'; props.EMT_FAST_OK = String(NOW - 40e3);
  lists = 0; cfReads = 0;
  let r = ctx.liveTick();
  check('T1 in play with the light refresh working: liveTick returns at once, reading neither Club Fixtures nor the trigger list (a quick run, counted)', r.quick === true && r.fast === 'on' && lists === 0 && cfReads === 0 && full === 0 && JSON.parse(props.EMT_RUN_DAY).c.liveTick === 1, JSON.stringify(r));
  props.EMT_FAST_OFF = 'yes';
  r = ctx.liveTick();
  check('T2 EMT_FAST_OFF = yes still works through that: liveTick turns the 1-minute trigger off and refreshes fully, as before', !r.quick && TRIG.length === 0 && !props.EMT_FAST_ON && full === 1, JSON.stringify(r));
  TRIG = [trig('liveFastTick')]; props.EMT_FAST_ON = '1';
  r = ctx.liveFastTick();
  check('T3 ... and liveFastTick turns itself off with it', r.off === true && TRIG.length === 0 && !props.EMT_FAST_ON);
  delete props.EMT_FAST_OFF;
  TRIG = [trig('liveFastTick')]; props.EMT_FAST_ON = '1';
  props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 30e3, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  props.EMT_RUN_DAY = JSON.stringify(day({ d: '2026-12-05', ms: 40 * MIN, n: 400, fl: 5000, fi: 300 }));
  r = ctx.liveFastTick();
  check('T4 liveFastTick in play asks for a light refresh at the plan\'s gap, and hands it the plan', r.stubbed && r.gap === r.plan.gap && r.plan.cadence >= 1 && r.plan.inPlay > 0, JSON.stringify(r.plan));
  NOW = at(17, 0); props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 30e3, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  r = ctx.liveFastTick();
  check('T5 between matches (the window): every 5 minutes', r.stubbed && r.gap === ctx.EMT_FAST_SLOW_MS);
  props.EMT_RUN_DAY = JSON.stringify(day({ d: '2026-12-05', ms: 79 * MIN, n: 500 }));
  r = ctx.liveFastTick();
  check('T6 no cadence fits: the light refresh is paused, in the window too', r.stubbed && r.gap === Infinity && r.plan.cadence === 0);
  /* liveTick's fallback while the plan has stopped the light refresh: every 30 minutes, none past 87 estimated */
  NOW = at(18, 0); saturday(); props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 20 * MIN, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  props.EMT_FAST_OK = String(NOW - 20 * MIN); props.EMT_LAST_REFRESH = String(NOW - 12 * MIN); full = 0;
  r = ctx.liveTick();
  const a1 = r.thrift === true && full === 0;
  props.EMT_LAST_REFRESH = String(NOW - 31 * MIN);
  r = ctx.liveTick();
  check('T7 the light refresh stopped by the plan below the safety net: liveTick\'s full refresh waits 30 minutes, then runs', a1 && r.ran === true && full === 1, JSON.stringify(r));
  props.EMT_RUN_DAY = JSON.stringify(day({ d: '2026-12-05', ms: 86 * MIN, n: 500 })); props.EMT_LAST_REFRESH = String(NOW - 45 * MIN); full = 0;
  r = ctx.liveTick();
  check('T8 past 87 estimated minutes: no fallback at all (only the hourly refresh), so the day never reaches 90', r.thrift === true && r.stop === true && full === 0);
  delete props.EMT_RUN_DAY; delete props.EMT_FAST_PLAN; delete props.EMT_LAST_REFRESH; TRIG = []; delete props.EMT_FAST_ON;
}
ctx.emtGuardedRefresh = realGuard; ctx.emtLiveRefresh = realLive;

console.log('--- I aiTick waits while a match is in play');
{
  const did = [];
  ['showWriterTick', 'showTick', 'articleTick', 'selfUpdateTick'].forEach(n => { ctx[n] = () => { did.push(n); }; });   /* v3.36: the Feed's aiWriterTick is gone */
  const run = () => { did.length = 0; ctx.aiTick(); return did.join(','); };
  NOW = at(15, 30); saturday();
  props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 30e3, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  const BUSY = day({ d: '2026-12-05', ms: 50 * MIN, n: 400, by: MORNING.by, c: MORNING.c, fl: 8000, fi: 300 });   /* 15:30 on a Saturday like GW14's: no room for aiTick at a 1-minute cadence */
  props.EMT_RUN_DAY = JSON.stringify(BUSY);
  check('I1 four games on and no room in the plan: only the self-update runs (a fix still arrives within the hour); counted as aiWait', run() === 'selfUpdateTick' && JSON.parse(props.EMT_RUN_DAY).c.aiWait === 1);
  NOW = at(14, 40); props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 30e3, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  check('I2 the quiet window between 12:30\'s whistle and the 15:00 kick-offs: everything runs', run() === 'showWriterTick,showTick,articleTick,selfUpdateTick');
  NOW = at(15, 47); props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 30e3, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  check('I3 half time is still in play: it waits', run() === 'selfUpdateTick');
  NOW = at(20, 30); props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 30e3, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  props.EMT_RUN_DAY = JSON.stringify(day({ d: '2026-12-05', ms: 40 * MIN, n: 500, fl: 6000, fi: 300 }));
  check('I4 the last match only, with room in the plan for every aiTick left in play: it runs as before', run() === 'showWriterTick,showTick,articleTick,selfUpdateTick');
  delete props.EMT_FAST_PLAN; NOW = at(15, 30); saturday(); props.EMT_RUN_DAY = JSON.stringify(BUSY);
  check('I5 no light refresh plan (EMT_FAST_OFF, or not yet made): the Club Fixtures tab says a match is in play, so it waits', run() === 'selfUpdateTick');
  const realWait = ctx.emtAiWait; ctx.emtAiWait = () => { throw new Error('boom'); };
  check('I6 the check failing never stops the writers', run() === 'showWriterTick,showTick,articleTick,selfUpdateTick');
  ctx.emtAiWait = realWait;
  NOW = at(16, 0); delete props.EMT_RUN_DAY;
}

console.log('--- H ?health=1 data.fast.plan and data.runtime');
{
  NOW = at(15, 30); saturday();
  props.EMT_FAST_ON = '1';
  props.EMT_FAST_PLAN = JSON.stringify({ at: NOW - 30e3, gw: 14, fx: KOS.map(k => [k, NOW >= k + 112 * MIN ? 1 : 0]) });
  props.EMT_FAST_STATE = JSON.stringify({ at: NOW - 30e3, ms: 4200, gw: 14, play: 4, rows: 700, err: '', fetchMs: 1500, sheetMs: 2600, cells: 3325 });
  props.EMT_RUN_DAY = JSON.stringify(day(Object.assign({ d: '2026-12-05' }, MORNING, { fl: 6000 })));
  const h = T.get({ health: '1' }), f = h.data.fast, p = f && f.plan, rt = h.data.runtime;
  check('H1 data.fast.plan: the cadence now (minutes and the gap in seconds), the minutes left under the ceiling, the in-play and window minutes left today, the run times it uses, whether aiTick may run, the state', p && p.cadence >= 1 && p.gapS === p.cadence * 60 - 5 && typeof p.left === 'number' && p.ceil === 80 && p.inPlay === 319 && typeof p.window === 'number' && p.lightS === 6.4 && typeof p.ai === 'boolean' && p.state === 'play' && !('gap' in p), JSON.stringify(p));
  check('H2 data.fast: where the last light run\'s time went (fetchMs, sheetMs, cells written)', f.fetchMs === 1500 && f.sheetMs === 2600 && f.cells === 3325 && f.on === true);
  check('H3 data.runtime: est (with 0.4 s a run), ceil 80, the runs of each kind, the quota of 90 as before', rt.quota === 90 && rt.ceil === 80 && rt.est > rt.min && rt.count.aiTick === 49, JSON.stringify(rt));
  ['EMT_FAST_ON', 'EMT_FAST_PLAN', 'EMT_FAST_STATE', 'EMT_RUN_DAY'].forEach(k => { delete props[k]; });
}

console.log('--- D GW14\'s Saturday through the real triggers (tests/codegs/v335-saturday-harness.js)');
{
  const show = (name, r) => {
    console.log('      ' + name + ': ' + r.end.min + ' measured, ' + r.end.est + ' estimated minutes; by kind ' + JSON.stringify(r.end.by) + '; ' + r.lights + ' light refreshes, ' + r.fallback + ' fallback full refreshes');
    console.log('        cadence in play by hour (UTC): ' + r.hours.filter(x => x.inPlay).map(x => x.h + 'h ' + (x.gap == null ? '-' : x.gap + ' min')).join(', '));
    console.log('        each kick-off: ' + r.matches.map(m => m.ko + ' every ' + m.median + ' min (longest ' + m.longest + ')').join(', '));
  };
  const r5 = SAT.simulate({ light: 5 }), r11 = SAT.simulate({ light: 11 }), rd = SAT.simulate({ light: SAT.TODAY });
  show('5 s a light run', r5); show('11 s a light run', r11); show('the day\'s own (5.2 s at 12:50 to 11.5 s at 19:54)', rd);
  const fine = r => r.end.est <= 80 && r.fallback === 0 && r.matches.length === 4;
  check('D1 5 s: the day ends under 80 estimated minutes and every Saturday match updates every minute, the 20:00 one included', fine(r5) && r5.matches.every(m => m.median === 1 && m.longest <= 1.2), JSON.stringify(r5.matches));
  check('D2 11 s: under 80, no 30-minute fallback, and the last match (20:00) updates every 2 to 3 minutes', fine(r11) && r11.matches[3].median <= 3 && r11.matches[3].longest <= 3.2 && r11.matches.every(m => m.median <= 3), JSON.stringify(r11.matches));
  check('D3 the day\'s own light runs: under 80, every match every 2 to 3 minutes at worst (v3.34 gave the 20:00 match the 30-minute fallback)', fine(rd) && rd.matches.every(m => m.median <= 3 && m.longest <= 3.2), JSON.stringify(rd.matches));
  check('D4 aiTick waited while matches were on and ran in the quiet windows and the evening', [r5, r11, rd].every(r => r.end.by.aiWait > 0 && r.hours.find(x => x.h === 22).aiRan === 4 && r.hours.find(x => x.h === 14).aiRan >= 1));
  check('D5 the measured minutes stay under 75 on all three (v3.34 hit 75.4 by 19:54 on the day)', [r5, r11, rd].every(r => r.end.min < 75), [r5, r11, rd].map(r => r.end.min).join(', '));
}

console.log('--- L the light refresh writes only what changed (emtLiveCore on tabs of the real size)');
{
  const AT = [12 * 60, 12 * 60 + 50, 12 * 60 + 51, 15 * 60 + 30, 15 * 60 + 31, 19 * 60 + 54, 19 * 60 + 55, 20 * 60 + 30, 20 * 60 + 31, 22 * 60 + 30, 22 * 60 + 31];
  const R = SAT.lightDay({ at: AT }), o = m => R.out.find(x => x.m === m);
  R.out.forEach(x => console.log('      ' + x.hhmm + ' (' + x.play + ' in play): read ' + x.reads + ' cells in ' + x.readCalls + ' calls, wrote ' + x.writes + ' in ' + x.writeCalls + ', feeds ' + x.fetches.join(' ')));
  console.log('      v3.34 read 15,681 cells and wrote 21,991 (the whole GW Stats block, 700 x 31) on every run of this day');
  check('L1 the first run (no signatures yet) finds the block and writes it whole, as v3.34 did, and keeps the signatures', o(720).writes >= 21700 && !!T.cache && !!R.T.cache.EMT_LIVE_GWS && JSON.parse(R.T.cache.EMT_LIVE_GWS).n === 700);
  check('L2 a minute of one match: under 1,500 cells written and 4,000 read', o(771).writes < 1500 && o(771).reads < 4000, JSON.stringify(o(771)));
  check('L3 the busiest minute (four matches): under 5,000 cells written', o(931).writes < 5000, JSON.stringify(o(931)));
  check('L4 a quiet minute: only Meta\'s Updated', o(1195).writes === 1 && o(1351).writes === 1);
  check('L5 the three feeds in one parallel read (UrlFetchApp.fetchAll)', R.out.every(x => x.fetches.join() === 'fetchAll:3'));
  const W = SAT.lightDay({ at: AT, noCache: true }), cmp = n => JSON.stringify(R.sheets[n].rows) === JSON.stringify(W.sheets[n].rows);
  const metaless = s => JSON.stringify(s.Meta.rows.filter(r => r[0] !== 'Updated'));
  check('L6 the tabs come out exactly as whole rewrites leave them: GW Stats, Rosters, Club Fixtures', cmp('GW Stats') && cmp('Rosters') && cmp('Club Fixtures') && metaless(R.sheets) === metaless(W.sheets) && W.out.slice(1).every(x => x.writes > 21000));
  /* the hourly full refresh's GW Stats write keeps the signatures, so the next light run writes no GW Stats row */
  const F = SAT.lightDay({ at: [12 * 60, 13 * 60 + 7], full: [13 * 60 + 7] }), f2 = F.out[1];
  check('L7 after the full refresh (writeGwStats) the light run finds every row as written: Rosters, Club Fixtures and Meta only', f2.writes < 300 && JSON.parse(F.T.cache.EMT_LIVE_GWS).at === 9102, JSON.stringify(f2));
  /* the block moved (a row after it): v3.34's check, left to the full refresh, the signatures dropped */
  const logs = []; R.ctx.Logger = { log: m => logs.push(m) };
  R.sheets['GW Stats'].rows.push([13].concat(Array(30).fill(0))); R.setNow(22 * 60 + 40);
  const before = JSON.stringify(R.sheets['GW Stats'].rows.slice(9101, 9110));
  R.ctx.emtLiveCore();
  check('L8 rows after the gameweek\'s block: nothing written to GW Stats, logged, the signatures dropped', JSON.stringify(R.sheets['GW Stats'].rows.slice(9101, 9110)) === before && logs.some(l => /GW Stats has rows after GW14's block; left to the full refresh/.test(l)) && !R.T.cache.EMT_LIVE_GWS);
  R.sheets['GW Stats'].rows.pop();
  /* fetchAll failing: one by one, the same result; the draft feed down: the run fails as in v3.34 */
  const fa = R.ctx.UrlFetchApp.fetchAll, got = [], f1 = R.ctx.UrlFetchApp.fetch;
  R.ctx.UrlFetchApp.fetchAll = () => { throw new Error('Address unavailable'); };
  R.ctx.UrlFetchApp.fetch = (u, x) => { got.push(u); return f1(u, x); };
  R.setNow(22 * 60 + 41); const r1 = R.ctx.emtLiveCore();
  check('L9 the parallel read failing: the three feeds one by one, as v3.34 read them', r1.gw === 14 && r1.rows === 700 && got.length === 3 && logs.some(l => /parallel read failed/.test(l)), got.join(' '));
  R.ctx.UrlFetchApp.fetchAll = reqs => reqs.map(q => ({ getResponseCode: () => (/draft/.test(q.url) ? 503 : 200), getContentText: () => (/draft/.test(q.url) ? 'down' : JSON.stringify(R.feeds[q.url]())) }));
  let err = ''; try { R.ctx.emtLiveCore(); } catch (e) { err = String(e.message); }
  check('L10 the draft feed down: the light run fails with v3.34\'s message (so the 5-minute retry and ?health=1 err work as before)', err === 'event/14/live → HTTP 503', err);
  R.ctx.UrlFetchApp.fetchAll = fa; R.ctx.UrlFetchApp.fetch = f1;
}

/* ============================== B. the first meeting ============================== */
console.log('--- B the GW14 "first meeting": the cause, end to end');
const X = JSON.parse(fs.readFileSync(__dirname + '/fixtures/gw14-h2h.json', 'utf8'));
const H2H = ['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished'];
const pairKey = (a, b) => [a, b].sort().join('|'), first = t => X.teams[t].first, g14 = X.rows.filter(r => r[0] === 14);
const fin13 = X.rows.filter(r => r[5] === true && r[0] <= 13);
const results = t => fin13.filter(z => z[1] === t || z[3] === t).sort((p, q) => p[0] - q[0]).map(z => { const me = z[1] === t ? z[2] : z[4], op = z[1] === t ? z[4] : z[2]; return (me > op ? 'W' : me < op ? 'L' : 'D') + me + '-' + op + ' v ' + first(z[1] === t ? z[3] : z[1]) + ' GW' + z[0]; });
const table = X.standings.slice().sort((p, q) => q[7] - p[7] || q[5] - p[5]).map((r, i) => ({ pos: i + 1, team: r[0], mgr: first(r[0]), w: r[2], d: r[3], l: r[4], pts: r[7], pf: r[5], pa: r[6] }));
/* the engine's own series code from the app: seriesThrough (src/feed/showfacts.js) over the H2H tab as the app reads it */
const SF = fs.readFileSync(__dirname + '/../../fplgg/tools/matchweek/src/feed/showfacts.js', 'utf8'), CORE = fs.readFileSync(__dirname + '/../../fplgg/tools/matchweek/core.gen.js', 'utf8');
const engine = (teams, aliases, rows) => {
  const E = { TEAMS: {}, SEED: X.seeded, D: {}, Number, String, Object, parseFloat, isNaN };
  Object.keys(teams).forEach(t => { E.TEAMS[t] = { ini: teams[t].ini }; });
  vm.createContext(E);
  vm.runInContext(/const fin=v=>[^;]*;/.exec(CORE)[0] + '\n' + /const num=v=>\{[^\n]*\};/.exec(CORE)[0] + '\n' + /function pairKey\(a,b\)\{[^\n]*\}/.exec(CORE)[0] + '\n' + /export function seriesThrough\(home, away, g\) \{[\s\S]*?\n\}/.exec(SF)[0].replace(/^export /, '') +
    '\nfunction buildH2H(){LIVEH2H={};' + /function buildH2H\(\)\{LIVEH2H=\{\};([\s\S]*?\}\);)\}/.exec(CORE)[1] + '}\nvar LIVEH2H={};', E);
  const canon = v => (typeof v === 'string' && aliases[v]) ? aliases[v] : v;   /* the app's readTab: canonTeam on every value */
  E.D.fx = rows.map(r => ({ GW: String(r[0]), Home: canon(r[1]), 'Home pts': String(r[2]), Away: canon(r[3]), 'Away pts': String(r[4]), Finished: r[5] ? 'TRUE' : 'FALSE' }));
  return E;
};
/* v3.34's preview rec: SEED plus LIVEH2H, which only buildH2H fills, at the end of loadData */
const oldRec = (E, h, a) => { const x = E.TEAMS[h].ini, y = E.TEAMS[a].ini, k = pairKey(x, y), f = k.split('|')[0], sd = E.SEED[k] || [0, 0, 0], lv = E.LIVEH2H[k] || [0, 0, 0];
  const w1 = sd[0] + lv[0], w2 = sd[1] + lv[1], dr = sd[2] + lv[2]; return x === f ? { home: w1, away: w2, d: dr } : { home: w2, away: w1, d: dr }; };
const hand = (h, a) => { const k = pairKey(X.teams[h].ini, X.teams[a].ini), f = k.split('|')[0], sd = X.seeded[k] || [0, 0, 0], r = X.teams[h].ini === f ? { home: sd[0], away: sd[1], d: sd[2] } : { home: sd[1], away: sd[0], d: sd[2] };
  fin13.forEach(z => { if ((z[1] === h && z[3] === a) || (z[1] === a && z[3] === h)) { const w = z[2] > z[4] ? z[1] : z[4] > z[2] ? z[3] : null; if (!w) r.d++; else if (w === h) r.home++; else r.away++; } }); return r; };
const facts = rec => ({ kind: 'preview', gw: 14, table, fixtures: g14.map(r => ({ home: r[1], away: r[3], derby: null, win: { h: 58, d: 2, a: 40 }, rec: rec(r[1], r[3]),
  H: { team: r[1], mgr: first(r[1]), results: results(r[1]), xi: [] }, A: { team: r[3], mgr: first(r[3]), results: results(r[3]), xi: [] } })) });
let E0 = engine(X.teams, {}, X.rows), OLD = null, NEW = null;
{
  OLD = facts((h, a) => oldRec(E0, h, a));
  const zero = OLD.fixtures.filter(f => f.rec.home + f.rec.away + f.rec.d === 0).map(f => f.home + ' v ' + f.away);
  const met7 = zero.every(n => fin13.some(z => z[0] === 7 && n === z[1] + ' v ' + z[3]));
  check('B1 the cause: the Facts bot computed rec before loadData had run buildH2H, so rec was the seeded seasons alone; GW14\'s two pairs with no seeded history (the two newest managers) read 0, 0 and 0, "the first ever meeting", though both met in GW7', zero.length === 2 && met7, zero.join(', '));
  const lv = OLD.fixtures.find(f => f.rec.home === f.rec.away && f.rec.home > 0);
  check('B2 ... and the other two pairs lost this season too: one read level at ' + (lv ? lv.rec.home + '-' + lv.rec.away : '?') + ' though it is ' + (lv ? hand(lv.home, lv.away).home + '-' + hand(lv.home, lv.away).away : '?') + ' ("and other things like that")', !!lv && hand(lv.home, lv.away).home !== hand(lv.home, lv.away).away);
  NEW = facts((h, a) => E0.seriesThrough(h, a, 13));
  check('B3 the fix in the app: rec from seriesThrough over the H2H tab through GW13 (never LIVEH2H): every pair as counted by hand, none 0, 0 and 0', NEW.fixtures.every(f => JSON.stringify(f.rec) === JSON.stringify(hand(f.home, f.away)) && f.rec.home + f.rec.away + f.rec.d > 0), JSON.stringify(NEW.fixtures.map(f => f.rec)));
  E0.buildH2H();
  check('B4 ... the same numbers the app shows once loaded (buildH2H, then the series the Matchup and Derbies pages read)', NEW.fixtures.every(f => JSON.stringify(f.rec) === JSON.stringify(oldRec(E0, f.home, f.away))));
  /* a renamed team: its old name in a tab and league.json's alias (canonTeam at read) counts the same; a name the league
     does not know gives no series at all (null), never a false 0, 0 and 0 */
  const old = 'Gakpo Old Name', renamed = X.rows.map(r => r[0] <= 7 ? r.map(v => (v === 'The Gakpo Gang' ? old : v)) : r);
  const E1 = engine(X.teams, { [old]: 'The Gakpo Gang' }, renamed), E2 = engine(Object.assign({}, X.teams, { 'Gakpo Renamed': X.teams['The Gakpo Gang'] }), {}, X.rows.map(r => r.map(v => (v === 'The Gakpo Gang' ? 'Gakpo Renamed' : v))));
  delete E2.TEAMS['The Gakpo Gang']; const E3 = engine(X.teams, {}, X.rows.map(r => r.map(v => (v === 'The Gakpo Gang' ? 'Gakpo Renamed' : v))));
  check('B5 a renamed team: the old name in GW1 to GW7 with league.json\'s alias counts the same; a new name league.json does not know gives rec null, not a first meeting', JSON.stringify(E1.seriesThrough('The Gakpo Gang', 'Isak Newton', 13)) === JSON.stringify(hand('The Gakpo Gang', 'Isak Newton')) && E3.seriesThrough('Gakpo Renamed', 'Isak Newton', 13) === null);
  check('B6 the source: computeFacts takes rec from seriesThrough(f.Home, f.Away, D.gw - 1) and no longer reads LIVEH2H; the Facts bot waits for LOADED_AT (the end of loadData), not only the Rosters', /rec = seriesThrough\(f\.Home, f\.Away, D\.gw - 1\)/.test(SF) && !/LIVEH2H\[/.test(SF.slice(SF.indexOf('export function computeFacts'), SF.indexOf('export function maybeSendFacts'))) &&
    /typeof LOADED_AT !== 'undefined' && LOADED_AT > 0/.test(fs.readFileSync(__dirname + '/../../fplgg/tools/factsbot/factsbot.js', 'utf8')) && /buildH2H\(\);LOADED_AT=Date\.now\(\)/.test(CORE));
}

console.log('--- K Code.gs checks the series when facts come in');
T.sheets['H2H Fixtures'] = new Sheet('H2H Fixtures', [H2H].concat(X.rows.map(r => r.slice())));
{
  T.reset();
  const okOld = ctx.emtShowFactsOk(OLD, 14), okNew = ctx.emtShowFactsOk(NEW, 14);
  check('K1 GW14\'s old facts are refused ("rec says 0-0 (0 drawn), this season alone is 1-0 (0 drawn) in 1 meeting", logged); the new ones pass', okOld === false && okNew === true && T.logs.some(l => /Show facts for GW14 refused: .* rec says 0-0 \(0 drawn\), this season alone is 1-0 \(0 drawn\) in 1 meeting/.test(l)), T.logs.join(' | '));
  const nul = JSON.parse(JSON.stringify(NEW)); nul.fixtures[0].rec = null;
  const odd = JSON.parse(JSON.stringify(NEW)); odd.fixtures[0].rec = { home: 'x' };
  check('K2 rec null (a team the engine does not know) claims nothing and passes; rec that is not three counts is refused', ctx.emtShowFactsOk(nul, 14) === true && ctx.emtShowFactsOk(odd, 14) === false);
  check('K3 the rule itself: a rec below this season\'s own meetings, side by side', /Rice Rice Baby v Bruno Mars FC: rec says 0-0/.test(ctx.emtRecProblem(OLD.fixtures, ctx.emtRows('H2H Fixtures'), 13)) && ctx.emtRecProblem(NEW.fixtures, ctx.emtRows('H2H Fixtures'), 13) === '');
  /* facts kept before v3.35 (a phone's, in ShowFacts) are checked when read: emtFactsBest passes over them */
  T.sheets.ShowFacts = new Sheet('ShowFacts', [ctx.EMT_FACTS_HEAD.slice(), [14, "'" + iso(NOW - HR), 'Cold Palmers', 1, 1, 'j:' + JSON.stringify(OLD)]]);
  T.reset();
  const best = ctx.emtFactsBest('ShowFacts', 14, true);
  check('K4 stored facts whose rec misses the season are passed over when the writer reads them (logged)', best === null && T.logs.some(l => /Facts for GW14 from Cold Palmers passed over: .*rec says 0-0/.test(l)), T.logs.join(' | '));
  T.sheets.ShowFacts.rows[1][5] = 'j:' + JSON.stringify(NEW);
  check('K5 ... and good ones are used', (ctx.emtFactsBest('ShowFacts', 14, true) || {}).data.fixtures.length === 4);
  /* the recap's facts: rec through the gameweek itself */
  const g13 = X.rows.filter(r => r[0] === 13), rf = { kind: 'recap', gw: 13, fixtures: g13.map(r => ({ home: r[1], away: r[3], hs: r[2], as: r[4], rec: E0.seriesThrough(r[1], r[3], 13) })) };
  const h2h13 = ctx.emtRows('H2H Fixtures').filter(r => Number(r.GW) <= 13);
  const rb = JSON.parse(JSON.stringify(rf)); rb.fixtures[0].rec = { home: 0, away: 0, d: 0 };
  check('K6 a recap\'s rec is checked through its own gameweek too (\'series\')', ctx.emtArtFactsCheck(rf, 13, h2h13) === '' && ctx.emtArtFactsCheck(rb, 13, h2h13) === 'series', ctx.emtArtFactsCheck(rf, 13, h2h13));
  const SYS = ctx.EMT_SHOW_SYSTEM;
  check('K7 the prompt: the faceoff names a first meeting only when rec is 0, 0 and 0; rec is the series before this gameweek, and null means say nothing about it', SYS.includes('[4] the faceoff: the derby, the series (rec) said plainly (a first meeting only when rec is 0, 0 and 0)') &&
    SYS.includes('rec (the all-time series before this gameweek: home wins, away wins, d draws; only all three 0 means the first ever meeting; rec null means it is not known, so say nothing about the series)') && !/the derby or the first meeting/.test(SYS));
}

console.log('--- C what the script claims, against FACTS (emtShowClaimProblems, inside emtShowCheck)');
{
  const ch = (k, line, i) => g14.map((r, j) => ({ home: r[1], away: r[3], beats: [0, 1, 2, 3, 4].map(b => (j === (i || 0) && b === k ? line : 'A quiet line here for the test.')) }));
  const probs = (k, line, i, f) => ctx.emtShowClaimProblems(ch(k, line, i), 'Gameweek 14.', 'That is your lot.', f || NEW);
  const bad = (k, line, i, re, f) => probs(k, line, i, f).some(p => re.test(p));
  const good = (k, line, i, f) => probs(k, line, i, f).length === 0;
  const RB = 2, PV = 0;   /* GW14's chapters: 0 Palmer Violets v Wirtz Case Scenario, 2 Rice Rice Baby v Bruno Mars FC */
  check('C1 GW14\'s line: "First ever meeting." for a pair that met in GW7 is refused, with the series', bad(4, 'First ever meeting. Bold.', RB, /calls it a first meeting; they have met before \(the series: Rice Rice Baby 1, Bruno Mars FC 0\)/), probs(4, 'First ever meeting. Bold.', RB).join(' | '));
  check('C2 ... and refused even with the old facts (rec 0, 0 and 0): the H2H Fixtures tab shows the GW7 meeting', bad(4, 'They meet for the first time.', RB, /1 meeting this season in the H2H Fixtures tab/, OLD));
  const f6 = JSON.parse(fs.readFileSync(__dirname + '/fixtures/facts.json', 'utf8')), gw6 = JSON.parse(fs.readFileSync(__dirname + '/../../show/gw6.json', 'utf8'));
  T.sheets['H2H Fixtures'] = H.standardSheets()['H2H Fixtures'];
  check('C3 a real first meeting passes (GW6: In It to McGinn It v Team Jacob), and the approved GW6 show passes every claim rule ("Top of the league", "hasn\'t won all season, and leads the Nolan derby", "sits second", "Jacob\'s the favourite")', ctx.emtShowClaimProblems(gw6.chapters, gw6.open, gw6.close, f6).length === 0, ctx.emtShowClaimProblems(gw6.chapters, gw6.open, gw6.close, f6).join(' | '));
  T.sheets['H2H Fixtures'] = new Sheet('H2H Fixtures', [H2H].concat(X.rows.map(r => r.slice())));
  const pv = hand('Palmer Violets', 'Wirtz Case Scenario');   /* Ravi leads Dec */
  check('C4 the series: "level" when it is not, the side behind "in front", "never won" for a side that has, a wrong series score: each refused; the true line passes',
    bad(4, 'The series is level, honours even.', PV, /calls the series level/) && bad(4, 'Dec leads the series these days.', PV, /puts Dec in front/) && bad(4, 'Ravi has never won this derby, oddly.', PV, /says Ravi has never won the series/) &&
    bad(4, 'The series stands at ' + pv.home + ' to ' + (pv.away - 1) + ' all time.', PV, /gives the series as/) && good(4, 'Ravi leads the series ' + pv.home + ' to ' + pv.away + '. Dec has heard.', PV), JSON.stringify(pv));
  const s = t => results(t).map(r => r[0]).join(''), tail = (q, c) => { let n = 0; for (let i = q.length - 1; i >= 0 && q[i] === c; i--) n++; return n; };
  const hv = 'Rice Rice Baby', bm = 'Bruno Mars FC', qh = s(hv), qa = s(bm);   /* Jonah (home) and Owen (away) */
  check('C5 the form against results: a run that is not there, "unbeaten in", "N of the last M", "still unbeaten", "yet to win", "first win": refused; the true ones pass (' + qh + ', ' + qa + ')',
    bad(0, 'Rice Rice Baby. Jonah has won ' + (tail(qh, 'W') + 2) + ' straight, apparently.', RB, /says Jonah has \d+ wins in a row; the results are/) &&
    bad(2, 'Bruno Mars FC. Owen is unbeaten in 5, he says.', RB, /says Owen is unbeaten in 5/) &&
    bad(0, 'Rice Rice Baby. Jonah has won 3 of the last 3, he says.', RB, /says Jonah has 3 wins in the last 3/) &&
    bad(2, 'Bruno Mars FC. Still unbeaten, somehow.', RB, /says Owen has not lost/) && bad(0, 'Rice Rice Baby. Jonah is yet to win, and it shows.', RB, /says Jonah has not won/) &&
    bad(2, 'Bruno Mars FC. Owen chases a first win.', RB, /calls it Owen's first win/) &&
    good(0, 'Rice Rice Baby. Jonah has won ' + qh.slice(-3).split('').filter(c => c === 'W').length + ' of the last 3. Fine.', RB) && good(2, 'Bruno Mars FC. Owen has lost ' + Math.max(1, tail(qa, 'L')) + ' in a row. Grim.', RB), qh + ' ' + qa);
  const top = table[0], bot = table[table.length - 1], third = table[2];
  check('C6 the table: top, bottom and a place, for the side said to hold it; "the leaders" and "the bottom side" need one of the chapter\'s two to hold it; "joint" is not checked',
    good(0, 'Palmer Violets. Top of the league, pending an inquiry.', PV) && bad(2, 'Bruno Mars FC. Top of the league, allegedly.', RB, /puts Owen top; the table has Owen 2nd/) &&
    good(2, 'Wirtz Case Scenario. Rock bottom, and comfortable.', PV) && bad(0, 'Palmer Violets. Rock bottom, and comfortable.', PV, /puts Ravi bottom/) &&
    good(0, 'Haaland Oates. Callum sits 3rd and says nothing.', 1) && bad(0, 'Haaland Oates. Callum sits 5th and says nothing.', 1, /puts Callum 5th; the table has Callum 3rd/) &&
    good(4, 'Dec hosts the leaders, which is brave.', PV) && bad(4, 'Jonah hosts the leaders, which is brave.', RB, /puts Jonah or Owen top/) && good(0, 'Rice Rice Baby. Joint top of nothing.', RB),
    [top.team, bot.team, third.team].join(', '));
  check('C7 the model\'s favourite (win h 58, a 40): the away side as favourite or the home side as underdog is refused; a negation is left alone', bad(4, 'Owen is the favourite here, says the model.', RB, /makes Owen the favourite; the model has Owen at 40 and the other side at 58/) &&
    bad(4, 'Jonah, the underdog, as ever.', RB, /makes Jonah the underdog/) && good(4, 'The model fancies Jonah. Brave model.', RB) && good(4, 'Nobody fancies Owen. Not even Owen.', RB));
  check('C8 a claim is about the side named nearest before it ("Owen beat Jonah, who has won 9 straight" is about Jonah); a line naming nobody is about its beat\'s side; the elevens\' beats are not read for form', bad(4, 'Owen beat Jonah, who has won 9 straight.', RB, /says Jonah has 9 wins/) &&
    bad(2, 'Won 9 straight, they say.', RB, /says Owen has 9 wins/) && good(1, 'Won 9 straight, the striker says.', RB) && good(3, 'Won 9 straight, the keeper says.', RB));
  /* through emtShowCheck: the problem reaches the writer's retry like any other */
  const reply = JSON.stringify({ open: 'Gameweek 14. Four fixtures and a lot of noise.', chapters: ch(4, 'First ever meeting. Bold.', RB).map(c => Object.assign({ star: { h: '', a: '' } }, c)), close: 'That is your lot. Lineups by Saturday.' });
  const cs = ctx.emtShowCheck(reply, NEW, JSON.stringify(NEW) + ' 14', 'end_turn');
  check('C9 emtShowCheck refuses the GW14 script and lists the claim for the retry', cs.script === null && cs.problems.some(p => /Rice Rice Baby v Bruno Mars FC, beat 4: "First ever meeting\." calls it a first meeting/.test(p)), cs.problems.join(' | '));
}

T.done();
