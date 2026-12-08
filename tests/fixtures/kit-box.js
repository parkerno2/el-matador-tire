// The kit's bounded box, its rows, the section head and the crest lane (src/kit.js box, boxRow, section, tab, lane;
// wave 11, 7 Dec 2026), cut from the module's own source, so a test that runs a League page module in a vm on a stub
// UI draws the same markup the app does. Returns the source of an expression; evaluate it in the test's context after
// its UI stub exists:   ctx.K = Object.assign(vm.runInContext(require('./fixtures/kit-box.js')(), ctx), { ...extra })
// A stub UI without palOn, you or teamColors reads as no palette: no lane colour (tab() and lane() give '').
const fs = require('fs'), path = require('path');
const KIT = fs.readFileSync(path.join(__dirname, '../../fplgg/tools/matchweek/src/kit.js'), 'utf8');
module.exports = function kitBox() {
  const a = KIT.indexOf('const CHEV_R'), from = KIT.indexOf("/* ---------- a manager's colour as an accent"), to = KIT.indexOf('/* ---------- StatePill ---------- */');
  if (a < 0 || from < 0 || to < 0) throw new Error('kit-box: src/kit.js changed its markers');
  const src = (KIT.slice(a, KIT.indexOf('\n', a)) + '\n' + KIT.slice(from, to)).replace(/^export /gm, '').replace(/\bUI\./g, '__UI.');
  return '(function () { const __UI = Object.assign({ palOn: () => false, you: () => null, teamColors: () => ({}) }, typeof UI === "undefined" ? {} : UI); const esc = __UI.esc;\n'
    + src + '\nreturn { lane, tab, box, boxRow, section }; })()';
};
