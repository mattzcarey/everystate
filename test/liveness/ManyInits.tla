---- MODULE ManyInits ----
(* Many initial states and a property that holds. Used by test/liveness.test.ts: with workers, the
   states are released and a check finds the initial states again, all of them in one pass of the
   initial predicate (one by one it took time quadratic in their number). *)
EXTENDS Naturals
CONSTANT K
VARIABLES x, y
Init == x \in 0..K /\ y = 0
Next == y < 2 /\ y' = y + 1 /\ UNCHANGED x
Spec == Init /\ [][Next]_<<x, y>> /\ WF_<<x, y>>(Next)
Done == <>(y = 2)
====
