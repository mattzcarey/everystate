---
"everystate": patch
---

Fixed three results that differed from TLC's. An action that assigns a recursive function (`x' = LET f[i \in S] == ... f[i - 1] ... IN f`) no longer stops with "Attempted to fingerprint a non-value". A filtered set that reads a primed variable inside an `EXCEPT` or a bag no longer gives a false error. A violation is no longer missed when an `INSTANCE` substitutes a variable for a constant of mutually recursive operators.
