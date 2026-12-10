---- MODULE InitSetInner ----
EXTENDS Naturals
CONSTANT N
VARIABLE v
S == 0..N
T == {N}
Init == v \in S
Init2 == v \in T
Init3 == v \in 0..N
====
