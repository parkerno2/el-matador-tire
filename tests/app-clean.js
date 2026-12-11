// The rights-clean mode and the pictures (wave 12, 8 Dec 2026; the commercial review of 27 Sep named four blockers to
// selling Matchweek: EA-style ratings under the cards, Premier League photos and crests hot-linked from
// resources.premierleague.com, "FPL" in names and copy, and "live from the FPL API" copy). Two settings in league.json's
// brand: clean (the clean rating and the words; on in the demo, off for El Matador) and images ('official', the default
// everywhere and in the demo, Parker: "I'd prefer to use the API photos and badges and favicons and nationalities
// wherever possible for the actual product"; or 'own', no picture from another site).
//   S  the settings: league.js checks both, the demo's config turns clean on (off with --no-clean) and keeps the
//      official pictures ('own' with --own-images), El Matador has neither
//   R  the clean rating (core.gen.js and src-prod/base.js alike: cleanTable, cleanOvr): FPL's public numbers only (ICT,
//      points per 90, minutes; the Draft rank below ICT_FULL minutes), ranked within the position and read off the house
//      ladder on the 40 to 99 scale, so the Plates' tiers keep their meaning; no EA figure can move it
//   I  the pictures: official in either mode (FPL's photos, the Premier League's badges, the flags with flagcdn.com
//      behind them), our designs as the fallback for a missing or failed one (clubMark through CMFAIL and BADGEBAD, the
//      two initials of faceIni on the faces and Plates), and under 'own' nothing from another site at all
//   A  the whole app on the demo's tabs in the five states of tests/fixtures/matchday-states.js, every page and sheet:
//      clean with official pictures asks for FPL's photos and the Premier League's badges as today and names nobody's
//      product; clean with 'own' pictures has no address of another site in any picture, nothing from the Premier
//      League's hosts but the one link out, no crest image and no photo
//   W  the words: every string that named FPL or the Premier League goes through UI.say (or form.js per), today's words
//      first, word for word, and the clean words after
// Plain Node: the engine and the real modules run in a vm.   node tests/app-clean.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + String(info).slice(0, 600) : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg/tools/matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const S = require('./fixtures/matchday-states.js');
const L = require(path.join(MW, 'tools/league.js'));
const names = require(path.join(ROOT, 'fplgg/tools/demo/names.js')), build = require(path.join(ROOT, 'fplgg/tools/demo/build-demo.js'));
const CFG = L.load(), MAP = names.mapping(Object.keys(CFG.teams).map(t => ({ Team: t, Manager: CFG.teams[t].mgr })), build.leagueInitials(CFG), build.leagueShorts(CFG), CFG.aliases);
MAP.ban = names.banMap(CFG);
const CORE = rd('core.gen.js'), BASE = rd('src-prod/base.js');
const DEMO_CFG = names.anonymiseLeague(CFG, MAP), TODAY_CFG = names.anonymiseLeague(CFG, MAP, { clean: false }), OWN_CFG = names.anonymiseLeague(CFG, MAP, { images: 'own' });
const TABS = S.read(path.join(ROOT, 'site/public/demo/data'));
const TEAM = TABS.managers.rows[0].Team;
const fileOf = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lum = h => { const v = parseInt(h.slice(1), 16); const c = [v >> 16, (v >> 8) & 255, v & 255].map(x => { x /= 255; return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

/* ---------- S the settings ---------- */
console.log('--- S the settings');
check('S1 El Matador\'s league.json has no brand: today\'s ratings, words and pictures', !CFG.brand || (!CFG.brand.clean && CFG.brand.images !== 'own'));
check('S2 league.js takes brand { clean: true | false, images: "official" | "own" }, each optional, and refuses anything else (a string, another key, another images value, not an object)',
  L.problems(Object.assign({}, CFG, { brand: { clean: true } })).length === 0 && L.problems(Object.assign({}, CFG, { brand: { clean: false, images: 'official' } })).length === 0 && L.problems(Object.assign({}, CFG, { brand: { images: 'own' } })).length === 0
  && L.problems(Object.assign({}, CFG, { brand: { clean: 'yes' } })).some(p => /brand\.clean: true or false/.test(p)) && L.problems(Object.assign({}, CFG, { brand: { clean: true, logo: 1 } })).some(p => /brand\.logo: unknown/.test(p))
  && L.problems(Object.assign({}, CFG, { brand: { images: 'none' } })).some(p => /brand\.images: "official"/.test(p)) && L.problems(Object.assign({}, CFG, { brand: 1 })).some(p => /^brand: an object/.test(p)));
check('S3 the demo\'s config: clean on with the house ratings and the official pictures by default; { clean: false } (--no-clean) turns clean off; { images: "own" } (--own-images) our pictures; all pass the checks',
  DEMO_CFG.brand.clean === true && DEMO_CFG.brand.images === 'official' && DEMO_CFG.ratings === 'house' && TODAY_CFG.brand.clean === false && TODAY_CFG.brand.images === 'official' && OWN_CFG.brand.clean === true && OWN_CFG.brand.images === 'own'
  && [DEMO_CFG, TODAY_CFG, OWN_CFG].every(c => L.problems(c).length === 0));
check('S4 build-demo.js passes --no-clean and --own-images through, and only as options', /const noClean = argv\.includes\('--no-clean'\);/.test(rd('../demo/build-demo.js')) && /const ownImages = argv\.includes\('--own-images'\);/.test(rd('../demo/build-demo.js')) && /names\.anonymiseLeague\((?:cfg|demoArticles\(cfg, SITE\)), m, \{ clean: !noClean, images: ownImages \? 'own' : 'official' \}\)/.test(rd('../demo/build-demo.js')));
check('S5 tabs.js leaves the EA tabs unread in the clean mode, whatever the ratings key says', /export const HOUSE = typeof LEAGUE !== 'undefined' && !!LEAGUE && \(LEAGUE\.ratings === 'house' \|\| !!\(LEAGUE\.brand && LEAGUE\.brand\.clean === true\)\);/.test(rd('src/data/tabs.js')));

/* ---------- the engine alone ---------- */
function engine(cfg) {
  const ctx = { window: {}, document: {}, localStorage: { getItem: () => null, setItem() { }, removeItem() { } }, location: { search: '', hash: '' }, navigator: {}, console: { log() { }, warn() { }, error() { } }, setTimeout: () => 0, clearTimeout() { }, fetch: () => new Promise(() => { }), Intl, URLSearchParams, performance: { now: () => 0 }, Date, Math, JSON, Object, Array, String, Number, Set, Map, Promise, RegExp, Error, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(L.header(cfg) + CORE + '\n;this.__t = { CLEAN, OWN_IMG, BADGEBAD, CMFAIL, HOUSE, CLEAN_W, CLEAN_M0, CLEAN_CURVE, HOUSE_POOL, ICT_MIN, ICT_FULL, CLUBMARK, cleanTable, cleanOvr, ovrOf, ovrParts, dynOvr, tierOf, faceIni, faceUrls, flagUrls, badgeImg, clubMark, faceImgHTML, D };', ctx);
  const t = ctx.__t; t.D.gwsByGw = {}; t.D.gwsCur = {}; t.D.gw = 1; t.D.clubs = { ARS: 3 }; return t;
}
console.log('--- R the clean rating');
{
  const E = engine(DEMO_CFG), T = engine(Object.assign({}, CFG));
  check('R1 the switch in the engine: CLEAN and HOUSE on for the demo, both off for El Matador', E.CLEAN === true && E.HOUSE === true && T.CLEAN === false && T.HOUSE === false);
  check('R2 the named figures: ICT, points per 90 and minutes weighed 45, 35, 20 (a keeper 0, 60, 40), the shrink 270 minutes, the ladder 94, 85, 78, 65, 62, 55, 40',
    JSON.stringify(E.CLEAN_W) === '{"GKP":[0,0.6,0.4],"OUT":[0.45,0.35,0.2]}' && E.CLEAN_M0 === 270 && JSON.stringify(E.CLEAN_CURVE) === '[[0,94],[0.1,85],[0.5,78],[1,65],[1.125,62],[2,55],[4,40]]');
  /* 400 midfielders, each better than the next in all three numbers, every one past ICT_FULL minutes */
  const mid = Array.from({ length: 400 }, (_, i) => ({ Code: 'm' + i, Player: 'M' + i, 'Full name': 'Mid Fielder' + i, Pos: 'MID', Status: 'a', ICT: String(500 - i), Mins: String(3000 - i), 'Season pts': String(400 - i * 0.9), 'Draft rank': String(i + 1) }));
  E.D.plr = mid;
  const at = k => E.ovrOf(mid[k - 1]);
  check('R3 the ladder by place among a position\'s 80 (a club XI\'s worth): 1st 94, 9th 85 (elite), 41st 78 (gold), 81st 65, 161st 55, 321st and on 40', at(1) === 94 && at(9) === 85 && at(41) === 78 && at(81) === 65 && at(161) === 55 && at(321) === 40 && at(400) === 40, [1, 9, 41, 81, 161, 321, 400].map(at).join(' '));
  check('R4 between the anchors a straight line, and the scale never leaves 40 to 94 (dynOvr adds -3 to +5, so 99 at most)', at(5) === 90 && at(21) === 82 && mid.every(p => E.ovrOf(p) >= 40 && E.ovrOf(p) <= 94 && Number.isInteger(E.ovrOf(p))));
  const tiers = mid.map(p => E.tierOf(Object.assign({ Drafted: '' }, p))), cnt = k => tiers.filter(t => t === k).length;
  check('R5 the tiers mean what they did: 85 and up elite, 78 to 84 gold, the rest silver (on 400 midfielders: 11, the 10th and 11th rounding up to 85; 31, down to the 42nd; 358)', cnt('elite') === 11 && cnt('gold') === 31 && cnt('silver') === 358, cnt('elite') + ' ' + cnt('gold') + ' ' + cnt('silver'));
  const p0 = Object.assign({}, mid[200], { OVR: '99' });
  E.D.fc27 = { [p0.Code]: { ovr: 99 } };
  check('R6 no EA figure moves it: a Rosters OVR of 99 and an FC27 row of 99 leave the card where the numbers put it', E.ovrOf(p0) === E.ovrOf(mid[200]) && E.ovrOf(p0) < 78);
  const pr = E.ovrParts(mid[3]);
  check('R7 ovrParts says clean and blends nothing (ICT is in the rating already)', pr.clean === true && pr.ict === null && pr.w === 1 && pr.base === E.ovrOf(mid[3]));
  /* the keepers: ICT does not count */
  const gk = [0, 1, 2].map(i => ({ Code: 'g' + i, Player: 'G' + i, Pos: 'GKP', Status: 'a', ICT: String([10, 90, 50][i]), Mins: '1200', 'Season pts': String([60, 60, 30][i]), 'Draft rank': '100' }));
  const fill = Array.from({ length: 12 }, (_, i) => ({ Code: 'f' + i, Player: 'F' + i, Pos: 'GKP', Status: 'a', ICT: '20', Mins: String(300 + i * 60), 'Season pts': String(10 + i), 'Draft rank': String(200 + i) }));
  E.D.plr = mid.concat(gk, fill);
  check('R8 a keeper\'s ICT does not count: two keepers alike but for ICT (10 and 90) rate the same; fewer points per 90 rate lower', E.ovrOf(gk[0]) === E.ovrOf(gk[1]) && E.ovrOf(gk[2]) < E.ovrOf(gk[0]));
  /* the cold start: under ICT_FULL minutes the Draft rank fills in; a player gone from the league gets none of it */
  const star = { Code: 's1', Player: 'Star', Pos: 'MID', Status: 'a', ICT: '0', Mins: '0', 'Season pts': '0', 'Draft rank': '1' };
  const gone = Object.assign({}, star, { Code: 's2', Status: 'u' }), nobody = Object.assign({}, star, { Code: 's3', 'Draft rank': '999' });
  E.D.plr = mid.concat(star, gone, nobody);
  check('R9 no minutes yet: the Draft rank stands in (the game\'s 1st ranks with the best regulars), a player marked unavailable (gone) and an unranked one go to the bottom', E.ovrOf(star) >= 90 && E.ovrOf(gone) === 40 && E.ovrOf(nobody) === 40, E.ovrOf(star) + ' ' + E.ovrOf(gone) + ' ' + E.ovrOf(nobody));
  const half = Object.assign({}, star, { Code: 's4', ICT: '5', Mins: '450', 'Season pts': '6' });
  E.D.plr = mid.concat(half);
  const tb = E.cleanTable();
  check('R10 the Draft rank\'s share falls as his minutes reach ICT_FULL (450 of 900: half of each), so a few weak games move a strong start only so far', E.ICT_FULL === 900 && E.ovrOf(half) < 94 && E.ovrOf(half) > 40 && tb.s4.s > 0.4 && tb.s4.s < 0.6, E.ovrOf(half) + ' ' + tb.s4.s);
  check('R11 one table per Players tab: every card reads the same, a new tab builds a new one', E.cleanTable() === tb && (E.D.plr = mid.slice(), E.cleanTable() !== tb));
  check('R12 a player the Players tab does not have takes the house rating; a row with no code too', E.ovrOf({ Code: 'zz', Pos: 'MID', 'Proj pts': 0 }) === 62 && E.ovrOf({ Pos: 'MID' }) === 62);
  /* early in a season: under ten regulars, everyone who has played is the reference */
  const early = Array.from({ length: 30 }, (_, i) => ({ Code: 'e' + i, Player: 'E' + i, Pos: 'FWD', Status: 'a', ICT: String(30 - i), Mins: String(90 + (i % 3)), 'Season pts': String(12 - i * 0.3), 'Draft rank': String(i + 1) }));
  E.D.plr = early;
  const ev = early.map(p => E.ovrOf(p));
  check('R13 the first weeks (nobody at ICT_MIN minutes yet): the ratings still spread from 94 down, in the Draft rank\'s order where the games say little', ev[0] === 94 && ev.every((v, i) => !i || v <= ev[i - 1]) && new Set(ev).size > 10, ev.join(' '));
  check('R14 core.gen.js and src-prod/base.js carry the same clean rating (the house block, cleanTable to faceIni)', (() => { const blk = s => { const a = s.indexOf('/* house rating (ROADMAP C3'), b = s.indexOf('function tierOf(p){'); return a > 0 && b > a ? s.slice(a, b) : null; }; return blk(CORE) !== null && blk(CORE) === blk(BASE) && /function cleanTable\(\)/.test(blk(CORE)) && /function faceIni\(p\)/.test(blk(CORE)); })());
  const docs = fs.readFileSync(path.join(MW, 'docs/ARCHITECTURE.md'), 'utf8');
  check('R15 docs/ARCHITECTURE.md writes the formula down (the three numbers, the weights, the Draft rank below 900 minutes, the ladder)', /## The rights-clean mode and the clean rating/.test(docs) && /45, 35 and 20/.test(docs) && /Draft rank/.test(docs) && /94, 85, 78, 65, 62, 55 and 40/.test(docs));
}

/* ---------- I the pictures ---------- */
console.log('--- I the pictures');
{
  const E = engine(DEMO_CFG), O = engine(OWN_CFG), T = engine(Object.assign({}, CFG));
  [E, O, T].forEach(x => { x.D.plr = TABS.players.rows; });
  const code = TABS.players.rows[0].Code;
  check('I1 the settings in the engine: OWN_IMG off for the demo (clean, official pictures) and El Matador, on under "own"', E.OWN_IMG === false && T.OWN_IMG === false && O.OWN_IMG === true && E.CLEAN === true && O.CLEAN === true);
  check('I2 official pictures in the clean mode: the photo chain as today (FPL\'s photo for every player, an FC cutout first where the league keeps one), the flags with flagcdn.com behind them',
    TABS.players.rows.every(p => E.faceUrls(p.Code).some(u => /premierleague25\/photos\/players\/110x140\//.test(u))) && JSON.stringify(E.faceUrls(code)) === JSON.stringify(T.faceUrls(code)) && JSON.stringify(E.flagUrls('FR')) === JSON.stringify(T.flagUrls('FR')) && /flagcdn\.com/.test(E.flagUrls('FR')[1]));
  const ars = E.badgeImg('ARS', 18);
  check('I3 official pictures in the clean mode: the Premier League\'s badge, the same markup as El Matador\'s, our mark only if it fails (CMFAIL)', ars === T.badgeImg('ARS', 18) && /^<img class="crest" style="height:18px" decoding="async" src="https:\/\/resources\.premierleague\.com\/premierleague\/badges\/50\/t3\.png" alt="ARS" onerror="CMFAIL\(this\)">$/.test(ars), ars);
  /* the designed fallback: a badge that fails becomes our mark at its height, the next draw goes straight to it */
  const img = { style: { height: '18px' }, getAttribute: k => ({ alt: 'ARS', src: 'https://resources.premierleague.com/premierleague/badges/50/t3.png' })[k], parentNode: { classList: { contains: () => false } } };
  E.CMFAIL(img);
  check('I4 a badge that fails to load: our club mark in its place at its height; the next draw goes straight to the mark until BADGEBAD is emptied (main.js retryFaces, with FACEBAD)',
    /^<svg class="crest cm" viewBox="0 0 40 40" width="18" height="18" role="img" aria-label="Arsenal"><circle class="cm-f"[^>]* fill="#DB0007"\/>/.test(img.outerHTML || '') && /^<svg class="crest cm"/.test(E.badgeImg('ARS', 18)) && (E.BADGEBAD.clear(), /^<img class="crest"/.test(E.badgeImg('ARS', 18)))
    && /BADGEBAD\.clear\(\)/.test(rd('src/main.js').slice(rd('src/main.js').indexOf('const retryFaces')).split('\n')[0]), img.outerHTML);
  const cbox = { innerHTML: '', cls: new Set(['sk-cb', 'im']) }; cbox.classList = { contains: c => cbox.cls.has(c), remove: c => cbox.cls.delete(c), add: c => cbox.cls.add(c) };
  E.CMFAIL({ style: { height: '13px' }, getAttribute: k => ({ alt: 'LEE', src: 'x.png' })[k], parentNode: cbox });
  check('I5 in a club circle (sk-cb) the mark fills the circle: im off, cmk on', /^<svg class="crest cm" viewBox="0 0 40 40" role="img" aria-label="Leeds">/.test(cbox.innerHTML) && cbox.cls.has('cmk') && !cbox.cls.has('im'), cbox.innerHTML);
  check('I6 a club with no badge (none in the Clubs tab, no favicon) wears the neutral mark at once; no club, nothing', /^<svg class="crest cm cm-x"[^>]*>[\s\S]*>XYZ<\/text><\/svg>$/.test(E.badgeImg('XYZ', 0)) && !/ fill="#|<img| width="/.test(E.badgeImg('XYZ', 0)) && E.badgeImg('', 18) === '');
  const own = O.badgeImg('ARS', 18);
  check('I7 "own": no photo (faceUrls empty for every player), the app\'s own flags alone, every badge our mark (no image, no address)', TABS.players.rows.every(p => O.faceUrls(p.Code).length === 0) && JSON.stringify(O.flagUrls('FR')) === '["icons/flags/fr.svg"]'
    && /^<svg class="crest cm" viewBox="0 0 40 40" width="18" height="18" role="img" aria-label="Arsenal">/.test(own) && /<text class="cm-t"[^>]* fill="#FFFFFF" textLength="24" lengthAdjust="spacingAndGlyphs">ARS<\/text><\/svg>$/.test(own) && !/<img|https?:|src=/.test(own), own);
  const clubs = TABS.clubs.rows.map(r => r.Short), missing = clubs.filter(c => !E.CLUBMARK[c]);
  check('I8 every club in the data has its mark in our table (' + clubs.length + ' clubs)', missing.length === 0, missing.join(', '));
  const weak = Object.keys(E.CLUBMARK).filter(k => { const m = E.CLUBMARK[k]; return !(m.length === 3 && m.every(c => /^#[0-9A-F]{6}$/.test(c)) && ratio(m[0], m[1]) >= 4.5); });
  check('I9 every mark\'s letters read 4.5:1 or better on its fill, every colour a #RRGGBB (' + Object.keys(E.CLUBMARK).length + ' marks)', weak.length === 0, weak.map(k => k + ' ' + ratio(E.CLUBMARK[k][0], E.CLUBMARK[k][1]).toFixed(2)).join(', '));
  check('I10 the initials: two from the full name (Alexander Isak AI), a short name\'s own two (J.Timber JT), a "Jr" on the end does not count (Kroupi.Jr, Junior Kroupi: JK), one word one letter',
    E.faceIni({ Code: 'x', Player: 'Isak', 'Full name': '' }) === 'I' && E.faceIni({ Code: 'x', Player: 'J.Timber' }) === 'JT' && E.faceIni({ Code: 'x', Player: 'Bruno G.' }) === 'BG'
    && (() => { E.D.plr = [{ Code: 'k', Player: 'Kroupi.Jr', 'Full name': 'Junior Kroupi' }, { Code: 'i', Player: 'Isak', 'Full name': 'Alexander Isak' }]; const r = E.faceIni({ Code: 'k', Player: 'Kroupi.Jr' }) === 'JK' && E.faceIni({ Code: 'i', Player: 'Isak' }) === 'AI'; E.D.plr = TABS.players.rows; return r; })());
  check('I11 every player of the data gets two initials', TABS.players.rows.every(p => E.faceIni(p).length === 2), TABS.players.rows.filter(p => E.faceIni(p).length !== 2).map(p => p.Player).slice(0, 5).join(', '));
  const pl = TABS.players.rows[0], fh = E.faceImgHTML(pl);
  check('I12 the Plate: the photo chain in the clean mode as today; every photo failed, his two initials on the medallion (noface), and the chain\'s last step falls to the same',
    /^<img decoding="async"[^>]*(?:src|data-alt)="[^"]*https:\/\/resources\.premierleague\.com\/premierleague25\/photos\/players\/110x140\//.test(fh) && fh.includes("this.outerHTML='<span class=noface>" + E.faceIni(pl) + "</span>'")
    && O.faceImgHTML(pl) === '<span class="noface">' + O.faceIni(pl) + '</span>', fh.slice(-160));
  const css = rd('src/css/16-marks.css');
  check('I13 16-marks.css: the marks, faces and medallions on the tokens alone (no colour of its own), the mark\'s type in the figure font, the face\'s disc only behind initials',
    !/#[0-9A-Fa-f]{3,8}\b|rgba?\(/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')) && /svg\.cm \.cm-t\{font-family:var\(--f-num\)/.test(css) && /\.fc-i:has\(> \.ini\)\{background:linear-gradient\(165deg,var\(--top\),var\(--raised\)\)\}/.test(css) && /\.fc \.noface\{/.test(css) && !/16-clean/.test(rd('docs/ARCHITECTURE.md')));
  check('I14 the image warm-up asks for every badge with the official pictures, as before, and none under "own"', /if \(!UI\.ownImages\(\)\) Object\.values\(D\.clubs \|\| \{\}\)\.forEach\(c => \{ if \(c\) urls\.push\('https:\/\/resources\.premierleague\.com\/premierleague\/badges\/50\/t' \+ c \+ '\.png'\); \}\);/.test(rd('src/main.js')) && /ro\.forEach\(p => \{ const u = UI\.faceSrcs\(p\.Code\)\[0\]; if \(u\) urls\.push\(u\); \}\);/.test(rd('src/main.js')));
  check('I15 the service worker\'s image cache is as it was (emt-img-v2), and a failed picture is still not pinned (the page tells the worker; FACEBAD and BADGEBAD are emptied every ten minutes and back online)',
    /emt-img-v2/.test(rd('sw.template.js')) && /img-bad/.test(rd('sw.template.js')) && /c && c\.postMessage\(\{ type: 'img-bad', url: u \}\)/.test(rd('src/main.js')) && /setInterval\(retryFaces, 600e3\);/.test(rd('src/main.js')) && /addEventListener\('online', retryFaces\);/.test(rd('src/main.js')));
  check('I16 a list face: a photo that failed this session is skipped (FACEBAD), each failure in the chain is remembered, and the last step is his two initials', /const urls = faceSrcs\(code\)\.filter\(u => typeof FACEBAD === 'undefined' \|\| !FACEBAD\.has\(u\)\);/.test(rd('src/ui.js')) && /onerror="try\{FACEBAD\.add\(this\.getAttribute\(\\'src\\'\)\)\}catch\(e\)\{\}var a=/.test(rd('src/ui.js')) && /ini = esc\(typeof faceIni === 'function' \? faceIni\(p\)/.test(rd('src/ui.js')));
}

/* ---------- A the whole app ---------- */
function modFn(src) {
  const out = [];
  const s = src.replace(/^import \* as (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2");')
    .replace(/^import \{([^}]+)\} from '([^']+)';?/gm, (m, list, p) => 'const {' + list.replace(/(\w+) as (\w+)/g, '$1: $2') + '} = __req("' + p + '");')
    .replace(/^import (\w+) from '([^']+)';?/gm, 'const $1 = __req("$2").default;')
    .replace(/^export (async function|function|const|let) ([\w$]+)/gm, (m, k, n) => { out.push(n); return k + ' ' + n; })
    .replace(/^export \{([^}]+)\};?/gm, (m, list) => { list.split(',').map(x => x.trim()).filter(Boolean).forEach(n => out.push(n)); return ''; })
    .replace(/^export default /gm, 'const __default = ');
  return '(function(__req){' + s + '\nreturn {' + out.map(n => 'get ' + n + '(){return ' + n + '}').join(',') + (/const __default = /.test(s) ? (out.length ? ',' : '') + 'default: __default' : '') + '};})';
}
const STUB = {
  'feed/index.js': { jiveTodo: () => [], buildPosts: () => [], shows: () => [], showPending: () => null, mmss: () => '', warm: () => { }, flagged: () => ({ xi: [], bench: [] }) },
  'feed/showsync.js': { showSlot: () => null, showNoteHTML: () => '' }, 'usage.js': { usageHTML: () => '', usageWanted: () => false, countOpen: () => { } },
};
async function boot(state, cfg) {
  const NOW = state.now.getTime();
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  const store = { 'emt-myteam': TEAM };
  const el = () => ({ remove() { }, appendChild() { }, insertAdjacentHTML() { }, addEventListener() { }, setAttribute() { }, classList: { add() { }, remove() { }, toggle() { }, contains: () => false }, style: {}, dataset: {}, querySelector: () => null, querySelectorAll: () => [] });
  const ctx = { console: { log() { }, warn() { }, error() { } }, Date: FD, Math, JSON, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Symbol, parseFloat, parseInt, isNaN, isFinite, Promise, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 0, clearInterval() { }, requestAnimationFrame: () => 0, Intl, RegExp, Error, Infinity, NaN, URLSearchParams, encodeURIComponent, decodeURIComponent, fetch: () => new Promise(() => { }),
    window: {}, document: { documentElement: Object.assign(el(), { getAttribute: k => (k === 'data-pal' ? 'matchnight' : null) }), createElement: el, createElementNS: el, head: el(), body: Object.assign(el(), { getAttribute: () => 'gw' }), querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() { }, activeElement: null, visibilityState: 'visible', fonts: { ready: new Promise(() => { }) } },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem(k, v) { store[k] = String(v); }, removeItem(k) { delete store[k]; } }, sessionStorage: { getItem: () => null, setItem() { }, removeItem() { } }, navigator: {}, location: { search: '', hash: '', pathname: '/' }, history: { replaceState() { }, pushState() { }, state: null }, innerWidth: 390, innerHeight: 844, addEventListener() { }, matchMedia: () => ({ matches: false, addEventListener() { } }) };
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(L.header(cfg) + names.substituteCode(CORE, MAP), ctx, { filename: 'core.js' });
  ctx.__tabs = name => { const t = state.tabs[fileOf(name)]; return Promise.resolve(t ? JSON.parse(JSON.stringify(t.rows)) : []); };
  await vm.runInContext('readTab = __tabs; loadData(true)', ctx);
  const mods = {};
  const load = file => {
    if (STUB[file]) return STUB[file];
    if (mods[file]) return mods[file];
    mods[file] = {};   /* a cycle sees the module once it has loaded */
    const dir = path.posix.dirname(file), req = p => load(path.posix.normalize(path.posix.join(dir, p)));
    const m = vm.runInContext(modFn(rd('src/' + file)), ctx, { filename: file })(req);
    Object.defineProperties(mods[file], Object.getOwnPropertyDescriptors(m));
    return mods[file];
  };
  const M = {};
  M.palette = load('palette.js'); M.ui = load('ui.js'); M.ui.setPalette(M.palette);
  ['matchday', 'team', 'league', 'stats'].forEach(p => { M[p] = load('pages/' + p + '.js').default; });
  M.sheets = load('sheets/index.js').SHEETS;
  return { M, D: vm.runInContext('D', ctx), ctx };
}
/* every screen of one state: [name, html] */
function screens(b) {
  const { M, D } = b, out = [];
  const add = (name, f) => { try { out.push([name, String(f())]); } catch (e) { out.push([name, '<p class="err">' + String(e && e.stack || e).split('\n').slice(0, 2).join(' ') + '</p>']); } };
  add('home', () => M.matchday.render('home', []));
  add('gameweek', () => M.matchday.render('gameweek', []));
  (D.fx || []).filter(f => +f.GW === D.gw).forEach((f, i) => add('matchup ' + i, () => M.matchday.render('matchup', [String(i)])));
  ['overview', 'lineup', 'squad', 'season', 'fixtures'].forEach(s => add('team ' + s, () => M.team.render(s, [])));
  (M.league.subs || []).forEach(s => add('league ' + s.id, () => M.league.render(s.id, [])));
  add('league transfers', () => M.league.render('transfers', []));
  add('stats', () => M.stats.render('', []));
  const ro = D.ro || [], owned = new Set(ro.map(p => String(p.Code)));
  const picks = [ro.find(p => p.Team === TEAM), ro.find(p => p.Status === 'd' || p.Status === 'i'), (D.plr || []).find(p => !owned.has(String(p.Code)) && +p['Season pts'] > 10), (D.plr || []).find(p => p.Status === 'u')].filter(Boolean);
  picks.forEach(p => add('player ' + p.Player, () => M.sheets.player.render(String(p.Code))));
  Object.keys(TEAMS_OF(D)).forEach(t => add('manager ' + t, () => M.sheets.manager.render(t)));
  add('menu', () => M.sheets.menu.render());
  add('menu how', () => M.sheets.menu.render('how'));
  add('search', () => M.sheets.search.render());
  ['pf', 'GKP', 'goals', 'bench'].forEach(s => add('stat ' + s, () => M.sheets.stat.render(s)));
  return out;
}
const TEAMS_OF = D => Object.fromEntries((D.st || []).map(s => [s.Team, 1]));
const visible = h => String(h).replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const said = h => visible(h) + ' ' + [...String(h).matchAll(/(?:aria-label|title|alt|placeholder)="([^"]*)"/g)].map(m => m[1]).join(' ');
const BRAND = /\bFPL\b|Fantasy Premier League|Premier League/;
const ADDR = /(?:src|data-alt|srcset|href)="([^"]*)"|url\(([^)]*)\)/g;

(async () => {
  const STATES = ['pre', 'locked', 'live', 'prov', 'final'];
  console.log('--- A the whole app, the clean mode with the official pictures (the demo), five states');
  const off = { screens: 0, badges: 0, photos: 0 };
  for (const st of STATES) {
    const b = await boot(S[st](TABS), DEMO_CFG), list = screens(b), all = list.map(([, h]) => h).join('\n');
    off.screens += list.length;
    const errs = list.filter(([, h]) => /class="err"/.test(h));
    check(st + ' O1 every screen draws (' + list.length + ')', errs.length === 0 && list.length >= 25, errs.map(([n, h]) => n + ': ' + visible(h).slice(0, 160)).join(' | '));
    const badges = (all.match(/<img class="crest"[^>]*src="https:\/\/resources\.premierleague\.com\/premierleague\/badges\/50\/t\d+\.png"[^>]*onerror="CMFAIL\(this\)"/g) || []).length;
    const photos = (all.match(/premierleague25\/photos\/players\/110x140\/\d+\.png/g) || []).length;
    off.badges += badges; off.photos += photos;
    check(st + ' O2 the official pictures as today: the Premier League\'s badges (' + badges + ') and FPL\'s photos (' + photos + ' in the chains), every badge with our mark behind it, no club mark drawn while a badge exists', badges > 50 && photos > 50 && !/<svg class="crest cm/.test(all) && !/class="sk-cb cmk"/.test(all));
    const named = list.filter(([, h]) => BRAND.test(said(h))).map(([n, h]) => { const t = said(h), i = t.search(BRAND); return n + ': "' + t.slice(Math.max(0, i - 40), i + 50).trim() + '"'; });
    check(st + ' O3 and the clean words: no FPL, Fantasy Premier League or Premier League in what a reader sees or hears', named.length === 0, named.slice(0, 6).join(' | '));
    check(st + ' O4 no NaN, undefined or null shown as a word', !list.some(([, h]) => /\b(NaN|undefined|null)\b/.test(visible(h))), list.filter(([, h]) => /\b(NaN|undefined|null)\b/.test(visible(h))).map(([n]) => n).join(', '));
  }
  console.log('   (' + off.screens + ' screens read: ' + off.badges + ' official badges, ' + off.photos + ' FPL photos in the chains)');

  console.log('--- A the whole app, the clean mode with our own pictures ("own"), five states');
  /* the links out to the Draft game: its home, and since wave 15 its own lineup page (Lineup's bench call, src/pages/team/lineup.js DRAFT_TEAM) */
  const DRAFT_OUT = /^https:\/\/draft\.premierleague\.com\/(?:team\/my)?$/;
  const seen = { screens: 0, marks: 0, faces: 0, medallions: 0 };
  for (const st of STATES) {
    const b = await boot(S[st](TABS), OWN_CFG), list = screens(b);
    seen.screens += list.length;
    const errs = list.filter(([, h]) => /class="err"/.test(h));
    check(st + ' A1 every screen draws (' + list.length + ': Home, the Gameweek screen, every matchup, My team, League, Stats, the player, manager, menu, search and stat sheets)', errs.length === 0 && list.length >= 25, errs.map(([n, h]) => n + ': ' + visible(h).slice(0, 160)).join(' | '));
    const offsite = [], pl = [];
    list.forEach(([n, h]) => {
      for (const m of String(h).matchAll(ADDR)) {
        const u = (m[1] !== undefined ? m[1] : m[2] || '').trim().replace(/^['"]|['"]$/g, ''), isHref = /^href=/.test(m[0]);
        if (/premierleague/i.test(u) && !(isHref && DRAFT_OUT.test(u))) pl.push(n + ': ' + u);
        if (!isHref && /^(https?:)?\/\//i.test(u)) offsite.push(n + ': ' + u.slice(0, 80));
        if (!isHref) u.split('|').forEach(x => { if (/^(https?:)?\/\//i.test(x)) offsite.push(n + ': ' + x.slice(0, 80)); });
      }
      if (/premierleague/i.test(String(h).replace(/href="https:\/\/draft\.premierleague\.com\/(?:team\/my)?"/g, '').replace(/(?:src|data-alt)="[^"]*"/g, ''))) pl.push(n + ': in the markup');
    });
    check(st + ' A2 no picture from another site: no address of another site in any src, data-alt (the fallback chain) or url()', offsite.length === 0, [...new Set(offsite)].slice(0, 6).join(' | '));
    check(st + ' A3 nothing from the Premier League\'s hosts but the links out to the Draft game, its home and its lineup page (an address in a link, never a request)', pl.length === 0, [...new Set(pl)].slice(0, 6).join(' | '));
    const all = list.map(([, h]) => h).join('\n');
    check(st + ' A4 no club crest image and no photo: no img.crest, no FPL photo class, every club circle is our mark (sk-cb cmk), never the badge circle (sk-cb im)', !/<img class="crest"/.test(all) && !/<img[^>]*class="fpl/.test(all) && !/class="sk-cb im"/.test(all) && !/class="sk-cb"/.test(all));
    const marks = (all.match(/<svg class="crest cm/g) || []).length, faces = (all.match(/class="fc-i[^"]*"[^>]*><span class="ini">/g) || []).length, med = (all.match(/class="noface"/g) || []).length;
    seen.marks += marks; seen.faces += faces; seen.medallions += med;
    check(st + ' A5 the marks, the faces and the Plates\' medallions are on the screens (' + marks + ' marks, ' + faces + ' faces, ' + med + ' medallions), every face with two initials', marks > 50 && faces > 20 && med > 20 && [...all.matchAll(/class="fc-i[^"]*"[^>]*><span class="ini">([^<]*)<\/span>/g)].every(m => /^\S{2}$/.test(m[1])));
    const named = list.filter(([, h]) => BRAND.test(said(h))).map(([n, h]) => { const t = said(h), i = t.search(BRAND); return n + ': "' + t.slice(Math.max(0, i - 40), i + 50).trim() + '"'; });
    check(st + ' A6 no FPL, Fantasy Premier League or Premier League in what a reader sees or hears (the words, aria labels, titles)', named.length === 0, named.slice(0, 6).join(' | '));
    check(st + ' A7 no NaN, undefined or null shown as a word', !list.some(([, h]) => /\b(NaN|undefined|null)\b/.test(visible(h))), list.filter(([, h]) => /\b(NaN|undefined|null)\b/.test(visible(h))).map(([n]) => n).join(', '));
    if (st === 'pre') {
      const how = (list.find(([n]) => n === 'menu how') || [])[1] || '';
      check('pre A8 How it works explains the clean rating with the engine\'s own figures (45, 35 and 20; 60 and 40; 900 minutes; 94)', /Every card is rated from this season’s numbers alone, within his position: his ICT index, points per 90 and minutes, weighed 45, 35 and 20 \(a keeper: points per 90 and minutes, 60 and 40\)\. Under 900 minutes the official Draft ranking fills in the rest\. The best at each position is 94; Elite starts at 85 and Gold at 78\./.test(how) && /Scores and lineups update on a rolling refresh\./.test(how), visible(how).slice(0, 300));
      const pn = list.find(([n]) => /^player /.test(n));
      check('pre A9 the player sheet\'s ICT tab says how his card is made, from the clean table, with no EA source named', (() => { const x = b.D.ro.find(p => p.Team === TEAM); const h = b.M.sheets.player.render(String(x.Code)); return !/FC 27|projected points/.test(h) && !!pn; })() && /if \(P\.clean\) \{/.test(rd('src/sheets/player.js')) && /'<\/b> is his rating of ' \+ P\.base \+ ' from this season’s ' \+ what/.test(rd('src/sheets/player.js')) && /the official Draft ranking fills in the rest/.test(rd('src/sheets/player.js')));
    }
  }
  console.log('   (' + seen.screens + ' screens read: ' + seen.marks + ' club marks, ' + seen.faces + ' initials faces, ' + seen.medallions + ' Plate medallions)');

  console.log('--- A today\'s look is untouched with the switch off');
  {
    const b = await boot(S.pre(TABS), TODAY_CFG), list = screens(b), all = list.map(([, h]) => h).join('\n');
    check('T1 the switch off draws today\'s pictures: the crest images, the photo chain, no club mark drawn while a badge exists', /<img class="crest"[^>]*resources\.premierleague\.com/.test(all) && /premierleague25\/photos\/players/.test(all) && !/<svg class="crest cm/.test(all));
    check('T2 and today\'s words: FPL Draft in the menu, FPL difficulty on Fixtures', /FPL Draft/.test(said(list.find(([n]) => n === 'menu')[1])) && /FPL difficulty/.test(said(list.find(([n]) => n === 'team fixtures')[1])));
  }

  /* ---------- W the words ---------- */
  console.log('--- W the words');
  {
    const files = [], walk = d => fs.readdirSync(path.join(MW, d), { withFileTypes: true }).forEach(e => { const r = d + '/' + e.name; if (e.isDirectory()) walk(r); else if (/\.js$/.test(e.name)) files.push(r); });
    walk('src');
    /* every string literal that names FPL or the Premier League, comments left out */
    const bare = [];
    files.forEach(f => {
      const lines = rd(f).replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).split('\n');
      lines.forEach((ln, i) => {
        const code = ln.replace(/(^|[^:'"\\])\/\/.*$/, '$1');
        for (const m of code.matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
          const s = m[1];
          if (!/\bFPL\b|Premier League/.test(s)) continue;
          const before = code.slice(0, m.index);
          if (/(?:UI\.say|\bsay|\bper)\(\s*$/.test(before)) continue;   /* today's words, the first of the pair */
          if (/^https:\/\/draft\.premierleague\.com\/$/.test(s) || /premierleague\.com/.test(s) && /href=/.test(s)) continue;
          bare.push(f + ':' + (i + 1) + ' ' + s.slice(0, 70));
        }
      });
    });
    check('W1 every string in src/ that names FPL or the Premier League is the first half of a say() (today\'s words), so the clean mode never shows it', bare.length === 0, bare.join(' | '));
    const UIJS = rd('src/ui.js');
    check('W2 ui.js: clean() reads league.json\'s switch, say(today\'s, clean) picks the words', /export const clean = \(\) => typeof LEAGUE !== 'undefined' && !!LEAGUE && !!LEAGUE\.brand && LEAGUE\.brand\.clean === true;/.test(UIJS) && /export const say = \(ours, cl\) => \(clean\(\) \? cl : ours\);/.test(UIJS));
    const pairs = [];
    files.forEach(f => { for (const m of rd(f).matchAll(/(?:UI\.say|\bper)\('((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\)/g)) pairs.push([f, m[1], m[2]]); });
    check('W3 the clean words name nobody else\'s product (' + pairs.length + ' pairs)', pairs.length >= 25 && pairs.every(([, , c]) => !BRAND.test(c)), pairs.filter(([, , c]) => BRAND.test(c)).map(p => p.join(': ')).join(' | '));
    const demoIdx = rd('../demo/build-demo.js');
    check('W4 the demo page\'s description names no league as ours', /a frozen week of real football data, with fictional managers/.test(demoIdx) && !/real Premier League data/.test(demoIdx));
  }
  /* ---------- G the gallery's network log ---------- */
  console.log('--- G the gallery');
  {
    const G = fs.readFileSync(path.join(ROOT, 'fplgg/tools/gallery/gallery.js'), 'utf8'), GL = require(path.join(ROOT, 'fplgg/tools/gallery/lib.js'));
    const m = /^const thirdParty = .*$/m.exec(G), ctx = {}; vm.createContext(ctx); vm.runInContext((m ? m[0] : '') + ';this.tp = thirdParty;', ctx);
    const o = 'http://127.0.0.1:5000/';
    check('G1 the gallery\'s test for a request "own" forbids: any picture from another site, anything from a Premier League host; never its own files, a font, or the link out it never requests', !!m
      && ctx.tp('https://resources.premierleague.com/premierleague/badges/50/t3.png', 'image', o) && ctx.tp('https://flagcdn.com/w80/fr.png', 'image', o) && ctx.tp('https://www.google.com/s2/favicons?domain=x&sz=64', 'image', o) && ctx.tp('https://resources.premierleague.com/x.json', 'fetch', o)
      && !ctx.tp(o + 'demo/icons/flags/fr.svg', 'image', o) && !ctx.tp('https://fonts.gstatic.com/s/x.woff2', 'font', o) && !ctx.tp('data:image/svg+xml,x', 'image', o));
    check('G2 it reads brand.images from the page and fails on every such request under "own" only (finding kind thirdparty, with words in the list); the official pictures are not its business', /own = await page\.evaluate\(\(\) => typeof LEAGUE !== 'undefined' && !!LEAGUE && !!LEAGUE\.brand && LEAGUE\.brand\.images === 'own'\)/.test(G) && /if \(own\) \{ third\.forEach\(e => find\('thirdparty', e\.screen, bname, st, e\.url\)\);/.test(G) && !!GL.KIND_WORDS.thirdparty);
  }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
