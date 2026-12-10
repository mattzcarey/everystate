---- MODULE InitSetInst ----
\* x \in S in the initial predicate, for the same S of two instances with different constants
EXTENDS Naturals
VARIABLES a, b
M1 == INSTANCE InitSetInner WITH N <- 1, v <- a
M2 == INSTANCE InitSetInner WITH N <- 3, v <- b
Init == (M1!Init /\ M2!Init /\ M1!Init2 /\ M2!Init2) \/ (M1!Init3 /\ M2!Init3)
Next == UNCHANGED <<a, b>>
====
