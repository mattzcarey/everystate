---
"everystate": patch
---

A violation is no longer missed when an `INSTANCE` substitutes a variable for a constant and the instance is inside a `LET`, or the constant is reached through an operator that the configuration replaces (`Op <- Other`).
