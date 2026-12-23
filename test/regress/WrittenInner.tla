---- MODULE WrittenInner ----
EXTENDS Naturals
CONSTANTS K
VARIABLES v, w
T == <<v, w>>
Low == {i \in 0..K : i < v}
F == [i \in 0..K |-> i + v]
Up == v < K /\ v' = v + 1 /\ w' = w \cup {v}
Clear == w # {} /\ w' = {} /\ UNCHANGED v
Next == Up \/ Clear
Small == \A i \in Low : i \in w \/ F[i] < 2 * K
====
