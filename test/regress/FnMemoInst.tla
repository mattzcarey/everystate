---- MODULE FnMemoInst ----
\* The same function G of the state in two instances, with different constants, in one action and invariant
EXTENDS Naturals
VARIABLES a, b
M1 == INSTANCE FnMemoInner WITH N <- 1, v <- a
M2 == INSTANCE FnMemoInner WITH N <- 3, v <- b
Init == a \in 0..4 /\ b \in 0..4
Next == M1!Step /\ M2!Step /\ M1!G[1] # M2!G[1]
Inv == M1!Ok /\ M2!Ok
====
