---
"everystate": patch
---

The WebAssembly fallback of the `everystate` command ends with the exit status of the native binary, which is TLC's: 14 for a false `Assert`, 10 for a false assumption or postcondition, 75, 76 and 77 for the errors TLC gives those to. It kept a table of its own that knew six statuses and ended with 255 for the rest (256 of the 783 regression specifications). The status now comes from the engine: `check` and `conform` return it as `exit`, and a `TlaError` carries it.
