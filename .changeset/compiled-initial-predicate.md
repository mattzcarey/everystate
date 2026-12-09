---
"everystate": patch
---

The part of an initial predicate that is only a test once every variable has a value (such as `IInv` in `Init == TypeOK /\ IInv`) is evaluated by compiled code, so a model with many candidate initial states starts faster. On Bakery-Boulangerie, whose initial predicate tries 1.7 million candidates, one worker runs 19% fewer instructions. Results are unchanged.
