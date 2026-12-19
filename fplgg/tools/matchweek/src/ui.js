/* ui.js — shared helpers for every page. Engine globals (D, TEAMS, num, card, …) come from core.js. */
/* the trial palettes (4 Dec 2026): src/palette.js is the only script that knows them. main.js hands it over with
   setPalette before the first render (this file imports nothing, so it loads by itself in the tests); until then, and
   whenever no palette is on, nothing below changes */
let Pal = { on: () => false, remap: () => null };
export function setPalette(p) { if (p) Pal = p; }
/* the rights-clean mode (wave 12, 8 Dec 2026; the commercial review's blockers): league.json's brand.clean, core's
   CLEAN. On (the demo, a league sold to a stranger): the clean rating, and words that name nobody else's product as ours:
   say(today's words, the clean words) at every place the app named FPL or the Premier League. Off (El Matador): every
   string is today's, word for word. The pictures are their own setting, brand.images (core's OWN_IMG): 'official' (the
   default: FPL's photos, the Premier League's badges, our designs only as the fallback) or 'own' (no picture from
   another site: our club marks and initials everywhere) */
export const clean = () => typeof LEAGUE !== 'undefined' && !!LEAGUE && !!LEAGUE.brand && LEAGUE.brand.clean === true;
export const say = (ours, cl) => (clean() ? cl : ours);
export const ownImages = () => typeof LEAGUE !== 'undefined' && !!LEAGUE && !!LEAGUE.brand && LEAGUE.brand.images === 'own';
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const n = v => num(v);
/* ---------- how a number is written on screen: one home for it (Parker, 19 Dec 2026, with two players sent off in his
   league: "we don't have a proper system for negative points"). Before this, ten modules each wrote numbers their own
   way: a signed figure (luck, transfers net) carried the minus sign, a points figure carried a hyphen.

   The rules, for every figure the app draws:
     1. A number below zero carries the minus sign (U+2212), never the hyphen. The hyphen is the score's separator
        ("18-0", "4-0-11") and the blank ("-"), so "-2" beside either read as neither.
     2. A figure that rounds to nothing is "0" or "0.0", never "-0".
     3. A written figure below zero says so itself: isNeg(txt). The kit puts the one red on it (.neg, the token
        --loss-on2 on text; a Plate's bubble goes red whole, .pts.neg), so nobody decides case by case.
     4. A written figure is read back with val(txt): parseFloat stops at the minus sign.

   The facts the phone sends to the backend are numbers and never pass through here (src/feed). Every module reads
   these through UI (model.js, kit.js, the sheets and the pages hand them on under their old names). ---------- */
export const MINUS = '\u2212';
/* a figure already written with a hyphen, written properly: "-2" is "−2", "-0.0" is "0.0"; the blank "-" stays */
export const minus = s => {
  s = String(s);
  if (!/^-\d/.test(s)) return s;
  const body = s.slice(1);
  return /^[0.]+$/.test(body) ? body : MINUS + body;
};
/* a whole number */
export const int = v => minus(String(Math.round(v)));
/* one decimal */
export const f1 = v => minus((Math.round(v * 10) / 10).toFixed(1));
/* a signed figure: + above zero, the minus sign below, zero alone ("+1.2", "−1.1", "0.0"; d decimals) */
export const sgn = (v, d = 1) => {
  const p = Math.pow(10, d), r = Math.round(v * p) / p;
  return (r > 0 ? '+' : r < 0 ? MINUS : '') + Math.abs(r).toFixed(d);
};
/* is this written figure below zero */
export const isNeg = s => String(s == null ? '' : s).charAt(0) === MINUS;
/* a written figure as a number again (NaN for a blank) */
export const val = s => parseFloat(String(s == null ? '' : s).replace(MINUS, '-'));
/* the class a figure wears: ' neg' below zero, else nothing */
export const negCls = s => (isNeg(s) ? ' neg' : '');
/* a sentence with figures in it (a label read aloud, a line of meta): every "-2" in it takes the minus sign; a score
   ("3-1"), a record, a range and a date are left as they are. The same rule the gallery reads a page by */
export const spoken = s => String(s == null ? '' : s).replace(/(^|[\s(+:,])-(?=\d)/g, '$1' + MINUS);
export const pct = (v, lt = 1) => { const x = v * 100; return x > 0 && x < lt ? '<' + lt + '%' : Math.round(x) + '%'; };
export const TEAM_NAMES = () => Object.keys(TEAMS);
export const short = t => (SHORTOF && SHORTOF[t]) || t;
export const first = t => (FIRSTOF ? FIRSTOF(t) : t);
/* the league's name (league.json name; any league, wave 12) */
export const leagueName = () => (typeof LEAGUE !== 'undefined' && LEAGUE && LEAGUE.name) || 'Matchweek';

/* ---------- team identity: presets, custom colours, the badge rule ---------- */
export const PRESETS = {
  steel: { name: 'Steel', deep: '#014b79', accent: '#2274af', light: '#b1dafd' },
  teal: { name: 'Teal', deep: '#01544d', accent: '#31c3b5', light: '#a3e3da' },
  olive: { name: 'Olive', deep: '#3b5000', accent: '#67880f', light: '#c8dea6' },
  gold: { name: 'Gold', deep: '#5f4202', accent: '#cb9317', light: '#efcf9b' },
  orange: { name: 'Orange', deep: '#772e00', accent: '#c4530d', light: '#ffc5ac' },
  red: { name: 'Red', deep: '#8a0013', accent: '#ff7e77', light: '#fec4be' },
  magenta: { name: 'Magenta', deep: '#80005c', accent: '#af3b85', light: '#ffbee1' },
  orchid: { name: 'Orchid', deep: '#711d6d', accent: '#d179ca', light: '#f4c1ee' },
  sky: { name: 'Sky', deep: '#025062', accent: '#4ac9ec', light: '#a4dff2' },
  lime: { name: 'Lime', deep: '#4b4b00', accent: '#c4c642', light: '#d7da9a' },
  cream: { name: 'Cream', deep: '#594414', accent: '#edd5a3', light: '#e0d3b8' },
  rose: { name: 'Rose', deep: '#830f3d', accent: '#ce597a', light: '#ffc1ce' },
  brown: { name: 'Brown', deep: '#633e24', accent: '#b07c58', light: '#eacebc' },
  mono: { name: 'Mono', deep: '#2D2339', accent: '#FFFFFF', light: '#D3CADF' },
};
/* a team's colour until its manager picks one (wave 12: league.json teams[t].preset, else its own col as a custom colour) */
const LTEAM = t => (typeof LEAGUE !== 'undefined' && LEAGUE && LEAGUE.teams && LEAGUE.teams[t]) || {};
export const teamDefault = t => (PRESETS[LTEAM(t).preset] ? LTEAM(t).preset : null);

/* OKLab helpers for custom colours */
const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
const unlin = c => { const v = c <= .0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - .055; return Math.max(0, Math.min(255, Math.round(v * 255))); };
export function hexToOklch(hex) {
  const v = parseInt(hex.slice(1), 16), r = lin(v >> 16), g = lin((v >> 8) & 255), b = lin(v & 255);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const L = .2104542553 * l + .7936177850 * m - .0040720468 * s, A = 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .8086757660 * s;
  return { L, C: Math.hypot(A, B), H: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}
export function oklchToHex(L, C, H) {
  const h = H * Math.PI / 180;
  for (let c = C; c >= 0; c -= .004) {
    const A = c * Math.cos(h), B = c * Math.sin(h);
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.2914855480 * B) ** 3;
    const r = 4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, g = -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, b = -.0041960863 * l - .7034186147 * m + 1.7076147010 * s;
    if (r >= -.001 && r <= 1.001 && g >= -.001 && g <= 1.001 && b >= -.001 && b <= 1.001)
      return '#' + [r, g, b].map(x => unlin(Math.max(0, Math.min(1, x))).toString(16).padStart(2, '0')).join('');
  }
  return '#808080';
}
/* any colour → three readable steps (deep for crest fill, accent for small marks, light for keylines) */
export function stepsFromHex(hex) {
  const { C, H } = hexToOklch(hex);
  const c = Math.max(.06, Math.min(C, .16));
  return { deep: oklchToHex(.36, c, H), accent: oklchToHex(.62, Math.min(c * 1.1, .17), H), light: oklchToHex(.86, Math.min(c * .55, .08), H), custom: hex };
}
const PROF = t => (PROFILE && PROFILE[t]) || {};
export function teamColors(team) {
  const c = ownColors(team), s = Pal.remap(team, Object.keys(TEAMS), ownColors);
  return s ? { ...c, deep: s.deep, accent: s.accent, light: s.light, slot: s.slot, lane: s.lane } : c;   /* lane: the team's accent on the page (design D; kit.js lane()) */
}
/* the team's own colour (its preset or custom colour); teamColors is what the screen shows */
export function ownColors(team) {
  const pr = PROF(team), c = (pr.color || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return { key: 'custom', ...stepsFromHex(c) };
  const LEGACY = { royal: 'steel', navy: 'steel', aurora: 'steel', sky: 'sky', amethyst: 'orchid', magenta: 'magenta', gold: 'gold', crimson: 'red', tangerine: 'orange', umber: 'brown', forest: 'olive', teal: 'teal' };
  const k0 = PRESETS[c] ? c : LEGACY[c];
  const key = k0 || teamDefault(team);
  if (!key && /^#[0-9a-f]{6}$/i.test(LTEAM(team).col || '')) return { key: 'custom', ...stepsFromHex(LTEAM(team).col) };
  return { key: key || 'mono', ...PRESETS[key || 'mono'] };
}
export const SHAPES = { shield: 'M50 4 L88 12 C90 46 84 78 50 104 C16 78 10 46 12 12 Z', heater: 'M14 8 H86 V50 C86 80 66 98 50 105 C34 98 14 80 14 50 Z', roundel: 'M50 8 A46 46 0 1 1 49.9 8 Z', pennant: 'M14 8 H86 V60 L50 105 L14 60 Z', hex: 'M50 5 L89 24 V74 L50 105 L11 74 V24 Z' };
export function teamShape(team) { const s = PROF(team).shape, d = LTEAM(team).shape; return SHAPES[s] ? s : SHAPES[d] ? d : 'shield'; }   /* the manager's pick, else league.json's (wave 12) */
/* a team's emblem: its own (league.json crest.emblem), else its initials (any league, wave 12), as a manager's pick of
   initials already draws them */
function emblemOf(team) {
  const t = TEAMS[team]; if (!t) return '';
  const c = CREST && CREST[t.ini]; if (!c) return '';
  if (PROF(team).emblem === 'initials' || !c.emblem) return '<text x="50" y="66" text-anchor="middle" font-family="Archivo,sans-serif" font-stretch="82%" font-weight="800" font-size="' + (t.ini.length > 2 ? 32 : 40) + '" fill="#FFFFFF">' + esc(t.ini) + '</text>';
  return String(c.emblem || '').replace(/<!--[\s\S]*?-->/g, '').replace(/#[0-9A-Fa-f]{3,6}\b/g, '#FFFFFF');
}
/* with a palette on: the emblem through the palette's one-weight filter, fitted to the same box at the same centre
   (measured once per emblem in the page; without a DOM the engine's own offset stands) */
const PAL_EMBLEM_MIN = 20, PAL_FIT = {};
function palEmblem(team) {
  const t = TEAMS[team], c = t && CREST && CREST[t.ini]; if (!c) return '';
  if (PROF(team).emblem === 'initials' || !c.emblem) return '<text x="50" y="62" text-anchor="middle" font-family="Archivo,sans-serif" font-stretch="82%" font-weight="800" font-size="' + (t.ini.length > 2 ? 30 : 36) + '" fill="#FFFFFF">' + esc(t.ini) + '</text>';
  return Pal.emblem(c.emblem);
}
function palFit(team) {
  const t = TEAMS[team], k = t ? t.ini + '|' + (PROF(team).emblem || '') : '';
  if (!k || PAL_FIT[k] !== undefined) return PAL_FIT[k] || '';
  if (PROF(team).emblem === 'initials' || !(CREST[TEAMS[team].ini] || {}).emblem || typeof document === 'undefined' || !document.body || !document.createElementNS) return '';
  try {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'g');
    svg.setAttribute('viewBox', '0 0 100 108'); svg.setAttribute('width', '100'); svg.setAttribute('height', '108'); svg.style.cssText = 'position:absolute;left:-999px;top:0;visibility:hidden';
    g.innerHTML = palEmblem(team); svg.appendChild(g); document.body.appendChild(svg);
    const b = g.getBBox(); svg.remove();
    if (!(b.width > 0 && b.height > 0)) return PAL_FIT[k] = '';
    const sc = Math.min(1.25, 44 / Math.max(b.width, b.height)), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    return PAL_FIT[k] = 'translate(' + (50 - cx * sc).toFixed(2) + ' ' + (50 - cy * sc).toFixed(2) + ') scale(' + sc.toFixed(3) + ')';
  } catch (e) { return PAL_FIT[k] = ''; }
}
let CID = 0;
/* the badge rule: under 32 px the shape in the accent with a light keyline; 32 px and up deep fill, light keyline, white emblem */
export function crest(team, px = 32, opt = {}) {
  if (isAvgT(team)) return avgMark(px);
  if (!TEAMS[team]) return '';
  const col = teamColors(team), d = SHAPES[teamShape(team)], h = Math.round(px * 1.08);
  const lab = 'aria-label="' + esc(team) + ' crest" role="img"';
  if (Pal.on()) return Pal.crestSVG({ px, label: lab, deep: col.deep, accent: col.accent, emblem: px >= PAL_EMBLEM_MIN ? palEmblem(team) : '', fit: palFit(team) });
  if (px < 32 && !opt.full) {
    return '<span class="cr"><svg width="' + px + '" height="' + h + '" viewBox="0 0 100 108" ' + lab + '><path d="' + d + '" fill="' + col.accent + '"/><path d="' + d + '" fill="none" stroke="' + col.light + '" stroke-width="6" transform="translate(50 54) scale(.86) translate(-50 -54)"/></svg></span>';
  }
  const id = 'cg' + (++CID);
  return '<span class="cr"><svg width="' + px + '" height="' + h + '" viewBox="0 0 100 108" ' + lab + '><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'
    + '<path d="' + d + '" fill="' + col.deep + '"/><path d="' + d + '" fill="url(#' + id + ')"/>'
    + '<path d="' + d + '" fill="none" stroke="' + col.light + '" stroke-width="3.4" transform="translate(50 54) scale(.88) translate(-50 -54)"/>'
    + '<g transform="translate(0,6)">' + emblemOf(team) + '</g></svg></span>';
}
/* the average team (an odd league, wave 12): FPL Draft adds one so every manager has a fixture, scoring the league's
   average for the gameweek. It is nobody, so it never wears a team's colour: the same shield on the raised surface with a
   grey rim (--tx3), and a level line through two scores, one over it and one under (the mean) */
export const isAvgT = t => typeof isAvg === 'function' && isAvg(t);
export const AVG_FULL = 'League average';
export function avgMark(px = 32) {
  const S = Pal.CREST_SHAPE || 'M50 4 L88 12 C90 46 84 78 50 104 C16 78 10 46 12 12 Z', h = Math.round(px * 1.08);
  return '<span class="cr cr-avg"><svg width="' + px + '" height="' + h + '" viewBox="0 0 100 108" aria-label="' + AVG_FULL + '" role="img">'
    + '<path d="' + S + '" style="fill:var(--top)"/>'
    + '<path d="' + S + '" fill="none" style="stroke:var(--tx3)" stroke-width="6" stroke-linejoin="round" transform="translate(50 54) scale(.94) translate(-50 -54)"/>'
    + (px >= 18 ? '<circle cx="37" cy="38" r="6" style="fill:var(--tx3)"/><circle cx="63" cy="70" r="6" style="fill:var(--tx3)"/>' : '')
    + '<path d="M28 54 H72" fill="none" style="stroke:var(--tx3)" stroke-width="7" stroke-linecap="round"/></svg></span>';
}
export function leagueCrest(px = 24) {
  /* with a palette on: the same shield as the teams, the raised surface as the fill, the rim in --lc-rim (03-palettes.css) */
  if (Pal.on()) return '<span class="cr"><svg width="' + px + '" height="' + Math.round(px * 1.08) + '" viewBox="0 0 100 108" aria-label="' + esc((typeof LEAGUE !== 'undefined' && LEAGUE && LEAGUE.name) || 'League') + '"><path d="' + Pal.CREST_SHAPE + '" style="fill:var(--raised)"/><path d="' + Pal.CREST_SHAPE + '" fill="none" style="stroke:var(--lc-rim)" stroke-width="6" stroke-linejoin="round" transform="translate(50 54) scale(.94) translate(-50 -54)"/><path d="M34 40 L50 30 L66 40 L66 60 L50 72 L34 60 Z" fill="none" style="stroke:var(--lc-rim)" stroke-width="4.5" stroke-linejoin="round"/></svg></span>';
  return '<span class="cr"><svg width="' + px + '" height="' + Math.round(px * 32 / 28) + '" viewBox="0 0 28 32" aria-label="' + esc(leagueName()) + '"><path d="M14 1 L26 5 V15 C26 23 20 28 14 31 C8 28 2 23 2 15 V5 Z" fill="#5B2D8E" stroke="#CDBDF0" stroke-width="1.4"/><path d="M9 12 L14 9 L19 12 L19 18 L14 22 L9 18 Z" fill="none" stroke="#CDBDF0" stroke-width="1.3" opacity=".7"/></svg></span>';
}
export const glow = (team, side, alpha = .45, size = 230) => {
  if (Pal.on()) return '';   /* no team-colour glow in a palette */
  const c = teamColors(team).accent, v = parseInt(c.slice(1), 16);
  return '<i class="glow" aria-hidden="true" style="position:absolute;top:-60px;' + side + ':-70px;width:' + size + 'px;height:' + size + 'px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(' + (v >> 16) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + alpha + ') 0%,rgba(0,0,0,0) 65%)"></i>';
};

/* ---------- players ---------- */
const PLR = {};
export function player(code) {
  code = String(code);
  if (PLR[code] && PLR[code].__v === LOADED_AT) return PLR[code];
  const r = (D.ro || []).find(x => String(x.Code) === code) || (D.plr || []).find(x => String(x.Code) === code);
  if (r) { r.__v = LOADED_AT; PLR[code] = r; }
  return r || null;
}
/* Player images (Parker, 8 Oct 2026): the FC cutout already in faces/ when there is one, otherwise FPL's own photo,
   otherwise initials. The chain itself is core's faceUrls (FC_FACES, FPL_PHOTO), shared with the cards. */
export const faceSrcs = code => (typeof faceUrls === 'function' ? faceUrls(code) : []);
/* an FPL photo (Parker, 8 Oct 2026): 220x280, half body with the head in the top part, so it is framed by the head (class fpl,
   object-position at the top and a slight scale); an FC cutout is head and shoulders already. core's isFplPhoto, shared with the cards */
export const fplPhoto = u => (typeof isFplPhoto === 'function' ? isFplPhoto(u) : /premierleague25\/photos\/players/.test(String(u || '')));
/* an <img> that walks its chain on error, then runs `last` (a JS statement, single quotes only); an FPL photo in the
   chain carries class fpl, from the first src and whenever the chain falls through to one */
export function chainImg(urls, attrs, last) {
  if (fplPhoto(urls[0])) attrs = /\bclass="/.test(attrs) ? attrs.replace(/\bclass="/, 'class="fpl ') : 'class="fpl" ' + attrs;
  return '<img ' + attrs + ' src="' + urls[0] + '" data-alt="' + urls.slice(1).join('|') + '" onerror="try{FACEBAD.add(this.getAttribute(\'src\'))}catch(e){}var a=(this.dataset.alt||\'\').split(\'|\').filter(Boolean);if(a.length){this.src=a.shift();this.dataset.alt=a.join(\'|\');this.classList.toggle(\'fpl\',this.src.indexOf(\'premierleague25/photos\')>-1)}else{this.onerror=null;' + last + '}">';
}
/* a face in a circle: the FC cutout or FPL photo, then his two initials on the designed disc (core's faceIni, 16-marks.css);
   a photo that failed this session (FACEBAD, emptied every ten minutes) is skipped, so a redraw goes straight to them */
export function face(p, px = 32, opt = {}) {
  if (!p) return '<span class="fc-i" style="width:' + px + 'px;height:' + px + 'px"></span>';
  if (typeof p !== 'object') p = player(p) || { Code: p, Player: '' };
  const code = String(p.Code), ini = esc(typeof faceIni === 'function' ? faceIni(p) : initials ? initials(p.Player || '') : '');
  const ring = opt.ring ? ';box-shadow:inset 0 0 0 ' + (opt.ringW || 2) + 'px ' + opt.ring : '';
  const bg = opt.bg ? ';background:' + opt.bg : '';
  const urls = faceSrcs(code).filter(u => typeof FACEBAD === 'undefined' || !FACEBAD.has(u));
  return '<span class="fc-i' + (opt.cls ? ' ' + opt.cls : '') + '" style="width:' + px + 'px;height:' + px + 'px;font-size:' + px + 'px' + bg + ring + '">'
    + (urls.length
      ? chainImg(urls, 'loading="lazy" decoding="async" alt="' + esc(p.Player || '') + '" data-c="' + esc(code) + '"', 'this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'ini\',textContent:\'' + ini + '\'}))')
      : '<span class="ini">' + ini + '</span>')
    + '</span>';
}
export function stack(list, px = 26, max = 5) {
  const show = list.slice(0, max), more = list.length - show.length;
  return '<span class="stack">' + show.map(p => face(p, px)).join('') + (more > 0 ? '<span class="more" style="width:' + px + 'px;height:' + px + 'px">+' + more + '</span>' : '') + '</span>';
}
let CARDI = 9000;
/* ---------- the status badge (Parker, 10 Oct 2026) ----------
   One visual language for subs and availability wherever a Plate appears: at most one round badge, top left of the
   card, in the status colours only (green confirmed, amber likely or doubtful, red out; never a tier colour), and no text
   tag, coloured or dashed frame or swap icon for status. A sub state outranks an availability state:
     auto-sub on: green, up arrow     likely sub on: amber, up arrow     subbed off: red, down arrow, the card dimmed
     likely off: amber, down arrow    doubt: amber "!"                   out, injured or suspended: red "!"
   mark: 'in' | 'inl' | 'out' | 'outl' | '' (the engine's SUBMARK words). opt.flag === false says his availability no
   longer matters (his match has started). opt.title carries the detail for the title and aria-label ("On for Doku");
   otherwise the FPL news stands in ("Knock - 75% chance of playing"). */
/* dark glyphs on the status colours (DESIGN.md, 10 Oct 2026): 8:1 on green, 11:1 on amber, 9:1 on red; white read 2:1 */
const ARROW_UP = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 L8.5 5.5 H6.2 V8.5 H3.8 V5.5 H1.5 Z" fill="#0E0A13"/></svg>';
const ARROW_DN = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 8.5 L1.5 4.5 H3.8 V1.5 H6.2 V4.5 H8.5 Z" fill="#0E0A13"/></svg>';
export function plateStatus(p, mark, opt = {}) {
  mark = mark || '';
  const t = opt.title || '';
  if (mark === 'in') return { k: 'on', c: 'ok', t: t || 'Auto-sub, on', dim: false };
  if (mark === 'inl') return { k: 'on', c: 'wn', t: t || 'Likely sub, on', dim: false };
  if (mark === 'out') return { k: 'off', c: 'no', t: t || 'Subbed off', dim: true };
  if (mark === 'outl') return { k: 'off', c: 'wn', t: t || 'Likely off', dim: false };
  /* a starter whose match finished without him and nobody came on: the red "!" (the line under the card says FT; the
     words live in the label and the Bench card) */
  if (opt.dnp) return { k: 'flag', c: 'no', t: t || 'Did not play', dim: false };
  if (opt.flag === false || !p) return null;
  const s = String(p.Status || ''), news = String(p.News || '').trim();
  if (s === 'd') return { k: 'flag', c: 'wn', t: t || news || 'Doubtful', dim: false };
  if (s === 'i' || s === 's' || s === 'u') return { k: 'flag', c: 'no', t: t || news || (s === 's' ? 'Suspended' : s === 'i' ? 'Injured' : 'Unavailable'), dim: false };
  return null;
}
export function statusBadge(st) {
  if (!st) return '';
  return '<span class="st ' + st.c + '" title="' + esc(st.t) + '">' + (st.k === 'on' ? ARROW_UP : st.k === 'off' ? ARROW_DN : '<b>!</b>') + '</span>';
}
/* the badge onto a card the engine drew: its INJ pill goes, the badge sits inside the button, the label keeps the detail */
function withStatus(h, st) {
  h = h.replace(/<span class="inj">INJ<\/span>/, '');
  if (!st) return h;
  if (st.dim) h = h.replace('<button class="fc ', '<button class="fc dim ');
  h = h.replace(/aria-label="([^"]*)"/, (m, a) => 'aria-label="' + a + ', ' + esc(st.t) + '"');
  const i = h.lastIndexOf('</button>');
  return i < 0 ? h : h.slice(0, i) + statusBadge(st) + h.slice(i);
}
/* the locked Plate card, at any width. The engine's own SUB, LIKELY and OUT tags and frames are never drawn: the mark
   (opt.mark, or the SUBMARK the caller set) becomes the badge */
export function plate(p, w = 100, opt = {}) {
  if (!p) return '';
  const marks = typeof SUBMARK !== 'undefined' && SUBMARK ? SUBMARK : null;
  const mark = opt.mark !== undefined ? opt.mark : (marks && marks[p.Code]) || '';
  const st = plateStatus(p, mark, opt);
  let h;
  if (marks && marks[p.Code]) { const keep = marks; SUBMARK = Object.assign({}, keep, { [p.Code]: '' }); try { h = card(p, ++CARDI); } finally { SUBMARK = keep; } }
  else h = card(p, ++CARDI);
  return '<span class="plate" style="width:' + w + 'px" data-open="player:' + esc(p.Code) + '">' + withStatus(h, st) + '</span>';
}
/* the number a player wears right now, as the Plate's bubble shows it: his banked points once his match is over (bk),
   his live points while it is on (live), else his projection (proj; a dash when there is none, never a fake 0.0) */
export function plateNum(p) {
  if (!p) return { st: 'proj', txt: '-' };
  if (typeof fxStarted === 'function' && fxStarted(p.Club)) return { st: fxFinished(p.Club) ? 'bk' : 'live', txt: int(num(p['GW pts'])) };
  const e = D.hasEP ? epOf(p.Code) : null;
  return { st: 'proj', txt: e === null ? '-' : f1(e) };
}
/* the bubble a Plate wears, as the full card draws it: PROJ (dashed) before his match, LIVE (green ring) while it is on,
   PTS once it is over; XP in the xP view. b: { st: 'proj'|'live'|'bk'|'xp', txt, cls? } (plateNum, or the matchup page's own) */
export function plateBubble(b) {
  const st = b.st === 'pj' ? 'proj' : b.st === 'lv' ? 'live' : b.st;
  /* a figure below zero turns the bubble red, live or banked (src/ui.js, 19 Dec 2026): the figure says so itself, so
     every Plate in the app agrees and no caller decides */
  const extra = (b.cls ? ' ' + b.cls : '') + (st !== 'proj' ? negCls(b.txt) : '');
  if (st === 'proj') return '<span class="pts proj' + extra + '"><b>' + esc(b.txt) + '</b><i>PROJ</i></span>';
  if (st === 'xp') return '<span class="pts' + (b.live ? ' live' : '') + extra + '"><b>' + esc(b.txt) + '</b><i>XP</i></span>';
  return '<span class="pts' + (st === 'live' ? ' live' : '') + extra + '"><b>' + esc(b.txt) + '</b><i>' + (st === 'live' ? 'LIVE' : 'PTS') + '</i></span>';
}
/* the small Plate (Parker, 8 Oct 2026): the same card without the overall rating; the face, the name, club and nation, and
   the bubble top right as always (plateNum, or opt.bubble from the caller). Its status is the one badge (plateStatus:
   opt.mark, or the SUBMARK the caller set, team/bits.js plateMarked; opt.title, opt.flag as there). For the Lineup pitch
   and bench, the matchup screen and the Gameweek Show's XI. opt.noOpen leaves the player sheet closed (the show). opt.noBubble leaves the bubble off and
   changes nothing else about the card (the Matchup page's Head to head rows, where the figure sits beside the card) */
export function plateMini(p, w = 70, opt = {}) {
  if (!p) return '';
  if (!p.Nation && typeof NAT_FIX !== 'undefined' && NAT_FIX[String(p.Code)]) p.Nation = NAT_FIX[String(p.Code)];
  const t = tierOf(p), sm = opt.mark !== undefined ? (opt.mark || '') : (typeof SUBMARK !== 'undefined' && SUBMARK && SUBMARK[p.Code]) || '';
  const st = plateStatus(p, sm, opt);
  return '<span class="plate mini" style="width:' + w + 'px"' + (opt.noOpen ? '' : ' data-open="player:' + esc(p.Code) + '"') + '>'
    /* the name's length rides on the card (--nl) so a pitch's stylesheet can size each name to its card (wave 11) */
    + '<button class="fc mini ' + t + (st && st.dim ? ' dim' : '') + '" style="--nl:' + Math.max(5, String(p.Player || '').length) + '" aria-label="' + esc(p.Player) + (st ? ', ' + esc(st.t) : '') + '">' + cardBg(t)
    + statusBadge(st)
    + (opt.noBubble ? '' : plateBubble(opt.bubble || plateNum(p)))
    + '<span class="face">' + faceImgHTML(p) + '</span>'
    + '<span class="nm' + (String(p.Player || '').length >= 15 ? ' xl' : String(p.Player || '').length >= 12 ? ' l' : '') + '">' + esc(p.Player) + '</span>'
    + '<span class="meta">' + badgeImg(p.Club, 0) + '<span class="sep"></span>' + flagImg(p.Nation, 0) + '</span>'
    + '</button></span>';
}
export const club = c => clubName ? clubName(c) : c;
export const badge = (c, px = 18) => badgeImg ? badgeImg(c, px) : '';
export const flag = (nat, px = 12) => flagImg ? flagImg(nat, px) : '';
/* the address of a nation's flag: the app's own file (core's flagUrls: icons/flags/<code>.svg first) */
export const flagSrc = nat => (typeof flagUrls === 'function' ? flagUrls(nat)[0] : '') || '';
/* list views carry a text chip in the same three colours as the badge: green SUB ON, amber LIKELY SUB or the chance,
   red OUT (subChip for a sub state, statusChip for availability) */
export const statusChip = p => {
  const s = p && p.Status, news = String((p && p.News) || '');
  if (s === 'd') { const m = news.match(/(\d+)% chance/); return '<span class="chip doubt">' + (m ? m[1] + '%' : 'DOUBT') + '</span>'; }
  if (s === 'i') return '<span class="chip out">OUT</span>';
  if (s === 's') return '<span class="chip out">SUSPENDED</span>';
  if (s === 'u') return '<span class="chip out">UNAVAILABLE</span>';
  return '';
};
export const subChip = mark => mark === 'in' ? '<span class="chip on">SUB ON</span>' : mark === 'inl' ? '<span class="chip doubt">LIKELY SUB</span>' : mark === 'out' ? '<span class="chip out">SUBBED OFF</span>' : mark === 'outl' ? '<span class="chip doubt">LIKELY OFF</span>' : '';
export const chance = p => { if (!p) return 100; const m = String(p.News || '').match(/(\d+)% chance/); if (p.Status === 'd') return m ? +m[1] : 50; return p.Status && 'isun'.includes(p.Status) ? 0 : 100; };

/* ---------- Matchweek, the product (wave 13, 8 Dec 2026) ----------
   One app for any league at matchweek.gg/l/<FPL Draft league id>/: the product build (product-build.sh) sets
   __MW_PRODUCT__ and the Worker puts the league's config in front of the engine. What a phone keeps for one league is
   kept under that league's id, so two leagues on one phone (and the demo, on the same site) never share a team, a sort
   or a kept list: lsKey('emt-myteam') is 'emt-<id>-myteam' in the product. The theme and the palette are the phone's,
   shared by every league. El Matador and the demo keep today's keys, unchanged. (This file imports nothing, so the
   check is written out here rather than taken from data/tabs.js.) */
export const PRODUCT = typeof __MW_PRODUCT__ !== 'undefined' && !!__MW_PRODUCT__;
export const LS_SHARED = ['emt-theme', 'emt-pal'];
const leagueId = () => { try { return typeof LEAGUE !== 'undefined' && LEAGUE && Number.isInteger(LEAGUE.fpl) && LEAGUE.fpl > 0 ? LEAGUE.fpl : 0; } catch (e) { return 0; } };
export function lsKey(k, product = PRODUCT, id = leagueId()) {
  k = String(k);
  return product && id && k.indexOf('emt-') === 0 && LS_SHARED.indexOf(k) < 0 ? 'emt-' + id + '-' + k.slice(4) : k;
}

/* ---------- who am I ---------- */
/* your lineup plan is in force for this team (wave 16, src/plan.js keeps it; the engine's XI_PLAN and planOf, which
   check the week, the gameweek, the team and the squad). The memos that hold a figure read from an eleven key on the
   plan as well as the data load (core.js planId), so a swap redraws every number that follows the eleven */
export const planActive = team => { try { return !!team && typeof XI_PLAN !== 'undefined' && !!XI_PLAN && XI_PLAN.team === team && !!planOf(team); } catch (e) { return false; } };
export function you() {
  try { const a = authRead && authRead(); if (a && TEAMS[a.team]) return a.team; } catch (e) { }
  return myTeam ? myTeam() : null;
}
export function setYou(team) { try { localStorage.setItem(lsKey('emt-myteam'), team); } catch (e) { } }
/* the product's three answers to "Which team is yours?": null (never asked on this phone), '' (just looking) or a team.
   El Matador forgets the team (no team kept is "Pick your team"); the product keeps "just looking", so the question is
   asked once a league */
export function keptTeam() { try { const v = localStorage.getItem(lsKey('emt-myteam')); return v == null ? null : String(v); } catch (e) { return null; } }
export function clearYou() { try { if (PRODUCT) localStorage.setItem(lsKey('emt-myteam'), ''); else localStorage.removeItem('emt-myteam'); } catch (e) { } }
export const signedIn = () => { try { const a = authRead && authRead(); return !!(a && a.token); } catch (e) { return false; } };

/* ---------- the week ---------- */
/* a ball has been kicked this gameweek (D.liveNow turns true at the deadline, before any match starts) */
export const kicked = () => (D.cf || []).some(x => num(x.GW) === D.gw && (fin(x.Started) || fin(x.Finished))) || (D.fx || []).some(f => num(f.GW) === D.gw && num(f['Home pts']) + num(f['Away pts']) > 0);
/* the week's state, decided once (wave 11; the audit: the pill said FINAL while the Gameweek screen's footnote said
   "Provisional until FPL confirms", because the pill checked the matchups first and Matchday's phase and week() checked
   D.provOver first). Every screen reads this one function: the state pill, week().mode, Matchday's phase(), the League
   tab. FPL's own word wins: every matchup of the gameweek marked finished is 'final', even while the Matchweeks row is
   still open (D.provOver is still true then); every Premier League match over and FPL not done is 'prov'; before the
   deadline 'pre'; after it 'live' once a ball is kicked or a point is in, else 'locked'; 'none' when the gameweek has no
   matchups in the sheet */
export function weekState() {
  const fx = (D.fx || []).filter(f => num(f.GW) === D.gw);
  if (!fx.length) return 'none';
  if (fx.every(f => fin(f.Finished))) return 'final';
  if (D.provOver) return 'prov';
  if (!D.dlPassed) return 'pre';
  return kicked() ? 'live' : 'locked';
}
/* the week for a page: mode is weekState() ('none' reads as 'pre': the deadline still leads the pill) */
export function week() {
  const st = weekState();
  return { mode: st === 'none' ? 'pre' : st, gw: D.gw, dl: gwDeadline(D.gw), last: D.gwsDone, preDl: !D.dlPassed };
}
/* ---------- waivers (FPL Draft) ----------
   Claims for a gameweek are processed 24 hours before its deadline (FPL's rule; every 2026/27 gameweek matches it, and
   the Matchweeks tab carries FPL's own waivers_time from Code.gs v3.15). After the run, free agency is open until the
   deadline: free agents are instant pickups. From the deadline, new claims wait for the next gameweek's run.
   The lowest team in the table picks first: Standings 'Waiver pick' is FPL's own order (waiver_pick). */
export function waivers() {
  const g = D.dlPassed ? D.gw + 1 : D.gw;
  const row = (D.mw || []).find(x => num(x.GW) === g);
  const dl = row ? dt(row['Deadline (UTC)']) : null;
  if (!dl) return null;
  const wv = dt(row['Waivers (UTC)']) || new Date(dl.getTime() - 24 * 3600e3), now = Date.now();
  const me = you(), srow = me ? (D.stOfficial || D.st || []).find(s => s.Team === me) : null;
  const pick = srow ? num(srow['Waiver pick']) || null : null;
  return { gw: g, dl, wv, phase: now < wv.getTime() ? 'waivers' : now < dl.getTime() ? 'free' : 'closed', pick };
}
/* "Fri 5am" within the week, "Fri, Oct 16, 5am" further out */
export const soonWhen = d => d ? (d.getTime() - Date.now() < 6 * 864e5 ? dayHm(d) : dayFull(d)) : '';
export function untilText(d) {
  if (!d) return '';
  const ms = d.getTime() - Date.now(); if (ms <= 0) return 'now';
  const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3);
  if (h >= 48) return Math.floor(h / 24) + 'D';
  if (h >= 1) return h + 'H' + (h < 10 && m ? ' ' + m + 'M' : '');
  return m + 'M';
}
/* time is written one way everywhere: "3:30pm", "10am" (24-hour locales keep "15:30"); with a day, "Sun 3:30pm";
   with a date, "Sat, Oct 10, 10am" (date order follows the phone's locale) */
let HF = null;
export function hm(d) {
  if (!d) return '';
  if (!HF) HF = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const p = {}; HF.formatToParts(d).forEach(x => { p[x.type] = x.value; });
  return p.dayPeriod ? p.hour + (p.minute && p.minute !== '00' ? ':' + p.minute : '') + p.dayPeriod.toLowerCase().replace(/[.\s]/g, '') : p.hour + ':' + p.minute;
}
export const wd = d => d ? d.toLocaleDateString(undefined, { weekday: 'short' }) : '';
export const day = d => d ? d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
export const dayHm = d => d ? wd(d) + ' ' + hm(d) : '';
export const dayFull = d => d ? day(d) + ', ' + hm(d) : '';
export const when = (d, o) => d ? (o ? d.toLocaleString(undefined, o) : dayHm(d)) : '';
/* a record, always labelled: "3-0-2 W-D-L" (rec() alone where a W-D-L column head or label sits beside it) */
const J = '\u2060-\u2060'; /* an en dash held to its neighbours, so a record never breaks across lines */
export const rec = (w, d, l) => (typeof w === 'object' && w ? rec(w.w, w.d, w.l) : w + J + d + J + l);
export const recL = (w, d, l) => rec(w, d, l) + '\u00a0W' + J + 'D' + J + 'L';
/* a number still being worked out (title odds land a moment after first paint) */
export const waitN = () => '<span class="wait-n" role="img" aria-label="Working it out"></span>';
/* the state pill: the one home of the deadline and the week's state, in every page's top row (the kit's appBar and the
   appbar below call this one builder; the consistency pass, 5 Dec 2026: one wording on every page). Before the deadline
   its day, time and countdown, then LOCKED, LIVE, PROVISIONAL, FINAL: the state words alone (Home's title is the
   gameweek). Wave 11 (the audit's item 4: the pill ran under "My team" and "League" at 390 and 402 px): the compact
   pill everywhere but Home, the lock for the word ("SAT 1:30PM · 5D"); Home's opt.full keeps the word ("DEADLINE SAT
   1:30PM · 5D"); within 24 hours the time without the day ("1:30PM · 19H"). A row with no room for it drops the word,
   then the countdown (fitBar, below): the title is never covered and nothing is cut. Carries data-k-pill ("full" or
   "1"), so a timer can redraw it as it was. */
const LOCK = '<svg class="k-lock" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
export function statePill(opt = {}) {
  const w = week(), full = !!(opt && opt.full);
  const pill = (cls, body, label) => '<span class="state k-pill' + (cls ? ' ' + cls : '') + (full ? ' full' : '') + '" data-k-pill="' + (full ? 'full' : '1') + '"' + (label ? ' role="img" aria-label="' + esc(label) + '"' : '') + '>' + body + '</span>';
  if (w.mode === 'final') return pill('ft', 'FINAL', 'Gameweek ' + w.gw + ', final');
  if (w.mode === 'prov') return pill('ft', 'PROVISIONAL', 'Gameweek ' + w.gw + ', provisional');
  if (w.mode === 'live') return pill('live', '<i></i>LIVE', 'Gameweek ' + w.gw + ', live');
  if (w.mode === 'locked') return pill('', LOCK + 'LOCKED', 'Gameweek ' + w.gw + ', locked');
  if (!w.dl) return pill('', 'GW' + w.gw);
  const ms = w.dl.getTime() - Date.now(), far = ms > 6 * 864e5, soon = ms <= 864e5;
  const at = (far ? day(w.dl) : soon ? hm(w.dl) : dayHm(w.dl)).toUpperCase(), left = untilText(w.dl);
  return pill('dl', LOCK + '<em>DEADLINE</em><span class="k-pa">' + esc(at) + '</span><u>·</u><span class="k-pl">' + esc(left) + '</span>', 'Deadline ' + (far ? day(w.dl) : dayHm(w.dl)) + ', ' + (left === 'now' ? 'now' : 'in ' + left.toLowerCase()));
}
/* the top row's fit (wave 11): the title never shrinks and is never covered. When the pill has no room beside it, the
   full pill drops its word (cp), then the countdown goes (s1); the day, the time and the label stay. Run after every
   draw, on a resize, once the fonts are in, and by the timers that redraw the pill. */
export function fitBar(root) {
  if (typeof document === 'undefined') return;
  (root || document).querySelectorAll('.abar').forEach(bar => {
    const t = bar.querySelector('.pt'), p = bar.querySelector('.k-pill'); if (!t || !p) return;
    p.classList.remove('cp', 's1');
    const next = p.parentNode && p.parentNode.nextElementSibling;
    const tight = () => { const a = t.getBoundingClientRect(), b = p.getBoundingClientRect(), c = next ? next.getBoundingClientRect().left : Infinity; return b.left < a.right + 6 || b.right > c - 4; };
    if (p.classList.contains('full') && tight()) p.classList.add('cp');
    if (tight()) p.classList.add('s1');
  });
}

/* the More panel's players rows (Doubts; wave 11 review): when a role chip has no room beside its name on one side, every
   chip on that side goes under its name, so the side reads one way (at 360 two of three chips had wrapped and one had
   not). A figure too since 8 Dec 2026 (the club badge beside each name: "Calvert-Lewin 33" left one pixel at 360). Run
   after a draw, when a card's More opens, on a resize and once the fonts are in. */
export function fitMore(root) {
  if (typeof document === 'undefined') return;
  (root || document).querySelectorAll('.k-xr.pl .k-xs').forEach(s => {
    s.classList.remove('stk');
    const wrapped = [...s.querySelectorAll('.k-xp')].some(x => {
      const a = x.querySelector('.t-lab'), b = x.querySelector('.k-rt') || x.querySelector(':scope > .t-sfig'); if (!a || !b) return false;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return ra.height > 0 && Math.abs(rb.top - ra.top) > 4;
    });
    if (wrapped) s.classList.add('stk');
  });
  /* both sides of a row read the same way (wave 12, a 16-team league at 360: "Dewsbury-Hall" stacked on the left sat 2 px
     off the right's name and figure on one line, the figure's taller face setting that line's baseline) */
  (root || document).querySelectorAll('.k-xr.pl').forEach(r => { if (r.querySelector('.k-xs.stk')) r.querySelectorAll('.k-xs').forEach(s => s.classList.add('stk')); });
}

/* ---------- icons ---------- */
const IC = {
  matchday: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.6"/>',
  team: '<path d="M8 3 L4 6 L5.5 10 L8 9 V21 H16 V9 L18.5 10 L20 6 L16 3 C15 4.6 13.6 5.4 12 5.4 C10.4 5.4 9 4.6 8 3 Z"/>',
  league: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
  feed: '<path d="M20 12a7.5 7.5 0 0 1-10.9 6.7L4 20l1.3-4.6A7.5 7.5 0 1 1 20 12z"/>',
  stats: '<path d="M4 20h16M6.5 16.5v-5M11 16.5V6M15.5 16.5v-8M20 16.5v-3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  play: '<path d="M7 4 L20 12 L7 20 Z" fill="currentColor" stroke="none"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12l2 2 4-4"/>',
  reply: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  repost: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  /* Appearance (Daylight, 8 Dec 2026): a circle half filled */
  theme: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
  pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
};
export function icon(name, size = 18, color = 'currentColor', sw = 2) {
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[name] || '') + '</svg>';
}

/* ---------- chrome ---------- */
/* the Matchweek plate: the product's wordmark (from the classic app's top bar), drawn at any height */
let MWI = 0;
export function mwMark(h = 22) {
  const i = ++MWI, w = Math.round(h * 564 / 152);
  return '<svg class="mwm" width="' + w + '" height="' + h + '" viewBox="0 0 564 152" role="img" aria-label="Matchweek"><defs>'
    + '<linearGradient id="mwE' + i + '" x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="#04F5FF"/><stop offset=".45" stop-color="#2E5BFF"/><stop offset="1" stop-color="#8E44AD"/></linearGradient>'
    + '<linearGradient id="mwI' + i + '" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#101E4E"/><stop offset="1" stop-color="#060B24"/></linearGradient></defs>'
    + '<path d="M16 8 H498 L556 66 V136 L548 144 H16 L8 136 V16 Z" fill="url(#mwI' + i + ')" stroke="url(#mwE' + i + ')" stroke-width="7"/>'
    + '<text x="270" y="99" text-anchor="middle" textLength="440" lengthAdjust="spacingAndGlyphs" style="font:900 62px Archivo,sans-serif;font-stretch:112%"><tspan fill="#FFD23F">MATCH</tspan><tspan fill="#FFFFFF">WEEK</tspan></text></svg>';
}
/* the page's one top row (Parker, 11 Oct 2026, "All" to the UI cleanup: the Matchweek plate row and the page title
   row were two rows, a fifth of the phone before any content): the page title, then the state pill, search and your
   crest. A page whose head carries its own hero passes it as body, under the row; its title in the row is then not the
   page's h1 (the hero's name is). */
export function appbar(opt = {}) {
  const me = you();
  const m = week().mode, tag = opt.hero ? 'div' : 'h1';
  return '<div class="abar' + (m === 'prov' || m === 'locked' ? ' wp' : '') + '">'
    + '<div class="pt">' + (opt.lead || '') + '<' + tag + ' class="pt-t">' + esc(opt.title || '') + '</' + tag + '></div>'
    + '<span class="sp">' + statePill(opt.pill) + '</span>'
    + '<button class="ib" data-open="search" aria-label="Search players">' + icon('search', 16, 'var(--tx2)', 2.2) + '</button>'
    + '<button class="me" data-open="menu" aria-label="' + (me ? esc(me) + ', settings' : 'Settings') + '">' + (me ? crest(me, 32) : '<span class="ib">' + icon('gear', 16, 'var(--tx2)') + '</span>') + '</button>'
    + '</div>';
}
/* opt: bg (the head's background), under (decoration behind the row), lead (a crest before the title), body (a hero
   or a back link under the row) */
export function pageHead(title, opt = {}) {
  return '<header class="phead"' + (opt.bg ? ' style="background:' + opt.bg + '"' : '') + '>' + (opt.under || '')
    + appbar({ title, lead: opt.lead, hero: /<h1[\s>]/.test(opt.body || '') }) + (opt.body || '')
    + '</header>';
}
export function pills(items) {
  return '<nav class="pills" aria-label="Sections">' + items.map(i => '<a href="' + i.href + '"' + (i.on ? ' class="on" aria-current="page"' : '') + '>' + esc(i.label) + (i.ct ? '<span class="ct">' + i.ct + '</span>' : '') + '</a>').join('') + '</nav>';
}
export function sh(title, opt = {}) {
  return '<div class="sh"><h2>' + esc(title) + '</h2>' + (opt.more ? '<a class="more" href="' + opt.href + '">' + esc(opt.more) + ' ›</a>' : opt.aside ? '<span class="aside">' + opt.aside + '</span>' : '') + '</div>';
}
export function navBar(active) {
  /* Stats takes the Feed's place (5 Dec 2026, Parker: "willing to sacrifice the feed"); the Feed is cut the same night, its unread dot with it */
  const items = [['matchday', 'Matchday', '#/matchday'], ['team', 'My team', '#/team'], ['league', 'League', '#/league'], ['stats', 'Stats', '#/stats']];
  return '<nav class="nav" aria-label="Main">' + items.map(([k, l, h]) => '<a href="' + h + '"' + (k === active ? ' class="on" aria-current="page"' : '') + '><em>' + icon(k, 22, k === active ? 'var(--acc-tx)' : 'var(--tx3)', 1.8) + '</em>' + l + '</a>').join('') + '</nav>';
}
/* each club's own colour (its accent step), and a pair for side-by-side bars: when two clubs' colours are too alike
   to tell apart, the second one steps to its lighter or darker shade */
export const tc = t => teamColors(t).accent;
export const palOn = () => Pal.on();   /* a trial palette is on (src/palette.js) */
const rgbOf = h => { const v = parseInt(String(h).replace('#', ''), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
const cdist = (x, y) => { const p = rgbOf(x), q = rgbOf(y); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export function pairCols(a, b) {
  if (!TEAMS[a] || !TEAMS[b]) return ['var(--you)', 'var(--opp)'];
  if (Pal.on()) { const me = you(); return Pal.bars(a === me, b === me); }   /* a win bar never wears a team colour in a palette */
  const A = teamColors(a), B = teamColors(b), ca = A.accent;
  let cb = B.accent;
  if (cdist(ca, cb) < 90) cb = cdist(ca, B.light) >= cdist(ca, B.deep) ? B.light : B.deep;
  return [ca, cb];
}
export function wbar(a, d, b, ca = 'var(--you)', cb = 'var(--opp)', thin) {
  if (Pal.on()) [ca, cb] = Pal.favour(a, b, ca, cb);
  return '<div class="wbar' + (thin ? ' thin' : '') + '"><i style="width:' + (a * 100).toFixed(1) + '%;background:' + ca + '"></i><i style="width:' + (d * 100).toFixed(1) + '%;background:var(--line)"></i><i style="width:' + (b * 100).toFixed(1) + '%;background:' + cb + '"></i></div>';
}
/* keep the selected pill of a horizontal switcher in view (sideways only, the page never moves) */
export function showOn(root, sel = '.pills') {
  (root || document).querySelectorAll(sel).forEach(bar => {
    const on = bar.querySelector('.on'); if (!on || bar.scrollWidth <= bar.clientWidth) return;
    const l = on.getBoundingClientRect().left - bar.getBoundingClientRect().left + bar.scrollLeft, r = l + on.offsetWidth, pad = 24;
    if (l - pad < bar.scrollLeft) bar.scrollLeft = Math.max(0, l - pad);
    else if (r + pad > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = r + pad - bar.clientWidth;
  });
}
export const empty = (t, s) => '<div class="empty"><b>' + esc(t) + '</b>' + (s ? esc(s) : '') + '</div>';

/* ---------- toast ---------- */
let TT;
export function toast(msg) {
  let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; requestAnimationFrame(() => t.classList.add('in'));
  clearTimeout(TT); TT = setTimeout(() => t.classList.remove('in'), 2600);
}

/* ---------- title odds: one number on every page ----------
   simulate() (5,000 seasons, ~0.5 s) is a full-time number. Before a ball is kicked and at full time it is simulate()
   itself; while games are live it is simulate() run on this week as not yet played. Cached until a result changes. */
const ODDS = { sig: null, v: null };
function oddsSig() {
  const fx = D.fx.filter(f => fin(f.Finished)).map(f => num(f.GW) + f.Home + num(f['Home pts']) + f.Away + num(f['Away pts'])).join(';');
  const pv = D.provOver ? D.fx.filter(f => num(f.GW) === D.gw).map(f => effPtsOf(f, f.Home) + '-' + effPtsOf(f, f.Away)).join(',') : '';
  return D.gw + '|' + (D.provOver ? 'P' : D.liveNow ? 'L' : 'S') + '|' + fx + '|' + pv + '|' + (D.ro || []).length;
}
export function withFastXi(fn) {
  if (withFastXi.on) return fn();
  const o = { xiOf, benchOf, effXiOf }, m = new Map();
  const wrap = (name, f) => function (team, likely) { const k = name + '|' + team + '|' + (likely ? 1 : 0); if (!m.has(k)) m.set(k, f(team, likely)); return m.get(k); };
  xiOf = wrap('x', o.xiOf); benchOf = wrap('b', o.benchOf); effXiOf = wrap('e', o.effXiOf);
  withFastXi.on = true;
  try { return fn(); } finally { xiOf = o.xiOf; benchOf = o.benchOf; effXiOf = o.effXiOf; withFastXi.on = false; }
}
function frozenSim() {
  const cf0 = D.cf, fx0 = D.fx, gc0 = D.gwsCur, pb0 = D.pbonus, H0 = HPC;
  try {
    D.cf = (cf0 || []).map(x => num(x.GW) === D.gw ? { ...x, Started: 'FALSE', Finished: 'FALSE', Mins: '0', 'Home goals': '', 'Away goals': '' } : x);
    D.fx = fx0.map(f => num(f.GW) === D.gw && !fin(f.Finished) ? { ...f, 'Home pts': '0', 'Away pts': '0' } : f);
    D.gwsCur = {}; D.pbonus = {};
    return simulate();
  } finally { D.cf = cf0; D.fx = fx0; D.gwsCur = gc0; D.pbonus = pb0; HPC = H0; }
}
export function oddsReady() { return !!ODDS.v && ODDS.sig === oddsSig(); }
export function titleOdds() {
  const s = oddsSig();
  if (ODDS.sig !== s || !ODDS.v) {
    let r; try { r = noPlan(() => withFastXi(() => D.liveNow ? frozenSim() : simulate())); } catch (e) { console.error(e); r = null; }
    ODDS.sig = s; ODDS.v = r;
  }
  return ODDS.v;
}
/* the same model and seeded stream as simulate(), run in slices so the phone never freezes (byte-identical result) */
function oddsModel() {
  /* the title odds are the league's, the same on every phone: worked out without this phone's lineup plan (wave 16) */
  const build = () => noPlan(() => ({ mdl: hpSimModel(), seed: hpSeed() }));
  if (!D.liveNow) return withFastXi(build);
  const cf0 = D.cf, fx0 = D.fx, gc0 = D.gwsCur, pb0 = D.pbonus, H0 = HPC;
  try {
    D.cf = (cf0 || []).map(x => num(x.GW) === D.gw ? { ...x, Started: 'FALSE', Finished: 'FALSE', Mins: '0', 'Home goals': '', 'Away goals': '' } : x);
    D.fx = fx0.map(f => num(f.GW) === D.gw && !fin(f.Finished) ? { ...f, 'Home pts': '0', 'Away pts': '0' } : f);
    D.gwsCur = {}; D.pbonus = {};
    return withFastXi(build);
  } finally { D.cf = cf0; D.fx = fx0; D.gwsCur = gc0; D.pbonus = pb0; HPC = H0; }
}
let OQ = false;
const WAIT = [];
/* compute the odds after the first paint, in slices, then redraw whatever is on screen */
export function warmOdds(cb) {
  if (oddsReady()) { cb && cb(ODDS.v); return; }
  if (cb) WAIT.push(cb);
  if (OQ) return;
  OQ = true;
  const idle = window.requestIdleCallback || (f => setTimeout(f, 50));
  idle(() => {
    const sig = oddsSig();
    let mdl, seed;
    try { ({ mdl, seed } = oddsModel()); } catch (e) { console.error(e); OQ = false; return; }
    const { names, pts, pf, remain, M } = mdl, rnd = hpRng(seed);
    const N = 5000, title = {}, last = {}; names.forEach(n => { title[n] = 0; last[n] = 0; });
    let s = 0;
    const step = () => {
      const end = Math.min(N, s + 250);
      for (; s < end; s++) {
        const p = { ...pts }, q = { ...pf };
        for (const f of remain) {
          const h = f.Home, a = f.Away, mh = M[h + '|' + num(f.GW)], ma = M[a + '|' + num(f.GW)]; if (!mh || !ma) continue;
          const hs = Math.max(0, Math.round(mh.mean + mh.sd * hpGauss(rnd))), as_ = Math.max(0, Math.round(ma.mean + ma.sd * hpGauss(rnd)));
          q[h] += hs; q[a] += as_; if (hs > as_) p[h] += 3; else if (as_ > hs) p[a] += 3; else { p[h]++; p[a]++; }
        }
        const order = names.slice().sort((x, y) => (p[y] - p[x]) || (q[y] - q[x]));
        title[order[0]]++; last[order[order.length - 1]]++;
      }
      if (s < N) { setTimeout(step, 0); return; }
      names.forEach(n => { title[n] /= N / 100; last[n] /= N / 100; });
      OQ = false;
      if (oddsSig() !== sig) { warmOdds(); return; }          /* data moved underneath: run again */
      ODDS.sig = sig; ODDS.v = { title, last };
      WAIT.splice(0).forEach(f => { try { f(ODDS.v); } catch (e) { console.error(e); } });
      if (window.MW) { window.MW.render({ keepScroll: true }); window.MW.refreshSheet && window.MW.refreshSheet(); }
    };
    step();
  }, { timeout: 1200 });
}
