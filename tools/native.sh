#!/usr/bin/env bash
# Quick experimental build. This command produces no theorem.
set -euo pipefail
dir=${RATTLE_HOME:-build/rattle}
mkdir -p build
libs=()
for c in core os access heap global alloc std; do libs+=("$c=$dir/lib/$c.rti"); done
"$dir/bin/rattle" build --unproved -O3 --crate-name transit --output build/transit \
  --library-crates core,os,access,heap,global,alloc,std "${libs[@]}" transit=engine/src/main.rt,core,std
