# The gallery and the invariant checks

Parker, 10 Oct 2026 (Q4): "the scheduled agents seem sloppy, we need a better way to oversee them." Twice that day a run
called a preview published while its workflow was red, and screens were shown that were not the work. This folder is
the gate the runs cannot skip: every screen photographed in two browsers before anything is published, and the review
invariants checked on every one of them by a machine, with a readable list when one fails.

| File | What |
|---|---|
| `gallery.js` | Opens the built demo league (the current app on the frozen, anonymised snapshot) at 390 px in headless Chromium and WebKit, in two states where the data allows (before kick-off: the page's clock 2 hours before the gameweek's deadline; at the snapshot's own time: live or full time), walks the same screens as the contrast audit (every page and sub-tab, Home with every matchup card open as well, every matchup, the player, manager, menu, How it works, search, club identity and Feed post sheets), photographs each one and checks it. Writes `OUT/<state>/<browser>/NN-screen.jpg`, `OUT/index.html` and `OUT/report.json`, prints the findings and exits 1 when there is one. |
| `lib.js` | The pure rules: the words that mean a value was never computed, the dash rule, the duplicate rule for a team view, the readable list, the index page. Unit-tested in `tests/app-gallery.js`. |

## The checks, screen by screen

| Check | What fails | What is noted, not failed |
|---|---|---|
| A player twice in one team view | The same player code on two of the Matchup pitch, list and bench, My team > Lineup's pitch, bench and list, the manager sheet's pitch and bench (BUGS.md #37: Tzolis in the XI and on the bench at once). | The highlight strips (the Matchup's decisive players, the manager sheet's top scorer) may repeat a player. |
| NaN, undefined, null | Any of the three as a whole word in visible text. | |
| Horizontal overflow | The page wider than the viewport, or an open sheet's content wider than the sheet. | |
| Clipped text | A text wider than its box while the box hides its overflow (an ellipsis, a line clamp or a plain cut) on a primary line: a name, a team, a figure. Parker's rule for the League table (Q6) is that a team name may take two lines and is never cut, and a player's name is read the same way. | A secondary line (class `sub`, the meta line under a name) gives way to the name by design. |
| Console errors | Any console error or page error during the walk. A photo, crest or flag host unreachable from the runner's network is reported as a note, not a finding. | |
| A word broken across lines | An element whose own text is one word (no space; a hyphen is a place a word may break) drawn on more than one line: a surname split in two ("Donnarumm" / "a", the Q4 review of 11 Oct 2026). A word is kept whole with `overflow-wrap: normal; word-break: keep-all` and given room or a smaller size. | |
| EA assets | Any request for `faces/`, `fc27` or `ea-map` (the demo carries none; Parker, 9 Oct 2026). | |
| A hyphen written as a minus sign | A hyphen straight before a digit at the start of a text or after a space, a bracket, a plus, a colon or a comma (19 Dec 2026, DESIGN.md section 9): a figure below zero carries the minus sign (U+2212, `src/ui.js`). | A score, a record, a range and a date (`18-0`, `4-0-11`, `GW1-15`) have a figure before the hyphen and are not read as one. |
| Em and en dashes | An em dash anywhere, or an en dash in prose (a word on either side of it) in UI text. | An en dash inside a figure (`14–29`, `W–D–L`, `37.8 – 45.2`, a minus, the blank value) is BUGS.md #43 and waits for Parker's word. |
| A screen that did not render | A page with fewer than five pieces of text, a sheet that shows no text or does not open, the walk stopping. | |
| One line, one baseline | On a line that mixes fonts or sizes, two neighbouring texts whose glyph baselines are more than 1 px apart (the second review, 5 Dec 2026; Parker: "If it ended now, 7th up 1: the 7th is not on the same line as everything else"). A text's baseline is the top of its line box fragment plus its font's ascent (canvas `fontBoundingBoxAscent`), so it is read as drawn. Two texts are on one line when the second starts to the right of the first within 160 px and they overlap vertically by 60%. A text inside a chip (a filled, rounded box under 34 px, a pill, a segment, a crest or face circle) is read against its own chip only; the bottom bar is a layer of its own. Two texts in two different tiles (`TILE_SEL`: the Stats cells, the money tiles, the podium's steps, the all-time line) are never one line. The text of a closed `<details>` is not read (Chromium lays it out without painting it). `BASELINE_ALLOW` in `lib.js` lists the blocks that are deliberately two lines beside one figure (the scoreboard's sides, the pinned bar's sides). | Outside `--type-scope`: counted per screen. |
| The five text roles | A text outside the chrome that is not one of the roles of `02-components.css` (design D, 7 Dec 2026: section 11/700, label 15/600, meta 13/400 and its figures 13/600, figure Barlow 28/700, the scoreboard Barlow 52/700, small figure Barlow 17/600, the page title 24/800, your matchup's names 18/600; a losing score in a result at Barlow 500; and for a dense grid the cell pair `.t-cell` Barlow 15/600 and `.t-th` 11/700) in white, the one grey `#B9C1D0` (Midnight, wave 11) or a status colour; a separator ("-", "·", "v") may also be the separator grey `#8C97B0`. In Daylight (`--theme light`) the same roles in Daylight's colours: the navy `#0A1022`, its grey `#3F4859`, its status colours, the separator `#5F687C` (`lib.js` `ROLE_COLOURS_LIGHT`), each text read in its own theme. The chrome is `CHROME_SEL`: the Plate cards, pills and segments, chips, circles, bubbles, the bottom bar, the player sheet's hero. Reported as font, size, weight and colour with a count and an example. | Outside `--type-scope`: counted per screen. |

European Nights, the club draft (wave 17, 15 Dec 2026; a hidden page of the league's app and of the demo) is walked
after the sheets through `fplgg/tools/matchweek/tools/ucl-walk.js`, the module the contrast audit walks it with, so the
two read the same screens: every tab at The final, a manager's sheet, How points work, the replay at The draft and at
a middle stop, the Draft tab's sample, then a draft of your own (the wheel before and after a draw, the order drawn,
the board, a club's sheet, the board mid-draft). Their names start with `european nights`, which is in `TYPE_SCOPE`:
the two type checks fail on them. Not walked under `--product` (the product's bundle does not carry the page).

The contrast rules are the contrast audit's business (`fplgg/tools/contrast/audit.js`), which runs beside the gallery
in both workflows and is not repeated here.

## Run it locally

A demo build is needed (from the committed snapshot, no Sheet read):

    cd fplgg/tools/matchweek && npm ci && cd -
    node fplgg/tools/demo/build-demo.js --data site/public/demo/data --out /tmp/mw-demo/demo
    NODE_PATH=/opt/node22/lib/node_modules node fplgg/tools/gallery/gallery.js --dir /tmp/mw-demo --out /tmp/mw-gallery --browsers chromium

- `--browsers chromium,webkit` (the default is both; the builder's environment has Chromium only, so WebKit is proven by
  the workflow run), `--states pre,snap`, `--width 390` (the workflows run 390 and then 360 into `shots/360/`; `--alt
  <path>` puts a link to the other width on the index page), `--quality 70` (the JPEG quality), `--only sheets`, `--pal NAME` (the screens in one of the trial palettes, `royal`, `graphite` or `matchnight`: the choice is written to `emt-pal` before the page's first script runs), `--theme light|dark|auto` (the screens in one theme, Daylight or Midnight: the pick is written to `emt-theme` before the page's first script runs; a walk not in the theme asked for is a finding; the roles check takes each text's own theme, its computed `color-scheme`, so a dark island in Daylight reads Midnight's colours), `--no-photos` (every image from another host refused: the initials fallback, and two runs of one build photograph the same pixels, which is how a change that must not change the look is proved), `--product` (wave 13: Matchweek, the product build, on a league through the local stub `fplgg/tools/matchweek/tools/product-stub.js`; DIR holds `app/` from `product-build.sh`, `league.json` and `data/` from `synth.js --out DIR`; a request to the Sheet or its web app is a finding, and the walk ends on Switch team, the first open's "Which team is yours?" and "Setting up"), `MWG_DEBUG=1` logs every step.
- About 90 seconds per browser for the 42 screens in two states; 84 screenshots of about 1.7 MB per browser and state.
- `--type-scope all|<prefixes>`: the screens on which the two type checks (one baseline, the five roles) fail the run.
  The default is `TYPE_SCOPE` in `lib.js` (`matchday`, `matchup`, `player sheet`: the screens the second review's
  wave 6 rebuilt; `team`, `league`, `stats`, `manager sheet` since its follow-up); every other screen is counted, not failed, and listed after the findings and in `report.json`
  (`type`: each screen's baseline misses and texts outside the roles, with the detail). Widen the default as each
  area's pass lands; `all` reads every screen.
- `--at ISO`: the snapshot state's clock (a demo turned into another match state by
  `tests/fixtures/matchday-states.js` carries its own time: live, full time).

## In CI

- `.github/workflows/preview.yml`: after the gate and the contrast audit, on the branch's app over the committed
  snapshot, into the preview's `shots/` (390 px) and `shots/360/` (360 px), which the publish step commits with the preview, so
  https://parkerno2.github.io/el-matador-tire/preview/shots/ shows every screen of the published preview on one page
  (the browsers side by side, the findings on top). A finding makes the run red and nothing is published; the gallery is
  the run's artifact `gallery` either way, so a red run still shows its screens.
- `.github/workflows/matchweek.yml`: after the league build, the demo build and the contrast audit, on the fresh demo, at
  390 and 360 px;
  a finding makes the run red and nothing is committed; the gallery is the run's artifact `gallery`.
