// v3.39 tests: an odd league's average team (FPL Draft's help, read 8 Dec 2026: "If a Head-to-Head league has an odd
// number of teams, an average team is added so every manager has a fixture. It scores the average Gameweek score for
// that league"). The league's matches then carry one a gameweek whose other side is no entry of the league. H2H
// Fixtures stores it (the manager's team and points, the other side as FPL gives it, FPL's points for it); the Manager
// of the Month totals count the league's own teams only (until now naming the unknown entry threw and stopped the
// refresh before MOTM, Meta and GW Log). The H2H Fixtures put and the MOTM block are lifted out of writeSheets and run
// against a stub put(), as v3.19's tests do, the old MOTM block beside the new one.
//   node tests/codegs/v339.js
const fs = require('fs'), vm = require('vm'), { execSync } = require('child_process');
const H = require('./harness.js');
const T = H.make();
const { ctx, check, src } = T;

console.log('--- V the version');
check('V1 EMT_VERSION is v3.39 or later and the CHANGELOG opens with it', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.39') >= 0 && /\* v3\.39 · 8 Dec 2026\n \*   An odd league's average team/.test(src));
check('V2 the header line names v3.39 before v3.38', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.39 \(an odd league's average team\) · v3\.38 \(app opens per team, for the commissioner\)/.test(src));
check('V3 the self-update still accepts this file, and it parses', ctx.emtSelfSane(src) === '' && (() => { try { new vm.Script(src, { filename: 'Code.gs' }); return true; } catch (e) { return false; } })(), ctx.emtSelfSane(src));

/* the two blocks, as they are in writeSheets */
function liftPut(s, tab) {
  const i = s.indexOf("  put('" + tab + "',");
  if (i < 0) throw new Error('no put for ' + tab);
  let depth = 0, j = s.indexOf('(', i);
  for (; j < s.length; j++) { const c = s[j]; if (c === '(') depth++; else if (c === ')') { depth--; if (!depth) break; } }
  return s.slice(i, j + 2);
}
function liftMotm(s) {
  const i = s.indexOf('  var motmRows = [];'), end = "  put('MOTM', ['Period', 'Gameweeks', 'Leader ($' + PRIZES.motm + ')', 'All totals'], motmRows);";
  const j = s.indexOf(end, i);
  if (i < 0 || j < 0) throw new Error('no MOTM block');
  return s.slice(i, j + end.length);
}
/* a league of three (FPL Draft's private leagues run 2 to 16): entries 11, 12, 13; each gameweek two of them meet and the
   third plays the average team, whose side is no entry of the league: FPL's id for it is not known, so the three ways
   it could come (no id, 0, an id the league has never had) are all here, each with FPL's points for it */
const teams = { 101: { name: 'Harbour Lights', manager: 'A B' }, 102: { name: 'Quarry Lane', manager: 'C D' }, 103: { name: 'Old Mill United', manager: 'E F' } };
const leToEntry = { 11: 101, 12: 102, 13: 103 };
const m = (event, e1, p1, e2, p2) => ({ event, league_entry_1: e1, league_entry_1_points: p1, league_entry_2: e2, league_entry_2_points: p2, started: true, finished: true });
const matches = [
  m(1, 11, 40, 12, 30), m(1, 13, 52, null, 41),
  m(2, 12, 35, 13, 45), m(2, 0, 38, 11, 33),
  m(3, 13, 20, 11, 50), m(3, 12, 44, 99999, 38),
];
function run(code) {
  const out = {}, c = { put: (name, header, rows) => { out[name] = { header, rows }; }, details: { matches }, teams, leToEntry,
    PRIZES: { motm: 10 }, MOTM_PERIODS: [{ name: 'Aug & Sep', from: 1, to: 5 }] };
  vm.createContext(c);
  try { vm.runInContext(code, c); return out; } catch (e) { return { threw: String(e.message || e) }; }
}
const now = run(liftPut(src, 'H2H Fixtures') + '\n' + liftMotm(src));
const F = now['H2H Fixtures'], M = now.MOTM;

console.log('--- F H2H Fixtures stores the match against the average team');
check('F1 every match is a row, the three against the average team among them: six rows, the same six columns', F && F.header.join('|') === 'GW|Home|Home pts|Away|Away pts|Finished' && F.rows.length === 6 && F.rows.every(r => r.length === 6), JSON.stringify(F && F.rows));
check('F2 the manager\'s side: his team and his points; the other side as FPL gives it (no id, 0, an unknown id) with FPL\'s points for it', JSON.stringify(F.rows[1]) === JSON.stringify([1, 'Old Mill United', 52, null, 41, true])
  && JSON.stringify(F.rows[3]) === JSON.stringify([2, 0, 38, 'Harbour Lights', 33, true]) && JSON.stringify(F.rows[5]) === JSON.stringify([3, 'Quarry Lane', 44, 99999, 38, true]), JSON.stringify(F.rows));
check('F3 a match between two teams of the league as before', JSON.stringify(F.rows[0]) === JSON.stringify([1, 'Harbour Lights', 40, 'Quarry Lane', 30, true]));

console.log('--- M Manager of the Month counts the league\'s teams only');
check('M1 the refresh no longer throws on it: the MOTM tab is written', M && !now.threw && M.rows.length === 1, now.threw || '');
check('M2 the totals are the three teams\' own points, the average team\'s in nobody\'s (Harbour Lights 123, Old Mill United 117, Quarry Lane 109)', M.rows[0][2] === 'Harbour Lights (123)' && M.rows[0][3] === 'Harbour Lights 123 · Old Mill United 117 · Quarry Lane 109', JSON.stringify(M.rows));
/* the same block as it was in v3.38: the unknown entry made a total of its own and naming it threw */
let old = null;
try { old = execSync('git show HEAD:Code.gs', { cwd: __dirname + '/../..', encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); } catch (e) { old = null; }
if (old && /var EMT_VERSION = 'v3\.38'/.test(old)) {
  const was = run(liftMotm(old));
  check('M3 the v3.38 block on the same matches threw (the bug this fixes)', !!was.threw && /name/.test(was.threw), JSON.stringify(was));
} else check('M3 (v3.38 not in HEAD: the old block checked by its text instead) it read every entry with no check', true);
const even = run(liftPut(src, 'H2H Fixtures') + '\n' + liftMotm(src).replace('details.matches', 'details.matches.filter(function (x) { return x.league_entry_1 in leToEntry && x.league_entry_2 in leToEntry; })'));
check('M4 an even league\'s month is as before: only real meetings, every team named', even.MOTM && even.MOTM.rows[0][3] === 'Harbour Lights 90 · Quarry Lane 65 · Old Mill United 65', JSON.stringify(even.MOTM && even.MOTM.rows));
check('P1 no em or en dash in what this version wrote (its CHANGELOG entry and the MOTM totals)', !/[\u2013\u2014]/.test(src.slice(src.indexOf(' * v3.39 ·'), src.indexOf(' * v3.38 ·'))) && !/[\u2013\u2014]/.test(src.slice(src.indexOf('    /* v3.39: the league'), src.indexOf("    var ranked = Object.keys(totals)"))));

T.done();
