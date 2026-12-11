---
"everystate": patch
---

The sets of `[a : S, b : T]` are evaluated in the order they are written, as TLC evaluates them. They were evaluated in the order of the field names (that of TLC's string table), so when both sets printed something or both failed, the output came in the other order or the other error was reported.
