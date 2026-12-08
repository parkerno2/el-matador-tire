#!/bin/bash
# product-build.sh [outdir]: builds Matchweek, the product (wave 13): the app for any league, which matchweek.gg's
# Worker serves at /l/<FPL Draft league id>/ with the league's config in front of the engine. Writes site/public/app/
# (index.html app.js app.css sw.js core.gen.js manifest.webmanifest, icons/) by default, and nothing else; fails when an
# El Matador name is anywhere in what it wrote (the demo's leak check). Details: tools/product.js.
# Needs `npm ci` in this folder first (esbuild is pinned in package.json). The league build (ci-build.sh) is unchanged.
set -euo pipefail
export LC_ALL=C   # stable name order for src/css/*.css
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
[ -f "$ROOT/Code.gs" ] && [ -f "$ROOT/classic.html" ] || { echo "repo root not found at $ROOT" >&2; exit 1; }
node "$HERE/tools/product.js" "${1:-$ROOT/site/public/app}"
