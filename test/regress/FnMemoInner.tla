---- MODULE FnMemoInner ----
EXTENDS Naturals
CONSTANT N
VARIABLE v
G == [i \in 0..3 |-> (v + i + N) % 5]
Step == v' = G[(v + 1) % 4]
Ok == \A i \in 0..3 : G[i] = (v + i + N) % 5
====
