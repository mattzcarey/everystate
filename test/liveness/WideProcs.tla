---- MODULE WideProcs ----
CONSTANT Procs
VARIABLE x
Init == x = 0
B(p) == \/ x = 0 /\ x' = 1
        \/ x = 1 /\ x' = 2
        \/ x = 2 /\ x' = 0
        \/ x = 2 /\ x' = 3
Next == \E p \in Procs : B(p)
Spec == Init /\ [][Next]_x /\ WF_x(Next)
Never == <>(x = 7)
Cycles == []<>(x = 0)
====
