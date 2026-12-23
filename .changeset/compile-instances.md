---
"everystate": patch
---

Checking is faster for specifications that parts of the compiled evaluator did not cover. In the TLA+ Examples, 37 of 243 models run at least 1.1 times as fast as in 0.4.14 and 12 at least twice, with the same results. Now compiled:

- operators of an `INSTANCE`, constants that the configuration replaces by a definition (`C <- Def`), and refinement properties `[][A]_v`
- actions that use operators of the community modules, or `Assert`
- primed expressions, and conditions that follow once every variable has its next value
- recursive functions, functions applied as conditions, `=>` in an action, `\subseteq` and `UNION`
