---- MODULE ManyInits ----
(* Many initial states, a property that holds and one that cannot be evaluated in a late state. Used
   by test/liveness.test.ts: the states are released, and the report of the error finds the initial
   states again, all of them in one pass of the initial predicate (one by one it took time quadratic
   in their number). *)
EXTENDS Naturals
CONSTANT K
VARIABLES x, y
Init == x \in 0..K /\ y = 0
Next == y < 2 /\ y' = y + 1 /\ UNCHANGED x
Spec == Init /\ [][Next]_<<x, y>> /\ WF_<<x, y>>(Next)
Done == <>(y = 2)
Fails == <>(1 \div (2 - y) = 5)
====
