---- MODULE Broad ----
(* A broad search of large states: K * K * K of them in each of the last two levels, small as bytes
   or as rows of ids and some 9 kB each as values that share nothing. Used by test/liveness.test.ts. *)
EXTENDS Naturals
CONSTANT K
VARIABLES n, t
vars == <<n, t>>
Table(k) == [i \in 1..24 |-> [key |-> k, at |-> i]]
Init == n = 0 /\ t = <<Table(0), Table(0), Table(0)>>
Fill == n < 3 /\ n' = n + 1 /\ \E k \in 1..K : t' = [t EXCEPT ![n + 1] = Table(k)]
Stop == n >= 3 /\ n' = 4 /\ UNCHANGED t
Next == Fill \/ Stop
Lazy == Init /\ [][Next]_vars
Spec == Lazy /\ WF_vars(Next)
Going == n < 4
Stops == <>(n = 4)
\* (a condition on the initial state: the states are kept)
Starts == n = 0 => Stops
\* (checked as each state is expanded, under Lazy; cannot be evaluated where n = 3)
Fails == [](n = 1 => [](6 \div (3 - n) > 0))
NoLimit == n >= 0
====
