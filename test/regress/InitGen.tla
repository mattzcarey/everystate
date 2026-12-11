---- MODULE InitGen ----
\* Parts of the initial predicate that give the variables their values, and invariants with those
\* parts: a part holds in every initial state the enumeration makes from it, and need not in a later
\* state (Lim after a step, Odd in no initial state it did not make).
EXTENDS Naturals
VARIABLES x, y, z
Range == x \in 0..3
Lim == y \in x..3
Odd == z = 1 \/ z = x + y
Pick == \E i \in {4, 5} : z < i
TypeOK == Range /\ Lim /\ Odd
Init == TypeOK /\ Pick
Init2 == x \in 0..3 /\ Lim /\ z \in 0..7 /\ Pick
Next == \/ x < 3 /\ x' = x + 1 /\ UNCHANGED <<y, z>>
        \/ y < 3 /\ y' = y + 1 /\ UNCHANGED <<x, z>>
Grow == x' = x /\ y' = y /\ z' = (z + 1) % 8
Stay == UNCHANGED <<x, y, z>>
Inv == TypeOK /\ Pick
Small == Range /\ Pick
====
