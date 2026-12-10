---- MODULE ExistsField ----
\* \E m \in msgs : m.type = "..." /\ ..., in an action and in an expression, and a set filter of that
\* form: messages of another type are passed over; one with several witnesses counts each of them.
EXTENDS Naturals, FiniteSets
VARIABLES msgs, k
Init == msgs = {[type |-> "a", v |-> 0], [type |-> "b", v |-> 0]} /\ k = 0
Next == \/ \E m \in msgs : /\ m.type = "a"
                          /\ m.v < 2
                          /\ msgs' = msgs \cup {[type |-> "a", v |-> m.v + 1], [type |-> "b", v |-> m.v + 1]}
                          /\ k' = k
        \/ \E m \in msgs : m.type = "b" /\ k' = (k + m.v) % 3 /\ UNCHANGED msgs
        \/ /\ ~\E m \in msgs : m.type = "c"
           /\ \E m \in msgs : m.type = "b" /\ m.v = 2
           /\ Cardinality({m \in msgs : m.type = "b" /\ m.v > 0}) = 2
           /\ k' = 5
           /\ UNCHANGED msgs
        \/ \E m \in msgs : m.type # "a" /\ m.v = 1 /\ k' = 4 /\ UNCHANGED msgs
Inv == k \in 0..5
====
