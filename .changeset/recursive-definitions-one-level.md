---
"everystate": patch
---

Definitions that reach one another through a `RECURSIVE` declaration get one level (constant, state, action or temporal), whichever of them is looked at first. With `RECURSIVE B`, `A == ... x ... B ...` and `B == A + 1`, `B` was taken for a constant when `A` came first: the XMLExporter stand-in printed level 0 for it where SANY prints 1, and an invariant that is such a temporal formula was evaluated (exit status 75) instead of being refused as not a state predicate.
