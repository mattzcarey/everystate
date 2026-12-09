---
"everystate": patch
---

Actions that use `\A` or call LET operators are now compiled instead of falling back to the slower interpreter. PaxosCommit (1,321,761 states) checks in 50.7 s of CPU instead of 59.8 s with one worker; counts are unchanged.
