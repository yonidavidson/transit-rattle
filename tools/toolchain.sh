#!/usr/bin/env bash
# Optional community distribution. Checks both the archive and the executable.
set -euo pipefail
mkdir -p build
cd build
curl -fsSL --retry 3 -o compiler.tar.gz https://github.com/oh-meh/rattle-unofficial-build/releases/download/3237c14-1/rattle-3237c14-x86_64-linux.tar.gz
echo '4d1c2af7b9edb14b70ed5a2db8db6e2b75b8c9723425e0686201b0b14277f7ad  compiler.tar.gz' | sha256sum -c -
tar -xzf compiler.tar.gz
echo 'f33002fbf311d44a0c1d4df229dbcbed5bdb06e401a992fb12f615fdc35747e0  rattle/bin/rattle' | sha256sum -c -
