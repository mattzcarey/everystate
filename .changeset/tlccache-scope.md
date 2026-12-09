---
"everystate": patch
---

`TLCExt!TLCCache` is scoped as TLC scopes it. It kept the first value of every expression for the whole run, so a state-level expression with a constant closure (`TLCCache(x, {})`) had the value of the first state in every state, which missed violations and reported false ones. Now, as in TLC, only an expression that SANY gives constant level keeps its value (per value of the closure); a state-level one is evaluated in each state, primed too, and an action-level one in each step, and an expression that prints does so as often as in TLC.
