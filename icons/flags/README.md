# Flags

The nations' flags the app shows on the Plates and the player sheet, one SVG per code, lower case: ISO 3166 alpha-2
plus `gb-eng`, `gb-sct`, `gb-wls`, `gb-nir` and `xk`. The engine names a file from a player's Nation
(`flagUrls` in `fplgg/tools/matchweek/core.gen.js`: `icons/flags/<code>.svg`, then flagcdn.com if a file is missing),
GitHub Pages serves them with the app and the service worker keeps them.

Source: the 3x2 set of the npm package `country-flag-icons` 1.6.20, every flag it has (265 files, about 185 KB in
all), unchanged apart from a `width` and `height` on each `<svg>` equal to its viewBox, so a loaded flag has a natural
size in every browser. To add a flag, copy it from the same package under its lower-case code and add the two
attributes; `tests/app-ui-cleanup-dec.js` checks the folder.

## Licence of the flags (MIT)

(The MIT License)

Copyright (c) 2020 @catamphetamine <purecatamphetamine@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
'Software'), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.