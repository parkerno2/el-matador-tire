// The UI cleanup of 4 Dec 2026 (Parker, on his iPhone: "Ezri Konsa still doesn't have a player image", "sometimes when
// you scroll, it zooms mistakenly", "the bottom bar on the screen pops up", "sometimes the flags and nations still take
// too long to load", "it just needs a UI cleanup"). What Node can check: the viewport and the touch rules, every typing
// field at 16 px or more, the bottom bar's positioning, the flags served by the app itself (flagcdn only as the
// fallback, every flag the app can name present), and a failed picture never pinned (the service worker's image cache,
// the engine's FACEBAD). Plain Node, the modules run in a vm.
//   node tests/app-ui-cleanup-dec.js
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), MW = path.join(ROOT, 'fplgg', 'tools', 'matchweek');
const rd = f => fs.readFileSync(path.join(MW, f), 'utf8');
const CORE = rd('core.gen.js'), BASE = rd('src-prod/base.js'), MAIN = rd('src/main.js'), UIJS = rd('src/ui.js'), TPL = rd('index.template.html'), SW = rd('sw.template.js'), LOCK = rd('src/sheets/lock.js');
const CSSDIR = path.join(MW, 'src', 'css');
const CSSF = fs.readdirSync(CSSDIR).filter(f => f.endsWith('.css')).sort();
const CSS = CSSF.map(f => fs.readFileSync(path.join(CSSDIR, f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const TOK = rd('src/css/01-tokens.css').replace(/\/\*[\s\S]*?\*\//g, ''), CMP = rd('src/css/02-components.css').replace(/\/\*[\s\S]*?\*\//g, '');
/* every plain rule of the stylesheets as [selector, body] (at-rule wrappers are opened, keyframes skipped) */
const RULES = [];
(function walk(s) {
  const re = /([^{}]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g; let m;
  while ((m = re.exec(s))) { const sel = m[1].trim(); if (/^@(media|supports)/.test(sel)) walk(m[2]); else if (!/^@/.test(sel)) RULES.push([sel, m[2]]); }
})(CSS);
const rule = (sel, src) => { const r = (src ? [] : RULES).find(x => x[0] === sel); return r ? r[1] : ''; };
function walkJs(dir, out) { fs.readdirSync(dir, { withFileTypes: true }).forEach(e => { const p = path.join(dir, e.name); if (e.isDirectory()) walkJs(p, out); else if (/\.js$/.test(e.name)) out.push(p); }); return out; }
const SRCJS = walkJs(path.join(MW, 'src'), []).map(f => [path.relative(MW, f), fs.readFileSync(f, 'utf8')]);
/* a top-level function or const by name, braces matched */
function lift(src, name) {
  const i = src.search(new RegExp('^(export )?(function ' + name + '\\(|const ' + name + ' ?=)', 'm')); if (i < 0) throw new Error('no ' + name);
  const start = src.slice(i).startsWith('export ') ? i + 7 : i;
  if (src.slice(start).startsWith('const')) return src.slice(start, src.indexOf('\n', start) + 1);
  let depth = 0, j = src.indexOf('{', start);
  for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
  return src.slice(start, j + 1) + '\n';
}

console.log('--- zoom: the viewport and the touch rules');
const vp = (/<meta name="viewport" content="([^"]*)">/.exec(TPL) || [])[1] || '';
check('the viewport is the device\'s width at scale 1 and covers the safe areas', vp.split(',').sort().join() === 'initial-scale=1,viewport-fit=cover,width=device-width', vp);
check('pinch-to-zoom stays on (Parker\'s P1 of 11 Oct 2026, DESIGN.md 5): no maximum-scale, no user-scalable, no gesture handler', !/maximum-scale|user-scalable/.test(TPL) && !SRCJS.some(([, s]) => /gesturestart|gesturechange/.test(s)));
check('every element takes touch-action manipulation, so a double tap never zooms', /(^|\})\s*\*\{touch-action:manipulation\}/.test(TOK));
const ta = RULES.filter(([, b]) => /touch-action\s*:/.test(b)).map(([s, b]) => s + '{' + /touch-action\s*:\s*([^;}]+)/.exec(b)[1].trim() + '}');
check('nothing else changes it but the Gameweek Show (full screen, its own gestures), the Stats chart (a finger drags along it, the page still scrolls up and down), the scrim behind a sheet (wave 11: the lock is a class, the scrim takes no gesture) and a scrolled sheet\'s head strip and the search sheet\'s bar (wave 14: a drag there moves the sheet and pans nothing)', ta.sort().join(' ') === '*{manipulation} .gs{none} .lg-chart svg{pan-y} .scrim{none} .sheet.sc:not(.sk-search) .sheet-hd{none} .sheet.sk-search .sr-bar{none}', ta.join(' '));
const scrollers = RULES.filter(([, b]) => /overflow-x\s*:\s*auto/.test(b));
check('the sideways scrollers keep scrolling: none carries a touch-action of its own (the Feed\'s rails went with it, 5 Dec 2026; the Players table with My team > Players, wave 8)', scrollers.length >= 3 && scrollers.every(([, b]) => !/touch-action/.test(b)), scrollers.map(x => x[0]).join(' '));
check('the text size never adjusts by itself (a rotation, a zoom)', /html\{[^}]*-webkit-text-size-adjust:100%/.test(TOK));

console.log('--- zoom: a typing field under 16 px makes iOS zoom the page on focus');
check('the base rule: input, textarea and select are 16 px', /(^|\})\s*input,textarea,select\{font-size:16px\}/.test(TOK));
/* the classes the app puts on a typing field, read from the markup the modules write */
const fieldCls = new Set();
SRCJS.forEach(([, s]) => { [...s.matchAll(/<(?:input|textarea|select)\b[^>]*?\bclass="([^"]+)"/g)].forEach(m => { if (!/type="(range|file|checkbox|radio|hidden)"/.test(m[0])) m[1].split(/\s+/).forEach(c => fieldCls.add(c)); }); });
const isFieldSel = sel => sel.split(',').some(p => { p = p.trim(); if (/::/.test(p)) return false; const last = p.split(/[\s>+~]+/).pop(); return /^(input|textarea|select)\b/.test(last.replace(/^[.#][\w-]+/, '')) || /(^|[^\w-])(input|textarea|select)(?![\w-])/.test(last) || [...fieldCls].some(c => new RegExp('\\.' + c + '(?![\\w-])').test(last)); });
const sizes = [];
RULES.forEach(([sel, body]) => {
  if (!isFieldSel(sel)) return;
  const fs1 = /(?:^|;)\s*font-size\s*:\s*([\d.]+)px/.exec(body), sh = /(?:^|;)\s*font\s*:\s*(?:[a-z]+\s+)*(?:\d{3}\s+)?([\d.]+)px/.exec(body);
  if (fs1) sizes.push([sel, +fs1[1]]); if (sh) sizes.push([sel, +sh[1]]);
});
const small = sizes.filter(x => x[1] < 16);
check('every rule that sizes a typing field gives it 16 px or more (the search bars, the PIN, the hex and name fields, the press and rewrite boxes)', sizes.length >= 6 && small.length === 0, small.map(x => x[0] + ' ' + x[1] + 'px').join(' | ') || sizes.length + ' sized rules');
check('the fields the app writes are all covered: a class on a field has its rule', [...fieldCls].every(c => RULES.some(([s]) => new RegExp('\\.' + c + '(?![\\w-])').test(s))), [...fieldCls].join(' '));
check('the three fields that were under 16 px are 16 px now (the rewrite note, the hex colour, the display name)', /\.ar-nw textarea\{[^}]*font:16px\/1\.45/.test(CSS) && /\.id-hex input\{[^}]*font:500 16px\/1/.test(CSS) && /\.id-nm input\{[^}]*font:600 16px\/1/.test(CSS));

console.log('--- the bottom bar stays put');
const nav = rule('.nav');
check('the bar is fixed to the bottom edge, full width', /position:fixed/.test(nav) && /left:0/.test(nav) && /right:0/.test(nav) && /bottom:0/.test(nav));
check('its height is the bar plus most of the home indicator\'s inset (5 Dec 2026: less dead space at the bottom), and its padding keeps the icons above the indicator', /height:calc\(var\(--nav-h\) \+ var\(--safe-b-nav\)\)/.test(nav) && /padding:6px 6px var\(--safe-b-nav\)/.test(nav) && /--safe-b:env\(safe-area-inset-bottom,0px\)/.test(TOK) && /--nav-h:60px/.test(TOK) && /--safe-b-nav:max\(calc\(var\(--safe-b\) - 12px\),6px\)/.test(TOK));
check('nothing in the bar depends on the viewport\'s height, and nothing transforms or animates the bar itself', !/\d(vh|dvh|svh|lvh)\b/.test(nav) && !/transform|animation|transition/.test(nav));
check('the page cannot rubber-band: overscroll-behavior on the root element, the only place Safari reads it for the page', /html\{[^}]*overscroll-behavior-y:none/.test(TOK) && /body\{[^}]*overscroll-behavior-y:none/.test(TOK));
check('the page leaves room for the bar and is as tall as the screen showing (dvh after the vh fallback), so a short page does not scroll', /#app\{min-height:100vh;min-height:100dvh;padding-bottom:calc\(var\(--nav-h\) \+ var\(--safe-b\) \+ 24px\)\}/.test(CMP));
const vh = RULES.filter(([, b]) => /:\s*[^;]*\b100vh\b/.test(b)).filter(([, b]) => [...b.matchAll(/([a-z-]+)\s*:\s*[^;]*\b100vh\b[^;]*/g)].some(m => !new RegExp(m[1] + '\\s*:[^;]*\\b100dvh\\b').test(b))).map(x => x[0]);
check('every height written in vh has its dvh twin (the page, the boot screen, the sheets)', vh.length === 0, vh.join(' | '));
check('ancestors of the bar never transform, filter or contain it (a fixed bar would hang off them, not off the screen)', !/transform|filter|contain\s*:|will-change/.test(rule('#app')) && !RULES.some(([s, b]) => /^(html|body)$/.test(s) && /transform|filter\s*:|contain\s*:/.test(b)));
const scrollL = SRCJS.map(([f, s]) => [f, [...s.matchAll(/addEventListener\('scroll',[^\n]*/g)].map(m => m[0])]).filter(x => x[1].length);
check('no scroll listener shows, hides or moves the bar (the three files there are: main.js (the saved position, and since wave 11 the sheet head\'s solid state), the Results grid, the Matchup header\'s pinned bar; Menu > Data\'s readout in lock.js only reads where the bar ends; the Feed\'s carousel dots went with it, and the Players table with My team > Players in wave 8)', scrollL.length === 3 && scrollL.every(([, l]) => l.every(x => !/\.nav|classList\.(add|remove|toggle)\('(hide|up|down)/.test(x))) && !SRCJS.some(([f, s]) => f !== path.join('src', 'ui.js') && f !== path.join('src', 'sheets', 'lock.js') && /querySelector\('\.nav'\)/.test(s)) && !/\.nav[^\n]*\.style/.test(fs.readFileSync(path.join(__dirname, '../fplgg/tools/matchweek/src/sheets/lock.js'), 'utf8')), scrollL.map(x => x[0]).join(' '));
{
  /* setPageY in a fake window: a redraw that left the page where it was must not call scrollTo */
  const w = { scrollY: 640, calls: [] };
  const ctx = { Math, window: w, document: { body: { style: {}, scrollTop: 0, getAttribute: () => '', setAttribute() { }, removeAttribute() { } }, documentElement: { style: {} } }, scrollTo: (x, y) => { w.calls.push(y); w.scrollY = y; } };
  vm.createContext(ctx);
  vm.runInContext(LOCK.replace(/^export (function|const|let)/gm, '$1') + '\n;this.__x={setPageY,lockPage,unlockPage};', ctx);
  ctx.__x.setPageY(640); ctx.__x.setPageY(640.3);
  check('a redraw at the same position scrolls nothing (a scrollTo stops a flick and wakes Safari\'s toolbar)', w.calls.length === 0, w.calls.join());
  ctx.__x.setPageY(0); ctx.__x.setPageY(120);
  check('a real move still scrolls', w.calls.join() === '0,120' && w.scrollY === 120, w.calls.join());
}
const sheet = rule('.sheet');
check('the sheets size themselves by the screen showing and keep their own overscroll', /max-height:calc\(100vh - 28px - var\(--safe-t\)\);max-height:calc\(100dvh - 28px - var\(--safe-t\)\)/.test(sheet) && /overscroll-behavior:contain/.test(sheet));

console.log('--- flags: the app\'s own files first, flagcdn as the fallback');
const FLAGS = path.join(ROOT, 'icons', 'flags');
const files = fs.existsSync(FLAGS) ? fs.readdirSync(FLAGS).filter(f => f !== 'README.md') : [];   /* the README carries the flags' source and licence */
check('core.gen.js and src-prod/base.js hold the same flag code (flagCode, flagUrls, flagImg)', ['flagCode', 'flagUrls', 'flagImg'].every(n => lift(CORE, n) === lift(BASE, n)));
const fctx = { String, esc: s => String(s), NAT: { 'GB-ENG': 'England', FR: 'France' } };
vm.createContext(fctx);
vm.runInContext("const FLAG_DIR='icons/flags/',FLAG_CDN='https://flagcdn.com/w80/';" + lift(CORE, 'flagCode') + lift(CORE, 'flagUrls') + lift(CORE, 'flagImg') + ';this.__x={flagCode,flagUrls,flagImg}', fctx);
const F = fctx.__x;
check('the engine names the local file first and flagcdn second', /const FLAG_DIR='icons\/flags\/',FLAG_CDN='https:\/\/flagcdn\.com\/w80\/';/.test(CORE) && JSON.stringify(F.flagUrls('GB-ENG')) === '["icons/flags/gb-eng.svg","https://flagcdn.com/w80/gb-eng.png"]' && JSON.stringify(F.flagUrls('FR')) === '["icons/flags/fr.svg","https://flagcdn.com/w80/fr.png"]', JSON.stringify(F.flagUrls('GB-ENG')));
check('no nation, or something that is not a code, draws no flag and names no file', F.flagImg('', 11) === '' && F.flagImg(null) === '' && F.flagImg('../x') === '' && F.flagUrls('England').length === 0);
const fh = F.flagImg('GB-ENG', 11);
check('the flag\'s <img> starts on the local file, keeps its size, name and class', /^<img decoding="async" class="flag" style="height:11px;border-radius:2px" src="icons\/flags\/gb-eng\.svg" data-alt="https:\/\/flagcdn\.com\/w80\/gb-eng\.png" alt="England" onerror="/.test(fh), fh.slice(0, 160));
{
  const code = /onerror="([^"]*)"/.exec(fh)[1];
  const img = { src: 'icons/flags/gb-eng.svg', dataset: { alt: 'https://flagcdn.com/w80/gb-eng.png' }, style: {} };
  const run = () => vm.runInNewContext('(function(){' + code + '}).call(img)', { img });
  run();
  const first = img.src === 'https://flagcdn.com/w80/gb-eng.png' && img.dataset.alt === '' && img.style.display === undefined;
  run();
  check('a missing local file falls back to flagcdn once, and a second failure hides the flag', first && img.style.display === 'none', JSON.stringify(img));
}
check('the app reads the flag\'s address from the engine, and nothing in src/ names flagcdn', /export const flagSrc = nat => \(typeof flagUrls === 'function' \? flagUrls\(nat\)\[0\] : ''\) \|\| '';/.test(UIJS) && !SRCJS.some(([, s]) => /flagcdn/.test(s)));
check('the warm-up fetches the local flags, and the page no longer opens a connection to flagcdn', /ro\.map\(p => UI\.flagSrc\(p\.Nation\)\)/.test(MAIN) && !/flagcdn/.test(TPL));
/* every nation the app can name or has seen: the engine's NAT and NAT_FIX, and the Nation column of the committed data */
const natSrc = /const NAT=\{([\s\S]*?)\};/.exec(CORE)[1];
const want = new Set([...natSrc.matchAll(/(?:^|[,{\n])\s*'?([A-Z]{2}(?:-[A-Z]{3})?)'?:/g)].map(m => m[1]));
[...(/const NAT_FIX=\{([^}]*)\}/.exec(CORE)[1]).matchAll(/:'([A-Z-]+)'/g)].forEach(m => want.add(m[1]));
const DATA = path.join(ROOT, 'site', 'public', 'demo', 'data');
const rows = f => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')).rows || []; } catch (e) { return []; } };
const players = rows('players.json'), rosters = rows('rosters.json');
players.concat(rosters).forEach(r => { if (r.Nation) want.add(String(r.Nation)); });
['GB-ENG', 'GB-SCT', 'GB-WLS', 'GB-NIR', 'XK', 'GB'].forEach(c => want.add(c));
const missing = [...want].filter(c => !files.includes(c.toLowerCase() + '.svg'));
check('every flag the app can reference exists in icons/flags (the engine\'s ' + Object.keys(fctx.NAT).length + '+ nations, NAT_FIX, the ' + players.length + ' players of the committed data, the home nations and Kosovo)', want.size >= 60 && missing.length === 0, missing.join(' ') || want.size + ' codes');
check('every engine nation resolves to its own file through flagUrls', [...want].every(c => { const u = F.flagUrls(c)[0]; return u && fs.existsSync(path.join(ROOT, u)); }));
const bad = files.filter(f => !/^[a-z]{2}(-[a-z]{2,3})?\.svg$/.test(f));
const total = files.reduce((a, f) => a + fs.statSync(path.join(FLAGS, f)).size, 0), biggest = Math.max(0, ...files.map(f => fs.statSync(path.join(FLAGS, f)).size));
check('the folder holds flags only, named by lower-case code', files.length >= 250 && bad.length === 0, bad.join(' ') || files.length + ' files');
check('the flags are small: under 200 KB together, none over 6 KB', total < 200 * 1024 && biggest < 6 * 1024, total + ' bytes, the largest ' + biggest);
const unsafe = files.filter(f => { const s = fs.readFileSync(path.join(FLAGS, f), 'utf8'); return !/^<svg (?=[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg")(?=[^>]*viewBox="[\d. ]+")[^>]*>/.test(s) || /<script|<image|<foreignObject|href=|\son[a-z]+=|<text|<title|url\(/i.test(s); });
check('each is a plain SVG drawing: no script, link, embedded image or text', unsafe.length === 0, unsafe.join(' '));
const noSize = files.filter(f => !/^<svg (?=[^>]*\bwidth="[\d.]+")(?=[^>]*\bheight="[\d.]+")/.test(fs.readFileSync(path.join(FLAGS, f), 'utf8')));
check('each declares its width and height, so a loaded flag has a natural size in every browser and a redraw keeps it (swapHTML reads naturalWidth)', noSize.length === 0 && /if \(!i\.complete \|\| !i\.naturalWidth\) return;/.test(rd('src/swap.js')), noSize.slice(0, 8).join(' '));
check('the flags\' source and MIT licence are kept beside them', /country-flag-icons/.test(fs.readFileSync(path.join(FLAGS, 'README.md'), 'utf8')) && /MIT License/.test(fs.readFileSync(path.join(FLAGS, 'README.md'), 'utf8')) && /Permission is hereby granted, free of charge/.test(fs.readFileSync(path.join(FLAGS, 'README.md'), 'utf8')));
check('the service worker keeps the app\'s own flags cache-first (they never change)', /if \(url\.pathname\.indexOf\('\/icons\/flags\/'\) > -1\) \{ e\.respondWith\(cacheFirst\(req\)\); return; \}/.test(SW));
{
  const build = require(path.join(ROOT, 'fplgg', 'tools', 'demo', 'build-demo.js'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-flags-'));
  fs.mkdirSync(path.join(tmp, 'icons', 'flags'), { recursive: true });
  fs.copyFileSync(path.join(FLAGS, 'gb-eng.svg'), path.join(tmp, 'icons', 'flags', 'gb-eng.svg'));
  fs.writeFileSync(path.join(tmp, 'icons', 'flags', 'fr.svg'), '<svg>not the flag</svg>');
  fs.writeFileSync(path.join(tmp, 'icons', 'flags', 'someone.svg'), '<svg/>');
  fs.writeFileSync(path.join(tmp, 'icons', 'extra.svg'), '<svg/>');
  const img = build.imageScan(tmp);
  check('the demo\'s image check passes a flag that is the repo\'s own file, and fails anything else under a flag\'s name or beside it', Object.keys(img).sort().join() === 'icons/extra.svg,icons/flags/fr.svg,icons/flags/someone.svg', JSON.stringify(img));
  fs.rmSync(tmp, { recursive: true, force: true });
  check('the demo and the preview copy icons/ (the flags with it), and the allowlist of pictures is unchanged', build.ASSET_DIRS.includes('icons') && build.IMAGE_ALLOW.length === 8 && /const ASSET_DIRS = \[[^\]]*'icons'/.test(fs.readFileSync(path.join(ROOT, 'fplgg', 'tools', 'preview', 'build-preview.js'), 'utf8')));
}

console.log('--- the cleanup pass: what the walk at 360 and 390 px found');
const TEAMCSS = rd('src/css/30-team.css'), LGCSS = rd('src/css/40-league.css'), SHCSS = rd('src/css/60-sheets.css'), MGR = rd('src/sheets/manager.js');
check('the top row closes up on a phone and the leading crest gives way under 390 px, so the title never runs under the state pill ("My team" at 360 and 375 px)', /@media \(max-width:429px\)\{\.abar,\.abar \.pt\{gap:6px\}\.abar \.pt \.cr svg\{width:26px;height:28px\}\}/.test(CMP) && /@media \(max-width:389px\)\{\.abar \.pt \.cr\{display:none\}\}/.test(CMP) && /\.abar \.pt-t\{[^}]*white-space:nowrap/.test(CMP));
check('your own crest, the pill and search never shrink or hide', /\.abar \.me\{[^}]*flex:none\}/.test(CMP) && /\.abar \.ib\{[^}]*flex:none\}/.test(CMP) && !/\.abar \.(me|ib|sp)\{[^}]*display:none/.test(CMP));
check('Star man went with the old Season page (wave 8: its retired rules are gone from the stylesheet; the new Season draws no Plate)', !/\.tm-starc/.test(TEAMCSS) && !/plate/i.test(rd('src/pages/team/season.js')));
/* wave 11: the chip moved to the meta line, which has the room, so the name never shares its line with it */
check('Squad: a status chip never cuts the name ("Delap" beside SUSPENDED at 360 px): it sits on the meta line, after the position and club', /sub: POSN\[p\.Pos\] \+ ' · ' \+ esc\(p\.Club\) \+ st \+/.test(rd('src/pages/team/squad.js')) && /\.tm-sr \.k-row-i > \.t-meta \.chip\{/.test(TEAMCSS));
check('the Lineup list\'s score line carries its crest inline, before the club (img is a block by default here)', /\.tm-lsc img\.crest\{display:inline-block;width:14px;object-fit:contain\}/.test(TEAMCSS) && /const CREST = 16, OPP_CREST = 14;/.test(rd('src/pages/team/lineup.js')) && /\.tm-lsc img\.crest\{vertical-align:-3px;margin-right:3px\}/.test(TEAMCSS) && /(^|\n)img\{display:block\}/.test(TOK));
const stepH = n => +((new RegExp('\\.lg-step\\.s' + n + ' \\.blk\\{height:(\\d+)px\\}').exec(LGCSS) || [])[1] || 0);
check('the podium\'s third step holds its figure and its label with room under them, and the steps still descend', stepH(3) >= 10 + 24 + 4 + 11 + 6 && stepH(1) > stepH(2) && stepH(2) > stepH(3), [1, 2, 3].map(stepH).join(' '));
check('League > Stats: a manager tile\'s figures sit at its foot, so two tiles line up when one name takes two lines', /\.lg-mt \.st\{[^}]*margin-top:auto\}/.test(LGCSS) && /\.lg-mt\{[^}]*display:flex;flex-direction:column/.test(LGCSS));
check('the manager sheet\'s Results header is one size (Pos and xP no longer take their columns\' 14 px)', /\.ms-r\.hd \.ms-rp,\.ms-r\.hd \.ms-rx\{font-size:11px\}/.test(SHCSS) && SHCSS.indexOf('.ms-r.hd .ms-rp,.ms-r.hd .ms-rx{font-size:11px}') > SHCSS.indexOf('.ms-rx{text-align:right;font-size:14px'));
check('How it works: room under the card gallery\'s last captions', /\.mn-gal\{[^}]*margin:0 var\(--gutter\) 16px\}/.test(SHCSS));
{
  /* the manager sheet's "next five" starts after a gameweek whose deadline has passed, as My team's grid does */
  const body = lift(MGR, 'clubGrid');
  const run = (gw, passed) => { const seen = []; const ctx = { D: { gw, dlPassed: passed, cf: [] }, squadOf: () => [{ Club: 'ARS', Slot: 1 }], num: Number, esc: x => x, fdrOf: () => 3, UI: { say: (a) => a, clean: () => false, sh: () => '' }, K: { cb: () => '', clubName: x => x, FDRWORD: {}, box: (t, b) => b }, fdGrid: gws => gws.map(g => '<span class="n">GW' + g + '</span>').join(''), fdLegend: () => '' };   /* wave 11: the grid sits in a bounded box; wave 11b: the cells and the key are My team's (bits.js fdGrid, fdLegend) */ vm.createContext(ctx); const html = vm.runInContext(body + ';clubGrid("x")', ctx); [...html.matchAll(/<span class="n">GW(\d+)<\/span>/g)].forEach(m => seen.push(+m[1])); return seen.join(); };
  check('manager sheet, Squad: before the deadline the five start at this gameweek, after it at the next (it showed the week just played), and they stop at 38', run(13, false) === '13,14,15,16,17' && run(13, true) === '14,15,16,17,18' && run(36, true) === '37,38', run(13, true) + ' | ' + run(36, true));
  check('My team\'s grid uses the same start', /const g0 = D\.dlPassed \? D\.gw \+ 1 : D\.gw;/.test(rd('src/pages/team/fixtures.js')));
}

console.log('--- player images: Konsa\'s case, a failed photo is never pinned');
const FPL = 'https://resources.premierleague.com/premierleague25/photos/players/110x140/';
const KONSA = '199798';
const fcFaces = new Set((/const FC_FACES=new Set\('([0-9 ]*)'\.split/.exec(CORE) || [, ''])[1].split(' '));
const ictx = { String, FC_FACES: fcFaces };
vm.createContext(ictx);
vm.runInContext("const FPL_PHOTO='" + FPL + "';" + lift(CORE, 'face') + lift(CORE, 'faceUrls') + ';this.__x={faceUrls}', ictx);
const konsaRow = players.find(p => String(p.Code) === KONSA);
check('Konsa is in the committed data under FPL code 199798, with no FC cutout (he was picked up after the faces were frozen)', !!konsaRow && konsaRow.Player === 'Konsa' && !fcFaces.has(KONSA) && !fs.existsSync(path.join(ROOT, 'faces', KONSA + '.png')));
check('so his chain is FPL\'s photo by code, a picture from another site', JSON.stringify(ictx.__x.faceUrls(KONSA)) === JSON.stringify([FPL + KONSA + '.png']));
const noChain = players.concat(rosters).filter(p => !ictx.__x.faceUrls(p.Code).length).map(p => p.Player);
const noFile = [...fcFaces].filter(c => c && !fs.existsSync(path.join(ROOT, 'faces', c + '.png')));
check('every player of the committed data has a chain (a code), and every listed FC cutout has its file', players.length > 600 && noChain.length === 0 && noFile.length === 0, noChain.concat(noFile).slice(0, 10).join(' '));
/* the service worker in a vm: caches, fetch and the events it listens for */
function worker() {
  const store = new Map(), handlers = {}, net = [];
  const cacheOf = name => { if (!store.has(name)) store.set(name, new Map()); const m = store.get(name); return { match: r => Promise.resolve(m.get(r.url || r)), put: (r, v) => { m.set(r.url || r, v); return Promise.resolve(); }, delete: r => Promise.resolve(m.delete(r.url || r)), addAll: () => Promise.resolve() }; };
  const state = { answer: () => ({ ok: false, type: 'opaque', clone() { return this; } }) };
  const ctx = { URL, Promise, Request: function (u) { this.url = u; }, location: { origin: 'https://app.example', protocol: 'https:' },
    caches: { open: n => Promise.resolve(cacheOf(n)), keys: () => Promise.resolve([...store.keys()]), delete: n => Promise.resolve(store.delete(n)), match: () => Promise.resolve(undefined) },
    fetch: r => { net.push(r.url || r); return Promise.resolve(state.answer(r)); },
    self: { addEventListener: (k, f) => { handlers[k] = f; }, skipWaiting() { }, clients: { claim() { } } } };
  vm.createContext(ctx);
  vm.runInContext(SW.replace(/__BUILD__/g, '1'), ctx);
  const get = url => { let p; handlers.fetch({ request: { url, method: 'GET', mode: 'no-cors', destination: 'image' }, respondWith: x => { p = x; }, waitUntil() { } }); return p || Promise.resolve(null); };
  const say = data => { let p = Promise.resolve(); handlers.message({ data, waitUntil: x => { p = x; } }); return p; };
  const activate = () => { let p; handlers.activate({ waitUntil: x => { p = x; } }); return p; };
  return { store, net, state, get, say, activate, handlers };
}
(async () => {
  const W = worker(), url = FPL + KONSA + '.png';
  check('the image cache is emt-img-v2: every phone starts clean, so a failure kept by the old cache is gone', /const IMG = 'emt-img-v2';/.test(SW));
  W.store.set('emt-img-v1', new Map([[url, 'an old failure']]));
  await W.activate();
  check('activating the new worker deletes the old image cache', !W.store.has('emt-img-v1'));
  await W.get(url);
  check('a photo from another site is kept as it arrives (opaque: the worker cannot see a 403 or 404)', W.net.length === 1 && W.store.get('emt-img-v2').has(url));
  await W.get(url);
  check('and served from the cache afterwards: this is how a miss used to stay for good', W.net.length === 1);
  await W.say({ type: 'img-bad', url });
  check('the page reporting that the picture failed makes the worker forget its copy', !W.store.get('emt-img-v2').has(url));
  W.state.answer = () => ({ ok: false, type: 'opaque', good: true, clone() { return this; } });
  const r = await W.get(url);
  check('so the next draw asks the network again and gets the photo once FPL has it', W.net.length === 2 && r && r.good === true);
  await W.say({ type: 'something-else', url }); await W.say(null);
  check('any other message changes nothing', W.store.get('emt-img-v2').has(url));
  const flag = 'https://app.example/el-matador-tire/icons/flags/gb-eng.svg';
  W.state.answer = () => ({ ok: true, type: 'basic', clone() { return this; } });
  await W.get(flag); await W.get(flag);
  check('a local flag is fetched once and then read from the image cache', W.net.filter(u => u === flag).length === 1 && W.store.get('emt-img-v2').has(flag));
  W.state.answer = () => ({ ok: false, status: 404, type: 'basic', clone() { return this; } });
  const miss = 'https://app.example/el-matador-tire/icons/flags/zz.svg';
  await W.get(miss);
  check('a local 404 is never kept', !W.store.get('emt-img-v2').has(miss));

  /* the page's half: main.js tells the worker, and the engine's FACEBAD forgets */
  const posted = [];
  const mctx = { navigator: { serviceWorker: { controller: { postMessage: m => posted.push(m) } } } };
  vm.createContext(mctx);
  vm.runInContext(lift(MAIN, 'imgFailed') + ';this.__f=imgFailed', mctx);
  mctx.__f({ target: { tagName: 'IMG', currentSrc: url, src: url } });
  mctx.__f({ target: { tagName: 'SCRIPT', src: 'x.js' } }); mctx.__f({ target: { tagName: 'IMG', src: 'data:image/png;base64,AA' } }); mctx.__f({});
  check('main.js reports a picture that failed to draw, and only a picture', JSON.stringify(posted) === JSON.stringify([{ type: 'img-bad', url }]), JSON.stringify(posted));
  const noSw = {}; vm.createContext(noSw); vm.runInContext('var navigator={};' + lift(MAIN, 'imgFailed') + ';this.__f=imgFailed', noSw);
  let threw = false; try { noSw.__f({ target: { tagName: 'IMG', src: url } }); } catch (e) { threw = true; }
  check('without a service worker (the demo, the preview, a first open) it does nothing and never throws', !threw);
  check('it listens in the capture phase (an image\'s error does not bubble)', /document\.addEventListener\('error', imgFailed, true\);/.test(MAIN));
  const FACEBAD = new Set([url]);
  const rctx = { FACEBAD }; vm.createContext(rctx);
  vm.runInContext(lift(MAIN, 'retryFaces') + ';this.__r=retryFaces', rctx);
  rctx.__r();
  check('the engine\'s FACEBAD (addresses kept off every Plate after one failure) is emptied every ten minutes and when the phone is back online', FACEBAD.size === 0 && /setInterval\(retryFaces, 600e3\);/.test(MAIN) && /addEventListener\('online', retryFaces\);/.test(MAIN) && /const FACEBAD=new Set\(\);/.test(CORE));
  let threw2 = false; try { vm.runInNewContext(lift(MAIN, 'retryFaces') + ';retryFaces()', {}); } catch (e) { threw2 = true; }
  check('and never throws where the engine is not loaded', !threw2);

  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); console.log('FAILED'); process.exit(1); });
