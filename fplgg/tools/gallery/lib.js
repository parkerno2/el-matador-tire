/* fplgg/tools/gallery/lib.js — the pure rules of the screenshot gallery and its invariant checks (Parker's Q4, 10 Oct
   2026: "the scheduled agents seem sloppy, we need a better way to oversee them"). No browser here: the text rules (NaN,
   undefined and null shown as words; em and en dashes), the duplicate rule for a team view, the readable list of
   findings, and the gallery's index page. gallery.js injects `PAGE_FNS` into the page as source (toString), so the
   functions it lists use nothing outside themselves. Unit-tested in tests/app-gallery.js. */
'use strict';

/* ---------- text rules ---------- */
/* a value that was never computed, shown as a word: NaN, undefined, null (whole words; "nullify" or "Nancy" are not) */
const BAD_WORD_RE = /(^|[^A-Za-z])(NaN|undefined|null)(?![A-Za-z])/;
function badWords(text) { const m = BAD_WORD_RE.exec(String(text || '')); return m ? m[2] : ''; }

/* the dash rule (DESIGN.md: no em or en dashes in generated text; the review invariants of 10 Oct 2026: none in UI text).
   An em dash anywhere, or an en dash in prose (a word on either side of it), is a failure. An en dash that is part of a
   figure is a typographic dash and BUGS.md #43, which waits for Parker's word (hyphens everywhere, or the en dash kept in
   scores), so it is noted, never a failure: tight between two figures or letters ("14–29", "W–D–L", "46.2–48.1"), a
   score with spaces ("37.8 – 45.2"), a minus before a figure ("–1"), or standing alone as the blank value. Word joiners
   (U+2060) around a dash are ignored. */
function dashKind(text) {
  const t = String(text || '').replace(/\u2060/g, '');
  if (/\u2014/.test(t)) return 'fail';
  if (!/\u2013/.test(t)) return '';
  if (t.trim() === '\u2013') return 'noted';
  const rest = t
    .replace(/[0-9.%]+\s*\u2013\s*(?=[0-9])/g, '0')          /* a score or a range, spaced or not */
    .replace(/[A-Za-z0-9.%]\u2013(?=[A-Za-z0-9])/g, 'x')      /* a record, tight: W–D–L */
    .replace(/(^|[\s(])\u2013(?=[0-9])/g, '$1');            /* a minus */
  return /\u2013/.test(rest) ? 'fail' : 'noted';
}

/* the minus rule (src/ui.js, 19 Dec 2026; Parker: "we don't have a proper system for negative points"): a number below
   zero carries the minus sign (U+2212). A hyphen written as one fails: at the start of a text, or after a space, a
   bracket, a colon, a comma or a plus, with a figure straight after it ("-2", "Robinson -2", "(-0.5)"). A hyphen between
   figures or letters is a score, a record, a range or a date ("18-0", "4-0-11", "GW1-15", "2026-12-19") and passes, as
   the blank ("-") does. */
const HYPHEN_MINUS_RE = /(^|[\s(+:,])-(?=\d)/;
function hyphenMinus(text) { return HYPHEN_MINUS_RE.test(String(text || '')); }

/* ---------- the duplicate rule ---------- */
/* the surfaces that show a team's XI and bench: the Matchup pitch, head to head and bench, My team > Lineup's pitch, bench and
   list, the manager sheet's pitch and bench. A highlight strip (the Matchup's decisive players, the manager sheet's top
   scorer) may repeat a player and is not one of them. Within one screen a player code appears at most once across them
   (BUGS.md #37: Tzolis in the XI and on the bench at once). */
const TEAM_VIEW_SEL = '.md-pitch, .md-bench, .md-hh, .tm-pitch, .tm-bench, .tm-list, .ms-pitch, .ms-bench';
/* codes: [{ code, where }] as collected on a screen → [{ code, where: [..] }] for each code seen more than once */
function duplicates(codes) {
  const seen = new Map();
  (codes || []).forEach(c => { const k = String(c.code); if (!seen.has(k)) seen.set(k, []); seen.get(k).push(c.where); });
  const out = [];
  seen.forEach((where, code) => { if (where.length > 1) out.push({ code, where }); });
  return out;
}

/* ---------- the findings ---------- */
/* a finding: { kind, screen, browser, state, detail }; kinds: duplicate, text, dash, overflow, clipped, broken, console, ea, thirdparty, sheet, screen, baseline, type */
const KIND_WORDS = {
  duplicate: 'a player twice in one team view', text: 'NaN, undefined or null shown', dash: 'an em or en dash in UI text', minus: 'a hyphen written as a minus sign',
  overflow: 'horizontal overflow', clipped: 'clipped text', broken: 'a word broken across lines', console: 'a console error', ea: 'an EA asset requested', thirdparty: 'a picture from another site under brand.images own',
  sheet: 'a sheet that did not render', screen: 'a screen that did not render', 'sheet-read': 'a request to the Sheet in the product build',
  baseline: 'one line on two baselines (more than 1 px apart)', type: 'text outside the five roles',
};
/* the readable list: one line per finding, grouped by kind, the kinds in a fixed order */
function lines(findings) {
  const out = [];
  Object.keys(KIND_WORDS).forEach(k => {
    const mine = (findings || []).filter(f => f.kind === k);
    if (!mine.length) return;
    out.push(KIND_WORDS[k] + ' (' + mine.length + ')');
    mine.forEach(f => out.push('  ' + f.screen + ' [' + f.browser + ', ' + f.state + ']: ' + f.detail));
  });
  return out;
}

/* ---------- the index page ---------- */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* shots: [{ state, stateLabel, browser, screen, file }] in walk order; meta: { build, from, branch, at, snapshot, width, browsers, states, findings, noted }.
   One page: a header with the build and the verdict, then per state every screen in order, the browsers side by side,
   so a change is reviewed by scrolling one page. No external script or font. */
function indexHtml(shots, meta) {
  const m = meta || {};
  const states = m.states || [];
  const browsers = m.browsers || [];
  const findings = m.findings || [];
  const screensOf = st => { const seen = []; shots.filter(s => s.state === st).forEach(s => { if (!seen.includes(s.screen)) seen.push(s.screen); }); return seen; };
  const fileOf = (st, br, sc) => { const s = shots.find(x => x.state === st && x.browser === br && x.screen === sc); return s ? s.file : ''; };
  const verdict = findings.length ? findings.length + ' finding' + (findings.length === 1 ? '' : 's') : 'every check passed';
  const findingsHtml = findings.length ? '<ol class="f">' + lines(findings).map(l => '<li' + (l.startsWith('  ') ? '' : ' class="k"') + '>' + esc(l.trim()) + '</li>').join('') + '</ol>' : '';
  const notedHtml = m.noted && m.noted.length ? '<details><summary>Noted, not failed: ' + m.noted.length + ' (en dashes in figures, BUGS.md #43, Parker\'s call; secondary lines that give way)</summary><ul class="f">' + m.noted.slice(0, 40).map(n => '<li>' + esc(n.screen) + ': ' + esc(n.detail) + '</li>').join('') + '</ul></details>' : '';
  const sections = states.map(st => {
    const sl = (m.stateLabels || {})[st] || st;
    const rows = screensOf(st).map((sc, i) => '<section class="s"><h3>' + String(i + 1).padStart(2, '0') + ' ' + esc(sc) + '</h3><div class="row">'
      + browsers.map(br => { const f = fileOf(st, br, sc); return '<figure><figcaption>' + esc(br) + '</figcaption>' + (f ? '<a href="' + esc(f) + '"><img loading="lazy" src="' + esc(f) + '" alt="' + esc(sc + ', ' + br + ', ' + sl) + '" width="' + (m.width || 390) + '"></a>' : '<p class="miss">no screenshot</p>') + '</figure>'; }).join('')
      + '</div></section>').join('');
    return '<h2 id="' + esc(st) + '">' + esc(sl) + '</h2>' + rows;
  }).join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Matchweek gallery</title>'
    + '<meta name="robots" content="noindex"><style>'
    + 'body{margin:0;background:#0E0A13;color:#EDE7F3;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}'
    + 'header{padding:20px 16px 8px;border-bottom:1px solid #2A2236}h1{font-size:20px;margin:0 0 6px}h2{font-size:17px;margin:28px 16px 8px;padding-top:12px;border-top:1px solid #2A2236}'
    + 'h3{font-size:14px;margin:18px 16px 6px;color:#C4BBD2;font-weight:600}.meta{color:#A398B2;font-size:13px}.ok{color:#40D085}.bad{color:#FF9598}'
    + '.row{display:flex;gap:12px;padding:0 16px;overflow-x:auto}figure{margin:0}figcaption{font-size:12px;color:#A398B2;margin-bottom:4px}img{display:block;width:' + (m.width || 390) + 'px;max-width:85vw;height:auto;border:1px solid #2A2236;border-radius:8px;background:#17121D}'
    + '.miss{color:#FF9598;font-size:13px}.f{margin:8px 16px;padding-left:20px;font-size:13px}.f .k{color:#FF9598;list-style:none;margin-left:-20px;margin-top:6px}details{margin:8px 16px;font-size:13px;color:#A398B2}'
    + 'nav{padding:8px 16px;font-size:13px}nav a{color:#9AB0FF;margin-right:14px}'
    + '</style></head><body><header><h1>Matchweek gallery</h1><div class="meta">'
    + 'build ' + esc(m.build || '') + (m.from ? ' from ' + esc(m.from) : '') + (m.branch ? ' (' + esc(m.branch) + ')' : '') + ' · snapshot ' + esc(m.snapshot || '') + ' · ' + esc(m.width || 390) + ' px · ' + browsers.map(esc).join(' and ')
    + '</div><div class="meta">Checks: <b class="' + (findings.length ? 'bad' : 'ok') + '">' + esc(verdict) + '</b></div></header>'
    + (m.alt ? '<p class="alt"><a href="' + esc(m.alt) + '">The same screens at another width</a></p>' : '')
    + findingsHtml + notedHtml
    + '<nav>' + states.map(st => '<a href="#' + esc(st) + '">' + esc((m.stateLabels || {})[st] || st) + '</a>').join('') + '</nav>'
    + sections + '</body></html>\n';
}

/* ---------- type: one line, one baseline; the five text roles (the second review, 5 Dec 2026) ----------
   Parker: "If it ended now, 7th up 1: the 7th is not on the same line as everything else. That would be one of my
   biggest overarching things"; "sometimes things are bold, sometimes they aren't; sometimes we use gray, sometimes we use
   white". Two checks on every screen, from what the page really draws:
   - baseline: on any line that mixes fonts or sizes, the glyph baselines of neighbouring texts agree within 1 px. A
     text's baseline is the top of its line box fragment plus its font's ascent (canvas fontBoundingBoxAscent, the
     metric the browser lays the line out with), so it is the baseline as drawn, not as styled. Two texts are on one line
     when the second starts right of the first, within BASE_GAP px, and they overlap vertically by 60% of the shorter.
     Only crests, circles, chips and chevrons are centred, so a text inside a chip (a filled, rounded box under 34 px) is
     read against the texts of the same chip only. BASELINE_ALLOW lists the blocks that are deliberately two lines beside
     one figure (the scoreboard's sides beside its score).
   - roles: every text outside the chrome is one of the five roles (02-components.css .t-sec, .t-lab, .t-meta, .t-fig,
     .t-sfig) in white, the one grey or a status colour, else it is reported with its font, size, weight and colour.
     The chrome (CHROME_SEL) is the page title, the pills and segments, the chips, circles and bubbles, the bottom bar
     and the Plate cards, which do not change, and the player sheet's hero (its name and owner pill: a big header Parker
   kept as it is).
   TYPE_SCOPE: the screens (names starting with one of these) on which either check fails the gallery; on the others
   it is counted and listed, not failed, until their pass lands (--type-scope all|<list> overrides it). */
const BASE_TOL = 1, BASE_GAP = 160;
/* wave 6 follow-up (5 Dec 2026): My team, League, Stats and the manager sheet joined. Wave 11 (7 Dec 2026): the menu
   (How it works with it) and search joined. Wave 17 (15 Dec 2026): European Nights, the club draft, built on the kit
   and the five roles from its first day (its screens' names start with the prefix of
   fplgg/tools/matchweek/tools/ucl-walk.js). Left out: the identity sheet */
const TYPE_SCOPE = ['matchday', 'matchup', 'player sheet', 'team', 'league', 'stats', 'manager sheet', 'menu', 'search', 'european nights'];
/* the roles: [name, family, size, weight]; the colours each may take are ROLE_COLOURS */
/* design D (7 Dec 2026; Parker: "we're probably overusing bold a touch"): the section 11/700, the label 15/600, the
   page title 24/800, the scoreboard 52; your matchup's names the one 18/600 label; a losing score in a result at
   Barlow 500 beside the winner's 700 (figure, scoreboard, small figure) */
const ROLES = [
  ['section', 'Archivo', 11, 700], ['label', 'Archivo', 15, 600], ['meta', 'Archivo', 13, 400], ['meta figure', 'Archivo', 13, 600],
  ['figure', 'Barlow Condensed', 28, 700], ['scoreboard', 'Barlow Condensed', 52, 700], ['small figure', 'Barlow Condensed', 17, 600],
  ['page title', 'Archivo', 24, 800], ['name', 'Archivo', 18, 600],
  ['figure, lost', 'Barlow Condensed', 28, 400], ['scoreboard, lost', 'Barlow Condensed', 52, 400], ['small figure, lost', 'Barlow Condensed', 17, 400],
  /* the table cells (wave 6 follow-up, 02-components.css .t-cell and .t-th): a dense grid's figure and its column head,
     where the five do not fit (the Results grid, Players, the manager sheet's results and seasons, the fixtures grid) */
  ['cell figure', 'Barlow Condensed', 15, 600], ['column head', 'Archivo', 11, 700],
];
/* white, the one grey, and the status colours (live and won, lost, a doubt, gold): Midnight's values (wave 11). A
   separator ("-" in a score, "·" in a meta line, "v" between two figures) takes the font of what it separates and may also
   be the separator grey, #8C97B0 (--tx4), the one place that grey is text */
const ROLE_COLOURS = ['#FFFFFF', '#B9C1D0', '#42DB80', '#FF9C9B', '#FFC24D', '#FFD23F'];
const SEP_RE = /^(?:[-·|/:,–]|v)$/, SEP_COLOUR = '#8C97B0';
/* Daylight's (8 Dec 2026, 03-palettes.css): the navy, the one grey, win, loss, doubt, gold, and its separator grey. A
   text takes the set of its own theme: its computed color-scheme (light under html[data-theme="light"], dark on the
   islands that keep Midnight: the Plates, the pitch, the Show, the tactics board) */
const ROLE_COLOURS_LIGHT = ['#0A1022', '#3F4859', '#054E28', '#841612', '#5C3800', '#5E4800'], SEP_COLOUR_LIGHT = '#5F687C';
/* boxes whose content is centred whatever its size (a pill taller than 34 px, a segment, a button): read like a chip.
   .tm-fd and .ms-fd i: a fixture's difficulty box (the club over H or A), 36 px tall in the fixtures grid (wave 6 follow-up) */
const CENTRED_SEL = '.k-pg-a, .k-seg button, .seg button, .pills a, .pills button, .btn, .k-mh-a, .sk-cb, .sk-pc, .ps-rb, .fc-i, .cr, .tm-fd, .ms-fd i';
/* tiles: a grid of small cards side by side (the Stats cells, the money tiles, the podium's steps, the all-time lines).
   Two texts in two different tiles are never one line, however close they sit: each tile is read on its own */
const TILE_SEL = '.ix-cell, .tile, .lg-pt, .lg-step, .at-line > div';
/* layers of their own: a fixed bar is read apart from the page it floats over */
const LAYER_SEL = '.nav, .toast';
/* not a role: the chrome. Text inside any of these is not read by the roles check (the baseline check still reads it,
   inside its own chip). .lg-step .blk: the podium's gold steps, dark type on gold like a chip; .fjb: the gaffer's
   chalkboard (50-voices.css), a voice in its own lettering (chalk and mono), a picture like the Plate cards (wave 6 follow-up) */
const CHROME_SEL = '.fc, .ps-name, .ps-own, .nav, .state, .k-pill, .pills, .k-seg, .seg, .k-pg-a, .chip, .k-rt, .k-fs i, .k-rd, .k-fc, .pb, .k-et, .k-ev, .sk-cb, .sk-pc, .ps-rb, .md-sl, .md-pk, .btn, .toast, .demo-tag, .sheet-x, .grab, .cr, .fc-i, .boot, .err, .stale, .lg-step .blk, .fjb, header.k-mh .k-mh-n';
/* the blocks that are deliberately two lines beside one figure: [selector of the first text's block, selector of the
   second's, why]. A pair is allowed when the first text sits in the first block and the second in the second (either way round) */
const BASELINE_ALLOW = [
  ['.k-mh-t', '.k-mh-s', 'the scoreboard: each side is the manager, the team name and the form, three lines beside one score'],
  ['.k-pin-t', '.k-pin-s', 'the pinned bar: each side is the name over the players to play, two lines beside one score'],
];
/* a text's role from what is drawn: '' when it is none of them */
function roleOf(t) {
  const fam = String(t.fam || '').replace(/['"]/g, '').split(',')[0].trim(), size = Math.round(+t.size * 2) / 2, w = +t.weight, col = String(t.color || '').toUpperCase();
  const cols = t.light ? ROLE_COLOURS_LIGHT : ROLE_COLOURS, sep = t.light ? SEP_COLOUR_LIGHT : SEP_COLOUR;
  if (cols.indexOf(col) < 0 && !(col === sep && SEP_RE.test(String(t.text || '').trim()))) return '';
  for (let i = 0; i < ROLES.length; i++) { const r = ROLES[i]; if (r[1] === fam && r[2] === size && r[3] === w) return r[0]; }
  return '';
}
/* neighbours on one line whose baselines disagree. pieces: [{ i, text, fam, size, ctx (the chip it sits in, or -1),
   allow: [block indexes of BASELINE_ALLOW it sits in, as 'k:0' first / 'k:1' second], frags: [{ x, y, w, h, base }] }]
   tile: the tile (TILE_SEL) it sits in, or -1; two texts in two different tiles are not neighbours
   → [{ a, b, d }] (d: how much lower b's baseline is, px) */
function baselineMisses(pieces, tol, gap) {
  tol = tol == null ? BASE_TOL : tol; gap = gap == null ? BASE_GAP : gap;
  const frags = [];
  (pieces || []).forEach(p => (p.frags || []).forEach(f => frags.push({ p, f })));
  const out = [];
  frags.forEach(A => {
    let best = null;
    frags.forEach(B => {
      if (A.p === B.p || A.p.ctx !== B.p.ctx) return;
      if (A.p.tile > -1 && B.p.tile > -1 && A.p.tile !== B.p.tile) return;
      const ar = A.f.x + A.f.w; if (B.f.x < ar - 2) return;
      const g = B.f.x - ar; if (g > gap) return;
      const ov = Math.min(A.f.y + A.f.h, B.f.y + B.f.h) - Math.max(A.f.y, B.f.y);
      if (ov < 0.6 * Math.min(A.f.h, B.f.h)) return;
      if (!best || g < best.g) best = { B, g };
    });
    if (!best) return;
    const B = best.B;
    if (String(A.p.fam) === String(B.p.fam) && Math.abs(A.p.size - B.p.size) < 0.5) return;
    const al = A.p.allow || [], bl = B.p.allow || [];
    if (al.some(k => { const n = k.split(':'); return bl.indexOf(n[0] + ':' + (n[1] === '0' ? '1' : '0')) > -1; })) return;
    const d = Math.round((B.f.base - A.f.base) * 10) / 10;
    if (Math.abs(d) > tol) out.push({ a: A.p, b: B.p, d });
  });
  return out;
}
/* in the page: every visible text as pieces for both checks. rootSel '' for the page, else the open sheet */
function typePieces(rootSel) {
  const root = rootSel ? document.querySelector(rootSel) : document.body;
  const out = []; if (!root) return out;
  const cv = document.createElement('canvas').getContext('2d'), AC = new Map();
  const asc = cs => { const f = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; let v = AC.get(f); if (v == null) { cv.font = f; v = cv.measureText('Hx').fontBoundingBoxAscent; AC.set(f, v); } return v; };
  const hex = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return c; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); const h = '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase(); return p.length > 3 && p[3] < 1 ? h + '@' + Math.round(p[3] * 100) : h; };
  const sig = el => { const parts = []; let a = el, n = 0; while (a && a !== document.body && n < 3) { const c = String(a.className && a.className.baseVal !== undefined ? a.className.baseVal : a.className || '').trim().split(/\s+/).filter(x => x && !/^(on|in|open|live|lv|dim|th|r|t|b|last|prov|long)$/.test(x)).slice(0, 3); if (c.length || n === 0) { parts.unshift(a.tagName.toLowerCase() + (c.length ? '.' + c.join('.') : '')); n++; } a = a.parentElement; } return parts.join(' '); };
  const chips = [], chipOf = el => {
    const ly = el.closest(LAYER_SEL); if (ly) { let i = chips.indexOf(ly); if (i < 0) { chips.push(ly); i = chips.length - 1; } return i; }
    let b = el;
    for (let k = 0; k < 3 && b && b !== root; k++, b = b.parentElement) {
      const s = getComputedStyle(b);
      if (b.matches(CENTRED_SEL) || ((s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || /inset/.test(s.boxShadow)) && parseFloat(s.borderTopLeftRadius) >= 3 && b.getBoundingClientRect().height < 34)) { let i = chips.indexOf(b); if (i < 0) { chips.push(b); i = chips.length - 1; } return i; }
    }
    return -1;
  };
  const tiles = [], tileOf = el => { const t = el.closest(TILE_SEL); if (!t) return -1; let i = tiles.indexOf(t); if (i < 0) { tiles.push(t); i = tiles.length - 1; } return i; };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node, i = 0;
  while ((node = walker.nextNode())) {
    const t = node.nodeValue; if (!t || !t.trim()) continue;
    const el = node.parentElement; if (!el || el.closest('script,style,noscript,template,svg,.sr,.fc')) continue;   /* the Plate cards are pictures: their type does not change */
    /* a closed <details> keeps its content's boxes (Chromium lays it out under the summary without painting it): that
       text is not on screen, and read as if it were it paired with the next card's lines (League > Results, wave 6) */
    { const dt = el.closest('details'); if (dt && !dt.open && !el.closest('summary')) continue; }
    if (!el.getClientRects().length) continue;
    const cs = getComputedStyle(el); if (cs.visibility !== 'visible' || parseFloat(cs.fontSize) < 6) continue;
    let op = 1, a = el; while (a && a !== document.documentElement) { op *= parseFloat(getComputedStyle(a).opacity || 1); a = a.parentElement; }
    if (op < 0.05) continue;
    const r = document.createRange(); r.selectNodeContents(node);
    const fa = asc(cs), frags = [...r.getClientRects()].filter(q => q.width > 0.5).map(q => ({ x: q.left, y: q.top + scrollY, w: q.width, h: q.height, base: q.top + scrollY + fa }));
    if (!frags.length) continue;
    const allow = []; BASELINE_ALLOW.forEach((p, k) => { if (el.closest(p[0])) allow.push(k + ':0'); if (el.closest(p[1])) allow.push(k + ':1'); });
    out.push({ i: i++, text: t.trim().replace(/\s+/g, ' ').slice(0, 40), sel: sig(el), fam: cs.fontFamily.split(',')[0].replace(/['"]/g, '').trim(), size: parseFloat(cs.fontSize), weight: +cs.fontWeight, color: hex(cs.color),
      chrome: !!el.closest(CHROME_SEL), ctx: chipOf(el), tile: tileOf(el), allow, frags, light: cs.colorScheme === 'light' });
  }
  return out;
}
/* the roles check over pieces: the texts outside the chrome and the roles, as combinations with a count and an example */
function roleMisses(pieces) {
  const by = new Map();
  (pieces || []).forEach(p => {
    if (p.chrome || p.ctx > -1 || roleOf(p)) return;
    const k = p.fam + ' ' + (Math.round(p.size * 10) / 10) + '/' + p.weight + ' ' + p.color;
    const o = by.get(k) || { combo: k, n: 0, text: p.text, sel: p.sel }; o.n++; by.set(k, o);
  });
  return [...by.values()].sort((a, b) => b.n - a.n);
}
/* a screen in the scope of the type checks (fails) or not (counted) */
function inTypeScope(screen, scope) {
  const sc = scope || TYPE_SCOPE; if (sc === 'all' || (Array.isArray(sc) && sc[0] === 'all')) return true;
  return sc.some(s => String(screen).toLowerCase().indexOf(String(s).toLowerCase()) === 0);
}

/* ---------- in the page ---------- */
/* the functions injected into the page by gallery.js (as source): they use only each other */
const PAGE_FNS = { BAD_WORD_RE, badWords, dashKind, HYPHEN_MINUS_RE, hyphenMinus, TEAM_VIEW_SEL, BASE_TOL, BASE_GAP, CHROME_SEL, CENTRED_SEL, LAYER_SEL, TILE_SEL, BASELINE_ALLOW, ROLES, ROLE_COLOURS, ROLE_COLOURS_LIGHT, SEP_RE, SEP_COLOUR, SEP_COLOUR_LIGHT, roleOf, baselineMisses, typePieces, roleMisses };

module.exports = { BAD_WORD_RE, badWords, dashKind, HYPHEN_MINUS_RE, hyphenMinus, TEAM_VIEW_SEL, duplicates, KIND_WORDS, lines, indexHtml, esc, PAGE_FNS,
  BASE_TOL, BASE_GAP, TYPE_SCOPE, ROLES, ROLE_COLOURS, ROLE_COLOURS_LIGHT, SEP_RE, SEP_COLOUR, SEP_COLOUR_LIGHT, CHROME_SEL, CENTRED_SEL, LAYER_SEL, TILE_SEL, BASELINE_ALLOW, roleOf, baselineMisses, typePieces, roleMisses, inTypeScope };
