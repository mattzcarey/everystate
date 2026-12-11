---
"everystate": patch
---

An action whose last conjuncts are guards written after every variable is assigned (`f' = ... /\ f[x] < 3`) no longer reads the environment for `EVERYSTATE_EVAL_DEBUG` on every step that gets there: the variable is read once. On such a model (393,217 states generated, 65,536 distinct, one worker, 187 environment variables) a check takes 4.55 G instructions where it took 5.87 G, and 0.44 s where it took 0.58 s. Other models are unchanged.
