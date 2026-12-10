---- MODULE GraphNodes ----
EXTENDS Naturals, FiniteSets, Graphs
VARIABLE x
\* the set that is the node 1..x, written another way
Lo == {i \in 1..x + 1 : i <= x}
G == [node |-> {1..x, {x + 1}}, edge |-> {<<Lo, {x + 1}>>, <<{x + 1}, Lo>>}]
Init == x = 1
Next == x < 4 /\ x' = x + 1
Inv == /\ AreConnectedIn(1..x, {x + 1}, G)
       /\ IsStronglyConnected(G)
       /\ Cardinality(SimplePath(G)) = 4
====
