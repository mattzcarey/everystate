---
"everystate": patch
---

With several workers, a new state whose values a worker has already interned is passed on by their ids: a value is encoded once per worker and not once per state, and a worker that gets its own state back does not decode it. MCLamportMutex (N = 3, maxClock = 4) with four workers: 9% fewer instructions; Queue: 3% fewer. With the change to constraints, MCLamportMutex with maxClock = 6 and four workers takes 3.58 s where it took 4.83 s (best of 7, interleaved, on a busy machine; 9.95 s of CPU time against 13.55 s), and 17% fewer instructions and 14% fewer first-level cache misses with maxClock = 4.
