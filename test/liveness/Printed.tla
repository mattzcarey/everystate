---- MODULE Printed ----
\* A predicate of a temporal property that prints: the states are kept, and the check of the graph
\* evaluates it, in the order it comes to the states.
EXTENDS Naturals, TLC
VARIABLES x, y
Init == x = 0 /\ y = 0
Next == \/ x < 2 /\ x' = x + 1 /\ UNCHANGED y
        \/ y < 2 /\ y' = y + 1 /\ UNCHANGED x
        \/ x = 2 /\ y = 2 /\ x' = 0 /\ y' = 0
Spec == Init /\ [][Next]_<<x, y>> /\ WF_<<x, y>>(Next)
Seen == PrintT(<<x, y>>)
Leads == [](Seen => <>(x = 2 /\ y = 2))
====
