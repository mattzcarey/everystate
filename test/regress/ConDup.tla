---- MODULE ConDup ----
\* A CONSTRAINT and states outside it that several states of one level lead to: an invariant that fails
\* only in one of them, and a constraint that cannot be evaluated in one of them
EXTENDS Naturals
VARIABLES x, y, z
Init == x = 0 /\ y = 0 /\ z = 0
Next == \/ x < 7 /\ x' = x + 1 /\ UNCHANGED <<y, z>>
        \/ y < 7 /\ y' = y + 1 /\ UNCHANGED <<x, z>>
        \/ z < 7 /\ z' = z + 1 /\ UNCHANGED <<x, y>>
Bounded == x + y + z <= 9
Fails == IF x = 4 /\ y = 3 /\ z = 3 THEN (x \div (z - 3)) = 0 ELSE x + y + z <= 9
Inv == ~(x = 4 /\ y = 3 /\ z = 3)
Inv2 == x + y + z <= 10
====
