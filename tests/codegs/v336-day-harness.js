// v3.36 helper (not a suite: the CI loop skips *harness*): one whole day of aiTick, every 15 minutes on a virtual clock
// (96 runs, Monday 7 Dec 2026 from 00:00 UTC), on a day when every generator the Feed had was due: a manager's quote
// with a call after GW5's deadline (a reaction post), a rumour passed on with a twist (a retelling), GW6's deadline 42
// hours away (the build-up post from 12:00), and a quiet day between gameweeks (the daily floor at 14:00 Chicago, 20:00
// UTC). The writer's state is seeded as a running writer leaves it (yesterday's floor done, GW5 finished and built up).
// Claude answers every quick call with {"posts":[]}, so each event costs exactly one call and nothing is kept. Each part
// of aiTick is wrapped to count its runs and the tab reads it makes; everything else is the code's own.
// opts.src runs another Code.gs (the v3.35 baseline in the scratch estimate).
//   const DAY = require('./v336-day-harness.js'); const r = DAY.run();   // r.runs, r.parts, r.calls, r.rows, r.reads, r.T
const H = require('./harness.js');
const MIN = 60e3, HR = 3600e3, D0 = Date.UTC(2026, 11, 7), iso = ms => new Date(ms).toISOString();
const FEED_PROMPT = 'You write short posts for the Feed of Matchweek';
const PARTS = ['aiWriterTick', 'showWriterTick', 'showTick', 'articleTick', 'selfUpdateTick'];

function run(opts) {
  opts = opts || {};
  let NOW = D0;
  /* the standard sheets, laid out around D0 rather than the real clock */
  const realNow = Date.now; Date.now = () => D0;
  let sheets; try { sheets = H.standardSheets(); } finally { Date.now = realNow; }
  sheets.Matchweeks.rows[3][1] = "'" + iso(D0 + 42 * HR);         /* GW6: the build-up window (30 h) opens at 12:00 */
  sheets.Matchweeks.rows[4][1] = "'" + iso(D0 + 7 * 24 * HR);
  const q = { line: 'We win this one.', claim: { type: 'win', gw: 6, opp: 'Devils U21s' }, p: 0.44, src: 'pick' };
  sheets.Social.rows.push(["'" + iso(D0 + 9 * HR), 'Cold Palmers', 'quote', 'q:6', '', JSON.stringify(q)]);
  sheets.Social.rows.push(["'" + iso(D0 - 30 * HR), 'Team Jacob', 'rumour', 'r:abc123', '', JSON.stringify({ text: 'Trophy Hunters are selling the whole midfield', about: 'Trophy Hunters', anon: true })]);
  sheets.Social.rows.push(["'" + iso(D0 + 10 * HR), 'Devils U21s', 'pass', 'r:abc123', 'twist', JSON.stringify({ text: 'Trophy Hunters already sold it' })]);
  const T = H.make({ src: opts.src, sheets });
  const ctx = T.ctx, props = T.props;
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
  ctx.Date = FD;
  props.ANTHROPIC_API_KEY = 'test-key-not-real';
  props.EMT_AI_STATE = JSON.stringify({ day: '2026-12-06', count: 0, socialAt: D0 - 4 * 24 * HR, doneGw: 5, buildGw: 5, rumourAt: D0 - 24 * HR, floor: { day: '2026-12-06', made: 0, why: 'quiet day, nothing worth a post' } });
  const before = { posts: sheets.Posts.rows.length, social: sheets.Social.rows.length, state: props.EMT_AI_STATE };
  /* the quick Claude calls: counted, the Feed writer's told apart by its system prompt */
  const calls = { feed: 0, other: 0 };
  const fetch0 = ctx.UrlFetchApp.fetch;
  ctx.UrlFetchApp.fetch = (url, o) => {
    if (url === 'https://api.anthropic.com/v1/messages') {
      let sys = ''; try { sys = String(JSON.parse(o.payload).system || ''); } catch (e) { }
      if (sys.indexOf(FEED_PROMPT) === 0) calls.feed++; else calls.other++;
      return T.resp(200, { content: [{ type: 'text', text: '{"posts":[]}' }], stop_reason: 'end_turn' });
    }
    return fetch0(url, o);
  };
  /* the tab reads, by the part of aiTick that made them */
  let IN = '';
  const reads = { total: 0, by: {}, tabs: {} };
  Object.values(sheets).forEach(sh => {
    const gr = sh.getRange.bind(sh);
    sh.getRange = (...a) => { const r = gr(...a), gv = r.getValues.bind(r); r.getValues = () => { if (IN) { reads.total++; reads.by[IN] = (reads.by[IN] || 0) + 1; (reads.tabs[IN] = reads.tabs[IN] || {})[sh.name] = ((reads.tabs[IN] || {})[sh.name] || 0) + 1; } return gv(); }; return r; };
  });
  const parts = {};
  PARTS.forEach(n => {
    const f = ctx[n]; if (typeof f !== 'function') return;
    parts[n] = 0;
    ctx[n] = function () { parts[n]++; const was = IN; IN = n; try { return f.apply(this, arguments); } finally { IN = was; } };
  });
  let runs = 0, threw = 0;
  for (let m = 5; m < 1440; m += 15) {
    NOW = D0 + m * MIN;
    runs++;
    try { ctx.aiTick(); } catch (e) { threw++; }
  }
  return { runs, threw, parts, calls, reads, rows: { posts: sheets.Posts.rows.length - before.posts, social: sheets.Social.rows.length - before.social }, stateKept: props.EMT_AI_STATE === before.state, T, D0 };
}
module.exports = { run, D0, FEED_PROMPT, PARTS };
