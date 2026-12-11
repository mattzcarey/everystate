---
"everystate": patch
---

`x = <<>>` and `x # <<>>` are faster in compiled actions and invariants: a sequence is asked whether it is empty, where an empty sequence was made and compared for every evaluation. MCLamportMutex with `maxClock = 4` (70,472 states) takes 5.2% fewer instructions with one worker (4.74 to 4.49 billion).
