---- MODULE Dense ----
(* Small states with many steps each, so that the graph is most of what a check holds: x goes up by
   at most D, and two steps lead to each state. The properties have a condition on the initial state,
   so the states are kept. Used by test/liveness.test.ts. *)
EXTENDS Naturals
CONSTANTS K, D
VARIABLE x
Init == x = 0
Next == x < K /\ \E y \in x + 1..x + D : x' = y \/ x' = y
Spec == Init /\ [][Next]_x /\ WF_x(Next)
Ends == x = 0 => <>(x >= K)
\* (cannot be evaluated where x = 9)
Fails == x = 0 => <>(10 \div (x - 9) > 10)
====
