---- MODULE Many ----
(* N violations whose behaviours start in N initial states (Wide), pass through *)
(* one state with N successors (Fan), or are up to N states long (Deep).       *)
EXTENDS Naturals
VARIABLES x, n
N == 100000
Step == n \in 1..2 /\ n' = n + 1 /\ UNCHANGED x
Wide == x \in 1..N /\ n = 1 /\ [][Step]_<<x, n>>
Fan == x = 0 /\ n = 0 /\ [][(n = 0 /\ n' = 1 /\ x' \in 1..N) \/ Step]_<<x, n>>
Deep == x = 0 /\ n = 0 /\ [][x < N /\ x' = x + 1 /\ n' = 3]_<<x, n>>
Inv == n # 3
====
