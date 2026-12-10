---- MODULE InitHeld ----
\* Checking an inductive invariant: the initial predicate is TypeOK /\ IInv, and invariants with
\* those conjuncts, which hold in every initial state, and with others, which need not (Inv2 is broken
\* in an initial state, Inv3 after a step; Lvl gives another value in an invariant than in Init).
EXTENDS Naturals, TLC
VARIABLES x, y
TypeOK == x \in 0..3 /\ y \in 0..3
IInv == \A i \in 0..1 : x + y + i # 4
Lvl == TLCGet("level") = 0
Init == TypeOK /\ IInv
InitL == TypeOK /\ IInv /\ Lvl
Next == x' = (x + 1) % 4 /\ y' = y
Stay == UNCHANGED <<x, y>>
Inv == TypeOK /\ IInv
Inv2 == IInv /\ y # 2
Inv3 == Inv /\ x + y < 6
====
