#!/bin/sh
# Builds the WebAssembly module and puts it next to the JS wrapper.
set -e
cd "$(dirname "$0")/.."
# (LTO makes the module a tenth larger and no faster)
cargo rustc --locked --release --target wasm32-unknown-unknown --lib --crate-type cdylib --config profile.release.lto=false
cp target/wasm32-unknown-unknown/release/everystate.wasm wasm/everystate.wasm
ls -l wasm/everystate.wasm
