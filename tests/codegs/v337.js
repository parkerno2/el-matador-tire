// v3.37 tests: the preview looks back at the week before (Parker, 7 Dec 2026: "The preview for the next week can talk
// through a few aspects of the week before"). The app's preview facts carry lastWeek (tests/app-preview-lookback.js
// works its figures); here the writer's side: the facts are taken with or without it and refused when it is about the
// wrong week, THE PREVIEW opens with a short look back from it, a "Last week" section is allowed in a preview and only
// there, its numbers count as FACTS, and the Gameweek Show's facts leave it out, so the show is written as before.
//   node tests/codegs/v337.js
const H = require('./harness.js');
const F = require('./v313-fixtures.js');
const T = H.make();
const { ctx, check, src } = T;

console.log('--- V the version');
check('V1 EMT_VERSION is v3.37 or later and the CHANGELOG has the entry', ctx.emtSelfVersion(src) === ctx.EMT_VERSION && ctx.emtSelfCmp(ctx.EMT_VERSION, 'v3.37') >= 0 && /\* v3\.37 · 7 Dec 2026\n \*   The preview looks back at the week before/.test(src));
check('V2 the header line names v3.37 before v3.36', /Google Sheet \+ Apps Script · (v3\.\d+ \([^)]*\) · )*v3\.37 \(the preview looks back at the week before\) · v3\.36 \(the Feed's writers retired\)/.test(src));
check('V3 the self-update still accepts this file (marks, a version, it loads)', ctx.emtSelfSane(src) === '', ctx.emtSelfSane(src));

/* the GW6 preview's facts with a look back at GW5, shaped as the app's lastWeekFacts writes it */
const LW = { gw: 5, results: [{ home: 'Trophy Hunters', away: 'In It to McGinn It', derby: null, hs: 66, as: 40, star: { name: 'Brobbey', mgr: 'Bryant', pts: 17 }, hauls: [{ name: 'Brobbey', mgr: 'Bryant', pts: 17 }], proj: { home: 41.3, away: 44.9 } }],
  top: { team: 'Trophy Hunters', mgr: 'Bryant', pts: 66 }, bottom: { team: 'Devils U21s', mgr: 'PJ', pts: 32 },
  beat: { team: 'Trophy Hunters', mgr: 'Bryant', pts: 66, proj: 41.3, by: 24.7 }, missed: { team: 'Devils U21s', mgr: 'PJ', pts: 32, proj: 47.8, by: -15.8 },
  bench: [{ team: 'Team Jacob', mgr: 'Jacob', lostTo: 'Parker', score: '33-34', bench: 19, top: { name: 'Kostoulas', pts: 10 } }],
  moved: [{ team: 'Trophy Hunters', mgr: 'Bryant', from: 7, to: 3 }] };
const withLW = () => Object.assign(F.previewFacts(), { lastWeek: JSON.parse(JSON.stringify(LW)) });

console.log('--- F the facts come in');
const base = F.previewFacts();
check('F1 preview facts without a look back are taken as before', ctx.emtShowFactsOk(base, 6) === true);
check('F2 preview facts with a look back at the week before are taken', ctx.emtShowFactsOk(withLW(), 6) === true);
check('F3 a look back at the wrong week, or not an object, is refused (the facts are about this preview)', ctx.emtShowFactsOk(Object.assign(withLW(), { lastWeek: Object.assign({}, LW, { gw: 4 }) }), 6) === false
  && ctx.emtShowFactsOk(Object.assign(withLW(), { lastWeek: [LW] }), 6) === false && ctx.emtShowFactsOk(Object.assign(withLW(), { lastWeek: 'GW5' }), 6) === false
  && ctx.emtShowFactsOk(Object.assign(withLW(), { lastWeek: null }), 6) === true);

console.log('--- S the Gameweek Show is written as before');
const core = ctx.emtShowCore(withLW()), core0 = ctx.emtShowCore(base);
check('S1 the show\'s facts leave lastWeek out with the article\'s other keys, so the show reads exactly what it read before', ctx.EMT_SHOW_ART_KEYS.indexOf('lastWeek') > -1 && !('lastWeek' in core) && JSON.stringify(core) === JSON.stringify(core0));

console.log('--- P the writer is told');
const SYS = ctx.EMT_ART_SYSTEM;
check('P1 THE PREVIEW opens with a short look back from LAST WEEK in FACTS only, two to four sentences in the lede or a "Last week" section, then looks ahead; the old "one line of seasoning at most" is gone', /THE PREVIEW is built around who has who[^\n]*It opens with a short look back at the week before, from LAST WEEK in FACTS \(lastWeek\) and nothing else/.test(SYS) && /two to four sentences in the lede or in a "Last week" section, never a recap of every game\. Then it looks ahead, and every matchup looks ahead\./.test(SYS) && !/one line of seasoning/.test(SYS));
const CP = ctx.emtArtContract('preview', withLW()), CR = ctx.emtArtContract('recap', F.RECAP);
check('P2 the preview\'s contract allows 1 to 4 sections with "Last week" first and says it uses lastWeek only; the recap\'s keeps 1 to 3 and no Last week', /- around: 1 to 4 sections, each heading used once, from: "Last week", "The slate", "Transfer clock", "Waiver wire"\./.test(CP) && /Last week uses "lastWeek" in FACTS only/.test(CP)
  && /- around: 1 to 3 sections, each heading used once, from: "Around the league", "Waiver watch", "Next up"\./.test(CR) && !/Last week/.test(CR));
check('P3 no em or en dash in what the writer is told', !/[\u2013\u2014]/.test(SYS + CP));

console.log('--- C the checks');
const PS = ctx.emtArtResearch(F.previewResearch()).text, RS = ctx.emtArtResearch(F.recapResearch()).text;
const look = 'Bryant\'s side scored 66 in gameweek 5, 24.7 above their projection of 41.3, and climbed from 7th to 3rd. Jacob left 19 points on his bench in a 33-34 defeat, Kostoulas 10 of them.';
const prev = mut => { const a = F.previewArticle(); mut(a); return ctx.emtArticleCheck(JSON.stringify(a), withLW(), PS, 'preview', 6).problems; };
const p1 = prev(a => { a.around.unshift({ h: 'Last week', body: look }); });
check('C1 a preview with a "Last week" section built from lastWeek passes every check (its 24.7, 41.3 and 19 are FACTS)', p1.length === 0, p1.join(' | '));
const p2 = ctx.emtArticleCheck(JSON.stringify((() => { const a = F.previewArticle(); a.around.unshift({ h: 'Last week', body: look }); return a; })()), F.previewFacts(), PS, 'preview', 6).problems;
check('C2 the same section against facts without lastWeek fails the numbers check: the look back is lastWeek\'s or nothing', p2.some(x => /24\.7|41\.3/.test(x)), p2.join(' | '));
const r1 = (() => { const a = F.recapArticle(); a.around.push({ h: 'Last week', body: 'Nothing to see.' }); return ctx.emtArticleCheck(JSON.stringify(a), F.RECAP, RS, 'recap', 5).problems; })();
check('C3 a recap has no "Last week" section', r1.some(x => /must be one of: Around the league, Waiver watch, Next up/.test(x)), r1.join(' | '));
check('C4 the shipped preview without a look back still passes', prev(() => { }).length === 0);

T.done();
