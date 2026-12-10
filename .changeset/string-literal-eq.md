---
"everystate": patch
---

`x = "s"` with a string literal now compares the string without making a value for the literal, and `m.type = "phase1b"` with `m` a bound record reads the field in place. PaxosCommit runs with 5% to 7% fewer instructions on smaller configurations (67,000 to 315,845 states, one worker); results are unchanged.
