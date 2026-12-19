# The contrast audit

Parker, 10 Oct 2026: "I think we need to do a contrast pass on the entire app to make sure that it's following the
rules that we've outlined." The rules are `fplgg/tools/matchweek/docs/DESIGN.md`. This folder enforces them, not by eye.

| File | What |
|---|---|
| `audit.js` | Opens the built demo league (the current app on the frozen, anonymised snapshot) in headless Chromium at 390 px, with the page's clock fixed at the snapshot's own time, walks every page and sub-tab (Matchday's overview, closed and with every matchup card open, every matchup with its Formation, List, Stats and History tabs, All matchups, Premier League, Week; My team's six pages with the Lineup as pitch and list; the League's five pages; the Feed's four tabs) and opens the sheets (a player who is owned (with All fixtures open), a free agent, a doubt, with the Matches, History and Ratings tabs; a manager with Season and Squad; the menu and How it works; search; club identity; a Feed post). On every screen, scrolled a viewport at a time, it collects every visible text box, makes the text transparent, photographs the viewport and reads the pixels under each box (the darkest, the lightest and the median, at the 2nd, 98th and 50th percentile), so gradients, photos, hairlines, scrims, overlapping layers and opacity are all accounted for. A text box is clipped to its clipping ancestors (an ellipsised run's hidden tail is not read) and away from fixed and sticky bars it does not belong to; the top and bottom 15% of a line box (the leading) are left out. A number (the numeric font, class `n`, or numeric text) needs 7:1 against both the darkest and the lightest pixel, other text 4.5:1, display type of 24 px and up 3:1; outlined display type (a `-webkit-text-stroke` of 1 px or more in another colour) is read fill against outline. A number is never on purple and never purple (the Plate tiers' art excepted). It also checks that the matchup team bars and the My team header carry the manager's name under the team name, and that an owned player's sheet shows his owner, not "Free agent". Exits 1 with the list of offenders (screen, selector, text, colours, ratio, rule). |
| `lib.js` | The pure rules: colour parsing, WCAG luminance and contrast, compositing, the purple test, which rule a text falls under, a reading and its verdict, the grouping of offenders. Unit-tested in `tests/app-contrast.js`. |

## Run it locally

A demo build is needed. Build one from the committed snapshot (no Sheet read) into the scratch folder, then audit it:

    cd fplgg/tools/matchweek && npm ci && cd -
    node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out /tmp/mw-demo/demo
    NODE_PATH=/opt/node22/lib/node_modules node fplgg/tools/contrast/audit.js --dir /tmp/mw-demo --shots /tmp/mw-shots --crops /tmp/mw-crops --report /tmp/mw-report.json

Playwright with Chromium is needed (`NODE_PATH=/opt/node22/lib/node_modules` in the builder's environment; in CI the
Facts bot's `fplgg/tools/factsbot/package.json` installs it). About a minute for the 40 screens.

- `--shots DIR` writes one screenshot per screen, `--crops DIR` a close-up of each offending text (one per selector and
  colour, the first 80), `--report FILE` the JSON of every offender with its rect, `--list N` caps the printed groups.
- `--at ISO` fixes the page's clock elsewhere than the snapshot's time (the state of the gameweek follows the data, so
  a time before the deadline shows the pre-kick-off screens, the snapshot's own time what it caught).
- `--only sheets` skips the pages (for a quick look at the sheets); `MWA_DEBUG=1` logs every step.
- `--pal NAME` walks the app in one of the trial palettes (`royal`, `graphite`, `matchnight`; `src/palette.js`,
  `src/css/03-palettes.css`): the choice is written to `emt-pal` before the page's first script runs, so the page's own
  switch sets `html[data-pal]` before first paint. The first line of the output names the palette that was on.
- `--theme light|dark|auto` walks the app in one theme (Daylight, 8 Dec 2026; Menu > Appearance): the pick is written to
  `emt-theme` before the page's first script runs, so the inline script sets `html[data-theme]` before first paint. The
  first line names the theme that was on, and a walk that is not in the theme it was asked for fails. Run it in both
  themes, at 390 and 360, after any change to a colour.
- `--product` (wave 13) walks Matchweek, the product build, on a league served as matchweek.gg serves one: DIR holds
  `app/` (`bash fplgg/tools/matchweek/product-build.sh DIR/app`), `league.json` and `data/` (`node
  fplgg/tools/demo/synth.js --teams 10 --out DIR`), and the local stub (`fplgg/tools/matchweek/tools/product-stub.js`)
  composes `/l/<id>/` and answers the app's Supabase requests. The walk ends on the product's own screens: Switch team,
  "Which team is yours?" on a first open and "Setting up".
- `--no-photos` refuses every image from another host (the FPL photos, the crests, the flags), so the screens show what
  a phone shows when a photo fails to load (the initials in the face circles, the club's letters in a crest circle) and
  those fallbacks are read too. Not in CI (one run there); run it by hand after a change to a face or crest fallback.

A sheet is read on its own layer: once its slide-in has finished the collector is scoped to `.sheet.in`, so only the
sheet's own sticky bars can cover its text (read with the page, the scrim painted under the sheet counted as a cover
and every sheet read 0 text boxes, 10 Oct 2026). A sheet that reads 0 text boxes is a failed check. A text box is also
clipped to its own element's overflow (an ellipsised line's hidden tail is not read against the chip beside it), and
a scroll settles for 350 ms before the covers are read, so a sticky bar that appears through an observer matches the
photograph.

European Nights, the club draft (wave 17, 15 Dec 2026; a hidden page of the league's app and of the demo) is read
after the sheets through `fplgg/tools/matchweek/tools/ucl-walk.js`, the module the gallery walks it with (every tab,
the replay at three stops, the sheets, the wheel before and after a draw, the board). The page is always night, so its
text is read against the night under `--theme light` too. The names on the wheel are SVG text, which the audit does not
read: `tests/app-ucl.js` measures them (white on every segment at 4.5:1, for any colour). Not read under `--product`.

## In CI

- `.github/workflows/preview.yml`: after the gate, the demo is built from the preview branch's source on the committed
  snapshot and audited before the preview is published; an offender makes the run red and nothing is published.
- `.github/workflows/matchweek.yml`: after the league build and the demo build, the fresh demo is audited before the
  commit; an offender makes the run red and nothing is committed.

The Gameweek Show's screens need a voiced show, which the demo does not carry, so `tests/app-contrast.js` checks the
show's stylesheet colours against its stage instead.
