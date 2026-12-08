/* tests/fixtures/tokens.js: the stylesheets' tokens, read back into the colours they stand for (Daylight, 8 Dec 2026).
   Every colour a rule paints is a token now (01-tokens.css, the theme layer), so a test that checks a rule's colour
   resolves the rule first:
     blocks(css, sel)   every block whose selector list is exactly sel (':root', 'html[data-pal="matchnight"]', '.fc'),
                        as { name: value } for its custom properties, later blocks winning
     resolve(css, map)  css with every var(--x) and rgba(var(--x),a) replaced by the token's value from map, until
                        nothing resolvable is left
     strip(css)         css without comments
   No browser: the tests that use it run in plain Node. */
'use strict';
const strip = s => String(s).replace(/\/\*[\s\S]*?\*\//g, '');
function blocks(css, sel) {
  const out = {}, s = strip(css), re = /([^{}]+)\{([^{}]*)\}/g; let m;
  while ((m = re.exec(s))) {
    const sels = m[1].split(',').map(x => x.trim()).filter(Boolean);
    if (sels.indexOf(sel) < 0) continue;
    m[2].split(';').forEach(d => { const i = d.indexOf(':'); if (i < 0) return; const k = d.slice(0, i).trim(); if (k.startsWith('--')) out[k] = d.slice(i + 1).trim(); });
  }
  return out;
}
function resolve(css, map) {
  let s = String(css), prev;
  for (let k = 0; k < 8 && s !== prev; k++) {
    prev = s;
    s = s.replace(/var\((--[\w-]+)\)/g, (m, n) => (map[n] != null ? map[n] : m));
  }
  return s;
}
module.exports = { strip, blocks, resolve };
