---
"everystate": patch
---

Fixed missed and false violations in actions where a LET name or an operator's parameter stands for a primed expression, such as `LET a == x'  b == {a} \subseteq S IN x' \in T /\ y' = b`, or `\A i \in S : A(i)` with `A` an action defined by a LET. Such a model could get other successors than in TLC, so its verdict or state counts may change. A function whose domain reads a variable no longer keeps the domain of the first state it was applied in, which gave a false error or a hang.
