// Supabase parity report tests (fplgg/tools/parity/parity.js): the normalisation, the two parsers, the keys, one
// tab's comparison, the Markdown, the freshness line and main() through injected fetches. Plain Node.
//   node tests/parity.js
const fs = require('fs');
const P = require(__dirname + '/../fplgg/tools/parity/parity.js');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const now = Date.parse('2026-10-10T14:30:00Z');

/* ---------- the tab list stays in step with the app's sheet reader and the engine's alias ---------- */
const tabsSrc = fs.readFileSync(__dirname + '/../fplgg/tools/matchweek/src/data/tabs.js', 'utf8');
const tabsMod = new Function(tabsSrc.replace(/^export (function|const|let)/gm, '$1') + '\n;return { TABS, SHEET_ONLY, DEMO_EMPTY };')();
const appTabs = Object.keys(tabsMod.TABS);
const served = appTabs.filter(t => !tabsMod.SHEET_ONLY.includes(t) && !tabsMod.DEMO_EMPTY.includes(t));
check('the tabs compared are exactly the tabs the app reads from Supabase (src/data/tabs.js TABS less SHEET_ONLY and the EA tabs; S1, 11 Oct 2026)', P.TABS.join('|') === served.join('|'), P.TABS.join('|') + ' vs ' + served.join('|'));
check('UNSERVED names exactly the app\'s SHEET_ONLY and EA tabs, the ones the tabs function refuses', [...P.UNSERVED].sort().join('|') === [...tabsMod.SHEET_ONLY, ...tabsMod.DEMO_EMPTY].sort().join('|') && Object.keys(P.KEYS).length === appTabs.length, P.UNSERVED.join('|'));
const league = JSON.parse(fs.readFileSync(__dirname + '/../fplgg/tools/matchweek/league.json', 'utf8'));
check('the alias is the league\'s aliases (league.json, the engine\'s TEAM_ALIAS)', JSON.stringify(league.aliases || {}) === JSON.stringify(P.ALIAS) && Object.keys(P.ALIAS).length >= 1, JSON.stringify(P.ALIAS));
P.TABS.forEach(t => check('keys for ' + t + ' are columns the app requires or the tab has', P.KEYS[t].length > 0));

/* ---------- norm ---------- */
check('numbers: 3, "3", 3.0, " 3 " and "\'3" are the same', ['3', 3, 3.0, ' 3 ', "'3"].every(v => P.norm(v) === '3'));
check('floats keep 6 decimals, no float noise', P.norm(0.1 + 0.2) === '0.3' && P.norm('1.10') === '1.1');
check('booleans: true, "TRUE", "true" and "\'TRUE" are TRUE', [true, 'TRUE', 'true', "'TRUE"].every(v => P.norm(v) === 'TRUE') && P.norm(false) === 'FALSE' && P.norm('False') === 'FALSE');
check('the leading apostrophe before a date is dropped', P.norm("'2026-08-21T17:30:00Z") === '2026-08-21T17:30:00Z' && P.norm('2026-08-21T17:30:00Z') === '2026-08-21T17:30:00Z');
check('null, undefined and "" are blank', P.norm(null) === '' && P.norm(undefined) === '' && P.norm('') === '' && P.norm('  ') === '');
check('the engine\'s alias maps the old team name', P.norm('Maize ‘n’ Mount') === 'I Am a Baleba' && P.norm('I Am a Baleba') === 'I Am a Baleba');
check('other strings are trimmed only', P.norm(' Cold Palmers ') === 'Cold Palmers' && P.norm('Denied (invalid)') === 'Denied (invalid)');

/* ---------- the parsers ---------- */
const gviz = (cols, rows) => '/*O_o*/\ngoogle.visualization.Query.setResponse(' + JSON.stringify({ version: '0.6', status: 'ok', table: { cols: cols.map(c => ({ label: c })), rows: rows.map(r => ({ c: r.map(v => v === null ? null : (typeof v === 'number' ? { v, f: String(v) } : { v })) })) } }) + ');';
let t = P.parseGviz(gviz(['GW', 'Deadline (UTC)', 'Finished', ''], [[1, '2026-08-21T17:30:00Z', true, 'junk'], [2, null, false, null]]));
check('parseGviz: labels become columns, empty labels dropped, v preferred, a null cell is blank', t.cols.join() === 'GW,Deadline (UTC),Finished' && t.rows.length === 2 && t.rows[0].GW === 1 && t.rows[0].Finished === true && t.rows[1]['Deadline (UTC)'] === '' && !('' in t.rows[0]), JSON.stringify(t));
let threw = ''; try { P.parseGviz('<html>sign in</html>'); } catch (e) { threw = e.message; }
check('parseGviz: not a gviz reply throws', /not a gviz reply/.test(threw));
threw = ''; try { P.parseGviz('google.visualization.Query.setResponse({"status":"error","errors":[{"reason":"invalid_query"}]});'); } catch (e) { threw = e.message; }
check('parseGviz: a gviz error throws with the reason', /gviz status error/.test(threw) && /invalid_query/.test(threw));
t = P.parseSupabase({ header: ['GW', 'Deadline (UTC)', 'Finished'], rows: [[1, "'2026-08-21T17:30:00Z", true], [2]] });
check('parseSupabase: header and rows, a short row is blank-filled', t.cols.join() === 'GW,Deadline (UTC),Finished' && t.rows[0]['Deadline (UTC)'] === "'2026-08-21T17:30:00Z" && t.rows[1].Finished === '');
t = P.parseSupabase({ header: null, rows: [['League', 'x']] });
check('parseSupabase: a tab without a header (Meta) has no columns', t.cols.length === 0 && t.rows.length === 1);
threw = ''; try { P.parseSupabase({ error: 'x' }); } catch (e) { threw = e.message; }
check('parseSupabase: not a tabs reply throws', /not a tabs reply/.test(threw));

/* ---------- keys ---------- */
let k = P.keyed('H2H Fixtures', [{ GW: 1, Home: 'A', Away: 'B' }, { GW: '1', Home: 'A', Away: 'B' }, { GW: 2, Home: 'A', Away: 'B' }]);
check('keyed: the key joins the normalised key columns; a repeated key gets #2', [...k.keys()].join(' ') === '1|A|B 1|A|B#2 2|A|B');
k = P.keyed('Something', [{ a: 1 }, { a: 2 }]);
check('keyed: a tab without keys is keyed by position', [...k.keys()].join(' ') === '#1 #2');

/* ---------- compareTab ---------- */
const T = (cols, rows) => ({ cols, rows: rows.map(r => { const o = {}; cols.forEach((c, i) => { o[c] = r[i]; }); return o; }) });
const sheet = T(['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished'], [[1, 'A', 36, 'B', 46, true], [1, 'C', 30, 'D', 31, true], [2, 'A', 0, 'C', 0, false]]);
let r = P.compareTab('H2H Fixtures', sheet, T(['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished'], [[1, 'A', '36', 'B', 46.0, 'TRUE'], [2, 'A', 0, 'C', 0, false], [1, 'C', 30, 'D', 31, true]]));
check('same rows in another order with "36", 46.0 and "TRUE": same', r.status === 'same' && r.rows.matched === 3 && r.rows.differing === 0 && r.columns.shared.length === 6, JSON.stringify(r.rows));
r = P.compareTab('H2H Fixtures', sheet, T(['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished'], [[1, 'A', 36, 'B', 44, true], [1, 'C', 30, 'D', 31, true]]));
check('a cell differing and a row missing: differs, the cell named with both values, the missing key listed', r.status === 'differs' && r.rows.differing === 1 && r.cells['Away pts'].n === 1 && r.cells['Away pts'].examples[0].key === '1|A|B' && r.cells['Away pts'].examples[0].sheet === '46' && r.cells['Away pts'].examples[0].supabase === '44' && r.rows.sheetOnly === 1 && r.rows.sheetOnlyKeys[0] === '2|A|C' && r.rows.supabaseOnly === 0, JSON.stringify(r));
r = P.compareTab('H2H Fixtures', sheet, T(['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished', 'Extra'], [[1, 'A', 36, 'B', 46, true, 'x'], [1, 'C', 30, 'D', 31, true, 'y'], [2, 'A', 0, 'C', 0, false, 'z'], [3, 'B', 0, 'D', 0, false, '']]));
check('a row only on Supabase and a column only on Supabase: differs, both named', r.status === 'differs' && r.rows.supabaseOnly === 1 && r.rows.supabaseOnlyKeys[0] === '3|B|D' && r.columns.supabaseOnly.join() === 'Extra' && r.rows.differing === 0);
r = P.compareTab('Matchweeks', T(['GW', 'Deadline (UTC)', 'Finished', 'Waivers (UTC)'], [[1, '2026-08-21T17:30:00Z', true, '2026-08-20T17:30:00Z']]), T(['GW', 'Deadline (UTC)', 'Finished'], [[1, "'2026-08-21T17:30:00Z", true]]));
check('a column the Sheet alone has, the shared data equal: "columns" status, the column named', r.status === 'columns' && r.columns.sheetOnly.join() === 'Waivers (UTC)' && r.rows.differing === 0, JSON.stringify(r));
r = P.compareTab('GW Stats', T(['GW', 'Code', 'Owner', 'Pts'], [[1, 494521, 'Maize ‘n’ Mount', 5]]), T(['GW', 'Code', 'Owner', 'Pts'], [[1, 494521, 'I Am a Baleba', 5]]));
check('the old team name in the Sheet equals the aliased name on Supabase', r.status === 'same');
r = P.compareTab('Predictions', T(['GW', 'Code', 'EP', 'Captured (UTC)'], [[3, 1, 6, '2026-09-04T17:15:58Z'], [3, 2, 5, '2026-09-04T17:15:58Z']]), T(['GW', 'Code', 'EP', 'Captured (UTC)'], [[3, 1, 6, "'2026-09-04T17:07:03Z"], [3, 2, 4, "'2026-09-04T17:07:03Z"]]));
check('a clock column differing is listed under clock, not counted; a real cell still counts', r.status === 'differs' && r.rows.differing === 1 && r.clock['Captured (UTC)'].n === 2 && !r.cells['Captured (UTC)'] && r.cells.EP.n === 1, JSON.stringify(r));
r = P.compareTab('Predictions', T(['GW', 'Code', 'EP', 'Captured (UTC)'], [[3, 1, 6, '2026-09-04T17:15:58Z']]), T(['GW', 'Code', 'EP', 'Captured (UTC)'], [[3, 1, 6, "'2026-09-04T17:07:03Z"]]));
check('only a clock column differing: same', r.status === 'same' && r.clock['Captured (UTC)'].n === 1);
r = P.compareTab('Managers', T(['Team', 'Color'], [['A', '#fff']]), null);
check('Supabase 404: missing, the Sheet\'s rows and columns kept', r.status === 'missing' && r.rows.sheet === 1 && r.columns.sheetOnly.join() === 'Team,Color');
r = P.compareTab('Fixture BPS', T(['GW', 'Fixture', 'Code'], []), T(['GW', 'Fixture', 'Code'], []));
check('both empty with the same header: empty', r.status === 'empty');
r = P.compareTab('Players', { error: 'HTTP 500' }, T(['Code'], [[1]]));
check('the Sheet failing: error naming the Sheet', r.status === 'error' && /the Sheet: HTTP 500/.test(r.error));
r = P.compareTab('Players', T(['Code'], [[1]]), { error: 'fetch failed' });
check('Supabase failing: error naming Supabase', r.status === 'error' && /Supabase: fetch failed/.test(r.error));
const big = []; for (let i = 0; i < 10; i++) big.push([1, i, i]);
r = P.compareTab('GW Stats', T(['GW', 'Code', 'Pts'], big), T(['GW', 'Code', 'Pts'], big.map(x => [x[0], x[1], x[2] + 1])));
check('examples are capped at 3 while the count is complete', r.cells.Pts.n === 10 && r.cells.Pts.examples.length === 3);
/* ---------- Code.gs v3.33: the Sheet-only columns listed, the trade rows set aside, the Usage tab never read ---------- */
r = P.compareTab('GW Stats', T(['GW', 'Code', 'Pts', 'Final', 'I', 'C', 'T', 'ICT', 'Explain'], [[1, 10, 6, true, 20.4, 11, 8, 4, 'minutes:90:2']]), T(['GW', 'Code', 'Pts', 'Final'], [[1, 10, 6, 'TRUE']]));
check('v3.33 GW Stats: the five Sheet-only columns are listed, not compared: "same data, columns differ", which agrees', r.status === 'columns' && r.columns.sheetOnly.join() === 'I,C,T,ICT,Explain' && r.rows.differing === 0 && P.summarise([r]).columns === 1, JSON.stringify(r.columns));
r = P.compareTab('Players', T(['Code', 'Owner', 'I', 'C', 'T', 'ICT', 'ICT rank'], [[10, 'FREE', 1, 2, 3, 4, 5]]), T(['Code', 'Owner'], [[10, 'FREE']]));
check('v3.33 Players: the five Sheet-only columns likewise', r.status === 'columns' && r.columns.sheetOnly.join() === 'I,C,T,ICT,ICT rank' && r.rows.differing === 0);
const TXC = ['GW', 'Team', 'In', 'Out', 'Type', 'Result', 'When (UTC)'];
const wv = [5, 'A', 'Saka', 'Rice', 'Waiver', 'Accepted', "'2026-09-17T12:01:31Z"], tr = [6, 'B', 'Palmer, Foden', 'Haaland', 'Trade', 'Accepted', "'2026-09-20T10:00:00Z"];
r = P.compareTab('Transactions', T(TXC, [tr, wv]), T(TXC, [wv]));
check('v3.33 Transactions: trade rows while Supabase has none are set aside, counted in the Sheet\'s rows, never a difference', r.status === 'same' && r.aside && r.aside.n === 1 && r.rows.sheet === 2 && r.rows.sheetOnly === 0 && r.rows.matched === 1, JSON.stringify(r.rows));
r = P.compareTab('Transactions', T(TXC, [tr, wv]), T(TXC, [wv, [6, 'B', 'Palmer, Foden', 'Haaland', 'Trade', 'Rejected', '2026-09-20T10:00:00Z']]));
check('v3.33 Transactions: once Supabase has trade rows they are compared like any other row', !r.aside && r.status === 'differs' && r.cells.Result && r.cells.Result.n === 1);
r = P.compareTab('Transactions', T(TXC, [tr, wv]), T(TXC, [[5, 'A', 'Saka', 'Rice', 'Waiver', 'Denied', '2026-09-17T12:01:31Z']]));
check('v3.33 Transactions: a waiver row that differs still differs', r.status === 'differs' && r.aside.n === 1 && r.cells.Result.n === 1);
const asideRep = { at: 'x', league: 45380, fresh: { sheet: '', supabase: '', gapMin: null, live: false }, tabs: [P.compareTab('Transactions', T(TXC, [tr, wv]), T(TXC, [wv]))] }; asideRep.summary = P.summarise(asideRep.tabs);
const asideMd = P.markdown(asideRep);
check('v3.33 the markdown says how many trade rows were set aside and why, and the tab agrees', /\| Transactions \| same \| 2 \/ 1 \| 7 shared \| 1 trade rows only in the Sheet \(Code\.gs v3\.33 writes the league's trades; the ingest reads none\), not counted \|/.test(asideMd) && /Every tab agrees with the Sheet\./.test(asideMd) && !/[–—]/.test(asideMd), asideMd);
check('v3.33 the hidden Usage tab (app opens) is never read: not a tab the app reads, not keyed', !P.TABS.includes('Usage') && !('Usage' in P.KEYS) && !P.UNSERVED.includes('Usage'));
check('groupKeys groups by the first key column for multi-column keys, lists keys otherwise', P.groupKeys('Predictions', ['2|1', '2|2', '3|1']) === 'GW 2: 2, GW 3: 1' && P.groupKeys('Players', ['1', '2']) === '1, 2' && P.groupKeys('Players', []) === '');

/* ---------- freshness ---------- */
const meta = T(['League', 'Updated'], [['El Matador Tire', '2026-10-10T14:14:42.433Z']]);
const health = { leagues: [{ league: 45380, standingsUpdated: '2026-10-10T14:07:03.676+00:00' }], runs: [{ finished_at: '2026-10-10T14:07:05+00:00' }] };
const cf = T(['GW', 'Home', 'Away', 'Kickoff (UTC)'], [[6, 'ARS', 'CHE', "'2026-10-10T13:30:00Z"]]);
let f = P.freshness(meta, health, cf, now);
check('freshness: the Sheet\'s Meta time, Supabase\'s +00:00 time as UTC, the gap, a match on', f.sheet === '2026-10-10T14:14:42Z' && f.supabase === '2026-10-10T14:07:03Z' && f.gapMin === 8 && f.live === true, JSON.stringify(f));
f = P.freshness({ error: 'x' }, { error: 'y' }, null, now);
check('freshness without either source: unknown, no gap, no match', f.sheet === '' && f.supabase === '' && f.gapMin === null && f.live === false);
f = P.freshness(meta, { runs: [{ finished_at: '2026-10-10T13:07:05+00:00' }], leagues: [] }, cf, now + 3 * 3600e3);
check('freshness falls back to the last run and sees no match 3 hours after kick-off', f.supabase === '2026-10-10T13:07:05Z' && f.live === false);

/* ---------- markdown ---------- */
const rep = { at: '2026-10-10T14:30:00Z', league: 45380, fresh: { sheet: '2026-10-10T14:14:42Z', supabase: '2026-10-10T14:07:03Z', gapMin: 8, live: true }, tabs: [
  P.compareTab('H2H Fixtures', sheet, T(['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished'], [[1, 'A', 36, 'B', 44, true], [1, 'C', 30, 'D', 31, true]])),
  P.compareTab('Matchweeks', T(['GW', 'Deadline (UTC)', 'Waivers (UTC)'], [[1, 'x', 'y']]), T(['GW', 'Deadline (UTC)'], [[1, 'x']])),
  P.compareTab('Managers', T(['Team'], [['A']]), null),
  P.compareTab('Players', { error: 'HTTP 500' }, null),
  P.compareTab('Predictions', T(['GW', 'Code', 'Captured (UTC)'], [[3, 1, 'a']]), T(['GW', 'Code', 'Captured (UTC)'], [[3, 1, 'b']])),
] };
rep.summary = P.summarise(rep.tabs);
const md = P.markdown(rep);
check('summary counts each status', rep.summary.differs === 1 && rep.summary.columns === 1 && rep.summary.missing === 1 && rep.summary.error === 1 && rep.summary.same === 1);
check('markdown: the headline, the freshness line with the match, one table row per tab', /^## Supabase parity: league 45380, 2026-10-10T14:30:00Z/.test(md) && /1 of 5 tabs differ, 1 not on Supabase, 1 could not be compared; 2 agree\./.test(md) && /8 minutes apart\)\. A match is on/.test(md) && (md.match(/^\| (H2H Fixtures|Matchweeks|Managers|Players|Predictions) \|/gm) || []).length === 5, md);
check('markdown: the differing tab gets a section with the missing row and the cell', /### H2H Fixtures\n- Only in the Sheet \(1\): GW 2: 1\n- Away pts: 1 cells differ, e\.g\. 1\|A\|B is `46` in the Sheet and `44` on Supabase/.test(md), md);
check('markdown: the column the Sheet alone has is in the table; the 404 and the error are said', /\| Matchweeks \| same data, columns differ \| 1 \/ 1 \| 2 shared, Sheet only: Waivers \(UTC\) \| none \|/.test(md) && /\| Managers \| not on Supabase \| 1 \/ none \| Supabase answers 404 \| none \|/.test(md) && /\| Players \| could not compare \|  \|  \| the Sheet: HTTP 500 \|/.test(md), md);
check('markdown: a clock-only difference gets its own section and is not counted', /\| Predictions \| same \| 1 \/ 1 \| 3 shared \| Captured \(UTC\) differs in 1 rows \(each pipeline's own clock, not counted\) \|/.test(md) && /### Predictions \(clock columns only\)\n- Captured \(UTC\): 1 cells differ/.test(md), md);
check('markdown: no em or en dashes of its own, no emoji', !/[–—]/.test(md) && !/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(md));
const allSame = { at: 'x', league: 45380, fresh: { sheet: '', supabase: '', gapMin: null, live: false }, tabs: [P.compareTab('Standings', T(['Team'], [['A']]), T(['Team'], [['A']]))] }; allSame.summary = P.summarise(allSame.tabs);
check('markdown: every tab agreeing says so; unknown freshness is said', /Every tab agrees with the Sheet\./.test(P.markdown(allSame)) && /refreshed from FPL at unknown, Supabase at unknown\. No match is on\./.test(P.markdown(allSame)));

/* ---------- main, through injected fetches ---------- */
function world(opts) {
  opts = opts || {};
  const cols = { 'H2H Fixtures': ['GW', 'Home', 'Home pts', 'Away', 'Away pts', 'Finished'] };
  const rowsOf = n => n === 'H2H Fixtures' ? [[1, 'A', 36, 'B', 46, true]] : n === 'Meta' ? [['Updated', '2026-10-10T14:14:42.433Z']] : [];
  const urls = [];
  const fetchText = async url => {
    urls.push(url);
    const name = decodeURIComponent((/sheet=([^&]+)/.exec(url) || /\/tab\/([^?]+)$/.exec(url) || [])[1] || '');
    if (/supabase/.test(url)) {
      if (opts.sbDown) return { status: 0, error: 'fetch failed' };
      if (/\/health\?league=45380$/.test(url)) return { status: 200, text: JSON.stringify({ leagues: [{ league: 45380, standingsUpdated: '2026-10-10T14:07:03+00:00' }] }) };
      if (name === 'Managers' || name === 'Social' || name === 'Posts' || name === 'Fixture BPS') return { status: 404, text: '{"error":"no such tab"}' };
      const rows = rowsOf(name); if (name === 'H2H Fixtures' && opts.sbScore) rows[0][4] = opts.sbScore;
      return { status: 200, text: JSON.stringify({ header: cols[name] || ['GW'], rows }) };
    }
    if (opts.sheetDown) return { status: 0, error: 'ENOTFOUND' };
    return { status: 200, text: gviz(cols[name] || (name === 'Meta' ? ['League', 'Updated'] : ['GW']), rowsOf(name)) };
  };
  return { fetchText, urls };
}
(async () => {
  let w = world(), lines = [];
  let res = await P.main({ fetchText: w.fetchText, now: () => now, log: m => lines.push(m) });
  check('all tabs read from both sides: exit 0, 12 tabs, the absent one missing, the rest agree', res.code === 0 && res.report.tabs.length === 12 && res.report.summary.missing === 1 && res.report.summary.same + res.report.summary.empty === 11 && res.report.summary.differs === 0, JSON.stringify(res.report.summary));
  check('the report carries the time, the league, the freshness and the markdown', res.report.at === '2026-10-10T14:30:00Z' && res.report.league === 45380 && res.report.fresh.sheet === '2026-10-10T14:14:42Z' && res.report.fresh.supabase === '2026-10-10T14:07:03Z' && /^## Supabase parity/.test(res.report.md));
  check('every tab was asked of both sources, plus Meta and /health?league= (wave 13: /health names no league unless asked)', P.TABS.every(t => w.urls.some(u => u === P.gvizUrl(t)) && w.urls.some(u => u === P.sbUrl(t))) && w.urls.some(u => /sheet=Meta/.test(u)) && w.urls.some(u => /\/health\?league=45380$/.test(u)));
  check('one log line per tab and a closing line', lines.filter(l => /^(ok|DIFFERS|missing|ERROR)/.test(l)).length === 12 && /^compared 12 tabs: 0 differ, 1 not on Supabase, 11 agree$/.test(lines[lines.length - 1]), lines[lines.length - 1]);
  w = world({ sbScore: 44 }); lines = [];
  res = await P.main({ fetchText: w.fetchText, now: () => now, log: m => lines.push(m) });
  check('a score differing on Supabase: exit 0 still, the tab differs, the log says so', res.code === 0 && res.report.summary.differs === 1 && lines.some(l => /^DIFFERS H2H Fixtures: 1 \/ 1 rows, 1 differ$/.test(l)), lines.join('\n'));
  w = world({ sbDown: true }); lines = [];
  res = await P.main({ fetchText: w.fetchText, now: () => now, log: m => lines.push(m) });
  check('Supabase down: every tab is an error, exit 1', res.code === 1 && res.report.summary.error === 12 && res.report.fresh.supabase === '' && /nothing could be compared/.test(lines[lines.length - 1]));
  w = world({ sheetDown: true }); lines = [];
  res = await P.main({ fetchText: w.fetchText, now: () => now, log: m => lines.push(m) });
  check('the Sheet down: every tab is an error naming the Sheet, exit 1', res.code === 1 && res.report.tabs.every(t => t.status === 'error' && /the Sheet: ENOTFOUND/.test(t.error)));
  await subs();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();

/* ---------- Code.gs v3.40: the GW Log's Sub column (FPL's automatic substitutions), the same cells from both pipelines ----------
   Code.gs (emtSubsOf, emtSubCells, logGwHistory) and the ingest's transform (subsOf, subCells, build) read the same
   body of entry/<entry>/event/<gw> and must write the same cell on every row, or the report would differ on a column
   both sides claim to hold. Both run here on the same bodies, and one gameweek is logged by each and compared. */
async function subs() {
  const path = require('path');
  const H = require('./codegs/harness.js');
  const Ingest = (await import(path.join(__dirname, '..', 'supabase/functions/ingest/transform.esm.js'))).default;
  const log = new H.Sheet('GW Log', []);
  const G = H.make({ sheets: { 'GW Log': log, Meta: new H.Sheet('Meta', [['Current GW', 4]]) } }), C = G.ctx;
  const j = v => JSON.stringify(v);
  check('Sub: Code.gs and the ingest name the GW Log\'s twelve columns alike, Sub last, and mark "no substitution" alike', j(C.GWLOG_HEAD) === j(Ingest.GWLOG_HEAD) && Ingest.GWLOG_HEAD[11] === 'Sub' && C.GWLOG_SUB_NONE === Ingest.SUB_NONE && C.EMT_SUBS_TRIES === Ingest.SUBS_TRIES);
  /* two entries of fifteen: element ids 1 to 15 and 21 to 35, codes 9000 + id; entry 101's bench man 13 came on for 4 */
  const ENT = [101, 102], NAMES = { 101: 'Harbour Lights', 102: 'Quarry Lane' }, squad = e => Array.from({ length: 15 }, (_, k) => ENT.indexOf(e) * 20 + k + 1);
  const elements = []; ENT.forEach(e => squad(e).forEach((id, k) => elements.push({ id, code: 9000 + id, web_name: 'P' + id, first_name: 'G' + id, second_name: 'F' + id, element_type: k === 0 || k === 11 ? 1 : k < 5 || k === 12 ? 2 : k < 9 || k === 13 ? 3 : 4, team: 1 + (id % 2), draft_rank: id, total_points: 40, minutes: 900, status: 'a', news: '', form: '2.0', expected_goal_involvements: '0.5', ep_this: '2.0', ep_next: '2.0' })));
  const codeOf = {}; elements.forEach(p => { codeOf[p.id] = p.code; });
  const slots = (e, pairs) => { const m = {}; squad(e).forEach((id, k) => { m[id] = k + 1; }); (pairs || []).forEach(([a, b]) => { const x = m[a]; m[a] = m[b]; m[b] = x; }); return m; };
  const picks = m => Object.entries(m).map(([el, position]) => ({ element: Number(el), position }));
  /* the bodies both read: FPL's shape, an empty list, no list, lists in other shapes, another gameweek's item */
  const BODIES = [
    { picks: picks(slots(101, [[13, 4]])), subs: [{ element_in: 13, element_out: 4, event: 3 }] },
    { picks: picks(slots(101, [[12, 1], [15, 10]])), subs: [{ element_in: 12, element_out: 1, event: 3 }, { element_in: '15', element_out: '10' }] },
    { picks: picks(slots(101)), subs: [] },
    { picks: picks(slots(101)), subs: [{ element_in: 13, element_out: 4, event: 2 }] },
    { picks: picks(slots(101)) }, { picks: picks(slots(101)), subs: null }, { picks: picks(slots(101)), subs: 'none' }, { picks: picks(slots(101)), automatic_subs: [] },
    { picks: picks(slots(101)), subs: [{ in: 13, out: 4 }] }, { picks: picks(slots(101)), subs: [null] }, { picks: picks(slots(101)), subs: [{ element_in: 13, element_out: 13 }] },
    { picks: picks(slots(101)), subs: [{ element_in: 13, element_out: 99 }] }, { picks: picks(slots(101)), subs: [{ element_in: 2, element_out: 3 }] }, { picks: picks(slots(101)), subs: [{ element_in: 13, element_out: 4 }, { element_in: 13, element_out: 5 }] },
    null, {},
  ];
  const slotsOfBody = b => { if (!b || !b.picks) return null; const m = {}; b.picks.forEach(p => { m[p.element] = p.position; }); return m; };
  const both = BODIES.map(b => ({ gs: [C.emtSubsOf(b, 3), C.emtSubCells(slotsOfBody(b), C.emtSubsOf(b, 3), codeOf)], sb: [Ingest.subsOf(b, 3), Ingest.subCells(slotsOfBody(b), Ingest.subsOf(b, 3), codeOf)] }));
  check('Sub: on ' + BODIES.length + ' bodies of entry/<entry>/event/<gw> (FPL\'s shape, an empty list, no list, other shapes, another gameweek\'s item, a man outside the picks) both read the same list and make the same cells', both.every(x => j(x.gs) === j(x.sb)), j(both.find(x => j(x.gs) !== j(x.sb))));
  check('Sub: and what they make is the contract: the pair holds each other\'s Code as text, the rest a hyphen; an unreadable list makes no cell at all', j(both[0].sb[0]) === '[[13,4]]' && both[0].sb[1]['9013'] === '9004' && both[0].sb[1]['9004'] === '9013' && Object.values(both[0].sb[1]).filter(v => v === '-').length === 13 && Object.values(both[2].sb[1]).every(v => v === '-') && j(both[3].sb[0]) === '[]' && both.slice(4).every(x => x.sb[1] === null));
  /* one gameweek logged by each pipeline: GW3, entry 101 with the substitution, entry 102 with none */
  const boot = { events: [1, 2, 3, 4].map(id => ({ id, deadline_time: '2026-08-2' + id + 'T17:30:00Z', finished: id <= 3, waivers_time: '2026-08-2' + id + 'T10:00:00Z' })), teams: [{ id: 1, short_name: 'ARS', name: 'Arsenal', code: 3 }, { id: 2, short_name: 'AVL', name: 'Aston Villa', code: 7 }], elements };
  const live = { elements: Object.fromEntries(elements.map(p => [p.id, { stats: { total_points: p.id % 8, minutes: p.id % 6 ? 90 : 0 } }])), fixtures: [] };
  const body = e => ({ picks: picks(slots(e, e === 101 ? [[13, 4]] : [])), entry_history: {}, subs: e === 101 ? [{ element_in: 13, element_out: 4, event: 3 }] : [] });
  const base = C.UrlFetchApp.fetch;
  C.UrlFetchApp.fetch = (url, o) => { let m; if (/\/api\/event\/3\/live$/.test(url)) return G.resp(200, live); if ((m = /\/api\/entry\/(\d+)\/event\/3$/.exec(url))) return G.resp(200, body(Number(m[1]))); return base(url, o); };
  const teams = {}, perEntry = {}; ENT.forEach(e => { teams[e] = { entry: e, name: NAMES[e], manager: 'A B' }; perEntry[e] = squad(e).map(id => { const p = elements.find(x => x.id === id); return { el: id, player: p.web_name, code: p.code, pos: ['', 'GKP', 'DEF', 'MID', 'FWD'][p.element_type], club: p.team === 1 ? 'ARS' : 'AVL' }; }); });
  C.logGwHistory(C.SpreadsheetApp.getActive(), boot, teams, perEntry);
  const details = { league: { id: 9, name: 'Sub League', scoring: 'h' }, league_entries: ENT.map((e, i) => ({ id: 11 + i, entry_id: e, entry_name: NAMES[e], player_first_name: 'A', player_last_name: 'B', waiver_pick: i + 1 })), matches: [], standings: [] };
  const choices = { choices: [] }; ENT.forEach(e => squad(e).forEach((id, k) => choices.choices.push({ index: choices.choices.length + 1, round: k + 1, pick: ENT.indexOf(e) + 1, entry: e, entry_name: NAMES[e], element: id })));
  const statics = { fc27: {}, fc26: {}, existingRatings: {}, ratingsVersion: null, natMap: {}, gwStatsFinal: { 1: true, 2: true, 3: true }, gwLogLogged: { 1: true, 2: true } };
  const plan = Ingest.fetchPlan(9, boot, details, statics, { classicFixtures: true });
  const results = plan.plan.map(it => { let m; return { item: it, json: it.key === 'choices' ? choices : it.key === 'estat' ? { element_status: elements.map(p => ({ element: p.id, owner: ENT[Math.floor((p.id - 1) / 20)] })) } : it.key === 'transactions' ? { transactions: [] } : /^event\/\d+\/live$/.test(it.path) ? live : (m = /^entry\/(\d+)\/event\/3$/.exec(it.path)) ? body(Number(m[1])) : null }; });
  const raw = Ingest.assemble(boot, details, results); raw.classic = { boot: null, fixtures: [], dream: null, live: null };
  const SB = Ingest.build(raw, statics, { now: new Date('2026-12-10T12:00:00Z'), config: {} })['GW Log'];
  /* the Sheet's side as gviz hands it over (the header's names, a text cell as its text), Supabase's as the tabs function does */
  const sheetTab = { cols: log.rows[0].map(String), rows: log.rows.slice(1).map(r => Object.fromEntries(log.rows[0].map((c, i) => [c, r[i]]))) };
  const sbTab = P.parseSupabase({ header: SB.header, rows: SB.rows });
  let r = P.compareTab('GW Log', sheetTab, sbTab);
  check('Sub: one gameweek logged by Code.gs and by the ingest from the same FPL bodies: the same 30 rows, and no cell of Sub or Started differs (the report would say "same" for them)', log.rows.length === 31 && SB.rows.length === 30 && r.rows.matched === 30 && r.rows.sheetOnly === 0 && r.rows.supabaseOnly === 0 && r.columns.shared.includes('Sub') && !r.cells.Sub && !r.cells.Started && !r.cells['GW pts'] && !r.cells['GW mins'], j(r.cells));
  check('Sub: that gameweek on both sides: the sub\'s row (XI) holds the man he replaced, that man\'s (BEN) the sub, every other row a hyphen, text on both', [log.rows.slice(1), SB.rows].every(rows => { const of = c => rows.find(x => x[3] === c); return of(9013)[11] === '9004' && of(9013)[8] === 'XI' && of(9004)[11] === '9013' && of(9004)[8] === 'BEN' && rows.filter(x => x[11] === '-').length === 28 && rows.every(x => typeof x[11] === 'string'); }));
  /* the report on the column itself */
  const GLC = ['GW', 'Team', 'Code', 'Started', 'Sub'], T2 = (cols, rows) => ({ cols, rows: rows.map(x => Object.fromEntries(cols.map((c, i) => [c, x[i]]))) });
  r = P.compareTab('GW Log', T2(GLC, [[3, 'A', 9013, 'XI', '9004'], [3, 'A', 9004, 'BEN', '9013'], [3, 'A', 9001, 'XI', '-'], [3, 'A', 9020, '', '']]), T2(GLC, [[3, 'A', 9013, 'XI', 9004], [3, 'A', 9004, 'BEN', "'9013"], [3, 'A', 9001, 'XI', '-'], [3, 'A', 9020, '', null]]));
  check('Sub in the report: a Code as text, as a number or behind an apostrophe is the same cell, a hyphen a hyphen, a blank a blank', r.status === 'same' && r.rows.matched === 4, j(r.cells));
  r = P.compareTab('GW Log', T2(GLC, [[3, 'A', 9001, 'XI', '-'], [3, 'A', 9013, 'XI', '9004']]), T2(GLC, [[3, 'A', 9001, 'XI', ''], [3, 'A', 9013, 'XI', '9005']]));
  check('Sub in the report: checked on one side and not yet on the other, or another man named, is a difference, said per cell', r.status === 'differs' && r.cells.Sub.n === 2 && r.cells.Sub.examples[0].sheet === '-' && r.cells.Sub.examples[0].supabase === '');
  r = P.compareTab('GW Log', T2(GLC, [[3, 'A', 9001, 'XI', '-']]), T2(GLC.slice(0, 4), [[3, 'A', 9001, 'XI']]));
  check('Sub in the report: while Supabase\'s first stored block has no Sub column yet, the column is listed as the Sheet\'s alone and the rest still compared', r.status === 'columns' && r.columns.sheetOnly.join() === 'Sub' && r.rows.differing === 0);
}

