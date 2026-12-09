---
"everystate": patch
---

A LET definition whose value depends only on a bound variable or an operator's parameter, such as the neighbours of a point `LET points == {<<p[1] + x, p[2] + y>> : <<x, y>> \in nbrs} IN ...`, now keeps the values it has computed for the values it is given and reuses them, also from state to state. GameOfLife checks about 30% faster (4.1 s to 2.8 s); results are unchanged.
