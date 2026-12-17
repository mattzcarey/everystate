---
"everystate": patch
---

Fixed missed and false violations with a function over an infinite set, or a recursive function, that reads variables and is used across a prime: with `f == [i \in Nat |-> x]`, `f'[0]` was `x` instead of `x'`. The verdict or state counts of such a model may change. `(ENABLED A)'` no longer gives a false error, and a recursion that leaves its function's domain is reported at once instead of after seconds and a gigabyte of memory.
