---
"everystate": patch
---

With one worker, a conjunct of an invariant that is also the part of the initial predicate that gave variables their values (`num \in [Procs -> Nat]` in a `TypeOK` that `Init` starts with) is known to hold in the initial states made from it and is not looked up again for them. Bakery (655,200 initial states, one worker): 19.26 to 18.35 billion instructions, 4.7% less; the wall time did not change measurably on a busy machine.
