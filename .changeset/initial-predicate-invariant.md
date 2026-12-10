---
"everystate": patch
---

With one worker, a conjunct of an invariant that the initial predicate has just found to hold in an initial state, as when an inductive invariant is checked with `Init == TypeOK /\ IInv`, is not evaluated again for that state. Bakery (655,200 initial states, one worker): 24.0 to 19.6 billion instructions, about 18% less.
