---
"everystate": patch
---

The predicates of a temporal property that TLC checks with a tableau (`[]b ~> Q`, `[]b => []Q`) are evaluated in TLC's order and in every state, as TLC does: a predicate TLC never reaches because an earlier one is false no longer fails the run, and one TLC reaches in a state the check does not need now fails as in TLC.
