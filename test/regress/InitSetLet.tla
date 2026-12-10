---- MODULE InitSetLet ----
\* x \in S in the initial predicate, for an S of a LET in a quantifier and of an operator parameter;
\* invariants of the initial states
EXTENDS Naturals
CONSTANT N
VARIABLES x, y, z
Op(p) == LET T == 1..p IN T
Init == /\ \E k \in 1..3 : LET S == 1..k IN x \in S
        /\ y \in Op(x)
        /\ z \in 0..N
Next == UNCHANGED <<x, y, z>>
\* conjuncts that held in earlier initial states, then one that fails or is not a boolean in a later one
Inv == x \in 1..3 /\ y \in 1..3 /\ z \in 0..N /\ ~(x = 3 /\ y = 2 /\ z = 1)
Inv2 == x \in 1..3 /\ y \in 1..3 /\ (IF x = 3 /\ y = 2 /\ z = 1 THEN 1 ELSE TRUE)
====
