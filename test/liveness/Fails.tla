---- MODULE Fails ----
(* A predicate of a temporal property that cannot be evaluated in one state, x = 2: TLC evaluates
   the predicates as it searches, every one in every state it has expanded, and stops at the first
   that fails, whatever the property says elsewhere and before what it finds later in the search.
   Used by test/liveness.test.ts. *)
EXTENDS Naturals
VARIABLE x
Init == x = 0
Next == x < 3 /\ x' = x + 1
Loop == Init /\ [][Next \/ (x = 3 /\ x' = 0)]_x /\ WF_x(Next \/ (x = 3 /\ x' = 0))
Spec == Init /\ [][Next]_x
Bad(p) == IF x = 2 THEN 1 \in "a" ELSE p
\* holds in every behaviour where Bad can be evaluated: x = 0 again and again
Holds == <>[](Bad(x = 3)) \/ []<>(x = 0)
\* where x = 2 the check of the graph has nothing to ask: no behaviour can stay there
Cut == <>[](Bad(TRUE)) \/ []<>(x = 2)
Never == <>(Bad(x = 5))
\* violated, with a tableau: its branch comes before the one of Cut
Nine == <>(x = 9)
\* on steps
Step == []<><<Bad(x' = 0)>>_x
\* two branches: the error is met in the second, after the first has the steps of the state
Two == ((x = 1) ~> (x = 0)) /\ (<>[](Bad(x = 3)) \/ []<>(x = 0))
\* a safety-shaped property violated in x = 3, after the error
Early == [](x = 3 => [](x = 1)) /\ (<>[](Bad(x = 3)) \/ []<>(x # 9))
NoLimit == TRUE
====
