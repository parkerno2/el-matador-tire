// matchweek.gg's pages a stranger meets (wave 13, the Matchweek beta, 8 Dec 2026): Add your league (site/public/join/,
// join.js), the one reader of a league's id (site/public/league-id.js) on every form of link, the page's states run in
// a vm against a small fake document with register-league stubbed (no network: the contract is { inviteCode, leagueId }
// in, { ok, url, name, teams } or { ok: false, error } out), the landing page's two ways in, the retired wizard, Privacy
// and Terms for any league, the look (site.css: the app's Midnight and Daylight tokens, the contrast pairs, the theme
// script before the first paint) and every page's copy: no em or en dash, no emoji, no El Matador name, FPL and the
// Premier League never presented as ours. Plain Node.
//   node tests/site-join.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0;
const check = (label, cond, info) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (!cond && info ? '  ' + info : '')); };
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'site/public');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const L = require(path.join(PUB, 'league-id.js'));
const J = require(path.join(PUB, 'join/join.js'));
const BASE = 'https://vcokquhzqpqvwrybndnr.supabase.co/functions/v1';

/* ---------- 1. the league id, from every form of link ---------- */
console.log('--- the league id reader (league-id.js)');
const OK = [
  ['45380', 45380], ['  12345 ', 12345], ['#12345', 12345], ['12,345', 12345], ['007', 7],
  ['https://draft.premierleague.com/league/12345', 12345],
  ['draft.premierleague.com/league/12345/standings', 12345],
  ['https://draft.premierleague.com/league/12345?ref=9', 12345],
  ['https://draft.premierleague.com/api/league/12345/details', 12345],
  ['https://draft.premierleague.com/api/league/12345/element-status', 12345],
  ['http://draft.premierleague.com/leagues/12345', 12345],
  ['https://matchweek.gg/l/12345/', 12345], ['matchweek.gg/l/12345', 12345], ['/l/12345/', 12345],
  ['https://matchweek.gg/join/?l=12345', 12345], ['https://example.com/x?league=12345', 12345], ['https://example.com/x?league_id=12345&y=2', 12345],
  ['League ID: 12345', 12345], ['league 12345, gameweek 15', 12345], ['our league is 12345', 12345],
  ['Join my league https://draft.premierleague.com/league/98765 tonight', 98765],
];
OK.forEach(([s, id]) => { const r = L.parse(s); check('reads ' + JSON.stringify(s) + ' as league ' + id, r.ok === true && r.id === id, JSON.stringify(r)); });
const NO = [
  ['', 'empty'], ['   ', 'empty'], [null, 'empty'],
  ['https://draft.premierleague.com/entry/7781/event/14', 'team'], ['https://draft.premierleague.com/api/entry/7781/public', 'team'],
  ['https://fantasy.premierleague.com/leagues/314/standings/c', 'classic'], ['fantasy.premierleague.com/entry/12/event/3', 'classic'],
  ['https://draft.premierleague.com/league', 'none'], ['my league', 'none'],
  ['12 and 34', 'unclear'], ['https://draft.premierleague.com/x/12/y/34', 'unclear'],
  ['0', 'range'], ['123456789012', 'range'],
];
NO.forEach(([s, why]) => { const r = L.parse(s); check('refuses ' + JSON.stringify(s) + ' as ' + why, r.ok === false && r.why === why, JSON.stringify(r)); });
check('every refusal has the page\'s words, and the address is /l/<id>/', ['empty', 'classic', 'team', 'unclear', 'none', 'range'].every(w => typeof L.WORDS[w] === 'string' && L.WORDS[w].length > 10) && L.leagueHref(12345) === '/l/12345/');

/* ---------- 2. register-league's answers in the page's words ---------- */
console.log('--- the answers (join.js)');
const KINDS = [
  [403, 'That invite code isn’t valid (or has been used up). Ask Matchweek for a fresh one.', 'code'],
  [400, 'An invite code is required during the beta.', 'code'],
  [403, '', 'code'],
  [422, 'This league has not drafted yet. Register it once the draft is complete.', 'drafted'],
  [422, 'The draft is not finished yet.', 'drafted'],
  [400, 'config.teams must have 4 to 16 entries.', 'size'],
  [422, 'Matchweek takes 2 to 16 teams; this league has 18.', 'size'],
  [422, 'Too many teams for Matchweek.', 'size'],
  [422, 'This league is not head-to-head: it is scored on total points.', 'scoring'],
  [404, 'No FPL Draft league with id 123456.', 'notfound'],
  [404, '', 'notfound'],
  [409, 'This league is already registered with Matchweek.', 'exists'],
  [502, 'FPL answered 503; try again in a minute.', 'fpl'],
  [503, 'FPL Draft is unavailable.', 'fpl'],
  [500, '', 'fpl'],
  [429, 'Too many requests.', 'rate'],
  [0, '', 'offline'],
  [400, 'Body must be JSON', 'other'],
];
KINDS.forEach(([st, e, k]) => check('classify ' + st + ' ' + JSON.stringify(e) + ' as ' + k, J.classify(st, { error: e }) === k, J.classify(st, { error: e })));
/* the four the brief names are reachable from the function that answers today: register-league's index.ts and, since
   wave 13 BACKEND, its shared module (supabase/functions/_shared/register.js, fail(status, code, error)) */
const fn = read('supabase/functions/register-league/index.ts'), fnShared = read('supabase/functions/_shared/register.js');
const answers = [...fn.matchAll(/json\((\d{3}), \{ ok: false, error: (?:'([^']*)'|`([^`]*)`)(?:, code: '([^']*)')?/g)].map(m => ({ st: +m[1], e: m[2] || m[3] || '', code: m[4] }))
  .concat([...fnShared.matchAll(/fail\((\d{3}), '([^']*)', '((?:[^'\\]|\\.)*)'/g)].map(m => ({ st: +m[1], code: m[2], e: m[3] })));
const kindsNow = new Set(answers.map(a => J.classify(a.st, { error: a.e, code: a.code })));
check('every code register-league answers with has the page\'s own words', answers.every(a => !a.code || J.classify(a.st, { error: a.e, code: a.code }) !== 'other' || a.code === 'server' || a.code === 'bad-request'), JSON.stringify(answers.filter(a => a.code && J.classify(a.st, { error: a.e, code: a.code }) === 'other')));
check('register-league\'s own refusals reach bad code, not drafted, the team count and FPL down', ['code', 'drafted', 'size', 'fpl'].every(k => kindsNow.has(k)) && answers.length >= 6, [...kindsNow].join());
check('the size refusal names the league\'s count when the server gives one', J.words('size', { error: 'Matchweek takes 2 to 16 teams; this league has 18.' }) === 'This league has 18 teams. Matchweek fits up to 16.' && J.words('size', { error: 'config.teams must have 4 to 16 entries.' }) === J.ERRORS.size.text && J.words('size', { error: 'x', teams: 1 }) === 'This league has 1 team. Matchweek needs at least 2.');
check('every refusal says which field it is about (the code, the league, or neither)', Object.keys(J.ERRORS).every(k => ['code', 'league', ''].includes(J.ERRORS[k].field)) && J.ERRORS.code.field === 'code' && J.ERRORS.drafted.field === 'league' && J.ERRORS.size.field === 'league' && J.ERRORS.fpl.field === '');
check('the league\'s link: the server\'s when it is a Matchweek league address, else built from the id where the page is served', J.leagueUrl('https://matchweek.gg/l/123/', 123, 'https://matchweek.gg') === 'https://matchweek.gg/l/123/' && J.leagueUrl('javascript:alert(1)', 123, 'https://matchweek.gg') === 'https://matchweek.gg/l/123/' && J.leagueUrl('https://evil.example/l/123/', 123, 'https://matchweek.gg') === 'https://matchweek.gg/l/123/' && J.leagueUrl('', 123, 'http://127.0.0.1:8080') === 'http://127.0.0.1:8080/l/123/' && J.leagueUrl('/l/123/', 123, 'https://www.matchweek.gg') === 'https://www.matchweek.gg/l/123/' && J.leagueUrl('https://matchweek.gg/l/123/?x=<b>', 123, 'https://matchweek.gg') === 'https://matchweek.gg/l/123/');
const d1 = J.done({ ok: true, url: 'https://matchweek.gg/l/123456/', name: ' Thursday Night Draft ', teams: 10 }, 123456, 'https://matchweek.gg');
const d2 = J.done({ ok: true, teams: [{}, {}, {}] }, 77, 'https://matchweek.gg');
check('the success answer: the name, the team count (a number or the list), the link shown without https', d1.name === 'Thursday Night Draft' && d1.teams === 10 && d1.shown === 'matchweek.gg/l/123456/' && d1.url === 'https://matchweek.gg/l/123456/' && d2.teams === 3 && d2.name === 'Your league' && d2.url === 'https://matchweek.gg/l/77/', JSON.stringify([d1, d2]));
check('the query: ?l= and ?code=, decoded', JSON.stringify(J.query('?l=12345&code=spring%20five')) === JSON.stringify({ l: '12345', code: 'spring five' }) && J.query('').l === '' && J.query('?code=a&code=b').code === 'a');
check('the base is the contract\'s, and join.js keeps nothing on the phone (no storage, no cookie)', J.REG_BASE === BASE && !/localStorage|sessionStorage|document\.cookie/.test(read('site/public/join/join.js').replace(/\/\*[\s\S]*?\*\//g, '')));

/* ---------- 3. the page's states, in a fake document ---------- */
const html = read('site/public/join/index.html');
const res = (status, body, raw) => Promise.resolve({ ok: status >= 200 && status < 300, status, text: () => Promise.resolve(raw != null ? raw : JSON.stringify(body)) });
function page(search, nav, fetchImpl) {
  const els = {};
  for (const m of html.matchAll(/<(\w+)\b([^>]*)\bid="([^"]+)"([^>]*)>([^<]*)/g)) {
    const attrs = m[2] + ' ' + m[4];
    els[m[3]] = { id: m[3], tag: m[1], hidden: /\shidden(\s|$|>)/.test(' ' + attrs + ' '), textContent: m[5].trim(), innerHTML: m[5].trim(), value: (attrs.match(/\svalue="([^"]*)"/) || [])[1] || '', className: (attrs.match(/class="([^"]*)"/) || [])[1] || '', disabled: false, attrs: {}, on: {},
      setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, removeAttribute(k) { delete this.attrs[k]; },
      addEventListener(t, f) { this.on[t] = f; }, focus() { doc.active = this.id; }, select() { }, setSelectionRange() { } };
  }
  const doc = { getElementById: id => els[id] || null, execCommand: () => false, active: '' };
  const calls = [];
  const win = { document: doc, location: { search, pathname: '/join/', origin: 'https://matchweek.gg' }, navigator: nav || {}, history: { replaceState: (a, b, u) => { win.replaced = u; } }, scrollTo() { }, MWLeague: L };
  const f = (url, opt) => { calls.push({ url, opt }); return fetchImpl(url, opt); };
  const st = J.init(win, { fetch: f });
  const submit = () => els['jn-form'].on.submit({ preventDefault() { } });
  const type = (id, v) => { els[id].value = v; if (els[id].on.input) els[id].on.input({}); };
  return { els, win, st, calls, submit, type };
}
const text = s => String(s).replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
(async () => {
  console.log('--- the page (join/index.html with join.js)');
  check('the page holds every element join.js reads', ['jn-title', 'jn-note', 'jn-note-id', 'jn-ask', 'jn-form', 'jn-code', 'jn-league', 'jn-read', 'jn-err', 'jn-go', 'jn-done', 'jn-name', 'jn-teams', 'jn-url', 'jn-copy', 'jn-share', 'jn-open'].every(id => new RegExp('id="' + id + '"').test(html)));
  let p = page('', {}, () => res(200, {}));
  check('S1 the form: nothing filled, no note, no error, no answer, the button says Add league', p.els['jn-note'].hidden && p.els['jn-err'].hidden && p.els['jn-done'].hidden && !p.els['jn-ask'].hidden && p.els['jn-code'].value === '' && p.els['jn-league'].value === '' && p.els['jn-go'].textContent === 'Add league' && p.els['jn-read'].hidden && p.els['jn-title'].textContent === 'Add your league');
  p = page('?l=123456', {}, () => res(200, {}));
  check('S2 ?l=<id> (the Worker\'s redirect for a league not on Matchweek): the league filled, the note says it is not on Matchweek yet, the field reads it back', !p.els['jn-note'].hidden && p.els['jn-note-id'].textContent === '123456' && /is not on Matchweek yet\./.test(html) && p.els['jn-league'].value === '123456' && !p.els['jn-read'].hidden && text(p.els['jn-read'].innerHTML) === 'League 123456');
  p = page('?l=not-a-league&code=spring-five', {}, () => res(200, {}));
  check('S3 a ?l= that is no id leaves the note hidden and the field empty; ?code= fills the invite code', p.els['jn-note'].hidden && p.els['jn-league'].value === '' && p.els['jn-code'].value === 'spring-five');
  p = page('', {}, () => res(200, {}));
  p.type('jn-league', 'https://draft.premierleague.com/api/league/987/details');
  check('S4 typing a link reads back the league it holds', text(p.els['jn-read'].innerHTML) === 'League 987' && /ok/.test(p.els['jn-read'].className));
  p.type('jn-league', 'https://draft.premierleague.com/entry/7781/event/14');
  check('S5 a team\'s link is named as one while typing', text(p.els['jn-read'].innerHTML) === L.WORDS.team && /warn/.test(p.els['jn-read'].className));
  await p.submit();
  check('S6 submit with no code: the code is asked for and marked, nothing is posted', !p.els['jn-err'].hidden && text(p.els['jn-err'].innerHTML) === J.ERRORS.nocode.text && p.els['jn-code'].attrs['aria-invalid'] === 'true' && !('aria-invalid' in p.els['jn-league'].attrs) && p.calls.length === 0);
  p.type('jn-code', 'spring-five'); await p.submit();
  check('S7 submit with a team\'s link: the league field is marked with the words for it, nothing is posted', text(p.els['jn-err'].innerHTML) === L.WORDS.team && p.els['jn-league'].attrs['aria-invalid'] === 'true' && !('aria-invalid' in p.els['jn-code'].attrs) && p.calls.length === 0);
  p.type('jn-league', '');
  check('S8 changing the league clears its error', p.els['jn-err'].hidden && !('aria-invalid' in p.els['jn-league'].attrs));

  /* success */
  let release;
  p = page('', { share: () => Promise.resolve(), clipboard: { writeText: u => { p.copied = u; return Promise.resolve(); } } }, () => new Promise(r => { release = () => r(res(200, { ok: true, url: 'https://matchweek.gg/l/123456/', name: 'Thursday Night Draft', teams: 10 })); }));
  p.type('jn-code', ' spring-five '); p.type('jn-league', 'https://draft.premierleague.com/league/123456');
  const pend = p.submit();
  check('S9 while it posts: the button is off and says Adding your league, the form is busy', p.els['jn-go'].disabled === true && p.els['jn-go'].textContent === 'Adding your league' && p.els['jn-form'].attrs['aria-busy'] === 'true');
  await p.submit();
  check('S10 a second tap while it posts sends nothing more', p.calls.length === 1);
  const c0 = p.calls[0];
  check('S11 the request: POST to <base>/register-league, JSON, exactly { inviteCode, leagueId } with the code trimmed and the id a number', c0.url === BASE + '/register-league' && c0.opt.method === 'POST' && c0.opt.headers['Content-Type'] === 'application/json' && c0.opt.body === JSON.stringify({ inviteCode: 'spring-five', leagueId: 123456 }), JSON.stringify(c0));
  release(); await pend;
  check('S12 success: League added, the league\'s name, 10 teams and its id, the link to send, Open your league to it', p.els['jn-title'].textContent === 'League added' && p.els['jn-ask'].hidden && !p.els['jn-done'].hidden && p.els['jn-name'].textContent === 'Thursday Night Draft' && text(p.els['jn-teams'].innerHTML) === '10 teams·League 123456' && p.els['jn-url'].value === 'matchweek.gg/l/123456/' && p.els['jn-open'].attrs.href === 'https://matchweek.gg/l/123456/' && p.els['jn-go'].disabled === false, text(p.els['jn-teams'].innerHTML));
  check('S13 the phone\'s share sheet where there is one, and the address bar loses the ?l=', p.els['jn-share'].hidden === false && p.win.replaced === '/join/');
  p.els['jn-copy'].on.click(); await new Promise(r => setTimeout(r, 0));
  check('S14 Copy puts the full link on the clipboard and says Copied', p.copied === 'https://matchweek.gg/l/123456/' && p.els['jn-copy'].textContent === 'Copied');
  let shared = null; p.win.navigator.share = o => { shared = o; return Promise.resolve(); }; p.els['jn-share'].on.click();
  check('S15 Share hands the phone the link and the league\'s name', shared && shared.url === 'https://matchweek.gg/l/123456/' && /Thursday Night Draft/.test(shared.title));
  p = page('', {}, () => res(200, { ok: true, url: 'https://matchweek.gg/l/5/', name: 'Five', teams: 4, existing: true }));
  p.type('jn-code', 'x'); p.type('jn-league', '5'); await p.submit();
  check('S16 no share sheet, no Share button; a league already on Matchweek says so', p.els['jn-share'].hidden === true && p.els['jn-title'].textContent === 'Already on Matchweek');

  /* each refusal */
  const ERR = [
    ['code', 403, { ok: false, error: 'That invite code is not valid.' }, 'code'],
    ['drafted', 422, { ok: false, error: 'This league has not drafted yet.' }, 'league'],
    ['size', 422, { ok: false, error: 'Matchweek takes 2 to 16 teams; this league has 18.' }, 'league'],
    ['notfound', 404, { ok: false, error: 'No FPL Draft league with id 123456.' }, 'league'],
    ['fpl', 502, { ok: false, error: 'FPL answered 503; try again in a minute.' }, ''],
    ['fpl', 502, null, ''],
    ['scoring', 422, { ok: false, error: 'Only head-to-head leagues.' }, 'league'],
  ];
  for (const [k, st, body, field] of ERR) {
    p = page('', {}, () => res(st, body, body ? null : '<html>Bad gateway</html>'));
    p.type('jn-code', 'spring-five'); p.type('jn-league', '123456'); await p.submit();
    const want = J.words(k, body || {});
    check('S17 ' + k + (body ? '' : ' (an HTML answer)') + ': "' + want + '", ' + (field ? 'the ' + field + ' field marked' : 'no field marked') + ', the form kept', !p.els['jn-err'].hidden && p.els['jn-err'].attrs['data-kind'] === k && text(p.els['jn-err'].innerHTML) === want && (field ? p.els['jn-' + field].attrs['aria-invalid'] === 'true' : !('aria-invalid' in p.els['jn-code'].attrs) && !('aria-invalid' in p.els['jn-league'].attrs)) && p.els['jn-done'].hidden && p.els['jn-league'].value === '123456' && p.els['jn-go'].disabled === false, text(p.els['jn-err'].innerHTML));
  }
  p = page('', {}, () => Promise.reject(new TypeError('Failed to fetch')));
  p.type('jn-code', 'a'); p.type('jn-league', '9'); await p.submit();
  check('S18 no connection: says so in the page\'s words', p.els['jn-err'].attrs['data-kind'] === 'offline' && text(p.els['jn-err'].innerHTML) === J.ERRORS.offline.text);
  p = page('', {}, () => Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
  p.type('jn-code', 'a'); p.type('jn-league', '9'); await p.submit();
  check('S19 too slow (the 30 s limit): says so', p.els['jn-err'].attrs['data-kind'] === 'timeout' && J.TIMEOUT === 30000);
  p = page('', {}, () => res(409, { ok: false, error: 'This league is already registered with Matchweek.' }));
  p.type('jn-code', 'a'); p.type('jn-league', '9'); await p.submit();
  check('S20 already on Matchweek (the old function\'s 409): says so with a link to open it', /This league is already on Matchweek\. <a href="https:\/\/matchweek\.gg\/l\/9\/">Open it<\/a>\./.test(p.els['jn-err'].innerHTML));
  p = page('', {}, () => res(403, { ok: false, error: '<img src=x onerror=alert(1)>' }));
  p.type('jn-code', 'a'); p.type('jn-league', '9'); await p.submit();
  check('S21 the server\'s own text never reaches the page', !/<img|onerror/.test(p.els['jn-err'].innerHTML));

  /* the page boots itself in a browser-like window */
  const els2 = {}; const mk = id => els2[id] || (els2[id] = { id, hidden: false, value: '', textContent: id === 'jn-go' ? 'Add league' : '', innerHTML: '', className: '', attrs: {}, on: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, addEventListener(t, f) { this.on[t] = f; }, focus() { } });
  const win2 = { document: { getElementById: mk }, location: { search: '?l=4242', pathname: '/join/', origin: 'https://matchweek.gg' }, navigator: {}, fetch: () => res(200, {}) };
  win2.window = win2; const ctx = vm.createContext(Object.assign(win2, { URL, Promise, JSON, setTimeout, clearTimeout, AbortController }));
  vm.runInContext(read('site/public/league-id.js'), ctx); vm.runInContext(read('site/public/join/join.js'), ctx);
  check('S22 in the page, league-id.js then join.js set window.MWLeague and window.MWJoin and start the form', !!win2.MWLeague && !!win2.MWJoin && mk('jn-league').value === '4242' && mk('jn-note').hidden === false && typeof mk('jn-form').on.submit === 'function');
  check('S23 the page loads site.css, league-id.js before join.js, and no script from another site', /<link rel="stylesheet" href="\.\.\/site\.css">/.test(html) && html.indexOf('src="../league-id.js"') > 0 && html.indexOf('src="../league-id.js"') < html.indexOf('src="join.js"') && !/<script[^>]+src="https?:/.test(html) && !/\son[a-z]+="/.test(html));

  /* ---------- 4. the landing page's two ways in ---------- */
  console.log('--- the landing page');
  const index = read('site/public/index.html');
  check('the landing links Add your league to join/ (twice: the head and How it works) and keeps the demo', (index.match(/href="join\/"/g) || []).length >= 2 && (index.match(/href="demo\/"/g) || []).length >= 2 && /Add your league/.test(index));
  const open = (index.match(/<script>\s*\/\* Open your league[\s\S]*?<\/script>/) || [''])[0].replace(/<\/?script>/g, '');
  const lels = {}; const lmk = id => lels[id] || (lels[id] = { id, hidden: true, value: '', textContent: '', attrs: {}, on: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; }, addEventListener(t, f) { this.on[t] = f; }, focus() { } });
  let went = null;
  const lwin = { document: { getElementById: lmk }, location: { assign: u => { went = u; } } }; lwin.window = lwin;
  const lctx = vm.createContext(lwin); vm.runInContext(read('site/public/league-id.js'), lctx); vm.runInContext(open, lctx);
  lmk('lp-id').value = 'https://draft.premierleague.com/league/777'; lmk('lp-open').on.submit({ preventDefault() { } });
  check('Open your league: a pasted FPL Draft link opens /l/<id>/', went === '/l/777/', went);
  went = null; lmk('lp-id').value = 'https://draft.premierleague.com/entry/12/event/3'; lmk('lp-open').on.submit({ preventDefault() { } });
  check('Open your league: a team\'s link says so and goes nowhere; typing again clears it', went === null && lmk('lp-err').hidden === false && lmk('lp-err').textContent === L.WORDS.team && lmk('lp-id').attrs['aria-invalid'] === 'true' && (lmk('lp-id').on.input(), lmk('lp-err').hidden === true));
  check('the landing\'s player sheet says rating, not OVR', /chip gold\\">RATING '\+p\.ovr/.test(index.replace(/"/g, '\\"')) || /chip gold">RATING '\+p\.ovr/.test(index) || /RATING '\+p\.ovr/.test(index));
  check('the landing promises nothing a beta league does not get: no pot tracker, no derby names on a marquee, no commissioner customising', !/Pot Tracker|derby names on the marquee|Commissioners customize|money tracking/i.test(index));

  /* ---------- 5. Privacy and Terms for any league ---------- */
  console.log('--- Privacy and Terms');
  const priv = read('site/public/privacy.html'), terms = read('site/public/terms.html');
  check('Privacy: what is stored is the league\'s public FPL Draft data and its settings', /public data from FPL Draft/.test(priv) && /The league's settings/.test(priv));
  check('Privacy: no accounts, the team pick stays on the phone, the anonymous open count', /No accounts\. Nobody signs up, signs in or gives us a password\./.test(priv) && /Which team is yours stays on your phone\./.test(priv) && /<h3>App opens<\/h3>/.test(priv) && /no name, account, device id or location/.test(priv));
  check('Privacy: no PIN, no posts, no AI provider for leagues added here; the league is open to anyone with its link', !/\bPIN\b|press-room|Anthropic|ElevenLabs|Apps Script/.test(priv) && /open to anyone with its link/.test(priv) && /first name and last initial/.test(priv));
  check('Terms: adding a league with an invite code, your team without an account, no house rules for posts that no longer exist', /<h2>3\. Adding a league<\/h2>/.test(terms) && /There are no accounts\./.test(terms) && !/\bPIN\b|Malcolm|Your content/.test(terms));
  check('Privacy and Terms carry the new date', /Effective 8 December 2026/.test(priv) && /Effective 8 December 2026/.test(terms));

  /* ---------- 6. the look: the app's tokens, the contrast pairs, the theme before the first paint ---------- */
  console.log('--- the look (site.css)');
  const css = read('site/public/site.css');
  const block = (src, sel) => { const i = src.indexOf(sel + '{'); if (i < 0) return {}; const body = src.slice(i + sel.length + 1, src.indexOf('}', i)); const o = {}; for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) o[m[1]] = m[2].trim(); return o; };
  const MID = block(css, ':root'), DAY = block(css, ':root[data-theme="light"]'), DAYM = block(css, '  :root:not([data-theme="dark"])');
  const pal = read('fplgg/tools/matchweek/src/css/03-palettes.css');
  const AM = block(pal, 'html[data-pal="matchnight"]'), AD = block(pal, 'html[data-pal][data-theme="light"]');
  const SHARED = ['--base', '--card', '--raised', '--top', '--line', '--tx', '--tx2', '--tx4', '--acc', '--acc-tx', '--win', '--loss', '--doubt', '--gold', '--win-bg', '--loss-bg', '--doubt-bg', '--hue-md', '--hue-tm', '--hue-lg', '--hue-sx', '--el-card', '--el-raised', '--el-hero', '--el-sheet', '--el-in', '--hairline'];
  const diff = (a, b) => SHARED.filter(k => (a[k] || '').toUpperCase() !== (b[k] || '').toUpperCase());
  check('Midnight: every shared token is the app\'s', diff(MID, AM).length === 0, diff(MID, AM).join());
  check('Daylight: every shared token is the app\'s, and the phone\'s light setting gets the same block', diff(DAY, AD).length === 0 && JSON.stringify(DAY) === JSON.stringify(DAYM), diff(DAY, AD).join());
  check('the type roles are the app\'s: the title 24/800, the section 11/700 in capitals, the label 15/600, the meta 13/400, the figures Barlow 28/700 and 17/600', /\.pt-t\{font-size:24px;font-weight:800/.test(css) && /\.t-sec\{[^}]*font-size:11px;font-weight:700[^}]*text-transform:uppercase/.test(css) && /\.t-lab\{[^}]*font-size:15px;font-weight:600/.test(css) && /\.t-meta\{[^}]*font-size:13px;font-weight:400/.test(css) && /\.t-fig\{font-family:var\(--f-num\);font-size:28px;font-weight:700/.test(css) && /\.t-sfig\{font-family:var\(--f-num\);font-size:17px;font-weight:600/.test(css) && /--f-num:'Barlow Condensed'/.test(css));
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/:root[^{]*\{[^}]*\}/g, '');
  check('a rule paints with tokens only: no colour literal outside the token blocks', !/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/.test(rules), (rules.match(/[^\n]{0,40}(#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d)[^\n]{0,20}/g) || []).join(' | '));
  const lum = h => { h = h.replace('#', ''); const c = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  for (const [name, T] of [['Midnight', MID], ['Daylight', DAY]]) {
    const bad = [];
    const need = (fg, bg, min) => { const r = cr(T[fg], T[bg]); if (r < min) bad.push(fg + ' on ' + bg + ' ' + r.toFixed(2)); };
    ['--base', '--card', '--raised', '--top', '--well'].forEach(bg => { need('--tx', bg, 7); need('--tx2', bg, 7); });
    need('--tx4', '--well', 4.5); need('--acc-tx', '--acc', 7);
    ['--loss-bg', '--doubt-bg'].forEach(bg => need('--tx', bg, 7));
    need('--win', '--win-bg', 4.5); need('--win', '--card', 4.5);
    ['--hue-md', '--hue-tm', '--hue-lg', '--hue-sx'].forEach(h => need(h, '--base', 3));
    check(name + ': a number and the quiet number 7:1 on every surface, a placeholder 4.5:1, the button 7:1, a message 7:1, a status 4.5:1, a hue 3:1 as display', bad.length === 0, bad.join(', '));
  }
  const PAGES = ['index.html', 'join/index.html', 'privacy.html', 'terms.html'];
  const theme = f => (read('site/public/' + f).match(/<script>\/\* the theme before the first paint[\s\S]*?<\/script>/) || [''])[0];
  check('the theme script is the same on the landing, join/, Privacy and Terms, before the stylesheet, after the theme colour', PAGES.every(f => theme(f) && theme(f) === theme('index.html')) && PAGES.every(f => { const h = read('site/public/' + f); return h.indexOf('name="theme-color"') < h.indexOf('the theme before the first paint') && h.indexOf('the theme before the first paint') < h.indexOf('site.css'); }));
  const runTheme = (stored, light, throws) => {
    const attrs = {}, meta = { content: '#060912', setAttribute(k, v) { this[k] = v; } }; let listener = null;
    const mq = { matches: light, addEventListener: (t, f) => { listener = f; } };
    const c = vm.createContext({ document: { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } }, querySelector: () => meta }, localStorage: { getItem: () => { if (throws) throw new Error('blocked'); return stored; } }, window: { matchMedia: () => mq }, matchMedia: () => mq });
    vm.runInContext(theme('index.html').replace(/<\/?script>/g, ''), c);
    return { t: attrs['data-theme'], meta: meta.content, flip: () => { mq.matches = !mq.matches; if (listener) listener(); return attrs['data-theme']; }, listens: !!listener };
  };
  const t1 = runTheme('light', false), t2 = runTheme('dark', true), t3 = runTheme('auto', true), t4 = runTheme(null, false, true), t5 = runTheme(null, true);
  check('the theme: the app\'s own pick wins (light, dark), Auto or no pick follows the phone and keeps following it, blocked storage follows the phone; the theme colour follows', t1.t === 'light' && t1.meta === '#F3F4F7' && !t1.listens && t2.t === 'dark' && t2.meta === '#060912' && t3.t === 'light' && t3.listens && t3.flip() === 'dark' && t4.t === 'dark' && t5.t === 'light' && t5.flip() === 'dark', JSON.stringify([t1, t2, t3, t4, t5].map(x => x.t)));

  /* ---------- 7. every page's copy ---------- */
  console.log('--- the copy of every page under site/public (app/ and demo/ aside)');
  const copy = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/[^\n]*$/gm, '');
  const files = []; (function walk(d) { for (const f of fs.readdirSync(path.join(PUB, d))) { const r = d ? d + '/' + f : f; if (r === 'app' || r === 'demo') continue; const st = fs.statSync(path.join(PUB, r)); if (st.isDirectory()) walk(r); else if (/\.(html|js|css)$/.test(f)) files.push(r); } })('');
  check('the pages found include the landing, join/ and its script, the id reader, the legal pages and the sample recaps', ['index.html', 'join/index.html', 'join/join.js', 'league-id.js', 'site.css', 'privacy.html', 'terms.html', 'setup.html', 'recap-gw1.html'].every(f => files.includes(f)), files.join());
  const dash = files.filter(f => /[–—]/.test(copy(read('site/public/' + f))));
  check('no em or en dash in any page\'s copy or strings (comments aside)', dash.length === 0, dash.map(f => f + ': ' + (copy(read('site/public/' + f)).match(/[^\n]{0,30}[–—][^\n]{0,30}/) || [''])[0]).join(' | '));
  const emo = files.filter(f => /\p{Extended_Pictographic}|️/u.test(copy(read('site/public/' + f)).replace(/[©®™]/g, '')));
  check('no emoji in any page (the copyright sign aside)', emo.length === 0, emo.join());
  /* El Matador's names: the league, its id, every team, manager, first name, surname and short name, every derby; a
     one-word name that is also a footballer's (the demo's Players tab) is left out, because the cards name real players */
  const lg = JSON.parse(read('fplgg/tools/matchweek/league.json'));
  const players = JSON.parse(read('site/public/demo/data/players.json')).rows;
  const footballer = new Set(players.flatMap(r => String(r['Full name'] || '').split(/\s+/).concat(String(r.Player || '').split(/[\s.]+/))).filter(Boolean).map(s => s.toLowerCase()));
  const ban = new Set([lg.name, String(lg.fpl)].concat(Object.values(lg.derbies || {})));
  Object.entries(lg.teams).forEach(([team, t]) => { ban.add(team); ban.add(t.mgr); [t.first, String(t.mgr).split(/\s+/).pop(), t.short].forEach(w => { if (w && !(/^\S+$/.test(w) && footballer.has(w.toLowerCase()))) ban.add(w); }); });
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hits = []; files.forEach(f => { const t = read('site/public/' + f); [...ban].forEach(n => { if (n && n.length > 1 && new RegExp('(^|[^\\p{L}\\p{N}])' + esc(n) + '(?![\\p{L}\\p{N}])', 'iu').test(t)) hits.push(f + ': ' + n); }); });
  check('no El Matador name or id anywhere under site/public (' + ban.size + ' names checked)', hits.length === 0 && ban.size > 30, hits.join(' | '));
  const ours = ['index.html', 'join/index.html', 'privacy.html', 'terms.html'];
  check('FPL and the Premier League are never presented as ours: no title or og:title names them, no "FPL Matchweek" or "Matchweek FPL", every page says it is not affiliated', ours.every(f => { const h = read('site/public/' + f); const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || ''; return !/FPL|Premier League/i.test(title) && !/property="og:title" content="[^"]*(FPL|Premier)/i.test(h) && !/FPL Matchweek|Matchweek FPL|Matchweek Premier/i.test(h) && /Not affiliated with the Premier League/.test(h); }));
  check('the stranger\'s pages all use site.css and the Matchweek plate, with no old palette left (the Premier League\'s purple #37003C only in the Plate art, no Archivo Black, Space Grotesk or Chakra Petch)', ours.every(f => { const h = read('site/public/' + f); return /href="(\.\.\/)?site\.css"/.test(h) && /class="mw-wm"/.test(h) && !/Archivo\+Black|Archivo Black|Space\+Grotesk|Space Grotesk|Chakra/i.test(h) && !/#37003C/i.test(h.replace(/\/\* -{10} the Plate cards[\s\S]*?\/\* -{10} sections/, '').replace(/<linearGradient id="gSpec"[^\n]*?<\/linearGradient>/, '')); }));
  check('tests/README.md names this suite', /site-join\.js/.test(read('tests/README.md')));

  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL the suite threw: ' + (e && e.stack || e)); process.exit(1); });
