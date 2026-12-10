---
"everystate": patch
---

Invariants check faster with one worker or several: a conjunct `x \in [S -> T]` (a TypeOK over a function, or a function of functions) is known to hold in a new state whose function has the domain and only values of functions that satisfied it before, so it is rarely evaluated again. MCLamportMutex (724,274 states): 7% fewer instructions with one worker. Results are unchanged.
