---
"everystate": patch
---

A CONSTRAINT, ACTION_CONSTRAINT or VIEW operator that takes parameters is refused before the search, with TLC's message ("TLC requires constraint not to take any argument, but one was given: C") and exit status 151; it used to fail on the first state with status 75. An INVARIANT with parameters, already refused, now has the same message. An operator constant replaced by a definition (`K <- Op`) counts as an operator with parameters.
