---- MODULE MemoRoom ----
\* The conjuncts of the invariants share the room of their memos by need: the conjunct on x meets
\* 1501 values, the one on y two; Inv2 fails in a state met after all the others but one.
EXTENDS Naturals
VARIABLES x, y
Init == x = 0 /\ y = 0
Next == \/ x < 1500 /\ x' = x + 1 /\ UNCHANGED y
        \/ y' = 1 - y /\ UNCHANGED x
Inv == /\ x \in 0..1500
       /\ y \in {0, 1}
       /\ x + y < 1502
Inv2 == ~(x = 1500 /\ y = 1)
Prop == [][x' >= x]_x
====
