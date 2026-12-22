// The app's number helpers (fplgg/tools/matchweek/src/ui.js: MINUS, minus, int, f1, sgn, isNeg, val, negCls, spoken), read from
// the source itself, for the suites that hand a module a UI of their own: Object.assign(UI, require('./fixtures/num.js')).
// One home for a written number (19 Dec 2026): a stub that wrote its own copy would drift from it.
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'fplgg', 'tools', 'matchweek', 'src', 'ui.js'), 'utf8');
const a = src.indexOf('export const MINUS'), b = src.indexOf('export const spoken');
if (a < 0 || b < a) throw new Error('fixtures/num.js: the number helpers are not where src/ui.js keeps them');
const block = src.slice(a, src.indexOf('\n', b)).replace(/^export const /gm, 'const ');
const ctx = { out: null };
vm.createContext(ctx);
vm.runInContext(block + '\nout = { MINUS, minus, int, f1, sgn, isNeg, val, negCls, spoken };', ctx);
module.exports = ctx.out;
