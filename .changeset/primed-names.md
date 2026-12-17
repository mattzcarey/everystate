---
"everystate": patch
---

Fixed missed and false violations where a LET name or an operator's parameter stands for a primed expression, or is primed (also inside `ENABLED`) through another name, as in `LET a == x'  b == {a} \subseteq S IN x' \in T /\ y' = b`. The verdict or state counts of such a model may change. An action or predicate that could be affected is no longer compiled, which is slower, and can be very much so if it uses recursion.
