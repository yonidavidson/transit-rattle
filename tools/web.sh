#!/usr/bin/env bash
set -eu
mkdir -p build
# Erase only declarative attributes/clauses. The numerical statements stay identical.
sed -E '/^#!\[dialect\(Rust\)\]/d; /^#\[total\]/d; /^    ensures \{.*\}$/d' engine/src/bls.rt > build/bls.rs
rustc --edition=2021 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=3 -C panic=abort -C strip=symbols tools/browser.rs -o docs/transit.wasm
