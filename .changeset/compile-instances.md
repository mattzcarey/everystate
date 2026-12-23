---
"everystate": patch
---

Checking is faster for specifications that parts of the compiled evaluator did not cover. In the TLA+ Examples, about 50 models run 1.1 to 4 times as fast as in 0.4.14, with the same results. Now compiled:

- operators of an `INSTANCE`, constants that the configuration replaces by a definition (`C <- Def`), and refinement properties `[][A]_v`
- actions that use operators of the community modules, or `Assert`
- primed expressions, and conditions that follow once every variable has its next value
- recursive functions, functions applied as conditions, `=>` in an action, `\subseteq` and `UNION`
