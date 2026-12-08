// v3.33 tests: the data for the FPL-parity push. GW Stats gains I, C, T, ICT and Explain after Final (the Final
// sentinel found by name, an older tab migrated in place, finished gameweeks filled a few a run), Players gains the
// season's I, C, T, ICT and ICT rank, Transactions carries the league's trades, and three web app actions: past (a
// player's earlier seasons), hit (one anonymous app open) and usage (the commissioner's read of the opens).
//   node tests/codegs/v333.js
const T = require(__dirname + '/harness.js').make();
const { ctx, sheets, props, check, src, Sheet } = T;
const resp = T.resp;
const API = 'https://draft.premierleague.com/api/', CL = 'https://fantasy.premierleague.com/api/';

/* the Sheet mock as Sheets behaves for this file: clearContent, a grid of 26 columns by default that refuses a range
   past its last column (Sheets throws "out of bounds"), insertColumnsAfter to widen it, and a log of every write */
const WRITES = [];
const baseRange = Sheet.prototype.getRange;
Sheet.prototype.getRange = function (r, c, nr, nc) {
  if (typeof r === 'string') { const m = /^([A-Z]+)(\d+)$/.exec(r); c = m[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0); r = Number(m[2]); nr = 1; nc = 1; }   /* A1 notation (computeRatings' H1) */
  nr = nr || 1; nc = nc || 1;
  const sh = this;
  if (sh.maxCols && c + nc - 1 > sh.maxCols) throw new Error('Those columns are out of bounds (' + sh.name + ', column ' + (c + nc - 1) + ' of ' + sh.maxCols + ')');
  const R = baseRange.call(sh, r, c, nr, nc), set = R.setValues;
  R.setValues = function (v) { WRITES.push({ sheet: sh.name, r, c, nr, nc }); return set.call(R, v); };
  R.clearContent = function () {
    for (let i = 0; i < nr; i++) { const row = sh.rows[r - 1 + i]; if (row) for (let j = 0; j < nc; j++) row[c - 1 + j] = ''; }
    while (sh.rows.length && sh.rows[sh.rows.length - 1].every(x => x === '' || x == null)) sh.rows.pop();
    return R;
  };
  return R;
};
Sheet.prototype.getMaxColumns = function () { return this.maxCols || 26; };
Sheet.prototype.insertColumnsAfter = function (after, n) { this.maxCols = (this.maxCols || 26) + n; (this.colInserts = this.colInserts || []).push([after, n]); };

/* ---------- a small league: two clubs, five players; GW1 to GW5 finished, GW6 in play ---------- */
const boot = {
  events: [1, 2, 3, 4, 5, 6, 7].map(id => ({ id, finished: id <= 5, deadline_time: new Date(Date.UTC(2026, 7, 14 + 7 * id, 17, 30)).toISOString().replace('.000Z', 'Z') })),
  teams: [{ id: 1, short_name: 'ARS' }, { id: 2, short_name: 'AVL' }],
  elements: [
    { id: 1, code: 1001, web_name: 'Raya', element_type: 1, team: 1, first_name: 'David', second_name: 'Raya', influence: '210.4', creativity: '10.0', threat: '0.0', ict_index: '22.1', ict_index_rank: 140 },
    { id: 2, code: 1002, web_name: 'Saka', element_type: 3, team: 1, first_name: 'Bukayo', second_name: 'Saka', influence: '301.2', creativity: '402.7', threat: '377.0', ict_index: '108.3', ict_index_rank: 4 },
    { id: 3, code: 1003, web_name: 'Watkins', element_type: 4, team: 2, first_name: 'Ollie', second_name: 'Watkins' },
    { id: 4, code: 1004, web_name: 'Rogers', element_type: 3, team: 2, first_name: 'Morgan', second_name: 'Rogers', influence: '', creativity: null },
    { id: 5, code: 1005, web_name: 'Nobody', element_type: 2, team: 2, first_name: 'No', second_name: 'Body' },
  ],
};
const ids = { 501: 1001, 502: 1002, 503: 1003, 504: 1004, 505: 1005 };   /* the classic feed's ids for the same codes */
const OLD26 = ['GW', 'Code', 'Player', 'Pos', 'Club', 'Owner', 'Mins', 'Pts', 'G', 'A', 'CS', 'GC', 'OG', 'PS', 'PM', 'YC', 'RC', 'Saves', 'Bonus', 'BPS', 'DefCon', 'xG', 'xA', 'xGC', 'Starts', 'Final'];

/* one player's gameweek: Saka scores in a double (fixtures 11 and 12), Raya keeps a clean sheet, Watkins is booked,
   Rogers plays 20 minutes for 1 point, Nobody does not play */
function line(code, gw) {
  const k = { 1001: [90, 6, 3.2, 0, 0, 1.8], 1002: [110, 10 + gw, 40.2, 31.5, 52, 12.4], 1003: [90, 1, 8.4, 2.1, 12, 2.3], 1004: [20, 1, 0.6, 1.2, 0, 0.2], 1005: [0, 0, 0, 0, 0, 0] }[code];
  return { minutes: k[0], total_points: k[1], influence: String(k[2]), creativity: String(k[3]), threat: String(k[4]), ict_index: String(k[5]), bonus: code === 1002 ? 3 : 0, bps: 20, starts: k[0] ? 1 : 0 };
}
const items = (code, gw) => ({
  1001: [[['minutes', 90, 2], ['clean_sheets', 1, 4]]],
  1002: [[['minutes', 90, 2], ['goals_scored', 1, 4], ['bonus', 3, 3]], [['minutes', 20, 1], ['assists', gw, 3 * gw - 1]]],
  1003: [[['minutes', 90, 2], ['yellow_cards', 1, -1]]],
  1004: [[['minutes', 20, 1]]],
  1005: [[['minutes', 0, 0]]],
}[code]);
const draftEx = (code, gw) => items(code, gw).map((f, i) => [f.map(([stat, value, points]) => ({ stat, value, points, name: stat.replace('_', ' ') })), 11 + i]);
const classicEx = (code, gw) => items(code, gw).map((f, i) => ({ fixture: 11 + i, stats: f.map(([identifier, value, points]) => ({ identifier, value, points, points_modification: 0 })) }));
const want = (code, gw) => items(code, gw).map(f => f.map(([id, v, p]) => id + ':' + v + ':' + p).join(',')).join(';');
/* the draft event live; opts.noIct drops the ICT stats, opts.noExplain the explain */
function draftLive(gw, opts) {
  opts = opts || {};
  const elements = {};
  boot.elements.forEach(e => {
    const st = line(e.code, gw);
    if (opts.noIct) ['influence', 'creativity', 'threat', 'ict_index'].forEach(k => delete st[k]);
    elements[e.id] = opts.noExplain ? { stats: st } : { stats: st, explain: draftEx(e.code, gw) };
  });
  return { elements, fixtures: [] };
}
const classicLive = gw => ({ elements: boot.elements.map(e => ({ id: e.id + 500, stats: line(e.code, gw), explain: classicEx(e.code, gw) })) });

/* FPL, stubbed */
const FEED = { draft: {}, classic: {}, classicBoot: null, summary: {}, tx: null, trades: null, tradesFail: false };
const calls = [];
const base = ctx.UrlFetchApp.fetch;
ctx.UrlFetchApp.fetch = (url, o) => {
  let m;
  if (/^https:\/\/(draft|fantasy)\.premierleague\.com\//.test(url) || /pulselive/.test(url)) calls.push(url);
  if ((m = /^https:\/\/draft\.premierleague\.com\/api\/event\/(\d+)\/live$/.exec(url))) return FEED.draft[m[1]] ? resp(200, FEED.draft[m[1]]) : resp(404, '{}');
  if ((m = /^https:\/\/fantasy\.premierleague\.com\/api\/event\/(\d+)\/live\/$/.exec(url))) return FEED.classic[m[1]] ? resp(200, FEED.classic[m[1]]) : resp(404, '{}');
  if (url === CL + 'bootstrap-static/') return FEED.classicBoot ? resp(200, FEED.classicBoot) : resp(503, 'down');
  if ((m = /^https:\/\/fantasy\.premierleague\.com\/api\/element-summary\/(\d+)\/$/.exec(url))) { const s = FEED.summary[m[1]]; return s === undefined ? resp(404, '{}') : typeof s === 'number' ? resp(s, 'err') : resp(200, s); }
  if (url === API + 'draft/league/45380/transactions') return FEED.tx ? resp(200, FEED.tx) : resp(500, 'x');
  if (url === API + 'draft/league/45380/trades') return FEED.tradesFail ? resp(502, 'bad gateway') : resp(200, FEED.trades || { trades: [] });
  if (/pulselive/.test(url)) return resp(200, { pageInfo: { numEntries: 0 }, content: [] });
  return base(url, o);
};
const cnt = re => calls.filter(u => re.test(u)).length;
const ss = ctx.SpreadsheetApp.getActive();
const unq = v => String(v == null ? '' : v).replace(/^'/, '');
const newRun = () => { ctx.EMT_FPL_RUN = { ids: Object.assign({}, ids), live: {} }; calls.length = 0; WRITES.length = 0; T.reset(); };

console.log('--- V the release');
check('V1 EMT_VERSION is v3.33 or later and the CHANGELOG has the entry', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.33') >= 0 && /\* v3\.33 · 4 Dec 2026\n \*   The data for the FPL-parity push/.test(src));
check('V2 the header line names v3.33', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.33 \(/.test(src));
check('V3 the CHANGELOG entry carries no em or en dash', !/[–—]/.test(src.slice(src.indexOf(' * v3.33 · 4 Dec 2026'), src.indexOf(' * v3.32 · 11 Oct 2026'))));

console.log('--- H the GW Stats header and its Final sentinel');
const H = ctx.GWSTATS_HEAD;
check('H1 the 26 columns of v3.32 unchanged and in order, then I, C, T, ICT, Explain', H.slice(0, 26).join('|') === OLD26.join('|') && H.slice(26).join('|') === 'I|C|T|ICT|Explain' && H.length === 31);
check('H2 Final is found by name (GWSTATS_FINAL 25), never as the last column', ctx.GWSTATS_FINAL === 25 && H[ctx.GWSTATS_FINAL] === 'Final' && !/GWSTATS_HEAD\.length - 1/.test(src) && ctx.GWSTATS_X === 26 && ctx.GWSTATS_XN === 5 && ctx.GWSTATS_ICT === 29);
check('H3 refreshCore calls writeGwStats as before (v3.21\'s order kept)', /writeGwStats\(ss, boot, ownerByEl, gwLive, curEv\); \} catch \(e\) \{ Logger\.log\('GW Stats failed: ' \+ e\); \}\n  try \{ writeFixtureBps\(/.test(src));

console.log('--- E the Explain string');
const ex = ctx.emtExplainStr;
check('E1 the contract\'s example from the classic shape, exactly', ex([{ fixture: 11, stats: [{ identifier: 'minutes', points: 2, value: 90 }, { identifier: 'goals_scored', points: 4, value: 1 }, { identifier: 'bonus', points: 3, value: 3 }] }, { fixture: 12, stats: [{ identifier: 'minutes', points: 1, value: 20 }] }]) === 'minutes:90:2,goals_scored:1:4,bonus:3:3;minutes:20:1');
check('E2 the draft shape ([[items], fixture], stat for the identifier) gives the same string', ex(draftEx(1002, 4)) === want(1002, 4) && ex(classicEx(1002, 4)) === want(1002, 4) && want(1002, 4) === 'minutes:90:2,goals_scored:1:4,bonus:3:3;minutes:20:1,assists:4:11', ex(draftEx(1002, 4)));
check('E3 negative points and numbers sent as strings; points_modification ignored', ex([{ stats: [{ identifier: 'yellow_cards', value: '1', points: '-1', points_modification: 5 }, { identifier: 'own_goals', value: 1, points: -2 }] }]) === 'yellow_cards:1:-1,own_goals:1:-2');
check('E4 a 0-minute line FPL lists is kept (minutes:0:0), so a double with one game missed reads as two fixtures', ex([{ stats: [{ identifier: 'minutes', value: 0, points: 0 }] }, { stats: [{ identifier: 'minutes', value: 90, points: 2 }] }]) === 'minutes:0:0;minutes:90:2');
check('E5 junk never throws and never makes a separator of its own', ex(null) === '' && ex('x') === '' && ex([null, 'x', 3, {}, [], [[]]]) === '' && ex([{ stats: [{ identifier: '', value: 1, points: 1 }, { identifier: 'saves', value: 'a', points: null }, null, 'x'] }]) === '' &&
  ex([{ stats: [{ identifier: 'bad:id,x;y', value: 1, points: 1 }] }]) === 'badidxy:1:1' && ex([{ stats: [{ identifier: 'bonus', value: 2 }] }]) === 'bonus:2:0');
let C = ctx.emtGwxCells(line(1002, 3), line(1002, 3), classicEx(1002, 3));
check('E6 the five cells: I, C, T, ICT as numbers, then Explain', C.length === 5 && C[0] === 40.2 && C[1] === 31.5 && C[2] === 52 && C[3] === 12.4 && C[4] === want(1002, 3), JSON.stringify(C));
C = ctx.emtGwxCells(line(1005, 3), line(1005, 3), classicEx(1005, 3));
check('E7 no points and no minutes: Explain blank, the ICT zeros kept as numbers', C[4] === '' && C[0] === 0 && C[3] === 0, JSON.stringify(C));
C = ctx.emtGwxCells({ minutes: 0, total_points: -1 }, null, [{ stats: [{ identifier: 'red_cards', value: 1, points: -3 }] }]);
check('E8 points without minutes (or minutes without points) keep the Explain; no ICT line leaves the four blank', C.join('|') === '||||red_cards:1:-3' && ctx.emtGwxCells({ minutes: 1, total_points: 0 }, null, [{ stats: [{ identifier: 'minutes', value: 1, points: 0 }] }])[4] === 'minutes:1:0');

console.log('--- M an older GW Stats tab: migrated in place, then filled a few gameweeks a run');
/* the v3.32 tab: GW1 to GW5 final (five rows each, 26 columns), the sheet 26 columns wide; GW6 is in play */
const oldRow = (gw, e) => { const st = line(e.code, gw); return [gw, e.code, e.web_name, ['', 'GKP', 'DEF', 'MID', 'FWD'][e.element_type], e.team === 1 ? 'ARS' : 'AVL', e.code === 1002 ? 'Cold Palmers' : '', st.minutes, st.total_points, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, st.bonus, st.bps, 0, 0.1, 0.2, 0.3, st.starts, true]; };
const gws = new Sheet('GW Stats', [OLD26.slice()]);
[1, 2, 3, 4, 5].forEach(gw => boot.elements.forEach(e => gws.rows.push(oldRow(gw, e))));
gws.maxCols = 26; sheets['GW Stats'] = gws;
const before = JSON.stringify(gws.rows.slice(1).map(r => r.slice(0, 26)));
[1, 2, 3, 4, 5].forEach(gw => { FEED.draft[gw] = draftLive(gw); FEED.classic[gw] = classicLive(gw); });
const live6 = draftLive(6);
const ownerByEl = { 2: 'Cold Palmers' };
const rowsOf = gw => gws.rows.slice(1).filter(r => Number(r[0]) === gw);
const xOf = (gw, code) => { const r = rowsOf(gw).find(x => x[1] === code); return r ? r.slice(26, 31) : null; };
const filled = gw => rowsOf(gw).length > 0 && rowsOf(gw).every(r => r[29] !== '' && r[29] != null);
const blank = gw => rowsOf(gw).every(r => r.slice(26, 31).every(x => x === '' || x == null));

newRun();
ctx.writeGwStats(ss, boot, ownerByEl, live6, 6);
check('M1 the sheet was widened to 31 columns before anything past Z was read or written', gws.maxCols >= 31 && gws.colInserts && gws.colInserts[0][0] === 26 && gws.colInserts[0][1] === 5 && !T.logs.some(l => /out of bounds|GW Stats failed/.test(l)), JSON.stringify(gws.colInserts) + ' ' + T.logs.join(' | '));
check('M2 the header row gained I, C, T, ICT, Explain; the logged line says the rows are unchanged', gws.rows[0].join('|') === H.join('|') && T.logs.some(l => /^GW Stats: the header gained I, C, T, ICT, Explain; the rows are unchanged$/.test(l)));
check('M3 every existing row keeps its 26 values (the finished blocks were not rewritten)', JSON.stringify(gws.rows.slice(1, 26).map(r => r.slice(0, 26))) === before && [1, 2, 3, 4, 5].every(gw => rowsOf(gw).length === 5));
check('M4 Final is still read by name: no finished gameweek was refetched to finalise it', cnt(/\/event\/[1-5]\/live$/) === 2 && !T.logs.some(l => /GW Stats backfill GW/.test(l)), calls.join(' '));
check('M5 the backfill took the two newest gameweeks only (GW5, GW4), one draft read each, no classic read (the draft line has it all)', filled(5) && filled(4) && blank(3) && blank(2) && blank(1) && cnt(/draft\.premierleague\.com\/api\/event\/5\/live$/) === 1 && cnt(/draft\.premierleague\.com\/api\/event\/4\/live$/) === 1 && cnt(/fantasy\.premierleague\.com\/api\/event\/\d+\/live\/$/) === 0, calls.join(' '));
check('M6 the filled cells: Saka GW5 12.4 ICT and his double\'s breakdown, Nobody 0s and a blank Explain', JSON.stringify(xOf(5, 1002)) === JSON.stringify([40.2, 31.5, 52, 12.4, want(1002, 5)]) && JSON.stringify(xOf(5, 1005)) === JSON.stringify([0, 0, 0, 0, '']) && xOf(4, 1003)[4] === 'minutes:90:2,yellow_cards:1:-1', JSON.stringify(xOf(5, 1002)));
const fillWrites = WRITES.filter(w => w.sheet === 'GW Stats' && w.r > 1 && w.c !== 1);
check('M7 the backfill wrote only the five new columns (27 to 31) of the two blocks\' rows', fillWrites.length === 2 && fillWrites.every(w => w.c === 27 && w.nc === 5 && w.nr === 5) && fillWrites.map(w => w.r).join() === '22,17', JSON.stringify(fillWrites));
check('M8 GW6 in play is written live with all 31 cells (Final FALSE, then the five)', rowsOf(6).length === 5 && rowsOf(6).every(r => r.length === 31 && r[25] === false) && JSON.stringify(xOf(6, 1002)) === JSON.stringify([40.2, 31.5, 52, 12.4, want(1002, 6)]) && rowsOf(6).find(r => r[1] === 1002)[5] === 'Cold Palmers');
check('M9 the tries are counted per gameweek until filled (EMT_GWSTATS_FILL holds none once both filled)', !('EMT_GWSTATS_FILL' in props), props.EMT_GWSTATS_FILL);
check('M10 the log says what was filled', T.logs.some(l => /^GW Stats GW5: I, C, T, ICT and Explain filled on 5 rows$/.test(l)) && T.logs.some(l => /^GW Stats GW4: I, C, T, ICT and Explain filled on 5 rows$/.test(l)), T.logs.join(' | '));

newRun();
ctx.writeGwStats(ss, boot, ownerByEl, live6, 6);
check('M11 the next run: GW3 and GW2, the 26 old values still untouched, GW6 rewritten in place (no second block)', filled(3) && filled(2) && blank(1) && cnt(/\/event\/[1-5]\/live$/) === 2 && JSON.stringify(gws.rows.slice(1, 26).map(r => r.slice(0, 26))) === before && rowsOf(6).length === 5 && gws.rows.length === 31, calls.join(' '));
newRun();
ctx.writeGwStats(ss, boot, ownerByEl, live6, 6);
check('M12 the third run: GW1, the last one', filled(1) && cnt(/\/event\/[1-5]\/live$/) === 1 && cnt(/\/event\/1\/live$/) === 1, calls.join(' '));
newRun();
ctx.writeGwStats(ss, boot, ownerByEl, live6, 6);
check('M13 then nothing: no finished gameweek is read again, the tab is the same size', cnt(/\/event\/\d+\/live/) === 0 && gws.rows.length === 31 && [1, 2, 3, 4, 5].every(filled), calls.join(' '));
check('M14 a Final block whose last cell (Explain) is blank is still Final: the sentinel never read the last column', rowsOf(5).find(r => r[1] === 1005)[30] === '' && rowsOf(5).find(r => r[1] === 1005)[25] === true && cnt(/\/event\/5\/live/) === 0);
check('M15 emtGwStatsHead on a current header: ok, nothing written', ctx.emtGwStatsHead(gws) === 'ok');

console.log('--- B the bound and the fallbacks');
/* GW1 to GW4 final in an old tab; the draft feed has neither ICT nor explain and there is no classic id map */
const gws2 = new Sheet('GW Stats', [OLD26.slice()]);
[1, 2, 3, 4].forEach(gw => boot.elements.forEach(e => gws2.rows.push(oldRow(gw, e))));
sheets['GW Stats'] = gws2;
const rows2 = gw => gws2.rows.slice(1).filter(r => Number(r[0]) === gw);
[1, 2, 3, 4].forEach(gw => { FEED.draft[gw] = draftLive(gw, { noIct: true, noExplain: true }); });
const b5 = { events: boot.events.map(e => Object.assign({}, e, { finished: e.id <= 4 })), teams: boot.teams, elements: boot.elements };
const runB = () => { newRun(); ctx.EMT_FPL_RUN = { ids: {}, live: {} }; ctx.writeGwStats(ss, b5, {}, null, 5); return cnt(/\/event\/[1-4]\/live$/); };
const reads = [runB(), runB(), runB(), runB(), runB(), runB(), runB()];
check('B1 never more than two gameweeks a run; a feed without the stats is tried 3 times a gameweek, then left', reads.every(n => n <= 2) && reads.join() === '2,2,2,2,2,2,0', reads.join());
check('B2 the tries are kept in EMT_GWSTATS_FILL (3 each) and the cells stay blank (no number made up)', JSON.stringify(JSON.parse(props.EMT_GWSTATS_FILL)) === JSON.stringify({ 1: 3, 2: 3, 3: 3, 4: 3 }) && [1, 2, 3, 4].every(gw => rows2(gw).every(r => r[29] === '' && r[30] === '')) && T.logs.length === 0, props.EMT_GWSTATS_FILL);
/* the same tab with the classic id map: the classic event live fills what the draft line lacks, one classic read a gameweek */
delete props.EMT_GWSTATS_FILL;
[1, 2, 3, 4].forEach(gw => { FEED.classic[gw] = classicLive(gw); });
newRun();
ctx.writeGwStats(ss, b5, {}, null, 5);
check('B3 the classic feed fills a draft line without ICT or explain, mapped by code, one classic read a gameweek', rows2(4).every(r => r[29] !== '') && rows2(3).every(r => r[29] !== '') && JSON.stringify(rows2(4).find(r => r[1] === 1002).slice(26, 31)) === JSON.stringify([40.2, 31.5, 52, 12.4, want(1002, 4)]) && cnt(/fantasy\.premierleague\.com\/api\/event\/4\/live\/$/) === 1 && cnt(/fantasy\.premierleague\.com\/api\/event\/3\/live\/$/) === 1 && rows2(2).every(r => r[29] === ''), calls.join(' '));
/* a feed that fails: counted as a try, logged, nothing written */
FEED.draft[2] = null;
newRun();
ctx.writeGwStats(ss, b5, {}, null, 5);
check('B4 a gameweek whose read fails is logged and counted as a try; the next one is still filled', T.logs.some(l => /^GW Stats GW2: filling I, C, T, ICT and Explain failed \(try 1 of 3\): Error: event\/2\/live → HTTP 404$/.test(l)) && rows2(1).every(r => r[29] !== '') && rows2(2).every(r => r[29] === '') && JSON.parse(props.EMT_GWSTATS_FILL)[2] === 1, T.logs.join(' | '));

console.log('--- L the live gameweek and the classic overlay');
/* the draft live feed froze Saka at 60 minutes and lacks the ICT stats; the classic feed has his full line */
const frozen = draftLive(6, { noIct: true });
frozen.elements[2].stats.minutes = 60; frozen.elements[2].stats.total_points = 5; frozen.elements[2].explain = [[[{ stat: 'minutes', value: 60, points: 2 }], 11]];
FEED.classic[6] = classicLive(6);
newRun();
const merged = ctx.mergeClassicLive(frozen, boot, 6, ids);
check('L1 the overlay takes the classic line and now its explain with it, and keeps the classic feed for this run', merged.elements[2].stats.minutes === 110 && Array.isArray(merged.elements[2].explain) && merged.elements[2].explain[0].fixture === 11 && ctx.EMT_FPL_RUN.live['6'] && ctx.EMT_FPL_RUN.live['6']['1002'] && cnt(/fantasy\.premierleague\.com\/api\/event\/6\/live\/$/) === 1);
check('L2 a line the overlay leaves alone keeps the draft explain', JSON.stringify(merged.elements[1].explain) === JSON.stringify(draftEx(1001, 6)));
const gws3 = new Sheet('GW Stats', []); sheets['GW Stats'] = gws3;
ctx.writeGwStats(ss, b5, ownerByEl, merged, 5);
const r3 = gw => gws3.rows.slice(1).filter(r => Number(r[0]) === gw);
check('L3 a new tab: the 31-name header, finished gameweeks written Final with the five cells', gws3.rows[0].join('|') === H.join('|') && r3(4).length === 5 && r3(4).every(r => r.length === 31 && r[25] === true && r[29] !== ''));
gws3.rows = [H.slice()]; calls.length = 0;
ctx.writeGwStats(ss, boot, ownerByEl, merged, 6);
const sakaLive = r3(6).find(r => r[1] === 1002), rayaLive = r3(6).find(r => r[1] === 1001);
check('L4 the live block: the draft lines lack ICT, so the run\'s classic feed fills it with no second classic read', sakaLive[6] === 110 && JSON.stringify(sakaLive.slice(26)) === JSON.stringify([40.2, 31.5, 52, 12.4, want(1002, 6)]) && rayaLive[29] === 1.8 && rayaLive[30] === want(1001, 6) && cnt(/fantasy\.premierleague\.com\/api\/event\/6\/live\/$/) === 0, JSON.stringify(sakaLive));
check('L5 refreshCore keeps this run\'s classic id map and caches the code to classic id map for past', /EMT_FPL_RUN = \{ ids: classicIdToCode, live: \{\} \};[^\n]*\n  emtClassicIdsPut\(classicIdToCode\);/.test(src) && src.indexOf('EMT_FPL_RUN = { ids: classicIdToCode') < src.indexOf('gwLive = mergeClassicLive(gwLive, boot, curEv, classicIdToCode)'));

console.log('--- P Players');
sheets.Players = undefined; delete sheets.Players;
const classicByCode = { 1003: { ep_next: '4.5', influence: '99.0', creativity: '45.5', threat: '120', ict_index: '26.4', ict_index_rank: '61' }, 1002: { ep_next: '6.1', influence: '1', creativity: '1', threat: '1', ict_index: '1', ict_index_rank: 999 } };
ctx.writePlayers(ss, boot, { 2: 'Cold Palmers' }, classicByCode);
const PL = sheets.Players.rows, ph = PL[0], prow = code => PL.find(r => r[0] === code), pc = (code, col) => prow(code)[ph.indexOf(col)];
check('P1 the 16 columns of v3.32 unchanged, then I, C, T, ICT, ICT rank; every row as wide', ph.slice(0, 16).join('|') === 'Code|Player|Pos|Club|Owner|Status|News|Draft rank|Season pts|Mins|Form|xGI|EP next|Proj|Nation|Full name' && ph.slice(16).join('|') === 'I|C|T|ICT|ICT rank' && PL.every(r => r.length === 21));
check('P2 the draft element wins when it has them (Saka 108.3, rank 4, not the classic 1s)', pc(1002, 'ICT') === 108.3 && pc(1002, 'I') === 301.2 && pc(1002, 'C') === 402.7 && pc(1002, 'T') === 377 && pc(1002, 'ICT rank') === 4 && pc(1002, 'Owner') === 'Cold Palmers' && pc(1002, 'EP next') === 6.1);
check('P3 the classic element fills a draft element without them, by code (Watkins), rank a whole number', pc(1003, 'I') === 99 && pc(1003, 'C') === 45.5 && pc(1003, 'T') === 120 && pc(1003, 'ICT') === 26.4 && pc(1003, 'ICT rank') === 61);
check('P4 neither has them: blank, never 0 (Nobody; Rogers\' blank and null fields)', ['I', 'C', 'T', 'ICT', 'ICT rank'].every(c => pc(1005, c) === '' && pc(1004, c) === ''));
check('P5 refreshCore reads the season\'s ICT from the classic bootstrap into classicByCode', /classicByCode\[e\.code\] = \{ ep_this: e\.ep_this, ep_next: e\.ep_next, influence: e\.influence, creativity: e\.creativity, threat: e\.threat, ict_index: e\.ict_index, ict_index_rank: e\.ict_index_rank \};/.test(src));

console.log('--- X Transactions and trades');
const teams = { 101: { name: 'Cold Palmers', manager: 'P N' }, 102: { name: 'Team Jacob', manager: 'J J' }, 103: { name: 'Devils U21s', manager: 'D D' } };
const leToEntry = { 11: 101, 12: 102, 13: 103 };
const players2 = {}; boot.elements.forEach(e => { players2[e.id] = e; });
FEED.tx = { transactions: [
  { event: 4, entry: 101, element_in: 3, element_out: 5, kind: 'w', result: 'a', added: '2026-09-11T12:01:31.994401Z' },
  { event: 4, entry: 102, element_in: 4, element_out: 5, kind: 'w', result: 'do', added: '2026-09-11T12:01:31.994452Z' },
  { event: 5, entry: 103, element_in: 5, element_out: 4, kind: 'f', result: 'a', added: '2026-09-19T09:00:00Z' },
] };
/* what the v3.32 code wrote for those (newest first) */
const oldTx = FEED.tx.transactions.slice().reverse().map(t => [t.event, teams[t.entry].name, teams[t.entry].manager, players2[t.element_in].web_name, players2[t.element_out].web_name, { w: 'Waiver', f: 'Free agent' }[t.kind], ctx.txResultLabel(t.result), "'" + t.added]);
FEED.trades = { trades: [
  { id: 7, offered_entry: 101, received_entry: 102, state: 'p', event: 5, offer_time: '2026-09-15T08:00:00Z', response_time: '2026-09-15T20:00:00Z', tradeitem_set: [{ element_in: 3, element_out: 1 }, { element_in: 4, element_out: 2 }] },
  { id: 8, offered_entry: 102, received_entry: 103, state: 'r', offer_time: '2026-09-20T08:00:00Z', response_time: null, tradeitem_set: [{ element_in: 5, element_out: 3 }] },
  { id: 9, offered_entry: 103, received_entry: 101, state: 'zz', event: 3, offer_time: '2026-09-01T08:00:00Z', tradeitem_set: [{ element_in: 1, element_out: null }, { element_in: null, element_out: 4 }] },
  { id: 7, offered_entry: 101, received_entry: 102, state: 'p', event: 5, offer_time: '2026-09-15T08:00:00Z', response_time: '2026-09-15T20:00:00Z', tradeitem_set: [{ element_in: 3, element_out: 1 }, { element_in: 4, element_out: 2 }] },
  { id: 10, offered_entry: 11, received_entry: 101, state: 'o', offer_time: '2026-09-21T08:00:00Z', tradeitem_set: [] },
] };
/* writeSheets' put, as it is: clear the tab, write the header and the rows */
const put = (name, header, rows) => { const sh = ss.getSheetByName(name) || ss.insertSheet(name); sh.clearContents(); sh.getRange(1, 1, rows.length + 1, header.length).setValues([header].concat(rows)); };
T.reset(); calls.length = 0;
put('Transactions', ctx.TX_HEAD, ctx.emtTxRows(ss, teams, leToEntry, players2, boot));
const TX = () => sheets.Transactions.rows, trade = () => TX().slice(1).filter(r => r[5] === 'Trade'), moves = () => TX().slice(1).filter(r => r[5] !== 'Trade');
check('X1 the header is v3.32\'s eight columns; the transactions and trades feeds were each read once', TX()[0].join('|') === 'GW|Team|Manager|In|Out|Type|Result|When (UTC)' && cnt(/draft\/league\/45380\/transactions$/) === 1 && cnt(/draft\/league\/45380\/trades$/) === 1);
check('X2 the waiver and free-agent rows are exactly v3.32\'s, in the same order', JSON.stringify(moves()) === JSON.stringify(oldTx), JSON.stringify(moves()));
const t7 = trade().find(r => unq(r[7]) === '2026-09-15T20:00:00Z');
check('X3 a processed 2-for-2: one row, Team the proposer, In and Out joined by a comma and a space, Accepted, the response time, FPL\'s event', t7 && t7[0] === 5 && t7[1] === 'Cold Palmers' && t7[2] === 'P N' && t7[3] === 'Watkins, Rogers' && t7[4] === 'Raya, Saka' && t7[6] === 'Accepted' && t7[7] === "'2026-09-15T20:00:00Z", JSON.stringify(t7));
const t8 = trade().find(r => r[1] === 'Team Jacob'), t9 = trade().find(r => r[1] === 'Devils U21s');
check('X4 a rejection without a response time: the offer time, and the gameweek from the deadlines when FPL gives none', t8 && t8[6] === 'Rejected' && t8[7] === "'2026-09-20T08:00:00Z" && t8[0] === 6 && t8[3] === 'Nobody' && t8[4] === 'Watkins', JSON.stringify(t8));
check('X5 an unknown state reads Unknown (logged), one-sided items keep their side; a trade id twice is one row; no items, no row', t9 && t9[6] === 'Unknown' && t9[3] === 'Raya' && t9[4] === 'Rogers' && trade().length === 3 && T.logs.some(l => /unmapped trade state "zz"/.test(l)), JSON.stringify(trade()));
check('X6 newest first: each trade above the first older move, the moves in their own order', TX().slice(1).map(r => unq(r[7]).slice(0, 16)).join(',') === '2026-09-20T08:00,2026-09-19T09:00,2026-09-15T20:00,2026-09-11T12:01,2026-09-11T12:01,2026-09-01T08:00', TX().slice(1).map(r => unq(r[7])).join(','));
check('X7 FPL\'s trade states in words: Accepted for a and p, Pending for an open offer, the rest as FPL names them', ['a', 'p', 'o', 'r', 'w', 'e', 'v', 'i', ''].map(c => ctx.tradeResultLabel(c)).join('|') === 'Accepted|Accepted|Pending|Rejected|Withdrawn|Expired|Vetoed|Invalid|');
const first = JSON.stringify(TX());
T.reset(); calls.length = 0;
put('Transactions', ctx.TX_HEAD, ctx.emtTxRows(ss, teams, leToEntry, players2, boot));
check('X8 a second run writes the same tab: no trade twice', JSON.stringify(TX()) === first && trade().length === 3);
FEED.tradesFail = true; T.reset();
FEED.tx.transactions.push({ event: 6, entry: 102, element_in: 1, element_out: 5, kind: 'f', result: 'a', added: '2026-09-25T10:00:00Z' });
put('Transactions', ctx.TX_HEAD, ctx.emtTxRows(ss, teams, leToEntry, players2, boot));
check('X9 the trades feed failing: the trade rows in the tab are kept once, as they were; the new move is in; logged', trade().length === 3 && JSON.stringify(trade()) === JSON.stringify(JSON.parse(first).slice(1).filter(r => r[5] === 'Trade')) && moves().length === 4 && unq(TX()[1][7]) === '2026-09-25T10:00:00Z' && T.logs.some(l => /^Trades failed \(Error: draft\/league\/45380\/trades → HTTP 502\); the 3 trade rows in the tab are kept$/.test(l)), T.logs.join(' | '));
put('Transactions', ctx.TX_HEAD, ctx.emtTxRows(ss, teams, leToEntry, players2, boot));
check('X10 and again: still three, never doubled', trade().length === 3 && moves().length === 4);
FEED.tradesFail = false;
check('X11 writeSheets writes the tab through emtTxRows in its old try, so a failed transactions feed leaves the tab alone', /try \{ put\('Transactions', TX_HEAD, emtTxRows\(ss, teams, leToEntry, players2, boot\)\); \}\n  catch \(e\) \{ Logger\.log\('Transactions failed: ' \+ e\); \}/.test(src));
let threw = ''; FEED.tx = null; try { ctx.emtTxRows(ss, teams, leToEntry, players2, boot); } catch (e) { threw = e.message; }
check('X12 the transactions feed failing throws as before (the tab is not rewritten)', /transactions → HTTP 500/.test(threw));
const viaLe = ctx.emtTradeRows([{ id: 20, offered_entry: 13, state: 'a', response_time: '2026-09-22T10:00:00Z', tradeitem_set: [{ element_in: 2, element_out: 1 }] }], teams, leToEntry, players2, boot.events);
check('X13 a proposer given as a league entry id is found through leToEntry, like element-status owners', viaLe.length === 1 && viaLe[0][1] === 'Devils U21s' && viaLe[0][2] === 'D D' && viaLe[0][0] === 6 && viaLe[0][3] === 'Saka' && viaLe[0][4] === 'Raya', JSON.stringify(viaLe));

console.log('--- A the web app: past');
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }).t);
const hist = [
  { season_name: '2023/24', element_code: 1002, total_points: 242, minutes: 3000, starts: 35, goals_scored: 16, assists: 9, clean_sheets: 14, goals_conceded: 30, own_goals: 0, bonus: 25, bps: 700, expected_goals: '14.71', expected_assists: '10.334', ict_index: '310.79', influence: '900.2' },
  { season_name: '2025/26', element_code: 1002, total_points: 180, minutes: 2500, starts: 28, goals_scored: 10, assists: 11, clean_sheets: 10, goals_conceded: 28, bonus: 18, bps: 560, expected_goals: '9.10', expected_assists: '8.00', ict_index: '250.0' },
  { season_name: '2024/25', element_code: 1002, total_points: 119, minutes: 1700, starts: 19, goals_scored: 6, assists: 10, clean_sheets: 8, goals_conceded: 19, bonus: 10, bps: 390, expected_goals: '6.5', expected_assists: '7.25', ict_index: '160.4' },
];
FEED.classicBoot = { elements: boot.elements.map(e => ({ id: e.id + 500, code: e.code })) };
FEED.summary = { 502: { history: [{ round: 1 }], fixtures: [{}], history_past: hist }, 503: { history_past: [] } };
T.cache = {}; ctx.CacheService.getScriptCache = () => ({ get: k => (k in T.cache ? T.cache[k] : null), put: (k, v, s) => { T.cache[k] = String(v); T.cacheTtl = Object.assign(T.cacheTtl || {}, { [k]: s }); }, remove: k => { delete T.cache[k]; } });
calls.length = 0;
let r = post({ action: 'past', code: 1002 });
const S = r.seasons || [];
check('A1 past: ok, the code, the seasons newest first', r.ok === true && r.code === 1002 && S.map(s => s.season).join() === '2025/26,2024/25,2023/24', JSON.stringify(r));
check('A2 each season carries exactly the contract\'s fields, numbers only, xG and xA to 2 places, ICT to 1', S.every(s => Object.keys(s).join() === 'season,pts,mins,starts,g,a,cs,gc,xg,xa,bonus,bps,ict' && Object.keys(s).slice(1).every(k => typeof s[k] === 'number')) &&
  JSON.stringify(S[2]) === JSON.stringify({ season: '2023/24', pts: 242, mins: 3000, starts: 35, g: 16, a: 9, cs: 14, gc: 30, xg: 14.71, xa: 10.33, bonus: 25, bps: 700, ict: 310.8 }), JSON.stringify(S[2]));
check('A3 the code mapped to the classic id through the classic bootstrap (one read), then element-summary/502/', cnt(/fantasy\.premierleague\.com\/api\/bootstrap-static\/$/) === 1 && cnt(/element-summary\/502\/$/) === 1 && calls.length === 2, calls.join(' '));
check('A4 the answer is small (the season lines only, no fixtures or this season\'s history)', JSON.stringify(r).length < 600 && !/round|fixtures|history/.test(JSON.stringify(r)), JSON.stringify(r).length);
check('A5 cached for 6 hours (CacheService\'s ceiling) per player, and the id map with it', T.cacheTtl['EMT_PAST_1002'] === 21600 && T.cacheTtl.EMT_CLASSIC_IDS === 21600 && JSON.parse(T.cache.EMT_CLASSIC_IDS)['1002'] === 502);
calls.length = 0;
const r2 = post({ action: 'past', code: '1002' });
check('A6 asked again (the code as text): the cache answers, no FPL read', JSON.stringify(r2) === JSON.stringify(r) && calls.length === 0);
r = post({ action: 'past', code: 1003 });
check('A7 a player with no earlier seasons: seasons []', r.ok === true && r.code === 1003 && JSON.stringify(r.seasons) === '[]' && cnt(/bootstrap-static/) === 0 && cnt(/element-summary\/503\/$/) === 1);
calls.length = 0;
r = post({ action: 'past', code: 424242 });
check('A8 an unknown player: ok, seasons [], no element-summary read', r.ok === true && r.code === 424242 && JSON.stringify(r.seasons) === '[]' && calls.length === 0, calls.join(' '));
r = post({ action: 'past', code: 1004 });
check('A9 element-summary answering 404: seasons []', r.ok === true && JSON.stringify(r.seasons) === '[]');
FEED.summary[505] = 500; calls.length = 0;
r = post({ action: 'past', code: 1005 });
check('A10 FPL failing: { ok: false, error: fpl }, nothing cached, logged', r.ok === false && r.error === 'fpl' && !('EMT_PAST_1005' in T.cache) && T.logs.some(l => /element-summary 505 answered HTTP 500/.test(l)));
const bad = ['abc', -1, 1.5, '12x', '', null, undefined, {}, [1002], true, '1234567890'].map(c => post({ action: 'past', code: c }));
check('A11 a code that is not a whole number: badcode', bad.every(x => x.ok === false && x.error === 'badcode'), JSON.stringify(bad));
ctx.emtClassicIdsPut({ 777: 4242 }); T.cache.EMT_PAST_N = '120'; calls.length = 0;
r = post({ action: 'past', code: 4242 });
const rc = post({ action: 'past', code: 1002 });
check('A12 the FPL reads are capped (120 every 10 minutes): slow for a miss, a cached player still answers', r.ok === false && r.error === 'slow' && rc.ok === true && rc.seasons.length === 3 && calls.length === 0);
delete T.cache.EMT_PAST_N; delete T.cache.EMT_CLASSIC_IDS; FEED.classicBoot = null;
r = post({ action: 'past', code: 1001 });
check('A13 the classic bootstrap failing: { ok: false, error: fpl }', r.ok === false && r.error === 'fpl');
check('A14 refreshCore\'s id map is what past reads (emtClassicIdsPut: code to classic id)', (ctx.emtClassicIdsPut({ 501: 1001, 502: 1002 }), JSON.parse(T.cache.EMT_CLASSIC_IDS)['1001'] === 501) && (ctx.emtClassicIdsPut({}), JSON.parse(T.cache.EMT_CLASSIC_IDS)['1002'] === 502));

console.log('--- A the web app: hit and usage');
const usage = () => (sheets.Usage ? sheets.Usage.rows : []);
const propsBefore = JSON.stringify(props);
let locks = { doc: 0, tried: 0, released: 0 };
const L0 = ctx.LockService;
ctx.LockService = { getScriptLock: L0.getScriptLock, getDocumentLock: () => { locks.doc++; return { tryLock() { locks.tried++; return true; }, releaseLock() { locks.released++; } }; } };
const sent = { action: 'hit', gw: 6, team: 'Cold Palmers', token: 'tok-secret-123', device: 'iphone-abc-999', ip: '203.0.113.7', ua: 'Mozilla/5.0 Personal' };
const hits = [post(sent), post({ action: 'hit', gw: 6 }), post({ action: 'hit', gw: '6' }), post({ action: 'hit', gw: 7 })];
check('H1 hit: { ok: true } each time; the hidden Usage tab with its header', hits.every(x => JSON.stringify(x) === '{"ok":true}') && sheets.Usage.hidden === true && usage()[0].join('|') === 'GW|Opens|First (UTC)|Last (UTC)');
check('H2 one row a gameweek: GW6 opened 3 times, GW7 once; First and Last are times', usage().length === 3 && usage()[1][0] === 6 && usage()[1][1] === 3 && usage()[2][0] === 7 && usage()[2][1] === 1 && usage().slice(1).every(x => /^'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x[2]) && /^'\d{4}-/.test(x[3]) && x[3] >= x[2]), JSON.stringify(usage()));
const everything = JSON.stringify(sheets) + JSON.stringify(props) + JSON.stringify(T.cache) + T.logs.join('\n');
check('H3 nothing personal is kept anywhere: no token, device, address or browser in the tabs, properties, cache or log, and no team in the Usage tab (v3.38 counts the team in Usage teams: v338.js)', ['Cold Palmers', 'tok-secret-123', 'iphone-abc-999', '203.0.113.7', 'Mozilla'].every(x => !JSON.stringify(usage()).includes(x)) && ['tok-secret-123', 'iphone-abc-999', '203.0.113.7', 'Mozilla'].every(x => !everything.includes(x)) && JSON.stringify(props) === propsBefore && usage().every(x => x.length === 4));
check('H4 the count is taken under the document lock (not the refresh\'s script lock), released every time', locks.doc === 4 && locks.tried === 4 && locks.released === 4);
const badGw = [0, 39, -1, 5.5, '5a', '', null, undefined, true, [6], {}, '100', 'six'].map(g => post({ action: 'hit', gw: g }));
check('H5 a gameweek that is not a whole number from 1 to 38: badgw, nothing counted, no lock taken', badGw.every(x => x.ok === false && x.error === 'badgw') && usage().length === 3 && usage()[1][1] === 3 && locks.tried === 4, JSON.stringify(badGw));
check('H6 38 and 1 are fine', post({ action: 'hit', gw: 38 }).ok && post({ action: 'hit', gw: 1 }).ok && usage().length === 5);
T.cache.EMT_HIT_N = '300';
r = post({ action: 'hit', gw: 6 });
check('H7 past 300 opens in 10 minutes the rest are not counted (ok, dropped), the sheet untouched', r.ok === true && r.dropped === true && usage()[1][1] === 3);
delete T.cache.EMT_HIT_N;
ctx.LockService = { getScriptLock: L0.getScriptLock, getDocumentLock: () => ({ tryLock() { return false; }, releaseLock() { } }) };
r = post({ action: 'hit', gw: 6 });
check('H8 a lock not had in 5 seconds: busy, nothing counted', r.ok === false && r.error === 'busy' && usage()[1][1] === 3);
ctx.LockService = L0;
r = post({ action: 'hit', gw: 6 });
check('H9 without a document lock (not bound to a document) the script lock does it', r.ok === true && usage()[1][1] === 4);

const cp = post({ action: 'claim', team: 'Cold Palmers', pin: '4321' }), tj = post({ action: 'claim', team: 'Team Jacob', pin: '1111' });
r = post({ action: 'usage', team: 'Cold Palmers', token: cp.token });
check('U1 usage: the commissioner signed in gets every gameweek, newest first, { gw, opens } only', cp.ok && r.ok === true && JSON.stringify(r.rows) === JSON.stringify([{ gw: 38, opens: 1 }, { gw: 7, opens: 1 }, { gw: 6, opens: 4 }, { gw: 1, opens: 1 }]), JSON.stringify(r));
const no = [post({ action: 'usage', team: 'Team Jacob', token: tj.token }), post({ action: 'usage', team: 'Cold Palmers', token: 'nope' }), post({ action: 'usage', team: 'Cold Palmers' }), post({ action: 'usage' }), post({ action: 'usage', team: 'Nobody FC', token: cp.token })];
check('U2 anyone else (another manager, a wrong or missing token, no team): commissioner only', no.every(x => JSON.stringify(x) === '{"ok":false,"error":"commissioner only"}'), JSON.stringify(no));
props.EMT_COMMISH = 'Team Jacob';
check('U3 the same check as the articles: EMT_COMMISH moves it', post({ action: 'usage', team: 'Team Jacob', token: tj.token }).ok === true && post({ action: 'usage', team: 'Cold Palmers', token: cp.token }).error === 'commissioner only');
delete props.EMT_COMMISH;
delete sheets.Usage;
r = post({ action: 'usage', team: 'Cold Palmers', token: cp.token });
check('U4 no Usage tab yet: rows [], no tab made by reading', r.ok === true && JSON.stringify(r.rows) === '[]' && !sheets.Usage);
check('U5 the three actions sit in emtHandle beside clienterror', /if \(action === 'past'\) return emtPast\(req\);[^\n]*\n  if \(action === 'hit'\) return emtHit\(req\);[^\n]*\n  if \(action === 'usage'\) return emtUsage\(team, req\);/.test(src));

console.log('--- R the whole refresh, twice (refreshCore against FPL stubbed)');
{
  const T2 = require(__dirname + '/harness.js').make(), c2 = T2.ctx, sh2 = T2.sheets, got = [];
  const E = boot.elements.map(e => Object.assign({ draft_rank: e.id * 10, total_points: 30 + e.id, minutes: 600, status: 'a', news: '', form: '4.0', expected_goal_involvements: '1.5' }, e));
  const dboot = { events: { data: boot.events.map(e => Object.assign({ waivers_time: e.deadline_time }, e)) }, teams: boot.teams.map(t => Object.assign({ name: t.short_name, code: t.id + 2 }, t)), elements: E };
  const cboot = { elements: E.map(e => ({ id: e.id + 500, code: e.code, ep_this: '3.0', ep_next: '4.0', influence: '1.0', creativity: '2.0', threat: '3.0', ict_index: '0.6', ict_index_rank: 300 + e.id })),
    teams: dboot.teams.map(t => ({ short_name: t.short_name, code: t.code, strength_overall_home: 3, strength_overall_away: 4 })), events: boot.events.map(e => ({ id: e.id, finished: e.finished })) };
  const details = { league: { name: 'Test League' }, league_entries: [{ id: 11, entry_id: 101, entry_name: 'Cold Palmers', player_first_name: 'P', player_last_name: 'N', waiver_pick: 2 }, { id: 12, entry_id: 102, entry_name: 'Team Jacob', player_first_name: 'J', player_last_name: 'J', waiver_pick: 1 }],
    matches: [{ event: 6, league_entry_1: 11, league_entry_2: 12, league_entry_1_points: 20, league_entry_2_points: 18, started: true, finished: false }], standings: [{ league_entry: 11, matches_won: 3, matches_drawn: 0, matches_lost: 2, points_for: 250, points_against: 240, total: 9 }, { league_entry: 12, matches_won: 2, matches_drawn: 0, matches_lost: 3, points_for: 240, points_against: 250, total: 6 }] };
  const choices = { choices: [{ index: 1, round: 1, pick: 1, entry: 101, entry_name: 'Cold Palmers', element: 2 }, { index: 2, round: 1, pick: 2, entry: 102, entry_name: 'Team Jacob', element: 3 }, { index: 3, round: 2, pick: 1, entry: 102, entry_name: 'Team Jacob', element: 4 }, { index: 4, round: 2, pick: 2, entry: 101, entry_name: 'Cold Palmers', element: 1 }] };
  const estat = { element_status: [{ element: 1, owner: 101 }, { element: 2, owner: 101 }, { element: 3, owner: 102 }, { element: 4, owner: 102 }, { element: 5, owner: null }] };
  const tx2 = { transactions: [{ event: 5, entry: 101, element_in: 1, element_out: 5, kind: 'w', result: 'a', added: '2026-09-17T12:01:31.994514Z' }] };
  const trades2 = { trades: [{ id: 1, offered_entry: 102, received_entry: 101, state: 'a', event: 6, offer_time: '2026-09-20T08:00:00Z', response_time: '2026-09-20T09:00:00Z', tradeitem_set: [{ element_in: 2, element_out: 3 }, { element_in: 1, element_out: 4 }] }] };
  const fx = [{ id: 61, code: 9061, event: 6, team_h: 1, team_a: 2, kickoff_time: '2026-09-26T14:00:00Z', started: true, finished: false, finished_provisional: false, team_h_score: 1, team_a_score: 0, minutes: 70, stats: [] }];
  const base2 = c2.UrlFetchApp.fetch;
  c2.UrlFetchApp.fetch = (url, o) => {
    let m; got.push(url);
    if (url === API + 'bootstrap-static') return resp(200, dboot);
    if (url === API + 'league/45380/details') return resp(200, details);
    if (url === API + 'draft/45380/choices') return resp(200, choices);
    if (url === API + 'league/45380/element-status') return resp(200, estat);
    if (url === API + 'draft/league/45380/transactions') return resp(200, tx2);
    if (url === API + 'draft/league/45380/trades') return resp(200, trades2);
    if ((m = /^https:\/\/draft\.premierleague\.com\/api\/event\/(\d+)\/live$/.exec(url))) return resp(200, draftLive(Number(m[1])));
    if (/^https:\/\/draft\.premierleague\.com\/api\/entry\//.test(url)) return resp(404, '{}');
    if (url === CL + 'bootstrap-static/') return resp(200, cboot);
    if (/^https:\/\/fantasy\.premierleague\.com\/api\/dream-team\/\d+\/$/.test(url)) return resp(200, { team: [{ element: 502 }] });
    if ((m = /^https:\/\/fantasy\.premierleague\.com\/api\/event\/(\d+)\/live\/$/.exec(url))) return resp(200, classicLive(Number(m[1])));
    if (/^https:\/\/fantasy\.premierleague\.com\/api\/fixtures\//.test(url)) return resp(200, fx);
    if (/pulselive/.test(url)) return resp(200, { pageInfo: { numEntries: 0 }, content: [] });
    return base2(url, o);
  };
  c2.refreshCore();
  const fails = T2.logs.filter(l => /failed|threw/i.test(l) && !/POTM/.test(l));
  const G = sh2['GW Stats'].rows, gh = G[0], Pl = sh2.Players.rows, Tx = sh2.Transactions.rows;
  check('R1 refreshCore runs clean: no tab failed', fails.length === 0, fails.join(' | '));
  check('R2 GW Stats: 31 columns, GW1 to GW5 Final with the five cells, GW6 live with them', gh.join('|') === H.join('|') && [1, 2, 3, 4, 5, 6].every(gw => G.filter(r => r[0] === gw).length === 5) && G.slice(1).every(r => r.length === 31 && r[29] !== '') && G.filter(r => r[0] === 6).every(r => r[25] === false) &&
    G.find(r => r[0] === 6 && r[1] === 1002)[30] === want(1002, 6), JSON.stringify(G.find(r => r[0] === 6 && r[1] === 1002)));
  check('R3 Players: 21 columns, the season ICT from the draft bootstrap, the rank from the classic one where the draft has none', Pl[0].length === 21 && Pl.find(r => r[0] === 1002)[19] === 108.3 && Pl.find(r => r[0] === 1002)[20] === 4 && Pl.find(r => r[0] === 1003)[19] === 0.6 && Pl.find(r => r[0] === 1003)[20] === 303, JSON.stringify(Pl.find(r => r[0] === 1003)));
  check('R4 Transactions: the waiver row and the trade row, newest first', Tx.length === 3 && Tx[1][5] === 'Trade' && Tx[1][1] === 'Team Jacob' && Tx[1][3] === 'Saka, Raya' && Tx[1][4] === 'Watkins, Rogers' && Tx[1][6] === 'Accepted' && Tx[2][5] === 'Waiver', JSON.stringify(Tx));
  check('R5 the run kept its classic id map and cached it for past; the classic live feed read once for GW6', c2.EMT_FPL_RUN.ids[502] === 1002 && JSON.parse(T2.cache.EMT_CLASSIC_IDS)['1002'] === 502 && got.filter(u => /fantasy\.premierleague\.com\/api\/event\/6\/live\/$/.test(u)).length === 1);
  const snap = JSON.stringify([sh2['GW Stats'].rows.filter(r => r[0] !== 6), sh2.Transactions.rows]);
  got.length = 0; T2.logs.length = 0; c2.EMT_FPL_RUN = {};
  c2.refreshCore();
  check('R6 a second refresh: no finished gameweek read again, the finished blocks and Transactions the same (no trade twice), GW6 rewritten in place', got.filter(u => /\/event\/[1-5]\/live/.test(u)).length === 0 && JSON.stringify([sh2['GW Stats'].rows.filter(r => r[0] !== 6), sh2.Transactions.rows]) === snap && sh2['GW Stats'].rows.length === 31 && !T2.logs.some(l => /failed/i.test(l) && !/POTM/.test(l)), got.filter(u => /live/.test(u)).join(' '));
}

T.done();
