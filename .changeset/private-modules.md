---
"everystate": patch
---

The Rust library no longer exports its internal modules: it exports only what the command calls (`run_cli`, `run_java_shim`, `set_stack_limit`, `ppr_width`, `NativeHost`), so the compiler reports code nothing uses; the unused functions and fields it found are deleted. The command, the npm package and the WebAssembly module are unchanged.
