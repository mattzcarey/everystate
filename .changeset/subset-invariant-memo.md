---
"everystate": patch
---

An invariant conjunct `x \in SUBSET S` or `x \subseteq S` (a type invariant such as `msgs \in SUBSET Message`) is remembered by element in a search on one worker or several: a set that grows by one element at a time no longer has it evaluated in every new state. PaxosCommit (1,321,761 states): 10% fewer instructions on a smaller configuration, 46.6 s to 44.0 s of processor time with one worker.
