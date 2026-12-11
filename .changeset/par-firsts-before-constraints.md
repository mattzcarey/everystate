---
"everystate": patch
---

With several workers and a CONSTRAINT, a successor that another worker has already found in the same level is dropped before the constraint is asked about it; it used to be interned and looked up at every occurrence. MCLamportMutex (N = 3, maxClock = 6) with four workers: 4.30 s to 3.68 s (best of 7, interleaved), 12.2 s to 10.3 s of CPU time; with maxClock = 4, 10.4% fewer instructions. Queue: 2.3% fewer instructions with four workers. One worker is unchanged.
