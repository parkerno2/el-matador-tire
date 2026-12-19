// Verifies the blocks transcribed from Parker's Chrome (ESPN and Polymarket, 15 Dec 2026) against the
// per-line checksums and the SHA-256 block hashes that were computed in the page before the text left it.
// Usage: node verify.js  -> prints one line a block and exits 1 on any mismatch.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const RAW = path.join(__dirname, 'raw');
const EXPECT = {
  T: '990f71fda5d530beb8e43664ea26135026bd781e9a95a68cec8a5dd027065a82',
  S: 'b4fcfdaaf0f04951e907932b0ac6046f6da1eb4462b5b2c31a82786ff39c1954',
  M: 'c48c827238a9c21311fc62004908e32c2d372bf9c6bb22b7f228ad3a462743f2',
  G: 'e79fbb66f1dc6b1d91eb7c9311d623e28c929cc0c6b2b8d3111368f02fa9baca',
  X: '8affb1cd5c2189776c2ed5e331a1aa44014584525da8ca0abed25cc2dc9633ff',
  A: '1962f90415eb6d135f00fc54261dab70b903b3fb1f7af6ca710cdaab00f19dff',
  O27: '45ee726d4413a2614e2c184a23719f8bfa91589d6c267cfa292c39b22279cdb7',
  L: 'c055fbfad0422ba0ad474a268388640c0d6bd15ac0a630f43876dff00a5430b3',
  C: '3a0be5beb3d062eacac85077480716e6beda1ea09b7640e125217dee6405798b',
  K: 'f039d10a7a9ac0e030281f4719634de5b2e548561af51302e96a37b5e7cc27f6',
};
function blocks() {
  const out = {};
  for (const f of ['part1.txt', 'part2.txt', 'part3.txt', 'part4.txt']) {
    let cur = null;
    for (const line of fs.readFileSync(path.join(RAW, f), 'utf8').normalize('NFC').split('\n')) {
      if (!line) continue;
      const h = /^#([A-Z0-9]+) (\d+)$/.exec(line);
      if (h) { cur = h[1]; out[cur] = { want: +h[2], lines: [] }; continue; }
      out[cur].lines.push(line);
    }
  }
  return out;
}
const ck = l => { let s = 0; for (const x of Buffer.from(l, 'utf8')) s = (s + x) % 256; return s.toString(16).padStart(2, '0'); };
function check() {
  const B = blocks(); let bad = 0;
  for (const k of Object.keys(EXPECT)) {
    const b = B[k]; if (!b) { console.log(k + ': MISSING'); bad++; continue; }
    const wrong = [];
    b.lines.forEach((l, i) => { const p = l.lastIndexOf('|'); if (ck(l.slice(0, p)) !== l.slice(p + 1)) wrong.push((i + 1) + ': ' + l); });
    const sha = crypto.createHash('sha256').update(b.lines.join('\n'), 'utf8').digest('hex');
    const ok = sha === EXPECT[k] && b.lines.length === b.want && !wrong.length;
    console.log(k + ': ' + b.lines.length + '/' + b.want + ' lines, ' + (wrong.length ? wrong.length + ' bad line(s)' : 'line checks ok') + ', sha ' + (sha === EXPECT[k] ? 'ok' : 'MISMATCH'));
    wrong.forEach(w => console.log('   ' + w));
    if (!ok) bad++;
  }
  return { B, bad };
}
if (require.main === module) { const r = check(); console.log(r.bad ? 'FAILED: ' + r.bad + ' block(s)' : 'ALL BLOCKS VERIFIED'); process.exit(r.bad ? 1 : 0); }
module.exports = { blocks, check, EXPECT };
