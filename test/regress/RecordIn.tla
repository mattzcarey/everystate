---- MODULE RecordIn ----
\* A record constructor on the left of \in: records of other fields in the set, fields written out of
\* order, a field whose value is a set, and a set that is not the variable.
EXTENDS Naturals
VARIABLES msgs, n
Init == msgs = {} /\ n = 0
Next == /\ n < 4
        /\ [type |-> "t", v |-> n - 1] \in msgs \/ n = 0
        /\ [v |-> n, type |-> "t"] \notin msgs
        /\ [a |-> {n - 1}, z |-> n - 1] \in msgs \/ n = 0
        /\ n' = n + 1
        /\ msgs' = msgs \cup {[type |-> "t", v |-> n], [z |-> n, a |-> {n}], [v |-> n], [b |-> "x", a |-> n]}
Inv == /\ [type |-> "t", v |-> n - 1] \in msgs <=> n > 0
       /\ [v |-> n, type |-> "t"] \notin msgs
       /\ [a |-> {n - 1}, z |-> n - 1] \in msgs <=> n > 0
       /\ [a |-> n - 1, b |-> "x"] \in msgs <=> n > 0
       /\ [a |-> n, b |-> "y"] \notin msgs
       /\ [type |-> "t", v |-> n - 1] \in (msgs \cup {}) <=> n > 0
       /\ [v |-> n - 1] \in msgs <=> n > 0
====
