// Matchday after the redesign of 4 Dec 2026 (Parker: "be more drastic"; pages repeated one figure in several forms and
// gave the space to the wrong things). Three screens built on the kit (src/kit.js): Home, the Matchup page, the
// Gameweek screen. This suite holds the rules of that design:
//   - one home per figure: the projected score, the live score, the win chance, the draw and the players to play are
//     in the matchup header (and in the compact row elsewhere), nowhere else on the page;
//   - the deadline and the week's state are the app bar's pill alone;
//   - a FormStrip (position and the last five results, from teamForm) for every team on every screen;
//   - Head to head is the Matchup page's first view (Parker, 5 Dec 2026): both XIs on a position spine, the card on each
//     side without its bubble, the figure as plain type (the engine's projection or points), a blank slot where the
//     formations differ, a subtotal per line, the bench under it in sub order; Pitch stays one tap away, your XI first,
//     one XI at a time, the chip under a card the opponent with his badge; In form carries the last-five form chips
//     (playerForm(code, 5));
//   - In form is inForm(codes, { n: 5, limit: 3 }) for each side;
//   - the old addresses still land; colours are tokens.
// Plain Node: the whole engine (core.gen.js) and the real ui.js, kit.js, data/form.js and pages/matchday/*.js run in a
// vm on the demo's frozen tabs, put into two states by tests/fixtures/matchday-states.js: before the deadline, and
// live (the first kick-off slot finished, the second on).   node tests/app-matchday-dedupe.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const SRC = {}; ['home', 'matchup', 'gameweek', 'model'].forEach(n => { SRC[n] = rd('src/pages/matchday/' + n + '.js'); });
SRC.page = rd('src/pages/matchday.js'); SRC.kit = rd('src/kit.js');
const CSS = { kit: rd('src/css/15-kit.css'), md: rd('src/css/20-matchday.css') };
const CORE = rd('core.gen.js');
const L = require(path.join(MW, 'tools/league.js'));
/* the demo's league in front of the engine, as fplgg/tools/demo/build-demo.js writes it: the fictional names its tabs carry */
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP, { clean: false })) + names.substituteCode(CORE, MAP);   /* today's look (the rights-clean switch off); the clean mode is tests/app-clean.js (wave 12) */
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const TEAM = TABS.managers.rows[0].Team;
const fileOf = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* an ES module as a function body: imports become lookups, exports a returned object */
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
  voices: { pic: () => '', avatar: () => '', VOICES: {} }, showsync: { showSlot: () => null, showNoteHTML: () => '' }, gwarticles: { newest: () => null, newestPreview: () => null, linesHTML: () => '', gwArticles: () => '' },   /* the Feed cut, 5 Dec 2026 */
};
/* the app on one state */
async function boot(state) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TEAM };
  const ctx = { console: { log() { }, warn() { }, error: console.error }, Date: FD, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout, clearTimeout, Intl, RegExp, Error, Infinity, NaN, Symbol,
    window: {}, document: { createElement: () => ({ remove() { } }), head: { appendChild() { } }, body: { getAttribute: () => 'gw' }, querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); } }, navigator: {}, location: { search: '', hash: '' } };
  vm.createContext(ctx);
  vm.runInContext(ENGINE, ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const req = p => { const b = path.basename(p, '.js'); if (/feed\//.test(p)) return FEED[b]; if (!mods[b]) throw new Error('module not loaded: ' + p); return mods[b]; };
  const load = (key, file) => { mods[key] = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req); return mods[key]; };
  load('ui', 'ui.js'); load('form', 'data/form.js'); load('kit', 'kit.js'); load('model', 'pages/matchday/model.js');
  load('matchup', 'pages/matchday/matchup.js'); load('home', 'pages/matchday/home.js'); load('gameweek', 'pages/matchday/gameweek.js'); load('past', 'pages/matchday/past.js'); load('matchday', 'pages/matchday.js');   /* past.js: wave 14 */
  return { mods, ctx, D: vm.runInContext('D', ctx), g: n => vm.runInContext(n, ctx) };
}
/* what a reader sees: the pinned bar is the header's own stand-in once it scrolls away (aria-hidden), tags and the
   label-only attributes go */
const noPin = h => h.replace(/<div class="k-pin"[^]*?<\/div><\/div>/, ' ');
const seen = h => noPin(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/ onerror="[^"]*"/g, '').replace(/<\/span><i>-<\/i><span[^>]*>/g, '-').replace(/<[^>]+>/g, ' ').replace(/⁠/g, '').replace(/&nbsp;| /g, ' ');
const text = h => seen(h).replace(/\s+/g, ' ');
/* a figure as its own token (41.9 is not inside 141.9 or 41.95) */
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* a figure counts where it stands as itself. A signed amount is another figure ("+41.7 Still to come" beside a
   projection of 41.7, the day a side has nobody on the pitch yet), and a score is not the tail of a record ("0-7" in
   "10-0-7" on the same card). The snapshot of 29 Dec 2026 was the first to carry both, and the release gate went red
   on it (BUGS #65): these checks count duplicates of one figure, never two figures that happen to agree. */
const count = (h, tok) => (seen(h).match(new RegExp('(?<![\\d.+\u2212])' + esc(tok) + '(?!\\.?\\d)', 'g')) || []).length;
const countSc = (h, tok) => (seen(h).match(new RegExp('(?<![\\d.-])' + esc(tok) + '(?![\\d.-])', 'g')) || []).length;
const countT = (h, re) => (text(h).match(re) || []).length;
const n = (h, re) => (h.match(re) || []).length;
const strips = h => n(noPin(h), /class="k-fs( r)?" role="img"/g);
/* a block runs to the next section, the next bounded box (wave 11: the Matchup page is a stack of them) or the fold */
const block = (h, cls) => { const i = h.indexOf('class="' + cls); if (i < 0) return ''; const j = h.indexOf('<div class="k-sec"', i), k = h.indexOf('<button type="button" class="md-fold', i), b = h.indexOf('<section class="k-box', i); const e = [j, k, b].filter(x => x > 0).sort((a, b2) => a - b2)[0]; return h.slice(i, e > 0 ? e : h.length); };

(async () => {
  console.log('--- N one name per concept, and what is gone (the sources)');
  const ALLSRC = Object.values(SRC).join('\n').replace(/\/\*[^]*?\*\//g, '');
  check('N1 the forecast is Projected or proj: no Predicted, no "Proj final", no "Projected final"', !/Predicted|PREDICTED|predicted|Proj final|PROJ FINAL|Projected final/.test(ALLSRC));
  check('N2 players yet to kick off are "to play"; the record is not restated (no W-D-L line outside the live table\'s column head)', !/still to play|Won-drawn-lost/.test(ALLSRC) && n(ALLSRC, /W-D-L/g) === 1 && /<span>W-D-L<\/span>/.test(SRC.gameweek));
  check('N3 no chip row, no sub-tabs, no pills, no team bars, no totals row, no tiles: the old screens\' parts are gone from the code and the CSS', !/md-fxs|data-md-tab|UI\.pills|md-tb\b|md-tbs|md-tot|md-now|md-tiles2|md-hero|md-ac\b|md-tl\b|md-grid/.test(ALLSRC.replace(/id: 'md-hero'/, '')) && !/\.md-fxs|\.md-tbs|\.md-tot|\.md-now|\.md-tb\{|\.md-ac\{|\.md-tl\{|\.md-big|\.md-seg/.test(CSS.md));
  check('N4 no em or en dash and no emoji in the Matchday modules, the kit or their CSS', !/[–—]|[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(Object.values(SRC).join('') + CSS.kit + CSS.md));
  const hex = /#[0-9a-fA-F]{3,8}\b/g, tokenBlocks = CSS.md.replace(/\.md\{[^}]*\}/g, '');
  check('N5 colour is tokens: no hex in 15-kit.css, none in 20-matchday.css outside its two token blocks, none in the modules', !hex.test(CSS.kit.replace(/\/\*[^]*?\*\//g, '')) && !(tokenBlocks.replace(/\/\*[^]*?\*\//g, '').match(hex) || []).length && !(ALLSRC.match(/['"=:(]#[0-9a-fA-F]{3,8}\b/g) || []).length, (tokenBlocks.replace(/\/\*[^]*?\*\//g, '').match(hex) || []).concat(ALLSRC.match(/['"=:(]#[0-9a-fA-F]{3,8}\b/g) || []).join(' '));
  /* design D (7 Dec 2026): a manager's colour is an accent (a stat row's tab, his half of a win bar, the faint wash on your card), read once through the kit's lane(); still no glow, no pairCols */
  check('N6 team colours stay on crests and the kit\'s accents: no glow, no pairCols, no UI.tc or UI.wbar; teamColors read in one place, kit.js lane()', !/UI\.glow|pairCols|UI\.tc\(|UI\.wbar/.test(ALLSRC) && n(ALLSRC, /teamColors/g) === 1 && /export function lane\(team\) \{[^}]*UI\.teamColors\(team\)/.test(SRC.kit));
  check('N7 the palette tokens come from 01-tokens.css (no Matchday override), and the win bar reads them by role', !/\.md\{[^}]*--bar-you/.test(CSS.md) && /\.k-wb i\.you\{background:var\(--bar-you\)\} \.k-wb i\.them\{background:var\(--bar-them\)\}/.test(CSS.kit) && /\.k-wb i\.lead\{background:var\(--bar-lead\)\} \.k-wb i\.trail\{background:var\(--bar-trail\)\}/.test(CSS.kit));   /* the leader v the trailer (the second review, 5 Dec 2026) */
  check('N8 form means the last five everywhere: FORM_N is 5 and every caller passes it', /export const FORM_N = 5;/.test(SRC.kit) && /playerForm\(code, FORM_N\)/.test(SRC.kit) && /teamForm\(team, FORM_N\)/.test(SRC.kit) && /inForm\(T\.xi\.map\(p => p\.Code\), \{ n: K\.FORM_N, limit: 3 \}\)/.test(SRC.matchup));

  for (const st of ['pre', 'live']) {
    const state = S[st](TABS), A = await boot(state), { mods, D } = A, M = mods.model, K = mods.kit, F = mods.form;
    const i = M.youIndex(), m = M.mx(i), f1 = M.f1, TEAMS = Object.keys(A.g('TEAMS')), SHORT = A.g('SHORTOF'), FIRST = A.g('FIRSTOF');
    const pj = [f1(m.tl.proj), f1(m.tr.proj)], pjPair = pj[0] + '-' + pj[1], each = v => pj.filter(x => x === v).length, sc = m.sl + '-' + m.sr;
    const others = M.gwFx().map((f, k) => k).filter(k => k !== i).map(M.mx);
    console.log('--- ' + st + ': GW' + D.gw + ' at ' + state.now.toISOString() + ', ' + m.L + ' v ' + m.R + ' (' + m.ph + '), projected ' + pjPair + (st === 'live' ? ', score ' + sc : ''));
    check(st + ' 0 the state is the one asked for, with a projection and a win chance, you on the left', m.ph === st && M.hasProj() && !!m.win && i >= 0 && m.mine && m.L === TEAM, m.ph);
    const pill = K.statePill(), stateWords = /DEADLINE|Deadline|LOCKED|PROVISIONAL|PROJECTED|\bLIVE\b|FULL TIME|\bin \d+ (hours|days|min)|\bin \d+h /;
    /* wave 11: the compact pill (the lock for the word; within 24 hours the time without the day), Home's says DEADLINE */
    check(st + ' 1 the pill carries the state' + (st === 'pre' ? ': the deadline\'s time (its day beyond 24 hours) and countdown, Home\'s with the word' : ''), st === 'pre' ? /class="k-lock"/.test(pill) && /<span class="k-pa">(?:[A-Z]{3} )?\d/.test(pill) && /aria-label="Deadline /.test(pill) && /<em>DEADLINE<\/em>/.test(K.statePill({ full: true })) : /LIVE/.test(pill) && /class="state k-pill live"/.test(pill), text(pill));
    const formOk = (h, teams) => teams.every(t => { const lab = (F.teamForm(t, 5).map(r => r.res).join(' ')); return noPin(h).includes('last ' + F.teamForm(t, 5).length + ': ' + lab + '"'); });

    /* ----- Home ----- */
    const home = mods.home.render(), hero = (home.match(/<div class="k-mc hero[^]*?data-md-more[^]*?<\/button><\/div>/) || [''])[0];   /* design D: the kit's matchupCard */
    check(st + ' H1 your matchup is one card, its top a link to the Matchup page, you on the left, each side named by its manager (Parker, 4 Dec: "Parker v Nate")', !!hero && hero.includes('<a class="k-mc-top" href="#/matchday/matchup/' + i + '"') && n(home, /class="k-mc hero/g) === 1 && hero.indexOf('<b class="t-name">' + FIRST(m.L) + '</b>') > 0 && hero.indexOf('<b class="t-name">' + FIRST(m.L) + '</b>') < hero.indexOf('<b class="t-name">' + FIRST(m.R) + '</b>') && />You</.test(hero) && !((hero.match(/<a class="k-mc-top"[^]*?<\/a>/) || [''])[0]).includes('>' + SHORT[m.L] + '<'));   /* the card's top (wave 11: More names players, and the demo has a Wirtz) */
    if (st === 'pre') check('pre H2 the projected score once on Home, in your card, labelled Projected', count(home, pjPair) === 1 && count(hero, pjPair) === 1 && countT(hero, /Projected/g) === 1, String(count(home, pjPair)));
    else check('live H2 the live score once, the projection and the players to play once a side, all in your card\'s table (design D: "3 TO PLAY 3", "29.6 PROJECTED 31.2")', countSc(hero, sc) === 1 && pj.every(v => count(hero, v) === each(v)) && new RegExp('>' + m.tl.toPlay.length + '</b><em>To play</em><b class="n( lo)?">' + m.tr.toPlay.length + '<').test(hero) && new RegExp('>' + pj[0] + '</b><em>Projected</em><b class="n( lo)?">' + pj[1] + '<').test(hero), text(hero).slice(0, 160));
    const dr = m.win.d >= 10 ? 1 : 0;   /* the draw has its own line at 10% or more (5 Dec 2026) */
    check(st + ' H3 the win chance once a matchup: in your card\'s table, labelled, one bar; on each other card in its foot (its table, More, has its own); no draw figure on Home (the Matchup page\'s header has it)', n(hero, /class="k-wb"/g) === 1 && hero.includes('>' + m.win.l + '%</b><em>Win chance</em>') && hero.includes('>' + m.win.r + '%<') && others.filter(o => o.win).every(o => { const c = (home.match(new RegExp('<div class="k-mc cp[^"]*" data-mx="' + o.i + '"[^]*?data-md-more[^]*?</button></div>')) || [''])[0]; return n(c, /class="k-wb"/g) === 2 && c.includes('class="k-ft-w"') && c.includes('>' + o.win.l + '%<'); }) && !/draw \d+%/.test(text(home)));
    check(st + ' H4 a FormStrip for every team on Home, each the team\'s own last five', strips(home) === TEAMS.length && formOk(home, TEAMS), String(strips(home)));
    check(st + ' H5 the other matchups are compact cards (k-mc cp), each opening its matchup from its top and expanding in place; yours is not repeated', n(home, /<div class="k-mc cp/g) === others.length && others.every(o => home.includes('data-mx="' + o.i + '"') && home.includes('<a class="k-mc-top" href="#/matchday/matchup/' + o.i + '"') && home.includes('data-md-more="' + o.i + '"')) && !/class="k-mc cp[^"]* mine/.test(home));
    check(st + ' H6 the deadline and the state are the pill\'s alone: none of it in the page body', !stateWords.test(text(home)), (text(home).match(stateWords) || [''])[0]);
    const todo = mods.home.todo(m), todoHTML = block(home, 'md-todo');
    if (st === 'pre') {
      const want = m.tl.players.filter(x => { const r = F.playerRole(x.code); return r && r.key !== 'starter'; });
      /* with nobody of yours in doubt the row is either absent or, when the other side has a doubt, there with "None" on
         your side (the snapshot of 25 Dec 2026 was the first with a followed eleven of plain starters) */
      /* wave 11 (Parker: "let's just have this be the space to see the matchups, nothing else"): no To do on Home; todo()
         still lists them for My team's Lineup, and your card's More carries the Doubts row: the XI as picked, each with
         the role's chip */
      const picked = m.tl.xiL.map(M.pl).filter(x => { const r = F.playerRole(x.code); return r && r.key !== 'starter'; }), dRow = (hero.match(/<span class="k-xr ln pl" data-more="doubts">[^]*?<em>Doubts<\/em>/) || [''])[0];
      check('pre H7 no To do on Home (it is My team\'s); todo() still lists your starters who are not plain starters; your card\'s Doubts row names the XI as picked whose role is not a plain starter, each with the role\'s chip', todo.length === want.length && !todoHTML && !/To do/.test(text(home)) && (picked.length ? picked.every(x => dRow.includes('data-open="player:' + x.code + '"') && dRow.includes('>' + K.roleWord(F.playerRole(x.code)) + '</span>')) && n(dRow, /class="k-xp"/g) === picked.length : (!dRow || (/<span class="k-xn t-meta">None<\/span>/.test(dRow) && n(dRow, /class="k-xp"/g) === 0))), picked.map(x => x.p.Player + ' ' + K.roleWord(F.playerRole(x.code))).join(', ') || 'none');
      check('pre H8 no live blocks before kick-off', !/Playing now|If it ended now/.test(text(home)));
    } else {
      const pn = mods.home.playingNow(m);
      check('live H7 no To do once the lineups are locked', !todo.length && !/To do/.test(text(home)));
      check('live H8 Playing now leaves Home (Parker\'s change 2): no strip of players; each card\'s More counts who is on, the engine\'s own players on the pitch; If it ended now once under your card, a link to the Gameweek screen, when it is not where you are', n(home, /class="md-pnc /g) === 0 && !/>Playing now<\/h2>/.test(home) && pn.length === m.tl.playing.length + m.tr.playing.length && new RegExp('>' + m.tl.playing.length + '</b><em>Playing now</em><b class="n( lo)?">' + m.tr.playing.length + '<').test(hero) && (() => { const r = M.liveTable().find(x => x.t === m.me), moved = !!r && r.pos !== r.was; return countT(home, /If it ended now/g) === (moved ? 1 : 0) && (!moved || (/<a class="md-ien t-meta" href="#\/matchday\/gameweek">/.test(home) && home.includes('<div class="md-you ft">'))); })(), pn.length + ' on');
    }

    /* ----- Matchup: head to head (the default), pitch (yours, theirs) ----- */
    check(st + ' M0 the page opens on Head to head; the switch reads Head to head | Pitch, and the you or them switch belongs to the pitch', mods.matchup.ST.view === 'h2h' && (() => { const h = mods.matchup.render([String(i)]); return /data-md-view="h2h" aria-selected="true"[^>]*>Head to head<\/button><button type="button" role="tab" data-md-view="pitch" aria-selected="false">Pitch</.test(h) && !/data-md-side=/.test(h) && !/data-md-view="list"/.test(h) && h.includes('class="md-hh"') && !h.includes('class="md-pitch"'); })());
    const ST = mods.matchup.ST; ST.open.clear();
    const views = [['h2h', 'L'], ['pitch', 'L'], ['pitch', 'R']];
    for (const [view, side] of views) {
      ST.view = view; ST.at = i; ST.side = side;
      const h = mods.matchup.render([String(i)]), t = text(h), tag = st + ' ' + view + (view === 'pitch' ? ' ' + side : '');
      const head = (h.match(/<header class="k-mh[^]*?<\/header>/) || [''])[0];
      if (st === 'pre') check(tag + ' M1 the projected score once, in the header', count(h, pjPair) === 1 && count(head, pjPair) === 1 && pj.every(x => count(h, x) === each(x)), pjPair + ' x' + count(h, pjPair) + ', ' + pj.map(x => x + ' x' + count(h, x)).join(', '));
      else check(tag + ' M1 the live score once, the projection once a side, players to play once a side, all in the header', countSc(head, sc) === 1 && n(h, /class="k-mh-s"/g) === 1 && pj.every(x => count(h, x) === each(x)) && countT(h, /\d+ to play/g) === 2 && countT(head, /\d+ to play/g) === 2, sc + ', ' + pj.map(x => x + ' x' + count(h, x)).join(', ') + ', to play x' + countT(h, /\d+ to play/g));
      check(tag + ' M2 one win chance (two figures and the bar), in the header; the draw small under it at 10% or more (' + m.win.d + '%)', n(noPin(h), /class="k-mh-w"/g) === 1 && countT(h, /draw \d+%/g) === (m.win.d >= 10 ? 1 : 0) && (m.win.d < 10 || /class="k-mh-d t-meta">draw <b>\d+%/.test(head)));
      { const FN = A.g('FIRSTOF'), nm = t => (head.match(new RegExp('<b class="k-mh-n t-lab">([^<]*(?:<br>[^<]*)?)</b></span><span class="k-nm k-mh-m"><span class="t-meta">' + mods.ui.esc(FN(t)) + '</span>')) || [])[1];
        check(tag + ' M3a the header names each team in full with its manager under it (Parker, 4 Dec), in a box two lines tall; a name of two words or more on two lines split where they come out most even, a one-word name on one (6 Dec)', [m.L, m.R].every(t => { const h1 = nm(t); if (h1 === undefined) return false; const words = t.trim().split(/\s+/), lines = h1.split('<br>');
          return h1.replace('<br>', ' ') === mods.ui.esc(t) && lines.length === (words.length > 1 ? 2 : 1) && (words.length < 2 || words.every((_, i) => !i || Math.max(lines[0].length, lines[1].length) <= Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length))); }) && head.includes('<span class="k-mh-nb"><b class="k-mh-n t-lab">'), [m.L, m.R].map(nm).join(' v ')); }
      { const RC = x => { const r = A.g('mpxRecord')(x); return r.w + '-' + r.d + '-' + r.l; }, recs = (text(h.replace(/<div class="md-pk">[^]*?<\/div>/, '')).match(/\b\d+-\d+-\d+\b/g) || []);
        check(tag + ' M3 a FormStrip under each team name in the header; no W-D-L line; the record only on each manager line ("Dec · 4-0-9", the second review)', strips(head) === 2 && formOk(head, [m.L, m.R]) && !/W-D-L/.test(t) && recs.slice().sort().join() === [RC(m.L), RC(m.R)].sort().join() && [m.L, m.R].every(x => head.includes('<u>·</u><span class="t-sfig">' + RC(x) + '</span>')), String(strips(head)) + ' ' + recs.join(' ')); }
      /* wave 11 (the audit's item 9: yours was "4 of 4"): the arrows walk the one order, yours first */
      { const ord = M.order(), nx = ord[1 % ord.length], pv = ord[ord.length - 1];
        check(tag + ' M4 arrows and "1 of ' + M.gwFx().length + '" switch matchups, yours first, then the rest in the fixture list\'s order; no chip row, no sub-tabs', ord[0] === i && ord.slice(1).every((k, j) => !j || k > ord[j]) && ord.length === M.gwFx().length && head.includes('<span class="t-meta"><b>1 of ' + M.gwFx().length + '</b></span>') && n(head, /data-k-nav="(prev|next)"/g) === 2 && head.includes('href="#/matchday/matchup/' + nx + '" data-k-nav="next"') && head.includes('href="#/matchday/matchup/' + pv + '" data-k-nav="prev"') && !/md-fxs|data-md-tab/.test(h), ord.join(',')); }
      { const body = text(h.replace(/<button class="fc [^]*?<\/button>/g, ' ')); check(tag + ' M5 the deadline and the state are the pill\'s alone (a card\'s own bubble label aside)', !stateWords.test(body), (body.match(stateWords) || [''])[0]); }
      if (view === 'pitch') {
        const T = side === 'L' ? m.tl : m.tr, O = side === 'L' ? m.tr : m.tl, pitch = block(h, 'md-pitch');
        const on = (h.match(/data-md-side="(L|R)" aria-selected="true"/) || [])[1];
        check(tag + ' M6 one XI at a time: ' + (side === 'L' ? 'yours' : 'theirs') + ', every starter once, nobody from the other side', on === side && n(pitch, /class="md-tk"/g) === T.players.length && T.players.every(x => n(pitch, new RegExp('data-open="player:' + x.code + '"', 'g')) === 1) && !O.players.some(x => pitch.includes('data-open="player:' + x.code + '"')), on + ' ' + n(pitch, /class="md-tk"/g));
        const chips = T.players.map(x => ({ x, c: mods.matchup.chip(x), role: F.playerRole(x.code) }));
        const words = ['ROTATION', 'FRINGE', 'DOUBT', 'OUT', 'STARTER'], played = chips.filter(o => !o.x.blank);
        /* one line since 5 Dec 2026: the badge and code with h or a (before and after his match), the minute in their place while he is on, "not on" (the badge alone) while his match is on without him */
        const oppOk = o => { const f = o.x.fx, home = o.x.club === f.Home, oc = home ? f.Away : f.Home, h2 = o.c.html; const badge = h2.includes('class="sk-cb') && h2.includes('<em>' + oc + '</em>'); if (/class="md-sl no"/.test(h2)) return badge && /<i>not on<\/i>/.test(h2); /* taken off or sent off while his match is on: the badge and code, then "off" where h or a was (19 Dec 2026: the snapshot's live state had one, and the check knew only the other chips) */ if (o.x.st === 'off' && !o.x.finished) return badge && h2.includes('<b>' + oc + '</b>') && /<span class="md-sl-t"><i>off<\/i><\/span>/.test(h2); return badge && h2.includes('<b>' + oc + '</b>') && (!/class="md-sl( ft)?"/.test(h2) || h2.includes('<i>' + (home ? 'h' : 'a') + '</i>')); };
        check(tag + ' M7 the chip under a card: the opponent club\'s badge and code with h or a, never a role word or a kick-off time (Parker, 4 Dec)', played.every(o => oppOk(o) && pitch.includes(o.c.html)) && !words.some(w => new RegExp('class="md-sl[^"]*"[^>]*>[^]*?' + w + '[^]*?</span></span>').test(played.map(o => o.c.html).join(''))) && !played.some(o => /\d(am|pm)/.test(o.c.html)), played.length + ' chips ' + JSON.stringify(played.slice(0,2).map(o => o.c.html)).slice(0, 600) + ' ' + played.map(o => [oppOk(o), pitch.includes(o.c.html)].join('/')).join(','));
        if (st === 'live') {
          const done = chips.filter(o => o.x.finished), on2 = chips.filter(o => o.x.live && o.x.st === 'live');
          check(tag + ' M8 live chips: no FT for a finished match (the card\'s badge says it), the minute for one in play with the green live dot (Parker\'s change 2), the event marks on their own line under the chip', done.every(o => /class="md-sl ft"/.test(o.c.html) && !/FT/.test(o.c.html)) && on2.every(o => /class="md-sl lv">[^]*<span class="md-sl-t"><i class="k-ld" aria-hidden="true"><\/i><b class="n">\d+’<\/b>/.test(o.c.html)) && chips.every(o => { const ev = M.events(o.x); return !ev || !(ev.g || ev.a || ev.cs || ev.b) || (/class="k-e /.test(o.c.marks) && pitch.includes('<span class="md-ev">' + o.c.marks + '</span>') && !/class="k-e /.test(o.c.html)); }), done.length + ' finished, ' + on2.length + ' on');
        }
      } else {
        const hh = h.slice(h.indexOf('class="md-hh"'), h.indexOf('<div class="md-bench"')), all = m.tl.players.concat(m.tr.players), MU = mods.matchup;
        const sideRe = /<div class="k-hh-s( r)?( none)?"[^]*?(?=<span class="k-hh-p">|<\/div><div class="k-hh|<\/div><\/div>$|<\/div><div class="k-hh-h")/g;
        check(tag + ' M6 Head to head: every starter once on his own side (yours on the left), nobody from a bench', all.every(x => n(hh, new RegExp('data-open="player:' + x.code + '"', 'g')) === 1) && n(hh, /class="k-hh-s( r)?" data-open/g) === all.length && m.tl.players.every(x => hh.includes('class="k-hh-s" data-open="player:' + x.code + '"')) && m.tr.players.every(x => hh.includes('class="k-hh-s r" data-open="player:' + x.code + '"')) && !m.tl.bench.concat(m.tr.bench).some(p => hh.includes('data-open="player:' + p.Code + '"')), String(n(hh, /class="k-hh-s( r)?" data-open/g)));
        /* the rows, read back from the page: [{ pos, l, r }] with a code or '' (a blank slot) */
        /* the XI's rows carry no position chip since 5 Dec 2026: a row's line is the head above it */
        const LINE = { Goalkeeper: 'GK', Defence: 'DEF', Midfield: 'MID', Forwards: 'FWD' };
        const rows = hh.split('<div class="k-hh-h">').slice(1).flatMap(seg => { const pos = LINE[(/<span class="k-hh-hn[^"]*">([^<]+)<\/span>/.exec(seg) || [])[1]]; return seg.split('<div class="k-hh">').slice(1).map(r => { const cut = r.indexOf('<span class="k-hh-p">'), code = t2 => (/class="k-hh-s none/.test(t2) ? '' : (/data-open="player:(\d+)"/.exec(t2) || [])[1]); return { html: r, pos, chip: /<span class="k-hh-p"><b>/.test(r), l: code(r.slice(0, cut)), r: code(r.slice(cut)), lh: r.slice(0, cut), rh: r.slice(cut) }; }); });
        const POSN = [['GKP', 'GK'], ['DEF', 'DEF'], ['MID', 'MID'], ['FWD', 'FWD']];
        const want = POSN.flatMap(([pos, lab]) => MU.pairs(m, pos).map(o => ({ pos: lab, l: o.l ? o.l.code : '', r: o.r ? o.r.code : '' })));
        const cnt = (T, pos) => T.players.filter(x => x.pos === pos).length;
        const blanksWant = POSN.reduce((a, [pos]) => a + Math.abs(cnt(m.tl, pos) - cnt(m.tr, pos)), 0);
        check(tag + ' M7b a blank sits where that side\'s card sits: the card slot outermost on both sides', !/<div class="k-hh-s none r"><span class="k-hh-c">/.test(hh) && !/<div class="k-hh-s none"><span class="k-hh-i">/.test(hh));
        check(tag + ' M7 the lines GK then DEF, MID, FWD, the spine without a position chip: one row per slot, as many rows a line as the side with more players there, the other side\'s slot blank (' + m.tl.form + ' v ' + m.tr.form + ', ' + blanksWant + ' blank)', rows.length === POSN.reduce((a, [pos]) => a + Math.max(cnt(m.tl, pos), cnt(m.tr, pos)), 0) && !rows.some(r => r.chip) && JSON.stringify(rows.map(r => ({ pos: r.pos, l: r.l, r: r.r }))) === JSON.stringify(want) && n(hh, /class="k-hh-s none( r)?"/g) === blanksWant && n(hh, /<i class="k-hh-e"><\/i>/g) === blanksWant && rows.filter(r => !r.l || !r.r).every(r => !/class="n k-hh-f/.test(r.l ? r.rh : r.lh)), rows.map(r => r.pos).join(' '));
        const order = l => l.every((x, k) => !k || (l[k - 1].proj === null ? -1 : l[k - 1].proj) >= (x.proj === null ? -1 : x.proj));
        check(tag + ' M7a pairing: within a line each side runs by its projection, best first (the frozen pre-match figure, never the live points)', POSN.every(([pos]) => { const ps = MU.pairs(m, pos); return order(ps.map(o => o.l).filter(Boolean)) && order(ps.map(o => o.r).filter(Boolean)); }) && /b\.proj === null \? -1 : b\.proj/.test(SRC.matchup) && !/byProj[^\n]*(pts|final)/.test(SRC.matchup));
        const sideOf = x => { const r = rows.find(q => q.l === x.code || q.r === x.code); return r ? (r.l === x.code ? r.lh : r.rh) : ''; };
        const figOf = x => (/<b class="n k-hh-f (pj|lv|bk)">([^<]*)<\/b>/.exec(sideOf(x)) || []).slice(1);
        check(tag + ' M7b the figure beside each card is the engine\'s: the projection to one decimal before his match (quiet), his points once it starts (live, then banked)', all.every(x => { const f = figOf(x), b = M.bubble(x); return f[0] === b.cls && f[1] === b.txt && (x.started ? f[1] === M.int(x.pts) && f[0] === (x.finished ? 'bk' : 'lv') : f[0] === 'pj' && (x.blank || x.proj === null ? f[1] === '-' : f[1] === f1(A.g('epOf')(x.code)))); }), all.slice(0, 4).map(x => x.p.Player + ' ' + figOf(x).join(' ')).join(', '));
        check(tag + ' M7c the cards are the small Plates without the bubble: no bubble anywhere in Head to head or the bench, each card with its face, name and club line', !/class="pts|class="pb /.test(hh + block(h, 'md-bench')) && n(hh, /<span class="plate mini" style="width:58px"><button class="fc mini /g) === all.length && all.every(x => /<span class="face">/.test(sideOf(x)) && sideOf(x).includes('<span class="nm') && /<span class="meta">/.test(sideOf(x))));
        const oc = x => (x.club === x.fx.Home ? x.fx.Away : x.fx.Home);
        check(tag + ' M7d under the figure: the opponent with his club badge and home or away; a role exception until his match starts (a starter carries none)', all.filter(x => !x.blank).every(x => { const c = sideOf(x), r = F.playerRole(x.code); return c.includes('class="sk-cb') && c.includes('<em>' + oc(x) + '</em>') && c.includes('<span>' + M.oppOf(x) + '</span>') && (x.started || !r || (r.key === 'starter' ? !c.includes('class="k-rt ') : c.includes('">' + K.roleWord(r) + '</span>'))) && (!x.started || !c.includes('class="k-rt ')); }));
        if (st === 'live') {
          const done = all.filter(x => x.finished), on2 = all.filter(x => x.live && x.st === 'live');
          check('live h2h M8 the minute for a match in play with the green live dot before it (Parker\'s change 2), FT for a finished one, the event marks (SVG or the CS and B text marks); a player yet to start has neither', done.length > 0 && on2.length > 0 && done.every(x => /<span class="k-hh-t t-meta"><span>FT<\/span>/.test(sideOf(x))) && on2.every(x => new RegExp('<span class="k-hh-t t-meta lv"><i class="k-ld" aria-hidden="true"></i><b>' + (x.minute !== null ? x.minute : x.mins) + '’</b>').test(sideOf(x))) && all.every(x => { const ev = M.events(x); return !ev || !(ev.g || ev.a || ev.cs || ev.b) || /class="k-e /.test(sideOf(x)); }) && all.filter(x => !x.started).every(x => !/class="k-hh-t/.test(sideOf(x))) && done.every(x => !/k-ld/.test(sideOf(x))), done.length + ' finished, ' + on2.length + ' on');
        }
        /* the subtotal above each line of more than one row: the sum of that line's rows, each side */
        const heads = hh.split('<div class="k-hh-h">').slice(1).map(x => x.slice(0, x.indexOf('</div>')));
        const headOf = name => { const hd = heads.find(x => x.includes('<span class="k-hh-hn t-sec">' + name + '</span>')) || ''; return (hd.match(/<b class="t-sfig[^"]*">([^<]*)<\/b>/g) || []).map(x => x.replace(/<[^>]+>/g, '')); };
        const NAME = { GKP: 'Goalkeeper', DEF: 'Defence', MID: 'Midfield', FWD: 'Forwards' }, pre2 = st === 'pre';
        const sum = (T, pos) => T.players.filter(x => x.pos === pos).reduce((a, x) => a + (pre2 ? (x.proj === null ? 0 : x.proj) : (x.started ? x.pts : 0)), 0);
        const subOk = POSN.map(([pos]) => { const got = headOf(NAME[pos]); return Math.max(cnt(m.tl, pos), cnt(m.tr, pos)) < 2 ? got.length === 0 : got.length === 2 && got[0] === (pre2 ? f1(sum(m.tl, pos)) : M.int(sum(m.tl, pos))) && got[1] === (pre2 ? f1(sum(m.tr, pos)) : M.int(sum(m.tr, pos))); });
        check(tag + ' M8a a subtotal over each line: the sum of its rows, a side (' + (pre2 ? 'projections' : 'points so far') + '); a line of one row carries none', heads.length === 4 && subOk.every(Boolean), POSN.map(([pos]) => NAME[pos] + ' ' + headOf(NAME[pos]).join(' v ')).join(', '));
        if (!pre2) {
          const got = p => { const x = M.pl(p); return x.started ? x.pts : 0; }, has = (l, p) => l.some(q => String(q.Code) === String(p.Code));
          const lines = T => POSN.reduce((a, [pos]) => a + sum(T, pos), 0), drawn = T => T.xi.reduce((s, p) => s + got(p), 0);
          const stand = [m.tl, m.tr].reduce((n2, T) => n2 + T.xi.filter(p => !has(T.xiL, p)).length, 0);
          /* since 30 Dec 2026 the header counts the eleven the page draws (Parker: "the app shows kerkez out the whole
             time but the score 65 which is not adding up correctly"; BUGS #61 closed, #64), so nothing is left to
             differ: a likely sub standing in is counted in the header as in his row and his line */
          check('live h2h M8b the header\'s score is the points of the eleven the page draws, each side, and the lines add up to it, a likely sub standing in (' + stand + ' here) counted like anyone',
            drawn(m.tl) === m.sl && drawn(m.tr) === m.sr && lines(m.tl) === m.sl && lines(m.tr) === m.sr,
            m.sl + '-' + m.sr + ' lines ' + lines(m.tl) + '-' + lines(m.tr) + ' drawn ' + drawn(m.tl) + '-' + drawn(m.tr));
        }
        const links = rows.filter(r => /class="k-hh-l"/.test(r.html)), linkWant = want.filter(w => { const a = all.find(x => x.code === w.l), b = all.find(x => x.code === w.r); return MU.sameMatch(a, b); });
        check(tag + ' M8c the link mark on the spine: only where the two players of a row meet in one Premier League match (' + linkWant.length + ')', links.length === linkWant.length && links.every(r => linkWant.some(w => w.l === r.l && w.r === r.r) && r.html.includes('title="Same match: a goal for one can cost the other"')));
      }
      const inf = block(h, 'md-if'), a = F.inForm(m.tl.xi.map(p => p.Code), { n: 5, limit: 3 }), b = F.inForm(m.tr.xi.map(p => p.Code), { n: 5, limit: 3 });
      const order = (h.match(/data-open="player:(\d+)"/g) || []);
      const infCodes = (inf.match(/data-open="player:(\d+)"/g) || []).map(s => s.replace(/\D/g, ''));
      check(tag + ' M9 In form, below the bench: the top three of each side by points in their last five (inForm), each with RoleTag, chips and total; no separate Fixtures section', h.indexOf('class="md-bench"') > 0 && h.indexOf('class="md-bench"') < h.indexOf('class="md-if"') && !/md-fxl|md-fxb|>Fixtures</.test(h) && infCodes.join() === a.map((o, k) => [o.code, b[k] && b[k].code]).flat().filter(Boolean).join() && a.concat(b).every(o => inf.includes('<b class="t-sfig">' + o.pts + '</b>')) && n(inf, /class="k-rt /g) === a.concat(b).filter(o => { const r = F.playerRole(o.code); return r && r.key !== 'starter'; }).length && n(inf, /class="k-fc sm"/g) === a.length + b.length, a.concat(b).map(o => o.name + ' ' + o.pts).join(', '));
      const bench = block(h, 'md-bench'), bn = m.tl.bench.concat(m.tr.bench);
      { const MU = mods.matchup, SL = MU.benchSlots(m.tl), SR = MU.benchSlots(m.tr), base = T => A.g('benchOf')(T.t);
        const brow = bench.split('<div class="k-hh bn">').slice(1).map(r => { const cut = r.indexOf('<span class="k-hh-p">'), code = t2 => (/data-open="player:(\d+)"/.exec(t2) || [])[1] || ''; return { pos: (/<span class="k-hh-p"><b>([^<]+)<\/b>/.exec(r) || [])[1], l: code(r.slice(0, cut)), r: code(r.slice(cut)) }; });
        const wantB = [{ pos: 'GK', l: SL.gk ? SL.gk.x.code : '', r: SR.gk ? SR.gk.x.code : '' }].concat(Array.from({ length: Math.max(SL.out.length, SR.out.length) }, (_, k) => ({ pos: String(k + 1), l: SL.out[k] ? SL.out[k].x.code : '', r: SR.out[k] ? SR.out[k].x.code : '' })));
        /* sub order: FPL's bench order, a sub who came on (or likely will) replaced in his slot by the starter going off */
        const inOrder = (T, SLT) => { const b = base(T), o = [SLT.gk].concat(SLT.out).filter(Boolean); const exp = b.filter(p => p.Pos === 'GKP').slice(0, 1).concat(b.filter((p, k2) => !(p.Pos === 'GKP' && b.findIndex(q => q.Pos === 'GKP') === k2))); return exp.length === o.length && exp.every((p, k2) => { const s2 = T.subs.find(q => String(q.inn.Code) === String(p.Code)); return o[k2].x.code === String((s2 ? s2.out : p).Code); }); };
        check(tag + ' M10 the bench under the XI in the same rows: every bench player once, the goalkeeper then the subs in order on a spine of GK, 1, 2, 3, the cards without a bubble, the figure the engine\'s', bn.every(p => n(bench, new RegExp('data-open="player:' + p.Code + '"', 'g')) === 1) && JSON.stringify(brow) === JSON.stringify(wantB) && inOrder(m.tl, SL) && inOrder(m.tr, SR) && brow.map(r => r.pos).join() === ['GK'].concat(wantB.slice(1).map((_, k) => String(k + 1))).join() && !/class="pts/.test(bench) && bn.every(p => { const x = M.pl(p), b = M.bubble(x); return bench.includes('<b class="n k-hh-f ' + b.cls + '">' + b.txt + '</b>'); }) && !/>Bench<\/h2>/.test(h), brow.map(r => r.pos + ':' + r.l + '/' + r.r).join(' '));
        check(tag + ' M10a the auto-sub lines stay under the bench: one for every sub', n(bench, /class="md-asr( lk)?"/g) === m.tl.subs.length + m.tr.subs.length && m.tl.subs.concat(m.tr.subs).every(s2 => bench.includes('<b>' + mods.ui.esc(s2.inn.Player) + '</b> ' + (s2.kind === 'locked' ? 'on' : 'likely on') + ' for <b>' + mods.ui.esc(s2.out.Player) + '</b>')), String(m.tl.subs.length + m.tr.subs.length)); }
      check(tag + ' M11 the series once, under Head to head', countT(h, /leads the series|lead the series|The series is level|First ever meeting/g) === 1 && h.indexOf('Head to head') > -1 && h.indexOf('Head to head') < h.search(/leads the series|lead the series|The series is level|First ever meeting/));   /* "You lead the series" too (wave 11: the check read only "leads", and failed on the demo's day when you led) */
      /* wave 11 (the audit's item 9: "Head to head · The Station Derby" repeated the header): the series is a box of its
         own titled Series, the derby's name once on the page, the header's eyebrow */
      { const ser = (h.match(/<section class="k-box md-bx"><header class="k-box-h"><h2 class="t-sec">Series<\/h2><\/header>[^]*?<\/section>/) || [''])[0];
        check(tag + ' M11a the series in its own box (Series), the derby\'s name only in the header\'s eyebrow' + (m.derby ? ' (' + m.derby + ')' : ''), !!ser && /leads the series|lead the series|The series is level|First ever meeting/.test(ser) && (!m.derby || countT(noPin(h), new RegExp(esc(m.derby), 'g')) === 1) && !/Head to head<\/h2>/.test(h)); }
    }
    /* the folded numbers: what the header's figures are made of, and the bonus the review could not trace */
    ST.view = 'pitch'; ST.side = 'L'; ST.open.add('why');   /* the page has been drawn in Head to head and both pitches by now: Pitch is reachable */
    const open = mods.matchup.render([String(i)]), stats = open.slice(open.indexOf('class="md-stats'));
    if (st === 'pre') check('pre M12 "Why ' + Math.max(m.win.l, m.win.r) + '%" opens to the projection by line and by source; the totals stay in the header', countT(open, new RegExp('Why ' + Math.max(m.win.l, m.win.r) + '%', 'g')) === 1 && /Projected points by line/.test(stats) && /Projected points from/.test(stats) && count(open, pjPair) === 1 && n(stats, /class="k-cr"/g) === 15);
    else {
      const val = lab => { const r = new RegExp('<div class="k-cr"><b class="t-sfig[^"]*">([\\d.]+)</b><div class="k-cr-m"><span class="t-meta">' + esc(lab) + '</span>[^]*?<b class="t-sfig[^"]*">([\\d.]+)</b></div>').exec(stats); return r ? [+r[1], +r[2]] : null; };
      const pb = val('Points before bonus'), bo = val('Bonus') || val('Bonus, provisional');
      check('live M12 Match stats traces the header: points before bonus plus bonus is the score, each side (the review\'s 18 v 17)', !!pb && !!bo && pb[0] + bo[0] === m.sl && pb[1] + bo[1] === m.sr && /xP so far/.test(stats), JSON.stringify({ pb, bo, score: [m.sl, m.sr] }));
      check('live M13 Still to come: the points to come once a side on the bars; no player rows and no bubbles there (the Head to head rows carry the players)', n(open, /class="md-sb /g) === 2 && [m.tl.split.rem, m.tr.split.rem].every(v => open.includes('<b class="t-sfig">+' + f1(Math.max(0, v)) + '</b>')) && n(block(open, 'md-tc'), /class="k-pr"/g) === 0);
    }
    ST.open.clear();
    /* a matchup you are not in: the home side first, the bar by favourite */
    const o = others[0]; ST.at = -1;
    const oh = mods.matchup.render([String(o.i)]); ST.view = 'h2h';
    const ohh = mods.matchup.render([String(o.i)]);
    check(st + ' M14 a matchup without you: the home side on the left and on the pitch first, the bar favourite v other (in the two managers\' colours when a palette is on: tests/app-look10.js), no accent edge', o.L === o.f.Home && ST.side === 'L' && /<header class="k-mh" id="md-mh"(?: style="--mcL:[^"]*--mcR:[^"]*")?>/.test(oh) && /class="k-wb" aria-hidden="true"><i class="(lead|trail)"/.test(oh) && !/class="(you|them)"/.test(oh) && block(oh, 'md-pitch').includes('data-open="player:' + o.tl.players[0].code + '"') && o.tl.players.every(x => ohh.includes('class="k-hh-s" data-open="player:' + x.code + '"')));

    /* ----- the Gameweek screen ----- */
    /* wave 11: the Gameweek screen is on the one matchup card (kit.js matchupCard, compact; the audit's item 5) */
    const gw = mods.gameweek.render([]), rows = gw.match(/<div class="k-mc cp[^]*?data-md-more="\d+"[^]*?<\/button><\/div>/g) || [];
    const ord = M.order();
    check(st + ' G1 all the matchups as the one compact card, in the one order (yours first), each with its score once, a FormStrip a side, each name\'s record under it, and More', rows.length === M.gwFx().length && /^<div class="k-mc cp mine/.test(rows[0]) && rows.every((r, k) => r.includes('data-mx="' + ord[k] + '"') && r.includes('<a class="k-mc-top" href="#/matchday/matchup/' + ord[k] + '"') && n(r, /<span class="k-nm"><b class="t-lab">[^<]+<\/b><span class="t-sfig">\d+-\d+-\d+<\/span><\/span>/g) === 2 && r.includes('data-md-more="' + ord[k] + '"')) && !/class="k-mr[ "]/.test(gw) && strips(gw) === TEAMS.length && formOk(gw, TEAMS) && (st === 'pre' ? count(gw, pjPair) === 1 : countSc(rows[0], sc) === 1 && countT(rows[0].split('<div class="k-xt')[0], /\d+ to play/g) === 2));
    check(st + ' G2 a win bar a card in its foot and one in its table (More), no draw figure, no state word in the page body', n(gw, /class="k-wb"/g) === 2 * M.gwFx().map((f, k) => M.mx(k)).filter(x => x.win).length && !/draw \d+%/.test(text(gw)) && !/DEADLINE|Deadline|LOCKED|PROJECTED|FULL TIME/.test(text(gw)));
    check(st + ' G3 a pager: the gameweek before, this one, the next', gw.includes('href="#/matchday/gameweek/' + (D.gw - 1) + '"') && gw.includes('<b class="k-pg-c t-lab">Gameweek ' + D.gw + '</b>') && gw.includes('href="#/matchday/gameweek/' + (D.gw + 1) + '"'));
    check(st + ' G4 one line under the rows: ' + (st === 'pre' ? 'the kick-off window' : 'what is live, finished and to come'), n(gw, /class="md-gwl t-meta"/g) === 1 && (st === 'pre' ? /Kick-offs <b>/.test(gw) : /<b>\d+<\/b> live/.test(gw)), text((gw.match(/<div class="md-gwl t-meta">[^]*?<\/div>/) || [''])[0]));
    check(st + ' G5 every Premier League fixture once, your players named under yours', n(gw, /class="md-pr/g) === M.gwCf().length && /class="md-plm t-meta me"/.test(gw));
    if (st === 'live') check('live G6 If it ended now: one compact table, every team once, on the Gameweek screen alone', n(gw, /class="md-tr[ "]/g) === TEAMS.length && countT(gw, /If it ended now/g) === 1 && !/md-tbl/.test(open));
    else check('pre G6 no table before kick-off', !/If it ended now/.test(text(gw)));
    mods.gameweek.PLS.all = true;
    const gwAll = mods.gameweek.render([]); mods.gameweek.PLS.all = false;
    const mineRows = (gwAll.match(/<div class="md-plx">[^]*?(?=<div class="md-pr|<div class="md-day|$)/g) || []);
    check(st + ' G7 opened, a fixture lists its league players as rows with RoleTag and chips, yours first', mineRows.length === M.gwCf().length && n(gwAll, /class="k-pr( bn)?" data-open/g) > 20 && mineRows.every(b => { const teams = (b.match(/aria-label="([^"]+) crest"/g) || []); const k = teams.findIndex(x => x.includes(TEAM)); return k <= 0; }));
    const past = mods.gameweek.render([String(D.gw - 1)]), next = mods.gameweek.render([String(D.gw + 1)]);
    const fxOf = g => D.fx.filter(f => +f.GW === g);
    check(st + ' G8 the gameweek before: the results on the one card with nothing to open (both scores white, Parker 6 Dec 2026: "keep both scores light"), no FormStrips (today\'s form is not that week\'s, 5 Dec 2026), no record (today\'s), the top score; no win bar', n(past, /<div class="k-mc cp[^"]* nm"/g) === fxOf(D.gw - 1).length && !/data-md-more|k-xt/.test(past) && strips(past) === 0 && !/\b\d+-\d+-\d+\b/.test(text(past.split('md-gwl')[0])) && fxOf(D.gw - 1).every(f => count(past, f['Home pts'] + '-' + f['Away pts']) + count(past, f['Away pts'] + '-' + f['Home pts']) >= 1) && /Top score <b>\d+<\/b>/.test(past) && !/class="k-wb"/.test(past) && !/<span class="lo">/.test(past));
    check(st + ' G9 the next gameweek: its matchups on the one card with projections, FormStrips and its own deadline', n(next, /<div class="k-mc cp[^"]* nm"/g) === fxOf(D.gw + 1).length && strips(next) === TEAMS.length && /Deadline <b>/.test(next) && n(next, /<em class="k-pjl t-sec">Projected<\/em>/g) === fxOf(D.gw + 1).length);
    check(st + ' G10 an address out of range shows this gameweek', mods.gameweek.gwOf(['99']) === D.gw && mods.gameweek.gwOf(['0']) === D.gw && mods.gameweek.gwOf([]) === D.gw);

    /* ----- the old addresses (src/main.js parse, with the page's own subs and alias) ----- */
    if (st === 'pre') {
      const P = mods.matchday.default, subs = P.subs.map(s => s.id);
      const parse = h => { const parts = h.replace(/^#\/?/, '').split('/').filter(Boolean); let sub = parts[1] ? (P.alias && P.alias[parts[1]]) || parts[1] : ''; if (!sub || !subs.includes(sub)) sub = subs[0]; return { sub, args: parts.slice(2) }; };
      const want = { '#/matchday': 'home', '#/matchday/overview': 'home', '#/matchday/home': 'home', '#/matchday/matchup': 'matchup', '#/matchday/matchup/2': 'matchup', '#/matchday/all': 'gameweek', '#/matchday/pl': 'gameweek', '#/matchday/week': 'gameweek', '#/matchday/gameweek/13': 'gameweek', '#/matchday/nonsense': 'home' };
      const got = Object.keys(want).map(h => h + ' -> ' + parse(h).sub);
      check('R1 every old address lands: overview is Home, all, pl and week are the Gameweek screen, matchup/N is the Matchup page', Object.keys(want).every(h => parse(h).sub === want[h]) && subs.join() === 'home,matchup,gameweek', got.join(', '));
      check('R2 each address draws its screen without an error', Object.keys(want).every(h => { const r = parse(h), html = P.render(r.sub, r.args); return !/class="err"/.test(html) && html.includes('<div class="md md-' + r.sub + '">') && /class="phead k-bar/.test(html); }) && mods.matchup.index(['2']) === 2 && mods.matchup.index([]) === i && mods.matchup.index(['9']) === i);
      const links = [];
      const walk = d => fs.readdirSync(d).forEach(f => { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.js$/.test(f)) (fs.readFileSync(p, 'utf8').match(/#\/matchday[\/\w]*/g) || []).forEach(l => links.push(l)); });
      walk(path.join(MW, 'src'));
      const bad = [...new Set(links)].filter(l => { const r = parse(l); const raw = l.replace(/^#\/?/, '').split('/')[1]; return raw && !(subs.includes(raw) || (P.alias && P.alias[raw])); });
      check('R3 every link into Matchday in the app (' + [...new Set(links)].length + ' addresses: the Feed, the Team pages, the League, the sheets) names a screen that exists', bad.length === 0 && links.length > 10, [...new Set(links)].join(' '));
      check('R4 pushed pages carry a back arrow to Home and no search button; Home carries the gameweek as its title', /class="k-back" href="#\/matchday\/home"/.test(P.render('matchup', [])) && !/data-open="search"/.test(P.render('gameweek', [])) && P.render('home', []).includes('<h1 class="pt-t">GW' + D.gw + '</h1>') && /data-open="search"/.test(P.render('home', [])));
    }
  }

  /* ----- the other states of the week: locked, full time provisional, final ----- */
  console.log('--- the other states');
  for (const [st, word] of [['locked', 'LOCKED'], ['prov', 'PROVISIONAL'], ['final', 'FINAL']]) {
    const state = S[st](TABS), A = await boot(state), { mods, D } = A, M = mods.model, P = mods.matchday.default, i = M.youIndex(), m = M.mx(i);
    const pages = [P.render('home', []), P.render('matchup', [String(i)]), P.render('gameweek', [])];
    mods.matchup.ST.view = 'pitch'; pages.push(P.render('matchup', [String(i)])); mods.matchup.ST.view = 'h2h';
    check(st + ' S1 the three screens draw, the pill says ' + word + ' and nothing else on the page does', pages.every(h => !/class="err"/.test(h) && n(h, new RegExp('>(GW' + D.gw + ' )?' + word + '<', 'g')) === 1 && n(text(h), new RegExp(word, 'gi')) === 1 + (st === 'prov' ? n(text(h), /Provisional until FPL confirms|Bonus, provisional/g) : 0)), m.ph + ' ' + pages.map(h => n(text(h), new RegExp(word, 'gi'))).join(','));
    if (st === 'locked') check('locked S2 the projection and the win chance stay in the header; no To do, no live blocks', m.ph === 'locked' && count(pages[1], M.f1(m.tl.proj) + '-' + M.f1(m.tr.proj)) === 1 && n(noPin(pages[1]), /class="k-mh-w"/g) === 1 && !/To do|Playing now|If it ended now/.test(text(pages[0])));
    else check(st + ' S2 full time: the score once in the header, both figures white (6 Dec 2026), no win chance, no players to play; a FormStrip a team on Home', m.final && count((pages[1].match(/<header class="k-mh[^]*?<\/header>/) || [''])[0], m.sl + '-' + m.sr) === 1 && !/<span class="lo">/.test(pages[1]) && !/class="k-wb"/.test(noPin(pages[1]).split('Head to head')[0]) && !/to play/.test(text(pages[1])) && strips(pages[0]) === Object.keys(A.g('TEAMS')).length, m.sl + '-' + m.sr);
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAILED'); process.exit(1); });
