---
"everystate": patch
---

"States generated" is the number that TLC gives in two more cases. `x' \in S` with `S` a `UNION` of overlapping sets, or made from one, counts an element once for each set it is in. A function applied as a condition in an action, `F[x] /\ ...`, counts once however many of its disjuncts hold, as TLC does since its build of 14 December 2026. The distinct states and the verdicts were right before.

`[f EXCEPT ![x] = e][x]` as a condition of an action, with `f` over an infinite set such as `Nat`, is now `e`.
