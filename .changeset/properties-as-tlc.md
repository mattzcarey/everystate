---
"everystate": patch
---

Temporal properties are taken apart, simplified and evaluated as TLC does it, which changes the verdict or the exit status of some models:

- An evaluation error in the condition of an `IF` in a property, in a fairness condition of an action that is not one of `Next`, or in `Q` of `<>[]FALSE ~> Q` is reported. It could be missed.
- A property that is violated in one of its branches is reported as violated when another branch has an evaluation error in the same state (0.4.13 reported the error).
- `P ~> FALSE` is checked as a liveness property (exit status 13), and a property that comes to `FALSE` in the initial states (12).
- A label on a property or on a part of it is not looked through: `L :: []P` is a temporal property, and `L :: FALSE` a part that is violated, not a configuration error.
- An operator passed to one that does not use it no longer makes a constant property an action-level one, which was refused.
- An evaluation error in the initial states comes before the search and before a violation in a later state, or in the same one (exit status 255 or 75, not 12).
