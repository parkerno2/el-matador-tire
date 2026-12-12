// Matchday in wave 11, the final design pass (7 Dec 2026; the audit's items 2, 5, 7 and 9 and Parker's brief). This suite
// holds what the Matchday pass built on SYSTEM's kit:
//   - Home is the matchups and nothing else (Parker: "let's just have this be the space to see the matchups, nothing
//     else"): no To do; your matchup the hero, the others in the one order (model.js order: yours first, then the
//     fixture list's);
//   - More by the week's state, filled from the model (model.js moreRows, the content is checked figure by figure in
//     tests/app-look10.js H4): before the deadline In form, Biggest projection, Doubts (the role's chip), the series;
//     live Playing now, Still to come (the points, not the players again), Top scorer so far, Bench points; after the
//     week Top scorer, Score v projection, Bench points, the series; a players row puts its label over the two sides
//     and a side with nobody says None; every player with his club's badge beside his name, and no crest-lane bars down
//     the rows' sides (8 Dec 2026, Parker: "instead of having it be the white and orange bars for each, it should
//     probably be either their image or their club, probably their club");
//   - the Gameweek screen on the one matchup card, each name's record on the line under it (never wrapping on some
//     cards and not others), More shared with Home's;
//   - the Matchup page: your matchup "1 of N", a stack of bounded boxes, one colour rule for every bar between the two
//     sides (the two managers' lanes, you white), the derby's name once (the header), the series a box of its own, the
//     pitch's bubbles readable (13 px, no 4.9 px stamp; the corner says Projected points while every bubble is one),
//     the green live dot kept.
// Plain Node: the engine (core.gen.js) and the real ui.js, palette.js, kit.js and pages run in a vm on the demo's frozen
// tabs, in the states of tests/fixtures/matchday-states.js, with Matchnight on.   node tests/app-matchday11.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const KIT = rd('src/kit.js'), KCSS = rd('src/css/15-kit.css'), MCSS = rd('src/css/20-matchday.css'), HOME = rd('src/pages/matchday/home.js'), GW = rd('src/pages/matchday/gameweek.js'), MU = rd('src/pages/matchday/matchup.js'), MODEL = rd('src/pages/matchday/model.js');
const CORE = rd('core.gen.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + names.substituteCode(CORE, MAP);   /* today's look (the rights-clean switch off); the clean mode is tests/app-clean.js (wave 12) */
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const TEAM = TABS.managers.rows[0].Team;
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const FEED = {
  articles: { allArticles: () => [], isCommishTeam: () => false }, index: { buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { } },
  voices: { pic: () => '', avatar: () => '', VOICES: {} }, showsync: { showSlot: () => null, showNoteHTML: () => '' }, gwarticles: { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },
};
async function boot(state, pal) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TEAM };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' }, documentElement: { getAttribute: k => (k === 'data-pal' ? pal : null) }, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const req = p => { const b = path.basename(p, '.js'); if (/feed\//.test(p)) return FEED[b]; if (!mods[b]) throw new Error('module not loaded: ' + p); return mods[b]; };
  const load = (key, file) => { mods[key] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req); return mods[key]; };
  load('ui', 'ui.js'); load('palette', 'palette.js'); mods.ui.setPalette(mods.palette);
  load('form', 'data/form.js'); load('kit', 'kit.js'); load('model', 'pages/matchday/model.js');
  load('matchup', 'pages/matchday/matchup.js'); load('home', 'pages/matchday/home.js'); load('gameweek', 'pages/matchday/gameweek.js');
  return { mods, ctx, store, D: vm.runInContext('D', ctx), g: n => vm.runInContext(n, ctx) };
}
const n = (h, re) => (h.match(re) || []).length;
const text = h => h.replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const strip = c => c.replace(/\/\*[^]*?\*\//g, '');

(async () => {
  const ST = { pre: S.pre(TABS), locked: S.locked(TABS), live: S.live(TABS), prov: S.prov(TABS), final: S.final(TABS) };
  const WANT = { pre: 'inform,proj,doubts,series', locked: 'inform,proj,doubts,series', live: 'playing,toCome,top,bench', prov: 'top,vsProj,bench,series', final: 'top,vsProj,bench,series' };

  console.log('--- H Home: the matchups and nothing else');
  check('H1 no To do on Home: no block, no style; todo() stays for My team (model.js doubts, the one rank)', !/todoBlock|md-todo|K\.section\('To do'/.test(HOME) && !/\.md-todo/.test(MCSS) && /export function todo\(m\)/.test(HOME) && /export function doubts\(xs\)/.test(MODEL));
  for (const st of Object.keys(ST)) {
    const { mods } = await boot(ST[st], 'matchnight'), M = mods.model, home = mods.home.render(), yi = M.youIndex(), ord = M.order();
    const cards = [...home.matchAll(/<div class="k-mc (hero|cp)[^"]*"(?: id="[^"]*")? data-mx="(\d+)"/g)].map(x => +x[2]);
    check(st + ' H2 one order everywhere: yours first (the hero), then the rest in the fixture list\'s order', ord[0] === yi && JSON.stringify(cards) === JSON.stringify(ord) && !/To do/.test(text(home)), cards.join(','));
    /* More's rows by state, on every card */
    const ids = c => [...c.matchAll(/data-more="([a-zA-Z]+)"/g)].map(x => x[1]);
    const each = ord.map(i => { const c = (home.match(new RegExp('<div class="k-mc [^"]*"(?: id="[^"]*")? data-mx="' + i + '"[^]*?data-md-more="' + i + '"')) || [''])[0]; return ids(c).join(','); });
    const subset = s => { const w = WANT[st].split(','); let k = 0; return s.split(',').filter(Boolean).every(id => { const j = w.indexOf(id, k); if (j < 0) return false; k = j + 1; return true; }); };
    check(st + ' H3 every card\'s More: the rows the state names, in its order (' + WANT[st] + '), a row with nothing on either side left out', each.every(subset) && each.some(s => s === WANT[st] || s === WANT[st].replace(',doubts', '')), each.join(' | '));
    /* 8 Dec 2026: in every state, every player line of More (In form, Biggest projection, Doubts, Top scorer, Top scorer so
       far) carries his club's badge, the club the model handed over being his own */
    { const lines = home.split('<span class="k-xp"').slice(1).map(x => x.split(/<em>(?![A-Z]{3}<)|<span class="k-xr|<a class="k-xf"/)[0]);
      const bad = lines.filter(x => { const c = (/data-open="player:(\d+)"/.exec(x) || [])[1], club = c && (mods.ui.player(c) || {}).Club; return !club || !new RegExp('<span class="sk-cb[^"]*" style="width:18px;height:18px;[^"]*" title="[^"]+"><em>' + club + '</em>').test(x); });
      check(st + ' H13 every player line in More, on every card, wears his own club\'s badge (' + lines.length + ' lines)', lines.length > 0 && !bad.length, bad.slice(0, 2).join(' | ').slice(0, 300)); }
    if (st === 'pre') {
      const hero = (home.match(/<div class="k-mc hero[^]*?data-md-more[^]*?<\/button><\/div>/) || [''])[0];
      check('pre H4 a players row: its label on its own line over the two sides (kit: grid areas), each line a name and its figure or its role chip, a side with nobody None', /<span class="k-xr ln pl" data-more="inform"><span class="k-xs">/.test(hero) && /<em>In form · last 5<\/em>/.test(hero) && /\.k-xr\.pl\{grid-template-columns:minmax\(0,max-content\) minmax\(0,max-content\);justify-content:space-between;grid-template-areas:"e e" "l r";/.test(KCSS) && /\.k-xr\.pl > em\{grid-area:e;/.test(KCSS) && (/data-more="doubts"/.test(home) ? /<span class="k-rt chip warn"|<span class="k-rt chip bad"|<span class="k-rt chip"/.test(home.split('data-more="doubts"')[1]) : true));
      const K = mods.kit, cr = K.matchupCard({ i: 9, href: '#/x', mine: false, kicker: '', L: { team: TEAM, name: 'A' }, R: { team: 'Nobody', name: 'B' }, num: { l: '1.0', r: '2.0', kind: 'proj' }, win: null, live: null, ph: 'pre', more: { rows: { doubts: { l: [{ name: 'Saka', code: '1', role: { key: 'doubt', label: 'Doubt 75%', why: 'Knock', chance: 75 } }], r: [] } } } }, { open: true });
      check('pre H5 the kit\'s players row: a role puts its chip where the figure goes (mirrored on the right), an empty side says None, quiet', cr.includes('<span class="k-xs"><span class="k-xp" data-open="player:1" role="button" tabindex="0"><span class="k-xpn"><b class="t-lab">Saka</b></span><span class="k-rt chip warn" title="Doubt 75%: Knock">DOUBT 75%</span></span></span><em>Doubts</em><span class="k-xs r"><span class="k-xn t-meta">None</span></span>'), (cr.match(/<span class="k-xr ln pl"[^]*?<\/em>[^]*?<\/span><\/span>/) || [''])[0]);
      /* 8 Dec 2026: every player in More carries his club's badge beside his name, handed over by the model */
      const rowsOf = i => M.moreRows(M.mx(i)).rows, pls = ord.flatMap(i => Object.values(rowsOf(i)).filter(r => Array.isArray(r.l) || Array.isArray(r.r)).flatMap(r => (r.l || []).concat(r.r || [])));
      const clubOf = c => (mods.ui.player(c) || {}).Club;
      check('pre H9 the model hands over each More player\'s club (In form, Biggest projection, Doubts): his own club, on every card', pls.length >= 8 && pls.every(p => p.club && p.club === clubOf(p.code)), pls.filter(p => !p.club || p.club !== clubOf(p.code)).map(p => p.name + ' ' + p.club).join(', '));
      /* each player line: from its k-xp to the next one or the end of its side (a side ends "</span></span><em>" on the
         left, "</span></span></span>" on the right, after the badge's own close) */
      const xps = home.split('<span class="k-xp"').slice(1).map(x => x.split(/<em>(?![A-Z]{3}<)|<span class="k-xr|<a class="k-xf"/)[0]);
      const onLine = xps.filter(x => /^[^>]*><span class="k-xpn"><span class="sk-cb[^"]*"[^>]*title="[^"]+"><em>[A-Z]{3}<\/em>(?:<img [^>]*>)?<\/span><b class="t-lab">[^<]+<\/b><\/span>/.test(x) || /<span class="k-xpn"><b class="t-lab">[^<]+<\/b><span class="sk-cb[^"]*"[^>]*title="[^"]+"><em>[A-Z]{3}<\/em>(?:<img [^>]*>)?<\/span><\/span><\/span>/.test(x));
      check('pre H10 every player line on every card wears his club\'s badge beside his name (the kit\'s clubBadge at 18 px: the badge, the club\'s code when it is missing), on the card\'s outer side: left of the name on the left, right of it on the right', xps.length === pls.length && onLine.length === xps.length && n(home, /<span class="sk-cb[^"]*" style="width:18px;height:18px;/g) === pls.length, xps.length + ' lines, ' + onLine.length + ' with a badge, ' + pls.length + ' players');
      const crR = K.matchupCard({ i: 9, href: '#/x', mine: false, kicker: '', L: { team: TEAM, name: 'A' }, R: { team: 'Nobody', name: 'B' }, num: { l: '1.0', r: '2.0', kind: 'proj' }, win: null, live: null, ph: 'pre', more: { rows: { inform: { l: [{ name: 'Saka', fig: '32', code: '1', club: 'ARS' }], r: [{ name: 'Palmer', fig: '41', code: '2', club: 'CHE' }] } } } }, { open: true });
      check('pre H11 the kit: p.club draws the badge, before the name on the left and after it on the right, the badge and the name held together (k-xpn) and the figure on the line', /<span class="k-xp" data-open="player:1" role="button" tabindex="0"><span class="k-xpn"><span class="sk-cb[^"]*"[^>]*title="[^"]*"><em>ARS<\/em>(?:<img [^>]*>)?<\/span><b class="t-lab">Saka<\/b><\/span><b class="t-sfig">32<\/b><\/span>/.test(crR) && /<span class="k-xp" data-open="player:2" role="button" tabindex="0"><b class="t-sfig">41<\/b><span class="k-xpn"><b class="t-lab">Palmer<\/b><span class="sk-cb[^"]*"[^>]*title="[^"]*"><em>CHE<\/em>(?:<img [^>]*>)?<\/span><\/span><\/span>/.test(crR), (crR.match(/data-more="inform">[^]*?<\/em>/) || [''])[0].slice(0, 400));
    }
    if (st === 'live') {
      const i = yi, m = M.mx(i), hero = (home.match(/<div class="k-mc hero[^]*?data-md-more[^]*?<\/button><\/div>/) || [''])[0];
      check('live H6 Still to come is the points still to come (hpLiveSplit), not the players to play again (the table\'s To play has them)', hero.includes('<b class="n">+' + M.f1(Math.max(0, m.tl.split.rem)) + '</b><em>Still to come</em>') || hero.includes('<b class="n lo">+' + M.f1(Math.max(0, m.tl.split.rem)) + '</b><em>Still to come</em>'), M.f1(m.tl.split.rem));
      check('live H7 Top scorer so far: one a side, a tie on points to the higher BPS (model.js topOf)', /const bpsOf = x => num\(x\.row && x\.row\.BPS\);/.test(MODEL) && /b\.pts - a\.pts \|\| bpsOf\(b\) - bpsOf\(a\)/.test(MODEL) && n((hero.match(/data-more="top">[^]*?<\/span><\/span><\/span>/) || [''])[0], /class="k-xp"/g) <= 2);
    }
  }
  /* 8 Dec 2026: the crest-lane bars down both sides of More's rows went (the crests above say whose side is whose) */
  check('H8 no crest-lane bars down More\'s rows: no tab drawn on a More line (.k-xr.ln, no ::before or ::after), no lane colour read inside the well', !/\.k-xr[^{,]*::(before|after)/.test(KCSS) && !/\.k-x[rspn][^{}]*\{[^}]*--mc[LR]/.test(KCSS) && /\.k-xt\{display:block;padding:10px 16px 0;/.test(KCSS));
  const UIJ = rd('src/ui.js');
  check('H12 the badge sits with the name (centred on the 22 px line) and a chip or a figure that goes under the name starts where the name does; UI.fitMore stacks a side when a chip or a figure wraps, so the side reads one way', /\.k-xpn\{display:inline-flex;align-items:baseline;gap:6px;min-width:0\}/.test(KCSS) && /\.k-xpn \.sk-cb\{align-self:center\}/.test(KCSS) && /\.k-xs\.stk \.k-xp > :not\(\.k-xpn\)\{margin-left:24px\} \.k-xs\.r\.stk \.k-xp > :not\(\.k-xpn\)\{margin-left:0;margin-right:24px\}/.test(KCSS) && /export const MORE_BADGE = 18;/.test(KIT) && /const a = x\.querySelector\('\.t-lab'\), b = x\.querySelector\('\.k-rt'\) \|\| x\.querySelector\(':scope > \.t-sfig'\);/.test(UIJ));

  console.log('--- G the Gameweek screen on the one card');
  {
    const { mods } = await boot(ST.live, 'matchnight'), M = mods.model, gw = mods.gameweek.render([]);
    check('G3 the Gameweek screen\'s More is Home\'s: every player line with his club\'s badge, no crest-lane bars (8 Dec 2026)', n(gw, /<span class="k-xp"/g) > 0 && n(gw, /<span class="k-xp"/g) === n(gw, /<span class="sk-cb[^"]*" style="width:18px;height:18px;/g));
    check('G1 the one card (kit.js matchupCard, compact, opt.rec), no full row; More shared with Home (the one OPEN)', /K\.matchupCard\(M\.rowData\(M\.mx\(i\)\), \{ rec: true, open: OPEN\.has\(i\) \}\)/.test(GW) && /import \{ OPEN \} from '\.\/home\.js';/.test(GW) && !/matchupRow/.test(GW) && n(gw, /<div class="k-mc cp/g) === M.gwFx().length && !/class="k-mr[ "]/.test(gw));
    check('G2 each name\'s record on the line under it on every card (a column, never a wrap on some), a quiet figure; yours lifted as Home\'s hero', /\.md-gameweek \.k-mc\.cp \.k-mr-t > \.k-nm\{flex-direction:column;/.test(MCSS) && /\.md-gameweek \.k-mc\.cp \.k-mr-t\.r > \.k-nm\{align-items:flex-end\}/.test(MCSS) && /\.md-gameweek \.k-mc\.cp \.k-nm > \.t-sfig\{color:var\(--tx2\)\}/.test(MCSS) && /\.md-gameweek \.k-mc\.cp\.mine\{background:var\(--lit\),var\(--mine-bg\);box-shadow:var\(--e2\)\}/.test(MCSS) && /^<div class="k-mc cp mine/.test(gw.slice(gw.indexOf('<div class="k-mc cp'))));
  }

  console.log('--- M the Matchup page');
  for (const st of ['pre', 'live', 'final']) {
    const { mods, g } = await boot(ST[st], 'matchnight'), M = mods.model, K = mods.kit, MUm = mods.matchup, i = M.youIndex(), m = M.mx(i);
    MUm.ST.view = 'h2h'; MUm.ST.at = i; MUm.ST.side = 'L'; MUm.ST.open.clear();
    const h = MUm.render([String(i)]);
    const style = '--mcL:' + K.lane(m.L) + ';--mcR:' + K.lane(m.R) + ';';
    check(st + ' M1 "1 of ' + M.gwFx().length + '": your matchup first in the arrows\' walk', h.includes('<span class="t-meta"><b>1 of ' + M.gwFx().length + '</b></span>'));
    check(st + ' M2 one colour rule: the page carries the two lanes (you white), which the header\'s win bar, the pinned bar, the series, still to come and the numbers all read; no bar on the page is you v them or leader v trailer', h.startsWith('<div class="md-mu" style="' + style + '">') && K.lane(m.L) === 'var(--you)' && /\.md-mu \.k-pin \.k-wb i:first-child,\.md-ser-b \.k-wb i:first-child,\.md-stats \.k-wb i:first-child\{background:var\(--mcL\)\}/.test(MCSS) && /\.md-mu \.k-pin \.k-wb i:last-child,\.md-ser-b \.k-wb i:last-child,\.md-stats \.k-wb i:last-child\{background:var\(--mcR\)\}/.test(MCSS) && /\.md-sb\.l\{--c:var\(--mcL\)\} \.md-sb\.r\{--c:var\(--mcR\)\}/.test(MCSS) && !/\.md-sb\.(you|them|lead|trail)/.test(MCSS) && !/class="md-sb (you|them|lead|trail)/.test(h));
    const boxes = [...h.matchAll(/<section class="k-box md-bx([^"]*)"(?: aria-label="([^"]*)")?>(?:<header class="k-box-h"><h2 class="t-sec">([^<]*)<\/h2>|<button type="button" class="md-fold[^>]*><h2 class="t-sec">([^<]*)<\/h2>)?/g)].map(x => (x[3] || x[4] || x[2] || '').trim());
    const want = ['Head to head', 'Bench'].concat(m.ph === 'live' ? ['Still to come'] : []).concat(['In form', 'Series', m.ph === 'pre' || m.ph === 'locked' ? 'Why ' + Math.max(m.win.l, m.win.r) + '%' : 'Match stats']);
    check(st + ' M3 a stack of bounded boxes: ' + want.join(', '), JSON.stringify(boxes) === JSON.stringify(want), boxes.join(' | '));
    check(st + ' M4 the derby\'s name once, the header\'s eyebrow (not over the series again)' + (m.derby ? ' (' + m.derby + ')' : ''), !m.derby || n(text(h.replace(/<div class="k-pin"[^]*?<\/div><\/div>/, '')), new RegExp(m.derby, 'g')) === 1);
    MUm.ST.view = 'pitch';
    const p = MUm.render([String(i)]), allPj = m.tl.players.every(x => !x.started);
    /* wave 16: the likely eleven's label is the kit's chip (xiChip) and it shows until the deadline, whether or not last week's lineup is in the Rosters tab (it was text, shown only when no lineup had been read) */
    check(st + ' M5 the pitch\'s corner: LIKELY XI until the deadline, Projected points while every bubble is a projection' + (allPj ? ' (it is)' : ' (not now)'), /<span class="chip k-xic" role="note" aria-label="Likely eleven until the deadline">LIKELY XI<\/span>/.test(p) === (m.ph === 'pre') && /<span class="md-pkp">Projected points<\/span>/.test(p) === allPj);
    MUm.ST.view = 'h2h';
  }
  /* the wave 11 review: the names on this pitch and in head to head sized as on My team's (--nl, up to 11.5 px); no other
     plate rule but the bubble's */
  { const NM = /\.md-tk \.fc \.nm,\.k-hh \.fc \.nm\{top:65\.5%;left:4%;right:4%;font-size:min\(11\.5px,16\.5cqw,calc\(132cqw \/ var\(--nl,10\)\)\);line-height:1\.15\}\n\.md-tk \.fc \.meta,\.k-hh \.fc \.meta\{top:82%\}/;
  check('M6 the Plates keep their character, their figures readable: the pitch bubble\'s figure 13 px (it was 13.5% of a 64 px card, 8.6 px), the 4.9 px stamp left off; the names sized to the card as on My team (the wave 11 review); no other plate rule', /\.md-tk \.fc\.mini \.pts b\{font-size:13px;line-height:15px\}/.test(MCSS) && /\.md-tk \.fc\.mini \.pts i\{display:none\}/.test(MCSS) && NM.test(strip(MCSS)) && !/\.fc[^{]*\.(nm|face|meta|rt)\b[^{]*\{/.test(strip(MCSS).replace(NM, ''))); }
  check('M7 the green live dot stays on the pitch\'s minute and in Head to head', /\(st\.live \? K\.LIVE_DOT : ''\)/.test(MU) && /\(s\.when\.live \? LIVE_DOT : ''\)/.test(KIT));

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
