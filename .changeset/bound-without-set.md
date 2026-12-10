---
"everystate": patch
---

Bound names without a set are a parse error (exit status 150) where SANY refuses them: in a function definition (`f[x \in S, y] == e` made everystate abort with a Rust panic when `f` was applied), in `{e : x, y}`, and after a bound that has a set (`\A x \in S, y : P`, also after `TAKE` and `PICK`). The last two were parsed and stopped the check later with "TLC cannot handle unbounded quantification" (exit status 75).
