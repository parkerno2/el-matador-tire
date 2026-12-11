// v3.40 tests: FPL's automatic substitutions in the GW Log (Parker, 10 Dec 2026: a finished matchup should show them).
// The log stores each lineup after FPL's subs and nothing paired them. GW Log gains a twelfth column on the end, Sub:
// on a lineup row (Started XI or BEN) the Code of the other man of FPL's substitution, a hyphen when FPL's list was
// read and he is in none, blank when nothing is known. New gameweeks get it with the append; gameweeks already logged
// are filled in place, two a run, the Sub column only. This suite is the safety net for a live league's log:
//   V  the release (the version, the header line, the CHANGELOG, the self-update's own check)
//   P  FPL's subs list read defensively (emtSubsOf) and paired into cells (emtSubCells): never a guess
//   H  an older tab gains the twelfth header cell, its rows untouched; a new tab gets the twelve names
//   G  the backfill's guards: never while a match is in play or inside the live window, never without room in the
//      day's trigger time
//   B  the backfill: two gameweeks a run, newest first, one lineup read a team; only the Sub cells of those gameweeks'
//      rows are written, as text; a week with no subs; a renamed team found by Code; a hand-filled cell kept
//   F  a team whose lineup read fails: no cell written for it, asked again alone on the next run; a body without the
//      list is treated the same; three runs a gameweek, then left
//   S  it stops for good: nothing asked, nothing written, the log not read for it; idempotent from scratch
//   A  the append: the twelve cells, the first eleven as v3.39 wrote them, no extra request, a team whose read fails
//      logged as before with a blank Sub, a team whose list is missing filled by the next run
//   node tests/codegs/v340.js
const vm = require('vm');
const H = require('./harness.js');
const { Sheet } = H;
const DAY = 864e5, MIN = 60e3, iso = ms => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

/* every read and write of the GW Log, by range (the mock's getRange, wrapped) */
const READS = [], WRITES = [], FORMATS = [];
const baseRange = Sheet.prototype.getRange;
Sheet.prototype.getRange = function (r, c, nr, nc) {
  nr = nr || 1; nc = nc || 1;
  const sh = this, R = baseRange.call(sh, r, c, nr, nc), get = R.getValues, set = R.setValues, fmt = R.setNumberFormat;
  R.getValues = function () { READS.push({ sheet: sh.name, r, c, nr, nc }); return get.call(R); };
  R.setValues = function (v) { WRITES.push({ sheet: sh.name, r, c, nr, nc }); return set.call(R, v); };
  R.setNumberFormat = function (f) { FORMATS.push({ sheet: sh.name, r, c, nr, nc, f }); return fmt.call(R, f); };
  return R;
};

/* ---------- a league of three: entries 101, 102, 103, fifteen men each ----------
   element ids 1 to 15, 21 to 35, 41 to 55; codes 9000 + id; slot j of a squad is its j-th man until FPL subs him */
const ENTRIES = [101, 102, 103], NAMES = { 101: 'Harbour Lights', 102: 'Quarry Lane', 103: 'Old Mill United' };
const squadOf = e => Array.from({ length: 15 }, (_, j) => (ENTRIES.indexOf(e)) * 20 + j + 1);
const POSN = j => (j === 0 || j === 11 ? 1 : j < 5 || j === 12 ? 2 : j < 9 || j === 13 ? 3 : 4);
const elements = [];
ENTRIES.forEach(e => squadOf(e).forEach((id, j) => elements.push({ id, code: 9000 + id, web_name: 'P' + id, element_type: POSN(j), team: 1 + (id % 2) })));
const mkBoot = done => ({ events: [1, 2, 3, 4, 5, 6, 7].map(id => ({ id, finished: id <= done })), teams: [{ id: 1, short_name: 'ARS' }, { id: 2, short_name: 'AVL' }], elements });
const teams = {}; ENTRIES.forEach(e => { teams[e] = { entry: e, name: NAMES[e], manager: 'M ' + e }; });
const perEntry = {};
ENTRIES.forEach(e => { perEntry[e] = squadOf(e).map(id => { const p = elements.find(x => x.id === id); return { el: id, player: p.web_name, code: p.code, pos: ['', 'GKP', 'DEF', 'MID', 'FWD'][p.element_type], club: p.team === 1 ? 'ARS' : 'AVL' }; }); });
/* FPL's subs, per gameweek and entry: [in, out] in element ids (the man coming on is on the bench, slots 12 to 15) */
const SUBS = {
  1: { 101: [[13, 4]] },
  2: { 102: [[34, 27]] },
  3: { 101: [[12, 1]], 103: [[53, 46], [55, 50]] },
  4: {},
  5: { 101: [[14, 7]], 103: [[52, 41]] },
  6: { 101: [[15, 10]] },
};
/* the lineup after FPL's subs: each sub swaps the two men's slots */
function slotsOf(e, gw) {
  const m = {}; squadOf(e).forEach((id, j) => { m[id] = j + 1; });
  ((SUBS[gw] || {})[e] || []).forEach(([a, b]) => { const x = m[a]; m[a] = m[b]; m[b] = x; });
  return m;
}
const pts = (id, gw) => (id + gw) % 5 === 0 ? 12 : (id * 3 + gw) % 9, mins = (id, gw) => ((id + gw) % 7 ? 90 : 0);
const liveOf = gw => { const el = {}; elements.forEach(p => { el[p.id] = { stats: { total_points: pts(p.id, gw), minutes: mins(p.id, gw) } }; }); return { elements: el }; };
/* the body of entry/<entry>/event/<gw> as FPL Draft sends it (shape verified against the live API on 10 Dec 2026: the keys picks,
   entry_history and subs; picks with element and position; subs with numeric element_in, element_out and event, the man
   in at position 11 or lower and the man out at 12 or higher) */
const bodyOf = (e, gw) => ({ picks: Object.entries(slotsOf(e, gw)).map(([el, position]) => ({ element: Number(el), position })).sort((a, b) => a.position - b.position), entry_history: {},
  subs: ((SUBS[gw] || {})[e] || []).map(([a, b]) => ({ element_in: a, element_out: b, event: gw })) });
/* the row v3.39 wrote, eleven cells (the Logged cell an apostrophe and an ISO time) */
const row39 = (e, id, gw, when) => { const p = perEntry[e].find(x => x.el === id), s = slotsOf(e, gw)[id];
  return [gw, NAMES[e], p.player, p.code, p.pos, p.club, pts(id, gw), mins(id, gw), s <= 11 ? 'XI' : 'BEN', pts(id, gw) >= 10 ? 'TOTW' : '', "'" + when]; };
const HEAD11 = ['GW', 'Team', 'Player', 'Code', 'Pos', 'Club', 'GW pts', 'GW mins', 'Started', 'TOTW', 'Logged (UTC)'];

/* the Sheet: a GW Log as v3.39 left it (GW1 to GW5, 45 rows each), Club Fixtures and Meta for the live window */
const log = new Sheet('GW Log', [HEAD11.slice()]);
/* GW1 and GW2 were logged while entry 102 went by another name (FPL allows a rename mid-season) */
[1, 2, 3, 4, 5].forEach(gw => ENTRIES.forEach(e => squadOf(e).forEach(id => { const r = row39(e, id, gw, iso(Date.now() - (8 - gw) * 7 * DAY)); if (e === 102 && gw <= 2) r[1] = 'Quarry Lane Rovers'; log.rows.push(r); })));
const CFH = ['GW', 'Home', 'Away', 'Kickoff (UTC)', 'Finished', 'Home goals', 'Away goals', 'Started', 'Mins'];
const fixtures = kind => new Sheet('Club Fixtures', [CFH,
  [5, 'ARS', 'AVL', "'" + iso(Date.now() - 2 * DAY), true, 1, 0, true, 90],
  kind === 'play' ? [6, 'AVL', 'ARS', "'" + iso(Date.now() - 30 * MIN), false, 0, 0, true, 30]
    : kind === 'window' ? [6, 'AVL', 'ARS', "'" + iso(Date.now() - 150 * MIN), true, 2, 2, true, 90]
      : [6, 'AVL', 'ARS', "'" + iso(Date.now() + 3 * DAY), false, '', '', false, 0]]);
const sheets = { 'GW Log': log, 'Club Fixtures': fixtures('quiet'), Meta: new Sheet('Meta', [['League', 'Test'], ['Current GW', 6]]) };
const T = H.make({ sheets });
const { ctx, props, check, src } = T;
const ss = ctx.SpreadsheetApp.getActive();

/* FPL, stubbed: the event live feed and each entry's gameweek; FAIL names the reads that answer 500, NOLIST the bodies
   sent without a subs list */
const calls = [], FAIL = new Set(), NOLIST = new Set();
const base = ctx.UrlFetchApp.fetch;
ctx.UrlFetchApp.fetch = (url, o) => {
  let m;
  if (/^https:\/\/draft\.premierleague\.com\//.test(url)) calls.push(url.replace('https://draft.premierleague.com/api/', ''));
  if ((m = /\/api\/event\/(\d+)\/live$/.exec(url))) return T.resp(200, liveOf(Number(m[1])));
  if ((m = /\/api\/entry\/(\d+)\/event\/(\d+)$/.exec(url))) {
    const k = m[1] + '|' + m[2];
    if (FAIL.has(k)) return T.resp(500, 'down');
    const b = bodyOf(Number(m[1]), Number(m[2]));
    if (NOLIST.has(k)) delete b.subs;
    return T.resp(200, b);
  }
  return base(url, o);
};
const asked = () => calls.filter(u => /^entry\//.test(u));
const run = done => { calls.length = 0; READS.length = 0; WRITES.length = 0; FORMATS.length = 0; T.reset(); ctx.logGwHistory(ss, mkBoot(done), teams, perEntry); };
const state = () => JSON.parse(props.EMT_GWLOG_SUBS || '{}');
const rowsOf = gw => log.rows.slice(1).filter(r => Number(r[0]) === gw);
const subOf = (gw, id) => { const r = rowsOf(gw).find(x => x[3] === 9000 + id); return r ? (r[11] === undefined ? '' : r[11]) : null; };
const first11 = () => JSON.stringify(log.rows.slice(1).map(r => r.slice(0, 11)));
const blank = v => v === '' || v === undefined || v === null;
/* what the Sub cells of a gameweek's rows must be, from SUBS: the pair's codes, a hyphen for every other man */
const want = (gw, e, id) => { const pair = ((SUBS[gw] || {})[e] || []).find(p => p.includes(id)); return pair ? String(9000 + (pair[0] === id ? pair[1] : pair[0])) : '-'; };
const filled = (gw, es) => (es || ENTRIES).every(e => squadOf(e).every(id => subOf(gw, id) === want(gw, e, id)));
const empty = (gw, es) => (es || ENTRIES).every(e => squadOf(e).every(id => blank(subOf(gw, id))));
const logWrites = () => WRITES.filter(w => w.sheet === 'GW Log');

console.log('--- V the release');
check('V1 EMT_VERSION is v3.40 or later and the CHANGELOG opens with it', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.40') >= 0 && /\* v3\.40 · 10 Dec 2026\n \*   FPL's automatic substitutions in the GW Log/.test(src));
check('V2 the header line names v3.40 before v3.39', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.40 \(FPL's automatic substitutions in the GW Log\) · v3\.39 \(an odd league's average team\)/.test(src));
check('V3 the self-update still accepts this file, and it parses', ctx.emtSelfSane(src) === '' && (() => { try { new vm.Script(src, { filename: 'Code.gs' }); return true; } catch (e) { return false; } })(), ctx.emtSelfSane(src));
const entry = src.slice(src.indexOf(' * v3.40 ·'), src.indexOf(' * v3.39 ·'));
const mine = src.slice(src.indexOf('   v3.40: + Sub on the end'), src.indexOf('/* One-time repair for #19')) + src.slice(src.indexOf('/* v3.40 · FPL\'s automatic substitutions of one entry'), src.indexOf('function logGwHistory(')) + src.slice(src.indexOf('/* v3.40 · the Sub column of gameweeks already logged'), src.indexOf('/* ===== v3.3 · manager logins + profiles ====='));
check('V4 no em or en dash and no emoji in what this version wrote (its CHANGELOG entry, the Sub column\'s notes and code)', entry.length > 800 && mine.length > 4000 && !/[\u2013\u2014]/.test(entry + mine) && !/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(entry + mine));
check('V5 the header is one list, the eleven names of v3.39 in their order and Sub on the end, found by name', ctx.GWLOG_HEAD.slice(0, 11).join('|') === HEAD11.join('|') && ctx.GWLOG_HEAD.length === 12 && ctx.GWLOG_HEAD[11] === 'Sub' && ctx.GWLOG_SUB === 11 && ctx.GWLOG_SUB_NONE === '-');
check('V6 writeSheets still logs the gameweek inside its own try (a failure in the log never stops the refresh)', /try \{ logGwHistory\(ss, boot, teams, perEntry\); \} catch \(e\) \{ Logger\.log\('GW Log failed: ' \+ e\); \}/.test(src));

console.log('--- P FPL\'s list, read defensively');
const so = ctx.emtSubsOf, sc = ctx.emtSubCells;
check('P1 the list as FPL Draft sends it: each item element_in and element_out, [] when FPL made none', JSON.stringify(so({ picks: [], subs: [{ element_in: 13, element_out: 4, event: 3 }, { element_in: 15, element_out: 9, event: 3 }] }, 3)) === '[[13,4],[15,9]]' && JSON.stringify(so({ subs: [] }, 3)) === '[]');
check('P2 an item that names another gameweek is left out; ids sent as strings are read', JSON.stringify(so({ subs: [{ element_in: '13', element_out: '4', event: 2 }, { element_in: '15', element_out: '9' }] }, 3)) === '[[15,9]]');
check('P3 no list, or a list in another shape: null, never a guess', so(null, 3) === null && so({}, 3) === null && so({ subs: 'x' }, 3) === null && so({ subs: null }, 3) === null && so({ automatic_subs: [] }, 3) === null && so({ subs: [{ in: 13, out: 4 }] }, 3) === null && so({ subs: [null] }, 3) === null && so({ subs: [{ element_in: 13, element_out: 13 }] }, 3) === null && so({ subs: [{ element_in: 13 }] }, 3) === null);
const codeOf = {}; elements.forEach(e => { codeOf[e.id] = e.code; });
let cells = sc(slotsOf(101, 3), [[12, 1]], codeOf);
check('P4 the cells of a lineup: each man of the substitution holds the other\'s Code as text, every other man a hyphen', Object.keys(cells).length === 15 && cells['9012'] === '9001' && cells['9001'] === '9012' && Object.keys(cells).filter(c => cells[c] === '-').length === 13 && Object.values(cells).every(v => typeof v === 'string'));
check('P5 no lineup or no list: null', sc(null, [], codeOf) === null && sc(slotsOf(101, 3), null, codeOf) === null && Object.values(sc(slotsOf(102, 3), [], codeOf)).every(v => v === '-'));
check('P6 a substitution it cannot stand behind: null for the whole team (a man outside the picks, two men on the same side of the line, a man in two substitutions, a man with no Code)',
  sc(slotsOf(101, 3), [[99, 1]], codeOf) === null && sc(slotsOf(101, 4), [[2, 3]], codeOf) === null && sc(slotsOf(101, 4), [[12, 13]], codeOf) === null && sc(slotsOf(103, 3), [[53, 46], [53, 50]], codeOf) === null && sc(slotsOf(101, 3), [[12, 1]], {}) === null);

console.log('--- G the guards (GW5 the last finished, all five gameweeks to fill)');
const before = first11(), rowCount = log.rows.length;
sheets['Club Fixtures'] = fixtures('play');
run(5);
check('G1 a match in play: nothing asked of FPL, no Sub cell written', asked().length === 0 && logWrites().every(w => w.r === 1) && [1, 2, 3, 4, 5].every(gw => empty(gw)), calls.join(' '));
check('H1 the older tab gained Sub in its twelfth header cell on that run, one cell written, and the log says the rows are unchanged', log.rows[0].join('|') === ctx.GWLOG_HEAD.join('|') && logWrites().length === 1 && logWrites()[0].r === 1 && logWrites()[0].c === 12 && logWrites()[0].nr === 1 && logWrites()[0].nc === 1 && T.logs.some(l => /^GW Log: the header gained Sub; the rows are unchanged$/.test(l)), JSON.stringify(logWrites()));
check('H2 every row keeps its eleven values and the tab its ' + rowCount + ' rows', first11() === before && log.rows.length === rowCount && log.rows.slice(1).every(r => r.length === 11));
sheets['Club Fixtures'] = fixtures('window');
run(5);
check('G2 inside the live window (a match that kicked off 150 minutes ago): nothing asked, nothing written', asked().length === 0 && logWrites().length === 0, calls.join(' '));
check('H3 the header is checked once: this run did not read or write it again', !READS.some(r => r.sheet === 'GW Log' && r.r === 1) && state().h === 1);
sheets['Club Fixtures'] = fixtures('quiet');
props.EMT_RUN_DAY = JSON.stringify({ d: new Date().toISOString().slice(0, 10), ms: 79 * MIN, n: 100, by: {}, c: {} });
run(5);
check('G3 no room in the day\'s trigger time (79 measured minutes of the 80 the plan allows): nothing asked, nothing written', asked().length === 0 && logWrites().length === 0 && first11() === before);
check('G4 a guarded run uses none of a gameweek\'s tries', !state().t || Object.keys(state().t).length === 0, props.EMT_GWLOG_SUBS);
delete props.EMT_RUN_DAY;

console.log('--- B the backfill');
/* a cell somebody filled by hand is never changed */
log.rows[1 + 4 * 45 + 2][11] = 'hand';
FAIL.add('103|3'); NOLIST.add('101|1');
run(5);
check('B1 the first clear run takes the two newest gameweeks (GW5, GW4), one lineup read a team: six requests, no other', asked().join() === 'entry/101/event/5,entry/102/event/5,entry/103/event/5,entry/101/event/4,entry/102/event/4,entry/103/event/4' && calls.length === 6, calls.join(' '));
check('B2 GW5: the two substitutions paired (the sub\'s row holds the man he replaced, that man\'s row the sub), every other lineup row a hyphen', subOf(5, 14) === '9007' && subOf(5, 7) === '9014' && subOf(5, 52) === '9041' && subOf(5, 41) === '9052' && rowsOf(5).filter(r => r[11] === '-').length === 40 && squadOf(102).every(id => subOf(5, id) === '-'));
check('B3 the sub reads XI and the man he replaced BEN, as the log has always had them', rowsOf(5).find(r => r[3] === 9014)[8] === 'XI' && rowsOf(5).find(r => r[3] === 9007)[8] === 'BEN');
check('B4 the cell filled by hand is kept', subOf(5, 3) === 'hand');
check('B5 a week with no substitution (GW4): every lineup row a hyphen, so "none" and "not checked" differ', filled(4) && rowsOf(4).every(r => r[11] === '-') && empty(3) && empty(2) && empty(1));
const w1 = logWrites();
check('B6 it wrote the Sub column of those two gameweeks\' rows and nothing else: two ranges, one column wide, column 12, rows 182 to 226 and 137 to 181', w1.length === 2 && w1.every(w => w.c === 12 && w.nc === 1 && w.nr === 45) && w1.map(w => w.r).join() === '182,137', JSON.stringify(w1));
check('B7 the first eleven cells of every row are what they were, and no row was added', first11() === before && log.rows.length === rowCount);
check('B8 the cells are text: every one a string, the plain-text format set on each range before its write', rowsOf(5).concat(rowsOf(4)).every(r => typeof r[11] === 'string') && FORMATS.length === 2 && FORMATS.every(f => f.sheet === 'GW Log' && f.c === 12 && f.nc === 1 && f.f === '@') && FORMATS.map(f => f.r).join() === '182,137');
check('B9 the state: GW5 and GW4 done, no try left counted for them', JSON.stringify(state().d) === '[4,5]' && Object.keys(state().t).length === 0, props.EMT_GWLOG_SUBS);
check('B10 the log says what was filled', T.logs.some(l => /^GW Log GW5: Sub filled on 44 rows$/.test(l)) && T.logs.some(l => /^GW Log GW4: Sub filled on 45 rows$/.test(l)), T.logs.join(' | '));

console.log('--- F a team whose lineup read fails');
run(5);
check('F1 the next run: GW3 and GW2, six requests; entry 103\'s GW3 read fails', asked().join() === 'entry/101/event/3,entry/102/event/3,entry/103/event/3,entry/101/event/2,entry/102/event/2,entry/103/event/2', calls.join(' '));
check('F2 no cell is written for the team that could not be read (no hyphen, no guess); the other two teams are filled', empty(3, [103]) && filled(3, [101, 102]) && subOf(3, 12) === '9001');
check('F3 GW3 is not done and has used one try; the log says how many rows are still blank', !state().d.includes(3) && state().t['3'] === 1 && T.logs.some(l => /^GW Log GW3: Sub filled on 30 rows, 15 still blank \(1 of the teams asked gave no list; try 1 of 3\)$/.test(l)), props.EMT_GWLOG_SUBS + ' ' + T.logs.join(' | '));
check('F4 a team renamed since (GW2 logged under its old name) is still found, by the Codes of its picks', filled(2) && subOf(2, 34) === '9027' && rowsOf(2).filter(r => r[1] === 'Quarry Lane Rovers').length === 15 && state().d.includes(2));
check('F5 still only column 12 of those gameweeks\' rows, the rest of the log untouched', logWrites().every(w => w.c === 12 && w.nc === 1 && w.nr === 45) && logWrites().map(w => w.r).join() === '92,47' && first11() === before);
FAIL.delete('103|3');
run(5);
check('F6 the run after: the team that failed is asked again, alone (its rows are told by name), then GW1 for every team: four requests', asked().join() === 'entry/103/event/3,entry/101/event/1,entry/102/event/1,entry/103/event/1', calls.join(' '));
check('F7 GW3 is whole now: both of entry 103\'s substitutions paired, the gameweek done', filled(3) && subOf(3, 53) === '9046' && subOf(3, 50) === '9055' && state().d.includes(3) && !('3' in state().t));
check('F8 a body with no subs list (entry 101, GW1) is treated as a failed read: its rows stay blank, the others are filled', empty(1, [101]) && filled(1, [102, 103]) && state().t['1'] === 1);
run(5);
const a4 = asked().join();
run(5);
const a5 = asked().join();
/* GW1 was logged under entry 102's old name, so its rows cannot be told by name: it is asked with the blank team (its
   cells are already filled and none is rewritten); entry 103, whose rows are filled under its own name, is not */
check('F9 that gameweek gets three runs, each asking the team still blank and never a team whose rows are filled under its name', a4 === 'entry/101/event/1,entry/102/event/1' && a5 === a4 && state().t['1'] === 3 && empty(1, [101]) && filled(1, [102, 103]), a4 + ' | ' + a5 + ' ' + props.EMT_GWLOG_SUBS);

console.log('--- S it stops for good');
run(5);
check('S1 every logged gameweek checked or out of tries: nothing asked of FPL, nothing written', calls.length === 0 && logWrites().length === 0);
check('S2 and the log is not read for it: only column A, as before v3.40', READS.filter(r => r.sheet === 'GW Log').every(r => r.c === 1 && r.nc === 1) && !READS.some(r => r.sheet === 'Club Fixtures'), JSON.stringify(READS));
check('S3 the rows it could not check stay blank and claim nothing', empty(1, [101]) && first11() === before);
const snap = JSON.stringify(log.rows);
delete props.EMT_GWLOG_SUBS; NOLIST.delete('101|1'); FAIL.add('101|1');
run(5);
check('S4 idempotent from scratch (the property deleted): the filled gameweeks are found done from the cells, with no request and no write; only GW1, the one with blank rows, is asked about, and no cell changes', asked().join() === 'entry/101/event/1,entry/102/event/1' && logWrites().every(w => w.r === 1) && JSON.stringify(log.rows) === snap && JSON.stringify(state().d) === '[2,3,4,5]', calls.join(' ') + ' ' + props.EMT_GWLOG_SUBS);
FAIL.delete('101|1');
run(5);
check('S5 once FPL answers, the last team is filled and the backfill is over: all five gameweeks done', filled(1) && subOf(1, 13) === '9004' && JSON.stringify(state().d) === '[1,2,3,4,5]' && Object.keys(state().t).length === 0 && logWrites().length === 1 && logWrites()[0].r === 2 && logWrites()[0].nr === 45);
run(5);
check('S6 then nothing, run after run', calls.length === 0 && logWrites().length === 0 && first11() === before);

console.log('--- A the append (GW6 finishes)');
FAIL.add('102|6'); NOLIST.add('103|6');
const size = log.rows.length;
run(6);
const g6 = rowsOf(6);
check('A1 the gameweek is appended once, 45 rows after the old ones, each twelve cells', g6.length === 45 && log.rows.length === size + 45 && g6.every(r => r.length === 12) && logWrites().length === 1 && logWrites()[0].r === size + 1 && logWrites()[0].nc === 12);
check('A2 no extra request: the live feed and one lineup read a team, as v3.39 made', calls.join() === 'event/6/live,entry/101/event/6,entry/102/event/6,entry/103/event/6', calls.join(' '));
const exp101 = squadOf(101).map(id => row39(101, id, 6, ''));
check('A3 the first eleven cells are v3.39\'s, cell for cell (the Logged cell an apostrophe and the time)', squadOf(101).every((id, i) => { const r = g6.find(x => x[3] === 9000 + id); return JSON.stringify(r.slice(0, 10)) === JSON.stringify(exp101[i].slice(0, 10)) && /^'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(r[10]); }));
check('A4 the substitution is written with the append: the sub (XI) holds the man he replaced, that man (BEN) the sub, the other thirteen a hyphen', subOf(6, 15) === '9010' && subOf(6, 10) === '9015' && g6.find(r => r[3] === 9015)[8] === 'XI' && g6.find(r => r[3] === 9010)[8] === 'BEN' && filled(6, [101]));
check('A5 a team whose lineup read fails is logged as before (Started blank) with a blank Sub: no marker', squadOf(102).every(id => { const r = g6.find(x => x[3] === 9000 + id); return r[8] === '' && r[11] === ''; }));
check('A6 a team whose list could not be read keeps its lineup (XI and BEN) and a blank Sub', squadOf(103).every(id => { const r = g6.find(x => x[3] === 9000 + id); return (r[8] === 'XI' || r[8] === 'BEN') && r[11] === ''; }));
check('A7 the Sub cells are text: the plain-text format on the new rows\' twelfth column before the write', FORMATS.length === 1 && FORMATS[0].r === size + 1 && FORMATS[0].c === 12 && FORMATS[0].nr === 45 && FORMATS[0].f === '@' && g6.every(r => typeof r[11] === 'string'));
check('A8 the rows above are untouched, and the run that appended filled nothing else', first11().startsWith(before.slice(0, -1)) && !state().d.includes(6));
NOLIST.delete('103|6');
run(6);
check('A9 the next run asks only the team whose list was missing and fills its rows; GW6 is done', asked().join() === 'entry/103/event/6' && filled(6, [103]) && state().d.includes(6) && logWrites().length === 1 && logWrites()[0].c === 12 && logWrites()[0].r === size + 1);
check('A10 the team whose read failed at the append has no place in that week\'s lineup, so nothing is claimed for it', squadOf(102).every(id => blank(subOf(6, id))));
run(6);
check('A11 a gameweek already logged is never appended twice, and the backfill has stopped again', rowsOf(6).length === 45 && calls.length === 0 && logWrites().length === 0);
/* an append with every list read needs no backfill at all */
const log2 = new Sheet('GW Log', []);
sheets['GW Log'] = log2; delete props.EMT_GWLOG_SUBS; FAIL.clear(); NOLIST.clear();
run(6);
check('A12 a new tab: the twelve names, the gameweek appended with every lineup row\'s Sub, done at once', log2.rows[0].join('|') === ctx.GWLOG_HEAD.join('|') && log2.rows.length === 46 && log2.rows.slice(1).every(r => r[11] === '-' || /^\d+$/.test(r[11])) && log2.rows.slice(1).filter(r => r[11] !== '-').length === 2 && JSON.stringify(state().d) === '[6]');
run(6);
check('A13 and the next run asks FPL nothing', calls.length === 0 && WRITES.filter(w => w.sheet === 'GW Log').length === 0);

T.done();
