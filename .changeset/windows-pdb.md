---
"everystate": patch
---

`cargo install everystate` no longer warns about an output filename collision on `everystate.pdb` on Windows (#137), and builds about a third faster: it no longer builds a dynamic library that only the WebAssembly build needs.
