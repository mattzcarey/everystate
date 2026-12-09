---- MODULE SubsetMemo ----
EXTENDS Naturals
\* Invariants that a set variable holds allowed elements only, the set growing by one element at a time
CONSTANT Bad
VARIABLES msgs, strs, sets, n
Msg == [type : {"a"}, v : 0..3] \cup [type : {"b"}, w : {"x", "y"}] \cup {[type |-> "c"]}
Init == msgs = {} /\ strs = {} /\ sets = {} /\ n = 4
Send(m) == msgs' = msgs \cup {m}
Next == \/ \E v \in 0..(IF n = 0 THEN Bad ELSE 3) : Send([type |-> "a", v |-> v]) /\ UNCHANGED <<strs, sets, n>>
        \/ \E w \in {"x", "y"} : Send([type |-> "b", w |-> w]) /\ UNCHANGED <<strs, sets, n>>
        \/ \E s \in {"p", "q", "r"} : strs' = strs \cup {s} /\ UNCHANGED <<msgs, sets, n>>
        \/ \E s \in SUBSET {1, 2} : sets' = sets \cup {s} /\ UNCHANGED <<msgs, strs, n>>
        \/ n > 0 /\ n' = n - 1 /\ UNCHANGED <<msgs, strs, sets>>
Allowed(k) == [type : {"a"}, v : 0..k] \cup [type : {"b"}, w : {"x", "y"}]
TypeOK == /\ msgs \in SUBSET Msg
          /\ strs \subseteq {"p", "q", "r"}
          /\ sets \in SUBSET SUBSET {1, 2}
\* (reads n as well)
Bounded == msgs \subseteq Allowed(n)
====
