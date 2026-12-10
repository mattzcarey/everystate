---- MODULE UGraphNodes ----
EXTENDS Naturals, FiniteSets, UndirectedGraphs
VARIABLE x
\* the set that is the node 1..x, written another way
Lo == {i \in 1..x + 1 : i <= x}
G == [node |-> {1..x, {x + 1}}, edge |-> {{Lo, {x + 1}}}]
Init == x = 1
Next == x < 4 /\ x' = x + 1
Inv == /\ AreConnectedIn(1..x, {x + 1}, G)
       /\ ConnectedComponents(G) = {G.node}
       /\ Cardinality(SimplePath(G)) = 4
====
