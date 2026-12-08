// Wave 11, the manager's own review before shipping (8 Dec 2026; Parker: "Can you do your own review?"). Each check
// names the finding it guards:
//   G  the Gameweek screen's lower half was the last screen off the system: If it ended now and the Premier League
//      fixtures now sit in bounded boxes (K.box), each table row in its manager's crest lane, your row white
//   F  More's Doubts at 360 px: two of three chips wrapped under their names and one did not; UI.fitMore stacks every
//      chip on a side once one has no room, after a draw, when a card opens and on a resize
//   W  a losing score at Barlow 500 still read bold at the scoreboard sizes: Barlow 400 is loaded and every .lost is 400
//   S  the manager sheet: the squad table's Form and Start heads ran into their neighbours at 360 px (columns 38 and 42);
//      the hero's relation broke before "gameweek" at 360 (now its own line)
//   P  the names on the Matchup's pitch and in head to head were 6 to 7.6 px beside My team's 11.5: every small Plate
//      carries --nl and the Matchup and manager-sheet pitches size names as My team does
//   T  All-time's sort heads were 27 px targets: a 44 px hit area
// Plain Node, source checks.   node tests/app-review11.js
const fs = require('fs'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const MW = path.join(__dirname, '..', 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '');

console.log('--- G the Gameweek screen in boxes');
const GW = strip(rd('src/pages/matchday/gameweek.js')), MCSS = rd('src/css/20-matchday.css');
check('G1 If it ended now is a bounded box (K.box, id md-live-table), not a loose section', /K\.box\(\{ title: 'If it ended now', id: 'md-live-table'/.test(GW) && !/K\.section\('If it ended now'/.test(GW));
check('G2 each row of that table wears its manager\'s crest lane (k-lane plus K.tab), your row the faint lift of the League table, not an accent bar', /'<div class="md-tr k-lane' \+ \(r\.t === me \? ' me' : ''\) \+ '"' \+ K\.tab\(r\.t\)/.test(GW) && /\.md-tr\.me\{background:color-mix\(in srgb,var\(--tx\) 4%,transparent\)\}/.test(MCSS) && !/\.md-tr\.me\{[^}]*inset 3px/.test(MCSS));
check('G3 the Premier League fixtures are one bounded box with the Matchup | All switch in its header, a day a quiet line inside it', /K\.box\(Object\.assign\(\{ title: UI\.say\('Premier League', 'Club fixtures'\), cls: 'md-pl-box', body: days\.map/.test(GW) && /\{ id: 'md-pl', aside: plSeg\(\) \}/.test(GW) && !/K\.section\('Premier League'/.test(GW));

console.log('--- F More\'s Doubts read one way a side');
const UIJ = rd('src/ui.js'), KCSS = rd('src/css/15-kit.css'), MAIN = rd('src/main.js'), MDP = rd('src/pages/matchday.js');
check('F1 UI.fitMore: a side of a players row is stacked (stk) when any role chip sits on another line than its name', /export function fitMore\(root\)/.test(UIJ) && /querySelectorAll\('\.k-xr\.pl \.k-xs'\)/.test(UIJ) && /Math\.abs\(rb\.top - ra\.top\) > 4/.test(UIJ) && /s\.classList\.add\('stk'\)/.test(UIJ));
check('F2 a stacked side: every chip under its name (the right side mirrored, the name on top)', /\.k-xs\.stk \.k-xp\{flex-direction:column;align-items:flex-start;row-gap:2px\}/.test(KCSS) && /\.k-xs\.r\.stk \.k-xp\{flex-direction:column-reverse;align-items:flex-end\}/.test(KCSS));
check('F3 it runs after Matchday\'s draw, once the fonts are in, when a card\'s More opens, and on a resize', /fitNames\(md\); UI\.fitMore\(md\);/.test(MDP) && /if \(open\) UI\.fitMore\(card\);/.test(MDP) && /UI\.fitBar\(app\); UI\.fitMore\(app\); \}\)/.test(MAIN));

console.log('--- W a losing score in regular weight');
const ALLCSS = fs.readdirSync(path.join(MW, 'src/css')).filter(f => f.endsWith('.css')).map(f => rd('src/css/' + f)).join('\n');
check('W1 the page loads Barlow Condensed 400', /Barlow\+Condensed:wght@400;500;600;700/.test(rd('index.template.html')));
check('W2 every losing figure is 400, none is left at 500', (ALLCSS.match(/\.lost[^{]*\{font-weight:400\}/g) || []).length >= 5 && !/\.lost[^{]*\{font-weight:500\}/.test(ALLCSS));

console.log('--- S the manager sheet at 360');
const SCSS = rd('src/css/60-sheets.css'), MG = strip(rd('src/sheets/manager.js'));
check('S1 the squad table\'s Form and Start columns fit their heads (38 and 42 px)', /\.msq-r\{display:grid;grid-template-columns:minmax\(0,1fr\) 34px 38px 30px 42px 30px;/.test(SCSS));
check('S2 the hero: the manager on one line, how he stands to you on its own (capitalised), never one line broken before its last word', /<span class="t-meta mh-m">' \+ esc\(mgrOf\(team\)\) \+ '<\/span>' \+ \(rel \? '<span class="t-meta mh-m mh-r">' \+ rel\.charAt\(0\)\.toUpperCase\(\) \+ rel\.slice\(1\)/.test(MG));

console.log('--- P names on every pitch');
check('P1 every small Plate carries its name\'s length (--nl) on the card', /'" style="--nl:' \+ Math\.max\(5, String\(p\.Player \|\| ''\)\.length\) \+ '" aria-label="'/.test(UIJ));
check('P2 the Matchup\'s pitch, head to head and the manager sheet\'s pitch size names as My team does (up to 11.5 px, never cut)', /\.md-tk \.fc \.nm,\.k-hh \.fc \.nm\{top:65\.5%;left:4%;right:4%;font-size:min\(11\.5px,16\.5cqw,calc\(132cqw \/ var\(--nl,10\)\)\)/.test(MCSS) && /\.ms-pitch \.fc \.nm\{top:65\.5%;left:4%;right:4%;font-size:min\(11\.5px,16\.5cqw,calc\(132cqw \/ var\(--nl,10\)\)\)/.test(SCSS));

console.log('--- T targets');
check('T1 All-time\'s sort heads have a 44 px hit area over their 27 px', /\.at-th button\{position:relative\} \.at-th button::after\{content:'';position:absolute;inset:-9px -3px\}/.test(rd('src/css/45-alltime.css')));


console.log('--- R the wave 11b review');
check('R1 a remembered sub-page goes through the page\'s alias (a phone that last left League on Moves opens Transfers)', /const last = LAST\[page\] && \(\(mod\.alias && mod\.alias\[LAST\[page\]\]\) \|\| LAST\[page\]\);/.test(MAIN) && /\(!parts\[1\] && last && subs\.includes\(last\)\) \? last : subs\[0\]/.test(MAIN));
check('R2 Squad health and Overview name the same rows with the same words (In form, Fading)', /\(head \|\| \(up \? 'In form' : 'Fading'\)\)/.test(rd('src/pages/team/squad.js')) && !/Trending (up|down)/.test(strip(rd('src/pages/team/squad.js'))));

check('R3 CI runs the contrast audit in Daylight too: the build and the preview (wave 12)', ['matchweek.yml', 'preview.yml'].every(f => /contrast\/audit\.js --dir \S+ --theme light --report \/tmp\/mw-contrast-light\.json/.test(fs.readFileSync(path.join(__dirname, '..', '.github/workflows', f), 'utf8'))));

check('R4 the cloud ingest counts MOTM totals for league teams only, so an odd league\'s average opponent cannot stop the run (as Code.gs v3.39)', /var e = leToEntry\[s\[0\]\]; if \(e == null \|\| !teams\[e\]\) return;/.test(fs.readFileSync(path.join(__dirname, '..', 'supabase/functions/ingest/transform.esm.js'), 'utf8')));

console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exit(fails ? 1 : 0);
