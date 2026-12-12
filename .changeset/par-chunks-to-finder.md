---
"everystate": patch
---

Faster search with several workers: a worker first expands the states it found itself in the level before, whose values it already has, and takes other workers' states only when it has none left. PaxosCommit (1,321,761 states) with four workers: about 11% less CPU time and wall time, and 6% to 7% less memory (843 MB to 778-789 MB); MCLamportMutex with four workers 3% to 7% less CPU time and 7% less memory (278 MB to 258 MB). Results are unchanged.
