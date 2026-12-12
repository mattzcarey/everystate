---- MODULE LiveProduct ----
EXTENDS Naturals
VARIABLES x, y
Init == x = 0 /\ y = 0
A == x' = (x + 1) % 4 /\ UNCHANGED y
B == y < 2 /\ y' = y + 1 /\ UNCHANGED x
C == y = 2 /\ x = 3 /\ y' = 0 /\ UNCHANGED x
Next == A \/ B \/ C
vars == <<x, y>>
Fair == Init /\ [][Next]_vars /\ WF_vars(A) /\ WF_vars(B) /\ WF_vars(C)
Weak == Init /\ [][Next]_vars /\ WF_vars(A)
Bad(p) == IF x = 2 /\ y = 1 THEN 1 \in "a" ELSE p
Holds == (x = 1) ~> (y = 2)
Many == /\ ((x = 1) ~> (y = 2)) /\ ((y = 1) ~> (x = 3)) /\ ((x = 2) ~> (y = 0))
        /\ [](x = 3 => <>(x = 0)) /\ []<>(y = 0)
Many2 == /\ ((x = 1) ~> (y = 2)) /\ ((x = 3) ~> (x = 0)) /\ []<>(x = 0) /\ ((y = 1) ~> (y = 2))
Live == []<>(x = 0) /\ []<>(y = 2)
Always == TRUE
Stable == <>[](y > 0)
Erring == <>[](Bad(TRUE))
Erring2 == (x = 1) ~> Bad(y = 2)
====
