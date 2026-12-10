---- MODULE InitHeldInst ----
\* The same conjunct in the initial predicate and in an invariant, in two instances with different
\* constants: what held in one need not hold in the other.
EXTENDS Naturals
VARIABLE x
I1 == INSTANCE InitHeldInner WITH N <- 2, v <- x
I2 == INSTANCE InitHeldInner WITH N <- 3, v <- x
Init == x \in 0..5 /\ I2!Small
Next == UNCHANGED x
Inv == I2!Small
Inv2 == I1!Small
====
