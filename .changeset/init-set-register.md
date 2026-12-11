---
"everystate": patch
---

An initial predicate `y \in 0..2 /\ TLCSet(1, y) /\ x \in {T}` with `T == TLCGet(1)` gave `x` the register of the first `y` for every `y`: the set of an `x \in S` that assigns `x` was evaluated once for the enumeration although a definition in it reads a register. It is evaluated for each `y` now, as TLC does.
