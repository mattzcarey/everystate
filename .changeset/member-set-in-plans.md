---
"everystate": patch
---

In the default mode a constant set on the right of `\in` is built once, as it already was with `EVERYSTATE_EVAL=tree`, and not again in every state. A chain of 2001 states with the invariant `x \in {2 * i : i \in 0..1000} \cup {2 * i + 1 : i \in 0..1000}` takes 0.011 s where it took 0.22 s (22 M instructions against 1.75 G). Models whose sets are cheap to build are unchanged.
