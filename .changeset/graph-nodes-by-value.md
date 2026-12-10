---
"everystate": patch
---

The graph operators of the community modules (`SimplePath`, `AreConnectedIn`, `IsStronglyConnected`, `ConnectedComponents` of Graphs and UndirectedGraphs) know a node by its value and no longer by its printed text: with a node written `1..2` in the node set and `{1, 2}` in an edge, `AreConnectedIn(1..2, {3}, G)` was FALSE where TLC says TRUE, paths and components were missing, and an invariant could fail falsely. A model that calls one of them for every state spends about 4% fewer instructions.
