// matchweek.gg's landing page and the retired setup wizard (site/public/index.html, setup.html). S1, 11 Oct 2026, from
// the release-readiness review: the landing page's promises match what happens. Wave 13 (8 Dec 2026): a league is
// added at join/ with an invite code and opens at /l/<id>/ straight away, so the wizard is a pointer to join/ and the
// landing page carries the two ways in (tests/site-join.js covers join/, the id reader and the pages' look).
// Wave 15 (10 Dec 2026): the landing shows the product as it is today. Its pictures are real screens of the demo
// league (site/public/shots/, written by fplgg/tools/site/shots.js): every one exists at the size its <img> states
// and inside the weight budget, shots.json agrees with the files and the caption names its gameweek; no host but the
// fonts' is loaded from; the August cards, the Sample XI and the pop-up sheet are gone, markup, data and copy; the
// copy promises nothing that is off for a new league; Open your league calls MWLeague.resolve (JOIN's contract, a stub
// here) with a busy button, and falls back to parse when resolve is not on the page.
// Plain Node, no network, no browser.
//   node tests/site.js
const fs = require('fs'), path = require('path'), vm = require('vm');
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


/* ---------- wave 15: the landing shows the product as it is today ---------- */
const PUB = path.join(__dirname, '..', 'site', 'public');
const EACH_MAX = 150 * 1024, ALL_MAX = 700 * 1024;   /* the brief's budget: a picture, the page's pictures together */
/* a WebP's own size, from its header (lossy, lossless or extended) */
function webpSize(buf) {
  if (buf.length < 30 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return null;
  const kind = buf.toString('latin1', 12, 16);
  if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') { const b = buf.readUInt32LE(21); return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
  if (kind === 'VP8X') return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  return null;
}
/* the words a visitor reads: no head, style or script, no tag; an image's alt counts */
const words = html => html.replace(/<head[\s\S]*?<\/head>/i, ' ').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<img[^>]*\salt="([^"]*)"[^>]*>/gi, ' $1 ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const attr = (tag, k) => (new RegExp('\\s' + k + '="([^"]*)"').exec(tag) || [])[1];

(async () => {
  console.log('--- the pictures (site/public/shots, fplgg/tools/site/shots.js)');
  const imgs = index.match(/<img\b[^>]*>/g) || [];
  const shotsJson = JSON.parse(read('site/public/shots/shots.json'));
  const listed = shotsJson.shots || [];
  const pics = imgs.map(tag => { const src = attr(tag, 'src') || '', f = path.join(PUB, src), there = /^shots\/[a-z0-9-]+\.webp$/.test(src) && fs.existsSync(f); const buf = there ? fs.readFileSync(f) : null; return { tag, src, there, bytes: buf ? buf.length : 0, real: buf ? webpSize(buf) : null, w: +attr(tag, 'width'), h: +attr(tag, 'height'), alt: attr(tag, 'alt') || '' }; });
  check('P1 the page has six pictures, the hero\'s phone and five screens, each a file under shots/ that exists', pics.length === 6 && pics.every(p => p.there) && new Set(pics.map(p => p.src)).size === 6 && (index.match(/<div class="heroR">[\s\S]*?<\/section>/) || [''])[0].split('<img').length === 2 && (index.match(/<div class="shots"[\s\S]*?<div class="shots-foot">/) || [''])[0].split('<img').length === 6, pics.map(p => p.src + (p.there ? '' : ' MISSING')).join(', '));
  check('P2 every <img> states its width and height, and they are the file\'s own', pics.every(p => p.real && p.w === p.real.w && p.h === p.real.h), pics.map(p => p.src + ' ' + p.w + 'x' + p.h + ' v ' + (p.real ? p.real.w + 'x' + p.real.h : 'unread')).join(', '));
  const total = pics.reduce((a, p) => a + p.bytes, 0);
  check('P3 each picture is under 150 KB and the page\'s pictures under 700 KB together (' + (total / 1024).toFixed(0) + ' KB)', pics.every(p => p.bytes > 0 && p.bytes < EACH_MAX) && total < ALL_MAX, pics.map(p => p.src + ' ' + p.bytes).join(', '));
  check('P4 a real alt on every picture (a sentence about the screen, each its own, never a file name), decoded off the main thread', pics.every(p => p.alt.length >= 60 && /\s/.test(p.alt) && !/\.(webp|png|jpe?g)|screenshot/i.test(p.alt) && /decoding="async"/.test(p.tag)) && new Set(pics.map(p => p.alt)).size === pics.length, pics.map(p => p.alt.length).join());
  check('P5 the hero\'s picture loads first; the five below the fold load lazily', !/loading="lazy"/.test(pics[0].tag) && /fetchpriority="high"/.test(pics[0].tag) && pics.slice(1).every(p => /loading="lazy"/.test(p.tag)));
  check('P6 a picture is a phone\'s screen: each <img> sits alone in a phone frame, as tall as the app\'s 390 x 844 at twice the size', (index.match(/<div class="phone-f"><img\b[^>]*><\/div>/g) || []).length === 6 && pics.every(p => p.w === 780 && p.h === 1688) && /\.phone-f img\{[^}]*aspect-ratio:390\/844/.test(index));
  const byFile = {}; listed.forEach(x => { byFile['shots/' + x.file] = x; });
  const onDisk = fs.readdirSync(path.join(PUB, 'shots')).filter(f => /\.webp$/.test(f)).sort();
  check('P7 shots.json lists the pictures on the page and in the folder, no more, each with the address it was taken at', listed.length === 6 && pics.every(p => byFile[p.src]) && onDisk.join() === listed.map(x => x.file).sort().join() && listed.every(x => /^#\/[a-z]/.test(x.route) && !/MINE|LAST/.test(x.route) && Array.isArray(x.steps) && typeof x.label === 'string' && x.label), onDisk.join() + ' v ' + listed.map(x => x.file).join());
  check('P8 shots.json says what the files are: the size, the weight, the theme', pics.every(p => { const x = byFile[p.src] || {}; return x.width === p.w && x.height === p.h && x.bytes === p.bytes && (x.theme === 'dark' || x.theme === 'light'); }));
  const demo = shotsJson.demo || {};
  check('P9 shots.json carries the demo\'s gameweek, its snapshot\'s time, the date the pictures were made and the screen they were taken on', Number.isInteger(demo.gw) && demo.gw >= 1 && demo.gw <= 38 && !isNaN(Date.parse(demo.taken)) && /^\d{4}-\d{2}-\d{2}$/.test(shotsJson.made) && Date.parse(shotsJson.made) >= Date.parse(String(demo.taken).slice(0, 10)) && shotsJson.viewport && shotsJson.viewport.width === 390 && shotsJson.viewport.height === 844 && shotsJson.viewport.scale === 2 && shotsJson.images === 'own', JSON.stringify(demo) + ' ' + shotsJson.made);
  const cap = (index.match(/<p class="shots-cap t-meta" id="shots-cap">([^<]*)<\/p>/) || [])[1] || '';
  check('P10 one caption line says what the pictures are: the demo league, the gameweek shots.json records, names changed, numbers real', cap === 'The demo league in Gameweek ' + demo.gw + '. Managers and teams renamed, every number real.' && (index.match(/id="shots-cap"/g) || []).length === 1, cap);
  check('P11 the hero\'s screen is Home in the dark theme; exactly one screen is in the light theme, and its label says so', (byFile[pics[0].src] || {}).route === '#/matchday/home' && (byFile[pics[0].src] || {}).theme === 'dark' && listed.filter(x => x.theme === 'light').length === 1 && (() => { const light = listed.find(x => x.theme === 'light'), fig = (index.match(/<figure class="shot[^"]*">[\s\S]*?<\/figure>/g) || []).find(f => light && f.includes('shots/' + light.file)); return !!fig && /light theme/.test(fig); })());
  const figs = (index.match(/<figure class="shot (md|tm|lg|sx)">[\s\S]*?<figcaption><span class="t-sec">[^<]+<\/span><span class="t-lab">[^<]{4,32}<\/span><\/figcaption><\/figure>/g) || []).map(f => ({ src: (/src="([^"]+)"/.exec(f) || [])[1], label: (/<span class="t-lab">([^<]+)<\/span>/.exec(f) || [])[1] }));
  check('P12 a short label under each of the five screens, the one shots.json gives the picture, and a way on to the demo', figs.length === 5 && figs.every(f => byFile[f.src] && byFile[f.src].label === f.label) && /<a class="btn" href="demo\/">Open the demo league<\/a>/.test(index), figs.map(f => f.label + ' v ' + ((byFile[f.src] || {}).label || 'none')).join(' | '));
  const SH = require('../fplgg/tools/site/shots.js');
  check('P10b the script finds that line, so a run in another gameweek rewrites its number', require('../fplgg/tools/site/shots.js').CAPTION.test(index) && index.replace(require('../fplgg/tools/site/shots.js').CAPTION, '$1' + 38).includes('The demo league in Gameweek 38. Managers'));
  check('P13 the script that takes them: its screens are shots.json\'s, its budget this suite\'s, its viewport the app\'s', SH.SHOTS.map(x => x.name + '.webp').join() === listed.map(x => x.file).join() && SH.EACH_MAX === EACH_MAX && SH.ALL_MAX === ALL_MAX && SH.VIEW.width === 390 && SH.VIEW.height === 844 && SH.VIEW.scale === 2 && SH.TEAM === shotsJson.team, SH.SHOTS.map(x => x.name).join());
  const nl = SH.newLeague(read('site/public/demo/core.js')), teams = Object.values(nl.teams);
  const demoHead = JSON.parse(read('site/public/demo/core.js').split('\n')[0].slice('const LEAGUE='.length).replace(/;\s*$/, ''));
  check('P14 the league it photographs is the demo league with a new league\'s settings and no more: the name, the teams (manager, initials, short name, colour), our own pictures; no named derbies, pot, Manager of the Month, earlier seasons, market, articles or crest art, so a picture promises nothing a new league lacks', Object.keys(nl).sort().join() === 'brand,name,teams' && nl.brand.clean === true && nl.brand.images === 'own' && nl.name === demoHead.name && teams.length === Object.keys(demoHead.teams).length && teams.length >= 2 && teams.every(t => Object.keys(t).every(k => ['mgr', 'first', 'ini', 'short', 'col', 'preset'].includes(k)) && t.mgr && t.first && t.ini && t.short && /^#[0-9A-Fa-f]{6}$/.test(t.col)) && require('../fplgg/tools/matchweek/tools/league.js').problems(nl).length === 0, Object.keys(nl).join());
  check('P15 the script refuses every other host, fails on a picture asked from one, and takes the app\'s own-art mode from the league it builds', /refused\.push/.test(read('fplgg/tools/site/shots.js')) && /a picture from another site was asked for/.test(read('fplgg/tools/site/shots.js')) && /images: 'own'/.test(read('fplgg/tools/site/shots.js')) && /setFixedTime\(new Date\(index\.taken\)\)/.test(read('fplgg/tools/site/shots.js')));

  console.log('--- nothing from another site, nothing of the August page');
  const urls = index.match(/https?:\/\/[^\s"'<>)]+/g) || [], hosts = [...new Set(urls.map(u => new URL(u).hostname))].sort();
  check('H1 the only other hosts the page names are the fonts\' two and the waitlist form it links to', hosts.join() === 'fonts.googleapis.com,fonts.gstatic.com,tally.so', hosts.join());
  const loads = (index.match(/<(?:img|script|source|iframe|video|audio|embed|object)\b[^>]*\s(?:src|srcset|data)="[^"]*"/g) || []).concat(index.match(/<link\b[^>]*>/g) || [], index.match(/url\([^)]*\)/g) || [], index.match(/@import[^;]*;/g) || []);
  const foreign = loads.filter(t => /https?:\/\/|\/\/[a-z]/i.test(t) && !/https:\/\/fonts\.(googleapis|gstatic)\.com/.test(t));
  check('H2 everything the page loads is its own or the fonts\': no picture, script, style or frame from another host (' + loads.length + ' loads read)', loads.length >= 10 && foreign.length === 0, foreign.join(' | '));
  check('H3 tally.so is a link and nothing else; no request to resources.premierleague.com or flagcdn.com remains, no preconnect to them', urls.filter(u => /tally\.so/.test(u)).length === 1 && /<a class="btn block" href="https:\/\/tally\.so\/r\/[A-Za-z0-9]+">Claim your spot<\/a>/.test(index) && !/premierleague\.com|flagcdn|pulselive/i.test(index));
  const GONE = [/cardhand|cardcap/, /class="fc[ "]|\.fc[ .{]/, /Sample XI/i, /livewrap|pitchpl|boardsrow|class="sbug"|class="lrow"/, /id="pop"|class="shp"|shpUp/, /const (CARDS|DATA|BADGE|FLAG)\b|tierName|tierNote|bdRows|barCol/, /\b(ELITE|DRAFT SPECIAL|POTM|TOTW)\b/, /black and gold/i, /Ratings that move|Tap any card|The actual cards|Frozen from Matchweek 1|every card design/i, /id="g(Gold|Silver|Spec|Elite|Totw|Potm)"|id="(edgeF|innerF)"/, /#37003C/i, /Saira/i, /data-p="/];
  const left = GONE.filter(re => re.test(index));
  check('G1 the card hand, the Sample XI, the pop-up sheet and their CSS, JS and data are gone (' + GONE.length + ' marks)', left.length === 0, left.map(String).join(' '));
  check('G2 the page is a page again, not a data file: under 40 KB, two scripts after the theme\'s (league-id.js and the form)', index.length < 40 * 1024 && (index.match(/<script\b/g) || []).length === 3, index.length + ' bytes, ' + (index.match(/<script\b/g) || []).length + ' scripts');

  console.log('--- the copy');
  const text = words(index);
  check('C1 the headline is kept', /<h1>Your draft league deserves <em>better than a basic table\.<\/em><\/h1>/.test(index));
  const OFF = [/recap/i, /\bpreviews?\b/i, /\bthe show\b|gameweek show/i, /\bpot\b|\bprizes?\b|\bmoney\b|buy.?in/i, /rivalr/i, /\bderb(y|ies)\b/i, /MOTM|manager of the month/i, /\bratings?\b|\brated\b|\btiers?\b|\bOVR\b/i, /\b(gold|silver|purple|claret)\b/i, /card(s)? (that|turn|colour)/i];
  const said = OFF.filter(re => re.test(text));
  check('C2 no promise of what is off for a new league (recaps, previews, the Show, the pot, named rivalries) and no word about rating tiers or card colours', said.length === 0, said.map(String).join(' '));
  check('C3 FPL only as "FPL Draft", the game the app reads; the Premier League only in the foot\'s not-affiliated line', (text.match(/FPL/g) || []).length >= 2 && (text.match(/FPL(?! Draft\b)/g) || []).length === 0 && (text.match(/Premier League/g) || []).length === 1 && /Not affiliated with the Premier League, its clubs or players\./.test(text));
  const step1 = (index.match(/<div class="step"><b class="t-fig">1<\/b>[\s\S]*?<\/div><\/div>/) || [''])[0];
  check('C4 How Matchweek works, step 1: a team\'s link works too', /<h3>Add your league<\/h3>/.test(step1) && /a link from FPL Draft: your league's, or just your own team's\./.test(step1), step1);
  check('C5 six feature cards, each on a tab of the app (or its Menu), each a heading and one paragraph', (index.match(/<div class="box feat (md|tm|lg|sx|mn)"><span class="t-sec">(Matchday|My team|League|Stats|Menu)<\/span><h3>[^<]+<\/h3><p>[^<]+<\/p><\/div>/g) || []).length === 6 && (index.match(/class="box feat /g) || []).length === 6);
  check('C6 the cards lead with what the product has today: your matchup with a projected score and a win chance, finished matchups you can open, every pair\'s head to head, luck and all-play with their definitions, the transfer scout, light and dark', ['<h3>Your matchup, first</h3>', 'the projected score, your win chance', 'Once the games kick off it shows the score, how many each side has left to play and the projected finish.', '<h3>Finished matchups, opened</h3>', 'opens position by position', '<h3>Every head to head</h3>', 'The series between every pair of managers', '<h3>Luck and all-play, defined</h3>', 'All-play is the share of games you would have won playing every manager every gameweek.', 'Luck is your league points above or below what those scores earned.', '<h3>Transfer scout</h3>', 'free agents', '<h3>Light and dark</h3>', 'The app follows your phone unless you tell it otherwise.'].every(t => index.includes(t)));
  check('C7 a finished matchup is promised from the week the league joins, as the app says of its own log', /Logged from the week your league joins\./.test(index) && /The league’s log starts/.test(read('fplgg/tools/matchweek/src/pages/matchday/past.js')));
  /* the two definitions are the stat sheets' own (src/pages/stats/board.js), so the page cannot drift from the app */
  const board = read('fplgg/tools/matchweek/src/pages/stats/board.js');
  check('C8 the page\'s definitions of all-play and luck are the stat sheets\' own', /def: \(\) => 'The share of games you would have won playing ' \+ I\.allRivals\(\) \+ ' managers every gameweek, a draw counting half\.'/.test(board) && /def: \(\) => 'League points above or below what your scores would have earned against ' \+ I\.allRivals\(\) \+ ' managers every gameweek\.'/.test(board), 'the app\'s wording moved: read the landing\'s Luck and all-play card against it');
  check('C9 no explanatory subtitle under a section heading: each one is followed by its content', (index.match(/<h2 class="sec-h t-sec">[^<]+<\/h2>\s*<(\w+)/g) || []).length === 3 && !(index.match(/<h2 class="sec-h t-sec">[^<]+<\/h2>\s*<(\w+)/g) || []).some(m => /<(p|span|small)$/.test(m)));
  check('C10 the description for search and sharing says what the page says, with no cards that move with form', /<meta name="description" content="Add your FPL Draft league and every manager gets projected scores and win chances, finished matchups you can open, luck and all-play with the working shown, and a transfer scout\. Private beta\.">/.test(index) && !/move with form|live scoreboards|expected points engine/.test(index));
  check('C12 the demo is called the demo (frozen data, as its own banner says), never a live league: two ways to it', !/live league/i.test(text) && /<a class="btn ghost" href="demo\/">See the demo league<\/a>/.test(index) && (index.match(/href="demo\/"/g) || []).length === 2);
  check('C11 no emoji and no ellipsis on the page', !/\p{Extended_Pictographic}|…|\.\.\./u.test(copy(index).replace(/[©®™]/g, '')));

  console.log('--- Open your league: resolve, the busy button, the fall back to parse');
  const formSrc = (index.match(/<script>\s*\/\* Open your league[\s\S]*?<\/script>/) || [''])[0].replace(/<\/?script>/g, '');
  const tick = () => new Promise(r => setImmediate(r));
  /* the form in a vm: a fake document, league-id.js as it is in the repo, then `prep` (a stub of JOIN's resolve, or
     resolve taken away), then the page's own script. Timers are held, so the test fires the 20 s one itself */
  function page(prep) {
    const els = {}, mk = id => els[id] || (els[id] = { id, hidden: id === 'lp-err' || id === 'lp-hint', value: '', textContent: id === 'lp-go' ? 'Open' : '', disabled: false, attrs: {}, on: {}, focused: 0, setAttribute(k, v) { this.attrs[k] = String(v); }, removeAttribute(k) { delete this.attrs[k]; }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, addEventListener(t, f) { this.on[t] = f; }, focus() { this.focused++; } });
    const P = { went: [], timers: [], calls: [], win: {} };
    const win = { document: { getElementById: mk }, location: { assign: u => { P.went.push(u); } }, setTimeout: (f, ms) => { P.timers.push({ f, ms, live: true }); return P.timers.length; }, clearTimeout: n => { if (P.timers[n - 1]) P.timers[n - 1].live = false; }, addEventListener: (t, f) => { P.win[t] = f; } };
    win.window = win;
    const ctx = vm.createContext(win);
    vm.runInContext(read('site/public/league-id.js'), ctx);
    prep(win.MWLeague, P);
    vm.runInContext(formSrc, ctx);
    P.L = win.MWLeague; P.el = mk;
    P.submit = v => { if (v != null) mk('lp-id').value = v; mk('lp-open').on.submit({ preventDefault() { } }); };
    P.type = v => { mk('lp-id').value = v; mk('lp-id').on.input(); };
    P.button = () => mk('lp-go').textContent + (mk('lp-go').disabled ? ' disabled' : '') + (mk('lp-go').attrs['aria-busy'] ? ' busy' : '');
    P.said = () => (mk('lp-err').hidden ? '' : mk('lp-err').textContent);
    return P;
  }
  /* JOIN's contract (brief-wave15.md): resolve(input) answers a Promise of { ok: true, id, via } or { ok: false, why },
     the words for each why in WORDS. `answer` decides what a team's link gets; every call is recorded */
  const stub = answer => (L, P) => {
    ['team-none', 'fpl', 'offline', 'timeout'].forEach(k => { if (!L.WORDS[k]) L.WORDS[k] = 'stub words for ' + k; });
    const parse = L.parse;
    L.resolve = input => { P.calls.push(input); const r = parse(input); if (r.ok) return Promise.resolve({ ok: true, id: r.id, via: 'league' }); if (r.why !== 'team') return Promise.resolve({ ok: false, why: r.why }); return answer(input, P); };
  };
  const LEAGUE_LINK = 'https://draft.premierleague.com/league/777', TEAM_LINK = 'https://draft.premierleague.com/entry/12/event/3';
  check('F0 the page loads league-id.js before the form\'s script, and the form names resolve, parse and the busy word', index.indexOf('<script src="league-id.js"></script>') > 0 && index.indexOf('<script src="league-id.js"></script>') < index.indexOf('/* Open your league') && /MWLeague\.resolve\(v\)/.test(formSrc) && /MWLeague\.parse\(v\)/.test(formSrc) && /<button class="btn" id="lp-go" type="submit">Open<\/button>/.test(index) && /<p class="ways-hint t-meta" id="lp-hint" hidden>Your own team's link works too\.<\/p>/.test(index));
  {
    const P = page(stub(() => Promise.resolve({ ok: true, id: 4242, name: 'A league', team: 'A team', via: 'team' })));
    check('F1 with resolve on the page the line under the field says a team\'s link works', P.el('lp-hint').hidden === false);
    P.submit(LEAGUE_LINK);
    check('F2 a league\'s link goes to resolve, the button busy at once (disabled, aria-busy, "Finding")', P.calls.join() === LEAGUE_LINK && P.button() === 'Finding disabled busy' && P.went.length === 0, P.button() + ' ' + P.calls.join());
    await tick();
    check('F3 resolve\'s answer opens the league\'s own address', P.went.join() === '/l/777/', P.went.join());
  }
  {
    const P = page(stub(() => Promise.resolve({ ok: true, id: 4242, name: 'A league', team: 'A team', via: 'team' })));
    P.submit(TEAM_LINK); P.submit(); P.submit();
    check('F4 a team\'s link: one lookup however often the button is pressed while it runs', P.calls.length === 1 && P.button() === 'Finding disabled busy', String(P.calls.length));
    await tick();
    check('F5 the team\'s league opens: /l/<the league\'s id>/, never the team\'s number', P.went.join() === '/l/4242/' && P.said() === '', P.went.join());
  }
  for (const why of ['team-none', 'fpl', 'offline', 'timeout']) {
    const P = page(stub(() => Promise.resolve({ ok: false, why })));
    P.submit(TEAM_LINK); await tick();
    check('F6 a refusal (' + why + ') is said in MWLeague.WORDS\' words on the field, the button free again, nothing opened', P.went.length === 0 && P.said() === P.L.WORDS[why] && P.said().length > 0 && P.el('lp-id').attrs['aria-invalid'] === 'true' && P.el('lp-id').focused === 1 && P.button() === 'Open' && P.el('lp-hint').hidden === true, P.said() + ' | ' + P.button());
    if (why === 'team-none') { P.type('1'); check('F7 typing again clears the refusal and brings the line under the field back', P.said() === '' && !('aria-invalid' in P.el('lp-id').attrs) && P.el('lp-hint').hidden === false); }
  }
  {
    const P = page(stub(() => Promise.resolve({ ok: false, why: 'a why this page has never heard of' })));
    P.submit(TEAM_LINK); await tick();
    check('F8 a why with no words gets the words for no id, never a blank message', P.said() === P.L.WORDS.none && P.button() === 'Open');
    P.submit('fantasy.premierleague.com/leagues/5/standings'); await tick();
    check('F9 parse\'s own refusals come back through resolve in the same words (a classic link)', P.said() === P.L.WORDS.classic && P.went.length === 0, P.said());
  }
  {
    let late = null;
    const P = page(stub(() => new Promise(done => { late = done; })));
    P.submit(TEAM_LINK); P.type(TEAM_LINK + '0');
    check('F10 typing while a lookup runs lets go of it: the button is free at once', P.button() === 'Open' && P.said() === '');
    late({ ok: true, id: 4242, via: 'team' }); await tick();
    check('F11 and its late answer opens nothing', P.went.length === 0, P.went.join());
  }
  {
    let late = null;
    const P = page(stub(() => new Promise(done => { late = done; })));
    P.submit(TEAM_LINK);
    const t = P.timers.filter(x => x.live);
    check('F12 a lookup that never answers is given 20 seconds', t.length === 1 && t[0].ms === 20000 && P.button() === 'Finding disabled busy', JSON.stringify(P.timers.map(x => x.ms)));
    t[0].f();
    check('F13 then the button is free and the field says so in the words for a timeout', P.button() === 'Open' && P.said() === P.L.WORDS.timeout && P.went.length === 0, P.said());
    late({ ok: true, id: 4242, via: 'team' }); await tick();
    check('F14 an answer after that opens nothing', P.went.length === 0);
  }
  {
    const P = page(stub(() => Promise.resolve({ ok: true, id: 4242, via: 'team' })));
    P.submit(LEAGUE_LINK); await tick();
    check('F15 an answer in time stops the 20 second clock', P.timers.length === 1 && P.timers[0].live === false);
  }
  for (const [name, bad] of [['throws', () => { throw new Error('boom'); }], ['rejects', () => Promise.reject(new Error('boom'))], ['answers nonsense', () => Promise.resolve('yes')], ['answers no promise', () => undefined]]) {
    const P = page((L, P) => { stub(() => null)(L, P); L.resolve = input => { P.calls.push(input); return bad(); }; });
    P.submit(TEAM_LINK); await tick();
    check('F16 a resolve that ' + name + ': a team\'s link says the lookup did not answer, the form stays usable', P.went.length === 0 && P.said() === P.L.WORDS.offline && P.button() === 'Open', P.said() + ' | ' + P.button());
    P.submit(LEAGUE_LINK); await tick();
    check('F17 a resolve that ' + name + ': a league\'s link still opens, read by parse', P.went.join() === '/l/777/', P.went.join());
  }
  {
    const P = page(stub(() => Promise.resolve({ ok: true, via: 'team' })));
    P.submit(TEAM_LINK); await tick();
    check('F18 an answer that says ok without an id opens nothing (never /l/undefined/)', P.went.length === 0 && P.said() === P.L.WORDS.none && P.button() === 'Open', P.went.join());
  }
  {
    let late = null;
    const P = page(stub(() => new Promise(done => { late = done; })));
    P.submit(TEAM_LINK);
    P.win.pageshow({ persisted: false });
    const still = P.button();
    P.win.pageshow({ persisted: true });
    check('F19 back from the league by the browser\'s Back, the page as it was left: the button is free again', still === 'Finding disabled busy' && P.button() === 'Open');
  }
  {
    const P = page(L => { delete L.resolve; });
    check('F20 without resolve on the page the form falls back to parse: no line about a team\'s link', typeof P.L.resolve === 'undefined' && P.el('lp-hint').hidden === true);
    P.submit(LEAGUE_LINK);
    check('F21 without resolve: a league\'s link opens /l/<id>/ at once, as before', P.went.join() === '/l/777/' && P.timers.length === 0, P.went.join());
    P.went.length = 0; P.submit(TEAM_LINK);
    check('F22 without resolve: a team\'s link is answered in parse\'s own words and goes nowhere', P.went.length === 0 && P.said() === P.L.WORDS.team && P.el('lp-id').attrs['aria-invalid'] === 'true' && P.button() === 'Open', P.said());
    P.type('x'); check('F23 without resolve: typing clears it and the line under the field stays away', P.said() === '' && P.el('lp-hint').hidden === true);
  }
  {
    /* a page with no timers and no window events (an old test's bare context): the form still works */
    const els = {}, mk = id => els[id] || (els[id] = { hidden: true, value: '', attrs: {}, on: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, addEventListener(t, f) { this.on[t] = f; }, focus() { } });
    let went = null; const win = { document: { getElementById: mk }, location: { assign: u => { went = u; } } }; win.window = win;
    const ctx = vm.createContext(win); vm.runInContext(read('site/public/league-id.js'), ctx);
    win.MWLeague.resolve = () => Promise.resolve({ ok: true, id: 9, via: 'league' });
    let threw = ''; try { vm.runInContext(formSrc, ctx); mk('lp-id').value = '9'; mk('lp-open').on.submit({ preventDefault() { } }); } catch (e) { threw = String(e && e.message); }
    await tick();
    check('F24 no setTimeout and no window events on the page: nothing throws and the league opens', threw === '' && went === '/l/9/', threw || String(went));
  }

  console.log('--- the docs');
  check('D1 tests/README.md names the script that takes the pictures', /fplgg\/tools\/site\/shots\.js/.test(read('tests/README.md')));

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL the suite threw: ' + (e && e.stack || e)); process.exit(1); });
