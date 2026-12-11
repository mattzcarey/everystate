---
"everystate": patch
---

`{x \in ...` and `[x \in ...` are read once, as SANY reads them. Braces of this form one inside another took twice as long for every level (depth 20: 0.8 s, depth 22: 3.6 s, depth 40: never); depth 200 now parses in 0.01 s. With it, three forms are read as TLC reads them: in `{x \in S /\ P}` and `{x \in S = T}` everything after `\in` is the right-hand side of the element (the first was read as `(x \in S) /\ P`, the second was refused with a precedence conflict), and `[x \in S -> T]` and `[x \in S]_v` are parse errors (exit status 150) where they were read as a set of functions and an action.
