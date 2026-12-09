---
"everystate": patch
---

A set of functions with an empty domain, such as `[{} -> Nat]` or `[{} -> STRING]`, is the set `{<<>>}` as in TLC, also when its range cannot be enumerated: it can be enumerated, counted, compared, printed and kept in a state. Before, `x \in [{} -> Nat]` and `Cardinality([{} -> Nat])` failed, and `[{} -> Nat] = {<<>>}` was FALSE.
