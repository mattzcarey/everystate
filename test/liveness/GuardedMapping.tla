---- MODULE GuardedMapping ----
\* The property never asks for v, because `on` is false. What is substituted for v would take hours.
EXTENDS Naturals
---- MODULE Abs ----
VARIABLES on, v
Spec == [][on => v' = v]_<<on, v>>
====
VARIABLES x, y, b
Init == x = 0 /\ y = 1 /\ b = FALSE
Next == x < 3 /\ x' = x + 1 /\ UNCHANGED <<y, b>>
I == INSTANCE Abs WITH on <- b, v <- \E i, j, k \in 1..10000 : i + j + k + x + y = 0
Refinement == I!Spec
====
