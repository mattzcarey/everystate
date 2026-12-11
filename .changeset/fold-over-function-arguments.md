---
"everystate": patch
---

A recursive operator that adds up a function over a set, `Sum(f, S) == IF S = {} THEN 0 ELSE LET x == CHOOSE x \in S : TRUE IN f[x] + Sum(f, S \ {x})`, reads the function once for the call and applies it to each element in its loop, instead of setting up `x` and looking up `f` for every element. GameOfLife (65,536 states): 10.32 to 9.04 billion instructions with one worker, 12% less; best of five on a busy machine 1.61 s to 1.14 s with one worker and 0.96 s to 0.72 s with four.
