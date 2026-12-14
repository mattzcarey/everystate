---
"everystate": patch
---

While the initial states are enumerated, an operator argument or LET definition that reads the state is computed once while the state being built is unchanged, instead of at every use: a recursive definition whose argument reads its parameter more than once took time exponential in the depth of the recursion there (issue 228). The reproducer with `N = 26` takes 0.02 s instead of 14.8 s.
