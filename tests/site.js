// matchweek.gg's landing page and the retired setup wizard (site/public/index.html, setup.html). S1, 11 Oct 2026, from
// the release-readiness review: the landing page's promises match what happens. Wave 13 (8 Dec 2026): a league is
// added at join/ with an invite code and opens at /l/<id>/ straight away, so the wizard is a pointer to join/ and the
// landing page carries the two ways in (tests/site-join.js covers join/, the id reader and the pages' look).
// Plain Node, no network.
//   node tests/site.js
const fs = require('fs');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const read = p => fs.readFileSync(__dirname + '/../' + p, 'utf8');
/* the page without its comments (an HTML comment, a block comment, a line comment), so a dash in a comment is not UI text */
const copy = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/[^\n]*$/gm, '');

const setup = read('site/public/setup.html'), setupCopy = copy(setup);
check('setup.html: retired (wave 13), it forwards to join/ and says so with a link, no wizard and no register call', /http-equiv="refresh" content="0; url=join\/"/.test(setup) && /location\.replace\('join\/'\)/.test(setup) && /<a href="join\/">Add your league<\/a>/.test(setup) && !/register-league|REG_BASE|inviteCode|<form/.test(setup));
check('setup.html: no em or en dash in the page\'s copy or strings (comments aside)', !/[–—]/.test(setupCopy), (setupCopy.match(/[^\n]{0,40}[–—][^\n]{0,40}/g) || []).join(' | '));
check('setup.html: no real league id', !/45380/.test(setup));

const index = read('site/public/index.html'), indexCopy = copy(index);
check('index.html: the two-minute and sorted-before-the-season claims are gone, and the hero does not say pasting an id gets the app', !/Two minutes|Sorted before the season starts|Paste your league ID and every manager gets/.test(index));
check('index.html: the two ways in (wave 13): Add your league to join/ and Open your league through league-id.js to /l/<id>/', /<a class="ways-add" href="join\/">/.test(index) && /<label class="t-lab" for="lp-id">Open your league<\/label>/.test(index) && /<script src="league-id\.js"><\/script>/.test(index) && /location\.assign\(MWLeague\.leagueHref\(p\.id\)\)/.test(index));
check('index.html: no promise that leagues are switched on by hand or that we email when one is ready; the hero says an invite code adds a league', !/switched on by hand|We email you when yours is ready|once your league is set up/.test(index) && /Add your league with an invite code and every manager gets the app/.test(index));
check('index.html: no em or en dash in the copy (comments aside)', !/[–—]/.test(indexCopy), (indexCopy.match(/[^\n]{0,40}[–—][^\n]{0,40}/g) || []).join(' | '));
check('app.html still forwards to the demo, so an old link lands somewhere honest', /url=demo\//.test(read('site/public/app.html')));
check('CLAUDE.md and the tests README name this suite', /tests\/site\.js/.test(read('CLAUDE.md')) && /site\.js/.test(read('tests/README.md')));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
