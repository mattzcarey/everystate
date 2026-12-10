---
"everystate": patch
---

An invariant or property that is constant is now decided before the search, as TLC does: TRUE is not checked, FALSE or any other value is refused with TLC's message ("The invariant of Inv is equal to FALSE", "The property of P is equal to FALSE", "The spec is trivially false because F is false.") and exit status 151, and a property over an empty quantifier is refused as a tautology with exit status 77. Before, such an invariant was reported as violated by the initial state. A temporal tautology found later now also exits with 77, as in TLC, instead of 255.
