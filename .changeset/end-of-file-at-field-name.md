---
"everystate": patch
---

A module that ends where a field name is expected (after `x.`, after the comma of `[a |-> 1,` or `[a : S,`, or in an `EXCEPT` path such as `!.`) is reported as a parse error with exit status 150, as in TLC. It made everystate abort with a Rust panic (exit status 134, and no JSON object with `-json`): 468 of the 78,866 ways to cut the modules of the regression suite short ended that way.
