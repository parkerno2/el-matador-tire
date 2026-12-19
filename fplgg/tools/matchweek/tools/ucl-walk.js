/* fplgg/tools/matchweek/tools/ucl-walk.js: European Nights, the club draft, in the two walks of the whole app (wave 17,
   15 Dec 2026). The screenshot gallery (fplgg/tools/gallery/gallery.js) and the contrast audit
   (fplgg/tools/contrast/audit.js) both walk the page through this one module, so the two always read the same screens:
   every tab at The final, a manager's sheet, How points work, the replay at The draft and at a middle stop, the Draft
   tab's sample, then a draft of your own (the wheel before and after a draw, the order drawn, the board, a club's
   sheet, the board mid-draft), and the sample draft again so the phone is left as the walk found it.
   The page is hidden (only its address opens it) and the product build does not carry it, so neither walk calls this
   under --product. The walk runs on the built demo, where the page is last season's replay and asks no other site
   for anything.

   walk(w): w = { page, go(hash), scan(name, { sheet }), sheetOpen(), closeSheets(), fail(name, why) }, the walker's
   own helpers. A draw is made with reduced motion asked of the browser, so the wheel shows its result at once and the
   walk waits for nothing; the screens are then read as any phone shows them. */
'use strict';
const PREFIX = 'european nights';
const STOPS = ['The draft', 'Play-off first legs', 'Play-off second legs', 'Round of 16 first legs', 'Round of 16 second legs', 'Quarter-final first legs', 'Quarter-final second legs', 'Semi-final first legs', 'Semi-final second legs', 'The final'];
const MIDDLE = 4, PICKS = 6;
/* the screens, in walk order (tests/app-ucl.js holds the list to what the brief asks to be walked) */
const SCREENS = ['table, the final', 'manager sheet', 'how points work', 'matches, the final', 'bracket, the final', 'bracket, the last 16', 'favourites', 'draft, the sample',
  'table, the draft', 'matches, the draft', 'bracket, the draft', 'table, a middle stop', 'matches, a middle stop', 'bracket, a middle stop',
  'wheel, before a draw', 'wheel, after a draw', 'the order drawn', 'board', 'club sheet', 'board, mid-draft'].map(s => PREFIX + ' ' + s);

async function walk(w) {
  const { page, go, scan, sheetOpen, closeSheets, fail } = w, name = s => PREFIX + ' ' + s;
  /* a control pressed in the page, and a short wait for its redraw; false when it is not there or is off */
  const press = async (sel, ms) => { const ok = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.disabled) return false; e.click(); return true; }, sel); await page.waitForTimeout(ms === undefined ? 300 : ms); return ok; };
  const stopAt = () => page.evaluate(() => (document.querySelector('.ucl-sn') || {}).textContent || '');
  const toStop = async i => { for (let k = 0; k < 12; k++) { const at = STOPS.indexOf(await stopAt()); if (at === i || at < 0) break; if (!(await press('[data-ucl-step="' + (at < i ? 1 : -1) + '"]', 140))) break; } await page.waitForTimeout(200); };
  const sheet = async (n, open) => {
    try { await open(); await sheetOpen(); } catch (e) { fail(n, 'the sheet did not open: ' + String(e && e.message || e).split('\n')[0].slice(0, 100)); await closeSheets(); return; }
    await scan(n, { sheet: true }); await closeSheets();
  };
  /* with reduced motion asked for, then the page drawn again as a phone without it shows it */
  const atOnce = async f => { await page.emulateMedia({ reducedMotion: 'reduce' }); try { await f(); } finally { await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.evaluate(() => window.MW.render({ keepScroll: true })); await page.waitForTimeout(300); } };

  await go('#/ucl/table');
  if (!(await page.$('#ucl'))) { fail(name('table, the final'), 'the page did not open at its address'); return; }
  await toStop(9);
  if ((await stopAt()) !== STOPS[9]) { fail(name('table, the final'), 'the replay is not at The final'); return; }
  await scan(name('table, the final'));
  const team = await page.evaluate(() => ((document.querySelector('.ucl-tr') || { getAttribute() { return ''; } }).getAttribute('data-open') || '').replace(/^ucl:mgr:/, ''));
  if (team) await sheet(name('manager sheet'), () => page.evaluate(t => window.MW.openSheet('ucl', 'mgr:' + t), team)); else fail(name('manager sheet'), 'the Table has no row to open');
  await sheet(name('how points work'), () => page.evaluate(() => window.MW.openSheet('ucl', 'how')));
  await go('#/ucl/matches'); await scan(name('matches, the final'));
  await go('#/ucl/bracket'); await scan(name('bracket, the final'));
  await press('[data-ucl-round="round-of-16"]'); await scan(name('bracket, the last 16'));
  await go('#/ucl/favourites'); await scan(name('favourites'));
  await go('#/ucl/draft'); await scan(name('draft, the sample'));

  /* the replay at The draft and at a middle stop */
  await go('#/ucl/table'); await toStop(0); await scan(name('table, the draft'));
  await go('#/ucl/matches'); await scan(name('matches, the draft'));
  await go('#/ucl/bracket'); await press('[data-ucl-round="round-of-16"]'); await scan(name('bracket, the draft'));
  await go('#/ucl/table'); await toStop(MIDDLE); await scan(name('table, a middle stop'));
  await go('#/ucl/matches'); await scan(name('matches, a middle stop'));
  await go('#/ucl/bracket'); await scan(name('bracket, a middle stop'));
  await go('#/ucl/table'); await toStop(9);

  /* a draft of your own */
  await go('#/ucl/draft');
  if (!(await press('[data-ucl-do="own"]'))) { fail(name('wheel, before a draw'), 'no Run your own on the Draft tab'); return; }
  await scan(name('wheel, before a draw'));
  await atOnce(() => press('[data-ucl-do="spin"]'));
  await scan(name('wheel, after a draw'));
  await atOnce(() => press('[data-ucl-do="rest"]'));
  await scan(name('the order drawn'));
  if (!(await press('[data-ucl-do="go"]'))) { fail(name('board'), 'no Start picking after the draw'); return; }
  await scan(name('board'));
  const club = await page.evaluate(() => ((document.querySelectorAll('.ucl-tile:not(.taken)')[10] || document.querySelector('.ucl-tile:not(.taken)') || { getAttribute() { return ''; } }).getAttribute('data-open') || '').replace(/^ucl:club:/, ''));
  if (club) await sheet(name('club sheet'), () => page.evaluate(id => window.MW.openSheet('ucl', 'club:' + id), club)); else fail(name('club sheet'), 'the board has no club to open');
  /* a pick by the page's own controls: a tile, a player of the club, Pick */
  let made = 0;
  for (let i = 0; i < PICKS; i++) {
    if (!(await press('.ucl-tile:not(.taken)', 0))) break;
    try { await sheetOpen(); } catch (e) { break; }
    await press('.sheet.in .ucl-pl', 120);
    if (!(await press('.sheet.in [data-ucl-pick]', 0))) { await closeSheets(); break; }
    await page.waitForFunction(() => !document.querySelector('.sheet'), null, { timeout: 8000 }).catch(() => { });
    await page.waitForTimeout(300);
    made++;
  }
  if (made < PICKS) fail(name('board, mid-draft'), 'only ' + made + ' of ' + PICKS + ' picks could be made');
  await scan(name('board, mid-draft'));
  /* the phone as the walk found it: the sample draft again */
  if (await press('[data-ucl-do="sample?"]')) await press('[data-ucl-do="sample"]');
  if (!(await page.$('[data-ucl-do="own"]'))) fail(name('board, mid-draft'), 'the sample draft did not come back after the walk');
}

module.exports = { PREFIX, STOPS, SCREENS, walk };
