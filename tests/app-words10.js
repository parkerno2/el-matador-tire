// The first-impression pass, the words and their places (7 Dec 2026; a new member did ten tasks and found every answer,
// slowly in places). What tests/app-stats8.js, app-team8.js, app-league-parity.js and app-preview-lookback.js do not
// already hold: the team tiles name the manager, How it works explains the matchup's link mark once, the sheet's close
// button never sits over a figure, League's tab says "MOTM race" and All-time "Pts a game", the Show labels its win
// chance. Plain Node, the sources and a vm render of the two team grids on a stub.
//   node tests/app-words10.js
const fs = require('fs'), vm = require('vm');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const MW = __dirname + '/../fplgg/tools/matchweek/';
const rd = f => fs.readFileSync(MW + f, 'utf8');
const bare = s => s.replace(/\/\*[\s\S]*?\*\//g, '');
const MENU = rd('src/sheets/menu.js'), SEARCH = rd('src/sheets/search.js'), CSS = rd('src/css/62-words.css'), LEAGUE = rd('src/pages/league.js'), AT = rd('src/pages/league/alltime.js'), SHOW = rd('src/feed/showplay.js');

console.log('--- T the team tiles');
{
  /* the two grids as they draw, on a stub of three teams */
  const TEAMS = { 'Palmer Violets': {}, 'The Gakpo Gang': {}, 'Rice Rice Baby': {} }, FIRST = { 'Palmer Violets': 'Ravi', 'The Gakpo Gang': 'Luca', 'Rice Rice Baby': 'Jonah' }, SHORT = { 'Palmer Violets': 'Violets', 'The Gakpo Gang': 'Gang', 'Rice Rice Baby': 'Rice' };
  const UI = { esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), first: t => FIRST[t], short: t => SHORT[t], crest: t => '<i class="cr"></i>', you: () => 'Palmer Violets', signedIn: () => false, sh: t => '<h2>' + t + '</h2>' };
  const grab = (src, fn) => new RegExp('function ' + fn + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}').exec(src)[0];
  /* wave 11: the grid sits in a bounded box (sheets/kit.js box) */
  const ctx = { TEAMS, UI, esc: UI.esc, K: { box: (t, b) => '<section class="k-box"><h2>' + t + '</h2>' + b + '</section>' } };
  vm.createContext(ctx);
  vm.runInContext(grab(MENU, 'switcher'), ctx);
  const sw = ctx.switcher();
  const tiles = [...sw.matchAll(/<button type="button" data-team="([^"]+)"[^>]*><i class="cr"><\/i><b class="t-lab mn-tm">([^<]+)<\/b><span class="t-meta mn-tt">([^<]+)<\/span><\/button>/g)].map(m => [m[1], m[2], m[3]]);
  /* the hands-on review (8 Dec 2026): the second line was one word of the team's name ("Jacob / Jacob", "Nate / McGinn");
     each tile is the team's name over the manager's first name */
  check('T1 Switch team: every tile names the team, then its manager\'s first name ("Palmer Violets" over "Ravi"), never the short name', tiles.length === 3 && tiles.every(([t, n, f]) => n === t && f === FIRST[t]) && !/>(Violets|Gang|Rice)</.test(sw) && /aria-label="Palmer Violets, Ravi"/.test(sw), sw.slice(0, 300));
  const grid = /'<div class="sr-teams">' \+ Object\.keys\(TEAMS\)\.map\(t => [^\n]*/.exec(SEARCH)[0];
  check('T2 Search\'s team tiles: the team\'s name (a label), then the manager\'s first name (meta), as Switch team (wave 14)', /'<b class="t-lab sr-tm">' \+ esc\(t\) \+ '<\/b><span class="t-meta sr-tt">' \+ esc\(UI\.first\(t\)\) \+ '<\/span>/.test(grid) && !/'<span>' \+ esc\(UI\.short\(t\)\) \+ '<\/span>/.test(SEARCH + MENU));
}

console.log('--- H How it works');
check('H1 a paragraph on the matchup explains the link mark once, drawn as the Head to head rows draw it, with the projection and the pairing', /para\('The matchup', '<p>Head to head pairs the two elevens position by position, the best projection against the best\. A figure with a decimal is a projection for a player still to play; a whole number is his points\. The link mark ' \+ LINK \+ ' between two players means they play in the same ' \+ UI\.say\('Premier League match', 'match'\) \+ ' on opposite sides, so a goal for one can cost the other\.<\/p>'\)/.test(MENU)
  && MENU.includes('<path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2"/><path d="M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2"/>') && rd('src/kit.js').includes('<path d="M10 14a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.2 1.2"/><path d="M14 10a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.2-1.2"/>'));

console.log('--- S the sheet\'s close button');
const files = fs.readdirSync(MW + 'src/css').filter(f => f.endsWith('.css')).sort();
/* wave 11 (the audit: every sheet's close scrolled away): the close sits in the sheet's head strip, which sticks to the
   sheet's top and turns solid once it scrolls (02-components.css .sheet-hd), so it is always in reach and never floats
   over a figure; 62-words.css places it there */
check('S1 62-words.css: the close button sits in the sheet\'s sticky head strip (always in reach, never floating over a figure: the strip turns solid once the sheet scrolls), search\'s on its bar; placement only, no colour or shadow; it comes after the sheets\' own styles', /html \.sheet \.sheet-hd \.sheet-x\{position:absolute;top:6px;right:16px;margin:0;pointer-events:auto\}/.test(CSS) && /html \.sheet\.sk-search \.sheet-hd \.sheet-x\{top:31px\}/.test(CSS) && /\.sheet-hd\{position:sticky;top:0;[^}]*\}/.test(fs.readFileSync(__dirname + '/../fplgg/tools/matchweek/src/css/02-components.css', 'utf8'))
  && !/#[0-9a-fA-F]{3,8}\b|rgba?\(|color|background|shadow|var\(--/.test(bare(CSS)) && files.indexOf('62-words.css') > files.indexOf('60-sheets.css') && files.indexOf('62-words.css') > files.indexOf('02-components.css'));

console.log('--- L labels');
check('L1 League\'s Manager of the Month tab reads "MOTM race"', /\{ id: 'motm', label: 'MOTM race' \}/.test(LEAGUE) && !/label: 'MOTM' \}/.test(LEAGUE));
check('L2 All-time\'s column reads "Pts a game" (not PPM), its head on two lines by design (wave 11: it took three), every other head on one', /\{ id: 'ppm', label: 'Pts a game', two: \['Pts', 'a game'\], v: r => r\.ppm \}/.test(AT) && !/label: 'PPM'/.test(AT) && /main\.lgx \.at-th button\{white-space:nowrap;line-height:1\.25\}/.test(rd('src/css/45-alltime.css')) && /\.at-th button > span\{display:block;white-space:nowrap\}/.test(rd('src/css/45-alltime.css')));
check('L3 the Gameweek Show\'s win bar sits under "Win chance", never two bare percentages', /bar = '<span class="gs-pk">Win chance<\/span><div class="gs-win">/.test(SHOW));
check('L4 no em or en dash and no emoji in what this pass wrote', ![MENU, SEARCH, CSS, LEAGUE, AT, SHOW, rd('src/pages/stats/board.js'), rd('src/sheets/manager.js'), rd('src/pages/team/squad.js'), rd('src/pages/team/overview.js'), rd('src/pages/team/fixtures.js'), rd('src/pages/league/moves.js'), rd('src/feed/showfacts.js'), fs.readFileSync(__filename, 'utf8')].some(s => /[\u2013\u2014]|[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u.test(s)));

console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
process.exit(fails ? 1 : 0);
