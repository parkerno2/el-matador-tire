// The goal and assist marks (Parker, 5 Dec 2026, iPhone: "the goal and assist icons ... I was a bit confused at first ...
// make it look more like FotMob but same size"): a football for a goal and a boot for an assist, drawn in the app, the
// shapes every football app shares. Two or three of a kind repeat the mark; four or more show it once with the count.
// Plain Node: eventMarks and its marks run in a vm, the CSS is read as text.   node tests/app-event-marks.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond || info === undefined ? '' : '  ' + info)); };
const MW = path.join(__dirname, '../fplgg/tools/matchweek');
const KIT = fs.readFileSync(path.join(MW, 'src/kit.js'), 'utf8'), CSS = fs.readFileSync(path.join(MW, 'src/css/15-kit.css'), 'utf8');

const a = KIT.indexOf('const EV = {'), b = KIT.indexOf('export const bubble');
const src = KIT.slice(a, b).replace('export function eventMarks', 'function eventMarks');
const ctx = { esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') };
vm.createContext(ctx); vm.runInContext(src + '\nthis.EV = EV; this.eventMarks = eventMarks;', ctx);
const { EV, eventMarks } = ctx;
const n = (h, re) => (h.match(re) || []).length;

check('G1 the goal is a football: a white ball, a centre pentagon, five rim patches and the seams, in a 12 px box', /^<svg class="k-e g" width="12" height="12" viewBox="0 0 24 24"/.test(EV.g) && /<circle class="bl" cx="12" cy="12" r="11"\/>/.test(EV.g) && n(EV.g.match(/class="pt" d="([^"]+)"/)[1], /Z/g) === 6 && n(EV.g.match(/class="sm" d="([^"]+)"/)[1], /M/g) === 5);
check('G2 the assist is a boot: one shape with three studs, as wide as a ball and a half at most, no taller than a ball', /^<svg class="k-e a" width="14" height="9" /.test(EV.a) && n(EV.a, /<path/g) === 1 && n(EV.a.match(/d="([^"]+)"/)[1], /Z/g) === 4);
check('G3 no letters, no emoji, no brand: the marks are shapes only', !/<text/.test(EV.g + EV.a) && !/[\u{1F300}-\u{1FAFF}]/u.test(KIT));

const one = eventMarks({ g: 1 }), two = eventMarks({ g: 2, a: 1 }), three = eventMarks({ g: 3 }), four = eventMarks({ g: 4, a: 2 });
check('C1 one goal: one ball, no count', n(one, /class="k-e g"/g) === 1 && !/<em/.test(one) && /aria-label="goal"/.test(one), one.length);
check('C2 two goals and an assist: two balls then a boot, no count, said in words', n(two, /class="k-e g"/g) === 2 && n(two, /class="k-e a"/g) === 1 && !/<em/.test(two) && /aria-label="2 goals, assist"/.test(two) && two.indexOf('k-e g') < two.indexOf('k-e a'));
check('C3 a hat-trick repeats the ball three times', n(three, /class="k-e g"/g) === 3 && !/<em/.test(three));
check('C4 four goals: one ball and the count; two assists: two boots', n(four, /class="k-e g"/g) === 1 && /<em class="n">4<\/em>/.test(four) && n(four, /class="k-e a"/g) === 2 && /aria-label="4 goals, 2 assists"/.test(four));
check('C5 nothing to mark: nothing drawn', eventMarks({ g: 0, a: 0 }) === '' && eventMarks(null) === '');
check('C6 the other marks: the clean sheet and the bonus as text marks since 5 Dec 2026 ("CS", "B3": tests/app-matchday-pass2.js), the cards as they were', /class="k-e k-et cs">CS</.test(eventMarks({ cs: true })) && /class="k-e k-et b">B3</.test(eventMarks({ b: 3 })) && /class="k-e rc"/.test(eventMarks({ rc: 1, yc: 1 })) && !/class="k-e yc"/.test(eventMarks({ rc: 1, yc: 1 })));

check('S1 the ball is white on the page\'s own dark (tokens), the seams drawn as lines', /\.k-e\.g \.bl\{fill:var\(--tx\)\}/.test(CSS) && /\.k-e\.g \.pt\{fill:var\(--base\)\}/.test(CSS) && /\.k-e\.g \.sm\{fill:none;stroke:var\(--base\);stroke-width:1;stroke-linecap:round\}/.test(CSS));
check('S2 repeated balls overlap a little, each ringed so they stay apart; the boot is white', /\.k-e\.g \+ \.k-e\.g\{margin-left:-3px\}/.test(CSS) && /\.k-e\.g \+ \.k-e\.g \.bl\{stroke:var\(--base\);stroke-width:1\.6\}/.test(CSS) && /\.k-e\.a path\{fill:var\(--tx\)\}/.test(CSS));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
