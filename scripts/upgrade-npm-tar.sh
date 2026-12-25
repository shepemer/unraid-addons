#!/bin/sh
# npm 12.2.3 bundles tar 7.5.22. Remove this with the adapter once npm
# supports tar 8 natively. Run only during image builds.
set -eu
modules="$(npm root -g)/npm/node_modules"
test "$(npm --version)" = 12.2.3
test "$(node -p "require('$modules/tar/package.json').version")" = 7.5.22
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
npm pack tar@8.2.1 --ignore-scripts --silent
echo "ec9d0170c69c3818bb0b3216105076fb4d74bf53de0bc7706b2b31d25d028b76  tar-8.2.1.tgz" | sha256sum -c -
mkdir "$modules/tar-v8"
tar -xzf tar-8.2.1.tgz -C "$modules/tar-v8" --strip-components=1
rm -rf "$modules/tar"
mkdir "$modules/tar"
cp /build-scripts/npm-tar-compat.cjs "$modules/tar/index.js"

# Exercise the same global installation path as the terminal startup update.
mkdir fixture
echo '{"name":"npm-tar-check","version":"1.0.0","bin":"check.js"}' >fixture/package.json
echo '#!/usr/bin/env node' >fixture/check.js
npm pack ./fixture --offline --ignore-scripts --silent
npm install -g --prefix "$work/prefix" --offline --ignore-scripts --no-audit --no-fund ./npm-tar-check-1.0.0.tgz
test -x "$work/prefix/bin/npm-tar-check"
