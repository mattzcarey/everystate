---
"everystate": patch
---

A model without a next-state action and with no initial state to expand (an unsatisfiable initial predicate, or a CONSTRAINT that excludes every initial state) ends with "No error has been found", exit status 0, as in TLC, which evaluates no POSTCONDITION then either; it ended with "No next state actions defined", status 75.
