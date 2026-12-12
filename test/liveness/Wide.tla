---- MODULE Wide ----
EXTENDS Naturals
CONSTANT K
VARIABLE x
Init == x = 0
A(i) == \/ x = 0 /\ i = K - 2 /\ x' = 1
        \/ x = 1 /\ i = K - 1 /\ x' = 2
        \/ x = 2 /\ i = K /\ x' = 0
        \/ x = 2 /\ i = K - 3 /\ x' = 3
Next == \E i \in 1..K : A(i)
Spec == Init /\ [][Next]_x /\ WF_x(Next)
Strong == Spec /\ SF_x(A(K - 3))
Reaches == <>(x = 2)
Never == <>(x = 7)
Third == <>(x = 3)
Cycles == []<>(x = 0)
====
