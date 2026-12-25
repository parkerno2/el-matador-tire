// The UI cleanup of 11 Oct 2026 (Parker said "All" to eight fixes after a review of every screen at phone size):
//  1. one top row: the page title, the state pill, search and your crest (the Matchweek plate row and the title row
//     were two rows, a fifth of the phone before any content); a hero page keeps its own h1 under the row;
//  2. one live signal: no "LIVE" on the League hero's progress, no live tag on the table, no live aside under titles;
//  3. tabs that fit: the switcher is one track whose segments share the width; My team folds Fixtures into Season
//     (#/team/fixtures still lands there), Matchday's Premier League is PL, League's Overview is Table;
//  4. the Squad list labels its two numbers: the rating small in a box over OVR, the points marked pts;
//  5. explainer copy gone: All matchups' "Predicted until the deadline", the Transfers how-to (now on How it works),
//     the Squad health aside, the Results footnotes;
//  6. the Results grid opens with a whole column against the team names and fades under the edge;
//  7. the Stats chart draws only the picked managers;
//  8. the Feed's press prompt in the app's colours (the Feed and its press room were cut on 5 Dec 2026: nothing left to check).
// Plain Node, source checks.   node tests/app-cleanup.js
const fs = require('fs');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const UI = rd('src/ui.js'), MAIN = rd('src/main.js'), COMP = rd('src/css/02-components.css'), TEAMCSS = rd('src/css/30-team.css'), LGCSS = rd('src/css/40-league.css');
const MD = rd('src/pages/matchday.js'), LG = rd('src/pages/league.js'), TEAM = rd('src/pages/team.js');
const GWK = rd('src/pages/matchday/gameweek.js'), LOV = rd('src/pages/league/overview.js'), RES = rd('src/pages/league/results.js');   /* wave 6: League > Stats and its chart moved to the Stats tab */
const HEAD = rd('src/pages/team/head.js'), SQUAD = rd('src/pages/team/squad.js'), TX = rd('src/pages/team/overview.js')   /* the claim window moved to Overview's To do with the Players tab (wave 8) */, MENU = rd('src/sheets/menu.js');
const fn = (src, name) => { const i = src.indexOf('export function ' + name + '('); return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i) + 2); };

console.log('--- 1. one top row');
const bar = fn(UI, 'appbar'), ph = fn(UI, 'pageHead');
check('the bar carries the title, then the state pill, search and the crest; no Matchweek plate, no league name', /class="pt"/.test(bar) && bar.indexOf('pt-t') < bar.indexOf('statePill(opt.pill)') && bar.indexOf('statePill(opt.pill)') < bar.indexOf('data-open="search"') && !/mwMark/.test(bar) && !/El Matador Tire/.test(bar));
check('pageHead puts the row first and a hero or back link under it; the row\'s title is the h1 unless the hero has one', /appbar\(\{ title, lead: opt\.lead, hero: \/<h1\[\\s>\]\/\.test\(opt\.body \|\| ''\) \}\) \+ \(opt\.body \|\| ''\)/.test(ph) && /tag = opt\.hero \? 'div' : 'h1'/.test(bar) && !/aside/.test(ph));
check('the row is one line: the title never wraps, and it is the page title role (Archivo 24/800 since design D, 7 Dec 2026) at every width (wave 6 follow-up)', /\.abar \.pt-t\{[^}]*font-size:24px;font-weight:800;[^}]*white-space:nowrap/.test(COMP) && !/\.abar \.pt-t\{font-size:2[0-9]px\}/.test(COMP) && !/\.abar \.lg/.test(COMP));
check('My team: the title in the row on every tab (wave 6: the hero became the one context strip under the pills, src/context.js, its crest the way to the club identity; no crest before the title, the state pill needs the room), no "My team" kicker',
  /UI\.pageHead\('My team', \{ bg: F\.headS \}\)/.test(HEAD) && /return '<div class="cx tm-me"><span class="cx-c">' \+ lead \+ '<\/span>'/.test(HEAD) && /data-open="identity"/.test(HEAD) && !/tm-kick|formStrip|recordLine/.test(HEAD));   /* wave 11b: the strip's markup, its record and form left to the Season box under it */
/* wave 11 (the audit's item 4): no shield before the title, which it pushed under the state pill */
check('League: no crest before the title on the sub-pages (wave 11), no aside and no background of its own (the tab\'s hue washes the top); the hero without its "League" kicker', /return UI\.pageHead\('League'\);/.test(LG) && !/pageHead\('League', \{ bg:/.test(LG) && !/leagueCrest/.test(LG) && !/<span class="k">League<\/span>/.test(LG) && !/class="aside"/.test(LG));
check('Matchday: the kit\'s app bar alone (Home is the gameweek, a pushed page its own name), no aside under it', /K\.appBar\(\{ title: 'GW' \+ D\.gw, pill: \{ full: true \} \}\)/.test(MD) && /K\.appBar\(\{ title: 'Matchup', back: ROOT, search: false \}\)/.test(MD) && !/function aside\(/.test(MD));

console.log('--- 2. one live signal');
check('the League line says "GW6 of 38" without LIVE or FT (wave 6: the hero moved out, one line under the title row)', !/live-c">LIVE<\/em>' : prov \? ' <em>FT<\/em>'/.test(LG) && /<span class="n">GW' \+ \(cur \? D\.gw : done\) \+ '<\/span> of <span class="n">38<\/span>/.test(LG));
check('the table carries no live tag (the provisional tag stays)', !/lg-tag live/.test(LOV) && /lg-tag prov">Provisional/.test(LOV));
check('the Results heading counts the gameweeks played, no live aside (wave 11: the box\'s header)', /K\.box\(\{ title: 'Scores by gameweek', aside: '<span class="n">' \+ G\.gws\.filter\(x => !x\.live\)\.length \+ '<\/span> played'/.test(RES));

console.log('--- 3. tabs that fit');
check('the switcher is one track: no gaps, segments share the width, the active one a purple pill inside it', /\.pills\{[^}]*gap:0/.test(COMP) && /\.pills a,\.pills button\{[^}]*flex:1 0 auto;[^}]*font-size:12px/.test(COMP) && /\.pills \.on::before\{[^}]*inset:3px;[^}]*background:var\(--p500\)/.test(COMP) && /\.pills>:first-child\{border-radius:999px 0 0 999px/.test(COMP));
check('My team has five tabs (wave 8: Season in place of Players, Fixtures kept); #/team/players lands on Season, #/team/transfers on Squad\'s Worth a claim',
  /\{ id: 'season', label: 'Season' \}, \{ id: 'fixtures', label: 'Fixtures' \}\]/.test(TEAM) && /fixtures: fixturesPage/.test(TEAM) && /alias: \{ players: 'season' \}/.test(TEAM) && /'team\/transfers': \['team', 'squad', 'claims'\]/.test(MAIN));
check('the router follows a page\'s aliases before it checks the sub-page', /let sub = parts\[1\] \? \(mod\.alias && mod\.alias\[parts\[1\]\]\) \|\| parts\[1\] : '';/.test(MAIN));
check('Matchday keeps the old PL address (the Gameweek screen since the redesign of 4 Dec 2026), League says Table', /alias: \{ overview: 'home', all: 'gameweek', pl: 'gameweek', week: 'gameweek' \}/.test(MD) && /\{ id: 'overview', label: 'Table' \}/.test(LG));

console.log('--- 4. the Squad list labels its numbers');
/* wave 11 (the audit: three-line rows with seven figures): one line of figures under column heads, the season's points
   (head Season) or, sorted by rating, the rating (head Rating); no rating beside the points, no box */
check('Squad\'s figure column follows the sort: the season\'s points under Season, the rating under Rating when sorted by it; no rating box, no pts suffix',
  /const figOf = \(p, S\) => S === 'ovr' \? String\(dynOvr\(p\)\) : UI\.int\(seasonPts\(p\)\);/.test(SQUAD) && /\(S === 'ovr' \? 'Rating' : 'Season'\)/.test(SQUAD)
  && !/tm-ovr|tm-spt|<small>pts/.test(SQUAD) && !/\.tm-ovr|\.tm-spt/.test(TEAMCSS));

console.log('--- 5. explainer copy gone, data states kept');
check('The Gameweek screen: no "Predicted until the deadline" line; the provisional line stays', !/Predicted until the deadline/.test(GWK) && /Provisional until FPL confirms/.test(GWK));
/* wave 11: the deadline's time is the state pill's alone, so free agency says "Until the deadline" without it */
check('Transfers: the state and its times, no how-to; the how-to is on How it works', !/instant pickups/i.test(TX) && !/helps you choose/.test(TX) && /'Until the deadline'/.test(TX) && /free agents are instant pickups until the deadline/.test(MENU));
check('Squad health has no aside; the Results grid has no footnote', /K\.box\(\{\n    title: 'Squad health', cls: 'tm-health',\n/.test(SQUAD) && !/title: 'Squad health'[^}]*aside/.test(SQUAD) && !/count once the gameweek is over/.test(RES) && !/is provisional until FPL confirms it\.<\/div>/.test(RES));

console.log('--- 6. the Results grid');
check('it opens on the latest weeks with a whole column against the names and PF, PA whole at the far end, snaps to columns and fades under the edge',
  /const add = Math\.ceil\(cut\.getBoundingClientRect\(\)\.right - edge\);/.test(RES) && /for \(let i = 0; i < 4; i\+\+\)/.test(RES) && /document\.fonts\.ready\.then\(align\)/.test(RES) && /c\.style\.paddingRight = \(parseFloat\(getComputedStyle\(c\)\.paddingRight\) \+ add\) \+ 'px'/.test(RES)
  && /\.lg-grid \.tm::after\{[^}]*left:100%/.test(LGCSS));

console.log('--- 7. the Stats chart');
check('League > Stats and its chart went to the Stats tab (wave 6); the old address lands there (wave 8: on #/stats, which has no sub-pages)', !fs.existsSync(MW + 'src/pages/league/chart.js') && /'league\/stats': \['stats'\]/.test(MAIN));

console.log('--- 8. the press prompt: gone with the Feed (5 Dec 2026)');
check('no press prompt anywhere: the Feed page and its stylesheet are gone', !fs.existsSync(MW + 'src/pages/feed.js') && !fs.existsSync(MW + 'src/css/50-feed.css'));

console.log('--- 9. the chip under the pitch cards (4 Dec 2026), the cards the size of 12 Oct 2026');
const MU = rd('src/pages/matchday/matchup.js'), MDCSS = rd('src/css/20-matchday.css');
check('the chip under a card (5 Dec 2026, one line: no FT, the card\'s own badge says the match is over): the opponent with his badge and h or a before and after his match, the minute in their place while it is on; screen readers still hear full time; the event marks on a line of their own under the chip',
  /if \(x\.finished\) return \{ html: '<span class="md-sl ft"><span class="md-sl-o">' \+ badge \+ code \+ ha \+ '<\/span><\/span>'/.test(MU) && /say: opp \+ ', full time'/.test(MU) && /<span class="md-sl-t">' \+ \(st\.live \? K\.LIVE_DOT : ''\) \+ '<b class="n">' \+ nb\(st\.t\) \+ '<\/b><\/span>/.test(MU) && !/<b>FT<\/b>/.test(MU) && /'<span class="md-ev">' \+ c\.marks \+ '<\/span>'/.test(MU));
check('the pitch cards are 72 px where a row has room and shrink evenly to fit five across (66 px on a 360 px phone)',
  /\.md-tk\{flex:0 1 72px;/.test(MDCSS) && /\.md-row\{[^}]*gap:4px/.test(MDCSS) && /\.md-tk\{flex-basis:66px\}/.test(MDCSS));

check('no emoji and no em or en dash in the copy this pass added', !/[\u{1F300}-\u{1FAFF}—–]/u.test(bar + fn(UI, 'pageHead') + (TX.match(/sub: [^\n]*/g) || []).join('')));
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
