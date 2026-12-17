---- MODULE InstLib ----
\* A constant module for the `instance-...` cases. Each definition is of a kind whose value or code a plan
\* keeps, and means something else in every instance.
EXTENDS Naturals, FiniteSets
CONSTANTS K, Op(_)
Size == Cardinality(0..K)
Lazy == {t \in SUBSET (0..2) : K \in t}
Member(n) == n \in 0..K
Closed(n) == LET c == K + 1 IN c + n
Memo(n) == LET c == K + n IN c
Plus[n \in 0..9] == n + K
RECURSIVE Times(_)
Times(n) == IF n = 0 THEN 0 ELSE K + Times(n - 1)
Applied == Op(0)
Some(Act) == \E i \in 0..K : Act
====
