---
"everystate": patch
---

A function over tuples of numbers, such as a grid `[p \in (1..N) \X (1..N) |-> ...]`, applied as `f[x, y]` or `f[<<x, y>>]`, is now looked up without making the tuple, and `<<x, y>> \in (1..N) \X (1..N)` tests each number against its interval directly. GameOfLife checks with 8% fewer instructions; results are unchanged.
