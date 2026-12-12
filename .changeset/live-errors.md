---
"everystate": patch
---

A predicate of a temporal property that cannot be evaluated in some state now stops the check as it stops TLC: with exit status 255, the behaviour up to the state TLC's search had reached, TLC's counts, and the nested expressions before the error where TLC prints them, also when the property would hold or be violated elsewhere, before a deadlock or an invariant found later, and when the check itself would never ask for that value (a condition of fairness, WF or SF, is still evaluated only where the check asks for it). Before, such a check could end with 0, 11, 12 or 13 instead.
