---
"everystate": patch
---

Fixed missed violations with a function over an infinite set, or a recursive function, that reads variables and is used across a prime: with `f == [i \in Nat |-> x]`, `f'[0]` was `x` instead of `x'`, and a function made in one state and applied under a prime was evaluated in the other one. The verdict or state counts of such a model may change. `(ENABLED A)'` no longer stops with a false error.
