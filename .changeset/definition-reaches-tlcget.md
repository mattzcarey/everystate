---
"everystate": patch
---

A definition or LET definition of constant level that reaches `TLCGet`, `Trace` or `CounterExample` is no longer evaluated once and kept: it is evaluated at each use, as TLC does. Before, a lazy set kept inside its value answered in every state with what it read in the first: with `T == TLCGet(1)` and `G == {{s \in SUBSET (0..5) : s = {T}}}`, the invariant `{{x}} \in G` was reported violated where TLC finds no error.
