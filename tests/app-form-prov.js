// The form dots carry the provisional result (Parker, 3 Dec 2026: "if there's a provisional result, the form shows up
// in the table"). At full time, before FPL confirms the gameweek (D.provOver), the table already counts the result
// (D.st is rebuilt with it), so formOf counts it too, scored as the table scores it: the engine's openPts, the larger of
// the Sheet's points and the live score, and the live score alone, below zero or not, while the Sheet has none (19 Dec 2026).
// While the gameweek is still live, and once it is confirmed, nothing changes. Both copies of the engine agree.
// Plain Node: formOf runs in a vm on a stub D.   node tests/app-form-prov.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const fnOf = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) return ''; const j = src.indexOf('\n}\n', i); return src.slice(i, j + 2); };
const CORE = fs.readFileSync(MW + 'core.gen.js', 'utf8'), V10 = fs.readFileSync(MW + 'src-prod/v10.js', 'utf8');
const coreForm = fnOf(CORE, 'formOf'), v10Form = fnOf(V10, 'formOf');
/* a matchup still open: the one-line rule formOf, the scoreboard and the table share (core.gen.js, src-prod/base.js) */
const lineOf = (src, name) => (src.match(new RegExp('^function ' + name + '\\(.*$', 'm')) || [''])[0];
const BASE = fs.readFileSync(MW + 'src-prod/base.js', 'utf8'), openSrc = lineOf(CORE, 'openPts');

check('formOf exists in core.gen.js and src-prod/v10.js', !!coreForm && !!v10Form);
check('the two copies are the same function', coreForm === v10Form);

function run(state) {
  const ctx = {
    D: state.D, LAST_TAIL: {}, num: x => Number(x) || 0, fin: x => String(x).toUpperCase() === 'TRUE',
    liveScoreOf: t => state.live[t] || 0, out: null,
    /* the live sum has something to say: one of the eleven has minutes or points (state.has), or the sum is not zero */
    liveHas: t => !!(state.has && state.has[t]) || (state.live[t] || 0) !== 0,
  };
  vm.createContext(ctx);
  vm.runInContext(openSrc + '\n' + coreForm + '\nout = { A: formOf("A"), B: formOf("B") };', ctx);
  return ctx.out;
}
const fx = [
  { GW: '1', Home: 'A', 'Home pts': '40', Away: 'B', 'Away pts': '30', Finished: 'TRUE' },
  { GW: '2', Home: 'B', 'Home pts': '45', Away: 'A', 'Away pts': '35', Finished: 'TRUE' },
  { GW: '3', Home: 'A', 'Home pts': '0', Away: 'B', 'Away pts': '0', Finished: 'FALSE' },
];
const live = { A: 52, B: 41 };

let r = run({ D: { fx, gw: 3, provOver: true }, live });
check('provisional: the GW3 result is in the form (A won 52-41)', r.A === '--WLW' && r.B === '--LWL', JSON.stringify(r));

r = run({ D: { fx, gw: 3, provOver: false }, live });
check('live, not yet at full time: only finished results', r.A === '---WL' && r.B === '---LW', JSON.stringify(r));

const fx2 = fx.map(f => (f.GW === '3' ? { ...f, 'Home pts': '41', 'Away pts': '44' } : f));
r = run({ D: { fx: fx2, gw: 3, provOver: true }, live: { A: 0, B: 0 } });
check('provisional with the sheet ahead of the live score: the sheet points count (B won 44-41)', r.A === '--WLL' && r.B === '--LWW', JSON.stringify(r));

const fx3 = fx.map(f => (f.GW === '3' ? { ...f, 'Home pts': '50', 'Away pts': '50', Finished: 'TRUE' } : f));
r = run({ D: { fx: fx3, gw: 3, provOver: false }, live });
check('confirmed: the finished result is used, never the live score (a 50-50 draw)', r.A === '--WLD' && r.B === '--LWD', JSON.stringify(r));

/* 19 Dec 2026 (Parker, with two players sent off in his league: "we don't have a proper system for negative points") */
check('openPts exists, the same line in core.gen.js and src-prod/base.js, and every open score goes through it (no Math.max beside liveScoreOf left)', !!openSrc && openSrc === lineOf(BASE, 'openPts') && !/Math\.max\([^)]*liveScoreOf/.test(CORE.replace(openSrc, '')) && !/Math\.max\([^)]*liveScoreOf/.test(BASE.replace(openSrc, '')) && !/Math\.max\([^)]*liveScoreOf/.test(V10) && (CORE.match(/openPts\(/g) || []).length === 8, String((CORE.match(/openPts\(/g) || []).length));
r = run({ D: { fx, gw: 3, provOver: true }, live: { A: -2, B: -3 } });
check('provisional, both below zero and nothing from the Sheet: the live scores stand (A won -2 to -3; read as 0-0 it was a draw)', r.A === '--WLW' && r.B === '--LWL', JSON.stringify(r));
r = run({ D: { fx, gw: 3, provOver: true }, live: { A: -2, B: 0 }, has: { B: true } });
check('provisional, one side on -2 and the other on a played 0: the 0 wins (it read 0-0)', r.A === '--WLL' && r.B === '--LWW', JSON.stringify(r));
r = run({ D: { fx: fx2, gw: 3, provOver: true }, live: { A: 38, B: 40 }, has: { A: true, B: true } });
check('once FPL has written its own figure the larger still stands (41-44 from the Sheet over a live 38-40)', r.A === '--WLL' && r.B === '--LWW', JSON.stringify(r));

check('no em or en dash in the new comment', !/[—–]/.test(coreForm));
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
