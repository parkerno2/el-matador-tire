// Design D in the real source (build 10, 7 Dec 2026): the approved mock (override CSS and a DOM-reshaping script on a
// built demo) put into the renderers, with Parker's changes 1 to 7. This suite holds what is new:
//   - a manager's colour as an accent (his lane): every Matchnight slot carries one, nobody's is white (white is you),
//     the White team's is its steel and Violet's a cool silver-blue, a different colour; kit.js lane() gives you
//     var(--you) and the others their lane, only with a palette on;
//   - Home (change 1): every matchup is the kit's MatchupCard and expands in place (More / Less), its table the
//     Matchup page's own figures: to play, projected, win chance, then playing now, bench points, head-to-head wins and
//     Full matchup; no points by position; Playing now is off Home (change 2);
//   - the frozen projection (change 4): at provisional and full time each side's score is joined by what was projected
//     for him before his matches (the pre-match projection every player carries, summed over the XI), never while live;
//   - the result's weight (change 6): the losing score regular (.lost), the winner bold, a draw bold on both sides;
//   - the live dot (change 2): the minute of every player on the pitch wears it on the Matchup page, still under
//     prefers-reduced-motion;
//   - My team > Season (change 5): your top scorer under each result, the opponent's colour tab, no Luck card.
// Plain Node: the engine (core.gen.js) and the real ui.js, palette.js, kit.js and pages run in a vm on the demo's frozen
// tabs, in the states of tests/fixtures/matchday-states.js, with Matchnight on.   node tests/app-look10.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const S = require('./fixtures/matchday-states.js');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const KIT = rd('src/kit.js'), KCSS = rd('src/css/15-kit.css'), PAGE = rd('src/pages/matchday.js'), HOME = rd('src/pages/matchday/home.js'), TCSS = rd('src/css/30-team.css');
const CORE = rd('core.gen.js');
/* build #162 (7 Dec 2026): a stat sheet's slide to the next stat made the sheet scroll sideways in WebKit (418 of 390 px).
   Nothing that animates a sheet's content may move it right of the sheet: the next-stat motion scales from its edge */
{ const SX = rd('src/css/23-stats.css'), kf = (SX.match(/@keyframes sx-in[\s\S]*?\}\s*\}/g) || []).join(' ');
  check('X1 the next-stat motion never translates sideways (a scale from the edge it came from), and rests under reduced motion', kf && !/translateX/.test(kf) && /scale\(/.test(kf) && /prefers-reduced-motion:reduce\)\{\.sx-from-r,\.sx-from-l\{animation:none\}/.test(SX), kf); }
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const ENGINE = L.header(names.anonymiseLeague(CFG, MAP)) + names.substituteCode(CORE, MAP);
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
  load('insights', 'data/insights.js'); load('bits', 'pages/team/bits.js'); load('season', 'pages/team/season.js');
  return { mods, ctx, D: vm.runInContext('D', ctx), g: n => vm.runInContext(n, ctx) };
}
const hexOk = h => /^#[0-9A-F]{6}$/i.test(h || '');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const one = (h, re) => (h.match(re) || [])[0] || '';

(async () => {
  const LIVE = S.live(TABS), PROV = S.prov(TABS), FINAL = S.final(TABS), PRE = S.pre(TABS);
  console.log('--- P the lanes (src/palette.js)');
  {
    const X = (await boot(LIVE, 'matchnight')).mods.palette;
    const N = X.SLOTS.matchnight, keys = X.SLOT_KEYS, lane = k => N[k][3];
    check('P1 every Matchnight slot carries a lane, a colour of its own; none is white or the White team\'s mark', keys.every(k => hexOk(lane(k))) && new Set(keys.map(lane)).size === 8 && keys.every(k => !/^#(FFFFFF|F2F5FA)$/i.test(lane(k))), keys.map(k => N[k][0] + ' ' + lane(k)).join(', '));
    check('P2 the White team\'s lane is its steel #9AA6BC; Violet keeps its violet crest and takes a cool silver-blue lane, not that steel (Parker: "makes sense")', N.brown[0] === 'White' && lane('brown') === '#9AA6BC' && N.orchid[0] === 'Violet' && N.orchid[1] === '#E3ACF8' && lane('orchid') !== lane('brown') && (([r, g, b]) => b > r && b > g && r > 150)(rgb(lane('orchid'))), N.orchid.join(' '));
    const a = X.assign('matchnight', [{ team: 'A', key: 'orchid', accent: '#E3ACF8' }, { team: 'B', key: 'brown', accent: '#F2F5FA' }]);
    check('P3 assign() hands each team its slot\'s lane beside its mark and crest fill', a.A.lane === lane('orchid') && a.B.lane === lane('brown') && a.A.accent === '#E3ACF8');
  }

  {
    console.log('--- K kit.js lane()');
    const off = await boot(LIVE, null), on = await boot(LIVE, 'matchnight');
    const T = Object.keys(on.g('TEAMS')), other = T.find(t => t !== TEAM);
    const ownLane = t => on.mods.ui.teamColors(t).lane;
    check('K1 with Matchnight on: you are var(--you) whatever your crest, every other manager his slot\'s lane', on.mods.kit.lane(TEAM) === 'var(--you)' && T.filter(t => t !== TEAM).every(t => hexOk(on.mods.kit.lane(t)) && on.mods.kit.lane(t) === ownLane(t)), T.map(t => on.mods.kit.lane(t)).join(' '));
    check('K2 with no palette on, no lane at all (the bars keep their lead and trail colours); an unknown team none', T.every(t => off.mods.kit.lane(t) === '') && on.mods.kit.lane('Nobody FC') === '');
    check('K3 lane() is the one reader of the lanes (no hex in kit.js for a manager)', /export function lane\(team\)/.test(KIT) && /UI\.teamColors\(team\)\.lane/.test(KIT) && !/#[0-9A-Fa-f]{6}/.test(KIT.slice(KIT.indexOf('export function lane'), KIT.indexOf('export function section'))));
    void other;
  }

  for (const [st, STATE] of [['live', LIVE], ['provisional', PROV], ['final', FINAL], ['pre', PRE]]) {
    console.log('--- H Home, ' + st);
    const { mods, ctx, g } = await boot(STATE, 'matchnight');
    const M = mods.model, me = TEAM, yi = M.youIndex(), fx = M.gwFx(), others = fx.map((f, i) => i).filter(i => i !== yi);
    const home = mods.home.render();
    const cards = home.match(/<div class="k-mc (?:hero|cp)[^]*?data-md-more[^]*?<\/button><\/div>/g) || [];
    const hero = cards.find(c => /^<div class="k-mc hero/.test(c)) || '', cps = cards.filter(c => /^<div class="k-mc cp/.test(c));
    check(st + ' H1 every matchup one card: yours the hero, each other a compact card, each with its own More toggle (aria-expanded, aria-controls its table)', !!hero && cps.length === others.length && cards.every(c => { const i = (c.match(/data-mx="(\d+)"/) || [])[1]; return c.includes('<button type="button" class="k-mc-tg" data-md-more="' + i + '" aria-expanded="false" aria-controls="k-xt-' + i + '">') && c.includes(' id="k-xt-' + i + '"'); }));
    check(st + ' H2 the hero wears your white and his lane: the two colours for its wash and its win bar', new RegExp('^<div class="k-mc hero mine" id="md-hero" data-mx="' + yi + '" style="--mcL:var\\(--you\\);--mcR:#[0-9A-F]{6};">').test(hero), hero.slice(0, 120));
    check(st + ' H3 no Playing now on Home (change 2: it lives on the Matchup page), no points by position in any table (change 1)', !/md-pnc|md-pn"|Playing now<\/h2>/.test(home) && !/Points by position|<em>(GK|DEF|MID|FWD)<\/em>/.test(home));
    for (const i of [yi].concat(others)) {
      const m = M.mx(i), d = M.rowData(m), c = cards.find(x => x.includes('data-mx="' + i + '"')) || '';
      /* wave 11 (the audit's item 2; the Matchday pass): the base rows, then More's rows by the week's state (kit.js
         MORE_ORDER), each read back from the card: before the deadline In form (the top two of each XI by points over
         the last five, inForm), Biggest projection (the XI's highest pre-match projection), Doubts (the XI as picked,
         its players yet to start whose role is not a plain starter, with the role's chip), the series; live Playing
         now, Still to come (the projected points still to come, hpLiveSplit), Top scorer so far (the XI's best points,
         a tie to the higher BPS), Bench points; after the week Top scorer, Score v projection, Bench points, the series.
         Players a side: [label, [names and figures left], [right]] */
      /* one side's players as "name figure" (or "name [ROLE]"), whichever side they are drawn on */
      const side = h => [...h.matchAll(/<span class="k-xp"[^>]*>([^]*?)<\/span>(?=<span class="k-xp"|<\/span>)/g)].map(x => (/<b class="t-lab">([^<]*)<\/b>/.exec(x[1]) || [])[1] + ' ' + ((/<span class="k-rt [^"]*" title="[^"]*">([^<]*)/.exec(x[1]) || [])[1] ? '[' + /<span class="k-rt [^"]*" title="[^"]*">([^<]*)/.exec(x[1])[1] + ']' : (/<b class="t-sfig">([^<]*)<\/b>/.exec(x[1]) || [])[1])).concat(/class="k-xn t-meta">None</.test(h) ? ['None'] : []);
      const rows = [...c.matchAll(/<span class="k-xr[^"]*"(?: data-more="[^"]*")?>(?:<b class="n(?: lo)?">([^<]*)<\/b><em>([^<]*)<\/em><b class="n(?: lo)?">([^<]*)<\/b>|<em>([^<]*)<\/em><b class="t-meta">([^<]*)<\/b>|(<span class="k-xs">[^]*?)<em>([^<]*)<\/em>(<span class="k-xs r">[^]*?))<\/span>(?=<span class="k-xr|<span class="k-xb"|<div class="k-xm"|<a class="k-xf"|<\/div>)/g)].map(x => x[2] !== undefined ? [x[2], x[1], x[3]] : x[4] !== undefined ? [x[4], x[5]] : [x[7], side(x[6]), side(x[8])]);
      const want = [], sg = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + (Math.round(Math.abs(v) * 10) / 10).toFixed(1), F = mods.form, K = mods.kit;
      const RK = { injured: 0, suspended: 0, unavailable: 0, doubt: 1, fringe: 2, rotation: 3, returning: 3 };
      const bps = x => +(((ctx.D || g('D')).gwsCur || {})[x.code] || {}).BPS || 0;
      const top = T => { const xs = T.players.filter(x => x.started && x.pts > 0).sort((a, b) => b.pts - a.pts || bps(b) - bps(a) || String(a.p.Player).localeCompare(String(b.p.Player))); return xs.length ? [xs[0].p.Player + ' ' + xs[0].pts] : ['None']; };
      const pre = m.ph === 'pre' || m.ph === 'locked', orNone = l => (l.length ? l : ['None']);
      if (m.ph === 'live') want.push(['To play', String(m.tl.toPlay.length), String(m.tr.toPlay.length)], ['Projected', d.live.proj[0], d.live.proj[1]]);
      if (m.win) want.push(['Win chance', m.win.l + '%', m.win.r + '%']);
      if (pre) {
        const form = T => F.inForm(T.xi.map(p => p.Code), { n: 5, limit: 2 }).map(o => o.name + ' ' + o.pts);
        const big = T => { const xs = T.players.filter(x => x.proj !== null && !x.blank).sort((a, b) => b.proj - a.proj || String(a.p.Player).localeCompare(String(b.p.Player))); return xs.length ? [xs[0].p.Player + ' ' + M.f1(xs[0].proj)] : ['None']; };
        const dbt = T => orNone(T.xiL.map(M.pl).filter(x => !x.started).map(x => ({ x, r: F.playerRole(x.code) })).filter(o => o.r && o.r.key !== 'starter').sort((a, b) => RK[a.r.key] - RK[b.r.key] || b.x.final - a.x.final).map(o => o.x.p.Player + ' [' + K.roleWord(o.r) + ']'));
        want.push(['In form · last 5', orNone(form(m.tl)), orNone(form(m.tr))], ['Biggest projection', big(m.tl), big(m.tr)]);
        const db = [dbt(m.tl), dbt(m.tr)]; if (db[0][0] !== 'None' || db[1][0] !== 'None') want.push(['Doubts', db[0], db[1]]);
      }
      if (m.ph === 'live') want.push(['Playing now', String(m.tl.playing.length), String(m.tr.playing.length)], ['Still to come', '+' + M.f1(Math.max(0, m.tl.split.rem)), '+' + M.f1(Math.max(0, m.tr.split.rem))]);
      if (!pre && (top(m.tl)[0] !== 'None' || top(m.tr)[0] !== 'None')) want.push([m.ph === 'live' ? 'Top scorer so far' : 'Top scorer', top(m.tl), top(m.tr)]);
      if (m.final && d.frozen) want.push(['Score v projection', sg(m.sl - +d.frozen.l), sg(m.sr - +d.frozen.r)]);
      if (m.ph === 'live' || m.final) want.push(['Bench points', M.int(M.benchPts(m.tl)), M.int(M.benchPts(m.tr))]);   /* written as the app writes a figure: a bench below zero carries the minus sign (ui.js, 19 Dec 2026) */
      if (m.ph !== 'live' && M.seriesLine(m)) want.push(['Series', M.seriesLine(m)]);
      check(st + ' H4 matchup ' + (i + 1) + (i === yi ? ' (yours)' : '') + ': its table is the Matchup page\'s own figures, in order (to play, projected, win chance), then More\'s rows by the week\'s state, then Full matchup', JSON.stringify(rows) === JSON.stringify(want) && c.includes('<a class="k-xf" href="#/matchday/matchup/' + i + '"><span>Full matchup</span>') && c.includes('<a class="k-mc-top" href="#/matchday/matchup/' + i + '"'), JSON.stringify(rows) + ' v ' + JSON.stringify(want));
      /* change 4: the frozen projection at provisional and full time, never before */
      const fz = one(c, /<span class="k-fz"[^>]*><b>[^<]*<\/b><em>proj<\/em><b>[^<]*<\/b><\/span>/);
      if (m.final) {
        const sum = T => T.players.filter(x => x.proj != null).reduce((s, x) => s + x.proj, 0), f1 = v => (Math.round(v * 10) / 10).toFixed(1);
        check(st + ' H5 matchup ' + (i + 1) + ': each score joined by what was projected for him before his matches (every player\'s pre-match projection over the XI: ' + f1(sum(m.tl)) + ' and ' + f1(sum(m.tr)) + '), light grey', fz === '<span class="k-fz" aria-label="projected ' + f1(sum(m.tl)) + ' to ' + f1(sum(m.tr)) + '"><b>' + f1(sum(m.tl)) + '</b><em>proj</em><b>' + f1(sum(m.tr)) + '</b></span>', fz);
        /* change 6: the loser regular, the winner bold, a draw bold both sides */
        const sc = one(c, /<b class="n k-sc">[^]*?<\/b>/), L0 = +m.sl, R0 = +m.sr;
        const want6 = '<b class="n k-sc"><span' + (L0 < R0 ? ' class="lost"' : '') + '>' + L0 + '</span><i>-</i><span' + (R0 < L0 ? ' class="lost"' : '') + '>' + R0 + '</span></b>';
        check(st + ' H6 matchup ' + (i + 1) + ': ' + L0 + '-' + R0 + ', the losing score regular weight (.lost), the winner bold, a draw bold both sides', sc === want6, sc);
      } else check(st + ' H5 matchup ' + (i + 1) + ': no frozen projection before the week is over (the win chance stands in while it is open)', !fz && (m.win ? c.includes('Win chance') : true));
    }
    /* the toggle: More opens the card in place, remembered for the visit (Home.OPEN), a redraw keeps it open */
    mods.home.OPEN.add(others[0]);
    const again = mods.home.render(), oc = (again.match(new RegExp('<div class="k-mc cp[^"]*open"[^>]*data-mx="' + others[0] + '"')) || [])[0];
    check(st + ' H7 a card opened this visit redraws open (class open, aria-expanded true); the rest stay closed', !!oc && new RegExp('data-md-more="' + others[0] + '" aria-expanded="true"').test(again) && (again.match(/aria-expanded="true"/g) || []).length === 1);
    mods.home.OPEN.clear();
    /* the Gameweek screen (wave 11: the one matchup card): the same frozen projection under the score as Home's cards */
    const gwh = mods.gameweek.render([]), gwRows = gwh.match(/<div class="k-mc cp[^]*?(?=<div class="k-mc cp|<\/div><div class="md-gwl)/g) || [];
    const fzOk = fx.every((f, i) => { const m = M.mx(i), d = M.rowData(m), r = gwRows.find(x => x.includes('href="#/matchday/matchup/' + i + '"')) || ''; if (!r) return false;
      return m.final ? r.includes('<span class="k-fz" aria-label="projected ' + d.frozen.l + ' to ' + d.frozen.r + '"><b>' + d.frozen.l + '</b><em>proj</em><b>' + d.frozen.r + '</b></span>') : !r.includes('k-fz'); });
    check(st + ' H11 the Gameweek screen: ' + (STATE === LIVE || STATE === PRE ? 'no frozen projection yet' : 'each side\'s frozen projection under the score, as on Home'), gwRows.length === fx.length && fzOk, gwRows.length + ' rows');
    if (STATE === PROV || STATE === FINAL) { const best = Math.max(...fx.map((f, i) => Math.max(+M.mx(i).sl, +M.mx(i).sr)));
      check(st + ' H12 the Gameweek screen\'s top score is the cards\' best (' + best + '), the live and provisional points, not the H2H rows FPL has yet to write', gwh.includes('Top score <b>' + best + '</b>'), (gwh.match(/Top score <b>\d+<\/b>/) || [''])[0]); }
    void ctx;
  }
  check('H8 the click: data-md-more toggles Home.OPEN, the card\'s class and aria-expanded, with no redraw (an opened card\'s Doubts fitted: UI.fitMore, the wave 11 review)', /const x = e\.target\.closest\('\[data-md-more\]'\);\s*if \(x\) \{ const k = \+x\.getAttribute\('data-md-more'\), card = x\.closest\('\.k-mc'\), open = !Home\.OPEN\.has\(k\); open \? Home\.OPEN\.add\(k\) : Home\.OPEN\.delete\(k\); if \(card\) \{ card\.classList\.toggle\('open', open\); if \(open\) UI\.fitMore\(card\); \} x\.setAttribute\('aria-expanded', String\(open\)\); return; \}/.test(PAGE));
  check('H9 the CSS: a closed compact card hides its table and shows its foot; open, the reverse; the hero\'s table always, its More rows only open', /\.k-mc\.cp \.k-xt\{display:none;/.test(KCSS) && /\.k-mc\.cp\.open \.k-xt\{display:block\}/.test(KCSS) && /\.k-mc\.cp\.open \.k-mc-ft\{display:none\}/.test(KCSS) && /\.k-xm\{display:none\}/.test(KCSS) && /\.k-mc\.open \.k-xm\{display:block\}/.test(KCSS));
  check('H10 Home draws the newest preview, never a recap (change 3)', /import \{ newestPreview, linesHTML \} from '\.\.\/\.\.\/feed\/gwarticles\.js';/.test(HOME) && /a = newestPreview\(\)/.test(HOME) && !/\bnewest\(\)/.test(HOME));

  console.log('--- D the live dot (change 2)');
  {
    const { mods } = await boot(LIVE, 'matchnight');
    const M = mods.model, MU = mods.matchup, i = M.youIndex(), m = M.mx(i);
    const on = m.tl.players.concat(m.tr.players).filter(x => x.started && !x.finished && M.statusLine(x, true).live && /\d/.test(M.statusLine(x, true).t));
    const chips = on.map(x => MU.chip(x).html);
    check('D1 the pitch: every player on the pitch has the green dot before his minute; nobody else has one', on.length > 0 && chips.every(h => /<span class="md-sl-t"><i class="k-ld" aria-hidden="true"><\/i><b class="n">\d+’<\/b>/.test(h)) && m.tl.players.concat(m.tr.players).filter(x => !on.includes(x)).every(x => !MU.chip(x).html.includes('k-ld')), on.map(x => x.p.Player).join(', '));
    check('D2 the head to head: the dot before the live minute (kit.js h2hSide), never before FT or a kick-off', /\(s\.when\.live \? LIVE_DOT : ''\) \+ '<b>' \+ esc\(s\.when\.t\) \+ '<\/b>'/.test(KIT));
    check('D3 the dot: 6 px, the live green, a gentle pulse that stops under prefers-reduced-motion', /\.k-ld\{[^}]*width:6px;height:6px;[^}]*background:var\(--live\);[^}]*animation:k-ld 1\.6s ease-in-out infinite\}/.test(KCSS) && /@keyframes k-ld\{0%,100%\{opacity:1\}50%\{opacity:\.35\}\}/.test(KCSS) && /@media \(prefers-reduced-motion:reduce\)\{\.k-ld\{animation:none\}\}/.test(KCSS));
  }

  console.log('--- S My team > Season (change 5, change 6)');
  {
    const { mods, D } = await boot(LIVE, 'matchnight');
    const h = mods.season.seasonPage(TEAM), RS = mods.insights.results(), W = RS.teams[TEAM].weeks;
    const rows = [...h.matchAll(/<(?:a|button) class="tm-rw" [^>]*?(?: style="--mc:([^"]*)")? aria-label="[^"]*"><span class="tm-rwl"><span class="t-sfig tm-rwg">GW(\d+)<\/span>[\s\S]*?<span class="tm-rwf"><b class="t-fig( lost)?">(\d+)<\/b><b class="t-fig tm-rwd">-<\/b><b class="t-fig( lost)?">(\d+)<\/b><\/span><i class="k-rd ([wdl])"[^>]*>[WDL]<\/i>(?:<span class="t-meta tm-rwt">Top scorer ([^<]*) <b>(\d+)<\/b><\/span>)?<\/(?:a|button)>/g)];
    const top = g => { const xi = (D.gl || []).filter(r => +r.GW === g && r.Team === TEAM && r.Started === 'XI'); if (!xi.length) return null; const b = Math.max(...xi.map(r => +r['GW pts'] || 0)); return { pts: b, names: xi.filter(r => (+r['GW pts'] || 0) === b).map(r => r.Player) }; };
    const bad = [];
    W.forEach(w => {
      const r = rows.find(x => +x[2] === w.gw); if (!r) { bad.push('GW' + w.gw + ' missing'); return; }
      const t = top(w.gw), lane = mods.kit.lane(w.opp);
      if (r[1] !== lane) bad.push('GW' + w.gw + ' tab ' + r[1] + ' v ' + lane);
      if (!!r[3] !== (w.res === 'L') || !!r[5] !== (w.res === 'W')) bad.push('GW' + w.gw + ' weight');
      if (t ? r[8] !== t.names.join(', ').replace(/&/g, '&amp;').replace(/'/g, '&#39;') || +r[9] !== t.pts : r[8]) bad.push('GW' + w.gw + ' top ' + r[8] + ' ' + r[9]);
    });
    check('S1 every result: the opponent\'s colour tab, the losing score regular and the winner bold (a draw both bold), and under it your top scorer that week with his points (GW Log, your XI)', bad.length === 0 && rows.length === W.length, bad.slice(0, 4).join(' | '));
    check('S2 the summary has no Luck definition row (Parker: "Don\'t waste an entire bottom card on luck")', !/tm-sdef">Luck is/.test(h) && /<span class="t-sec">Luck<\/span>/.test(h));
    /* wave 11: each part of Season is a bounded box (kit.js box), its head inside it; a result row's gameweek and its v or at
       share one span (tm-rwl), so they share a baseline in the 52 px row */
    check('S3 Against each manager: a box, column heads over the figures and each opponent\'s colour tab', /<section class="k-box tm-vss"><header class="k-box-h"><h2 class="t-sec">Against each manager<\/h2><\/header><div class="k-box-b"><div class="tm-vsh t-th" aria-hidden="true"><span>Manager<\/span><span>Points<\/span><span>W-D-L<\/span><\/div>/.test(h) && [...h.matchAll(/<button type="button" class="tm-vs" data-open="manager:([^"]+)" style="--mc:([^"]+)"/g)].every(x => x[2] === mods.kit.lane(x[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'"))));
    check('S4 the CSS: a result row and a manager row wear --mc as a 3 px tab', /\.tm-rw\{[^}]*box-shadow:inset 3px 0 0 var\(--mc\)\}/.test(TCSS) && /\.tm-vs\{display:grid;[^}]*box-shadow:inset 3px 0 0 var\(--mc\)\}/.test(TCSS));
  }

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
