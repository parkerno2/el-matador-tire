// The form dots carry the provisional result (Parker, 3 Dec 2026: "if there's a provisional result, the form shows up
// in the table"). At full time, before FPL confirms the gameweek (D.provOver), the table already counts the result
// (D.st is rebuilt with it), so formOf counts it too, scored as the table scores it: max(sheet points, live score).
// While the gameweek is still live, and once it is confirmed, nothing changes. Both copies of the engine agree.
// Plain Node: formOf runs in a vm on a stub D.   node tests/app-form-prov.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const fnOf = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) return ''; const j = src.indexOf('\n}\n', i); return src.slice(i, j + 2); };
const CORE = fs.readFileSync(MW + 'core.gen.js', 'utf8'), V10 = fs.readFileSync(MW + 'src-prod/v10.js', 'utf8');
const coreForm = fnOf(CORE, 'formOf'), v10Form = fnOf(V10, 'formOf');

check('formOf exists in core.gen.js and src-prod/v10.js', !!coreForm && !!v10Form);
check('the two copies are the same function', coreForm === v10Form);

function run(state) {
  const ctx = {
    D: state.D, LAST_TAIL: {}, num: x => Number(x) || 0, fin: x => String(x).toUpperCase() === 'TRUE',
    liveScoreOf: t => state.live[t] || 0, out: null,
  };
  vm.createContext(ctx);
  vm.runInContext(coreForm + '\nout = { A: formOf("A"), B: formOf("B") };', ctx);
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

check('no em or en dash in the new comment', !/[—–]/.test(coreForm));
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
