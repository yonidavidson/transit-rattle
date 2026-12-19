#!/usr/bin/env bash
# No prechecked proof cache, additional axioms or skipped application modules.
set -euo pipefail
rev=3237c1496bb7566637d2bacf51c67d8c984d4e56
if [ -z "${RATTLE_WORKSPACE:-}" ]; then
  dir="$PWD/build/rattle-$rev"
  if [ ! -d "$dir" ]; then
    mkdir -p build
    curl --retry 3 -fsSL "https://codeload.github.com/anthropics/rattle/tar.gz/$rev" -o build/upstream.tgz
    echo '4e5d430bc3da0ac290af65d97899923e08cb2941e95258d198666c8b752446f0  build/upstream.tgz' | sha256sum -c -
    tar -xzf build/upstream.tgz -C build
  fi
  RATTLE_WORKSPACE="$dir/rattle"
  test -f build/rattle/bin/rattle || bash tools/toolchain.sh
  install -D build/rattle/bin/rattle "$RATTLE_WORKSPACE/build/rattle"
fi
bazel build --jobs=1 --override_module=rattle="$(realpath "$RATTLE_WORKSPACE")" //engine:transit
