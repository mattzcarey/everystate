---- MODULE InstCounter ----
\* A module with variables for the `instance-...` cases, which instantiates another one itself.
EXTENDS Naturals
CONSTANT Top
VARIABLES v, w
Succ(n) == n + v
L == INSTANCE InstLib WITH K <- Top, Op <- Succ
vars == <<v, w>>
Limit == Top
Small == v <= Limit
Up == v # Limit /\ v' = v + 1 /\ UNCHANGED w
Copy == \E i \in 0..v : L!Member(i) /\ w' = (i + L!Applied) % L!Size /\ v' = v
Step == Up \/ Copy \/ UNCHANGED vars
====
