---
"everystate": patch
---

With several workers, an initial predicate that takes long to enumerate is enumerated by the workers together, not by one thread. The initial states, their order, the counts, a violation and the error of an initial state are the same as with one worker. On Bakery-Boulangerie, whose 655,200 initial states come from 1.7 million candidates, four workers finish in 1.9 s where they took 3.0 s.
