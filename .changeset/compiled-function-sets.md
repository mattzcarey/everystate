---
"everystate": patch
---

An invariant such as `x \in [S -> T]` or `x \in SUBSET S` is evaluated by compiled code rather than handed to the slower tree-walker. On Bakery-Boulangerie (655,200 states) one worker runs 5.5% fewer instructions. Results are unchanged.
