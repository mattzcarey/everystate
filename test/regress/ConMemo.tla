---- MODULE ConMemo ----
\* CONSTRAINTs known to hold or not by the values they read: a constraint found false with some values,
\* met again with them after one before it that cannot be evaluated; an invariant violated only in a
\* state outside a constraint known to be false there; constraints of two conjuncts
EXTENDS Naturals
VARIABLES x, y, z
Init == x = 0 /\ y = 0 /\ z = 0
Next == \/ x < 6 /\ x' = x + 1 /\ UNCHANGED <<y, z>>
        \/ y < 4 /\ y' = y + 1 /\ UNCHANGED <<x, z>>
        \/ z' = 1 - z /\ UNCHANGED <<x, y>>
Fails == x # 5 \/ y < 3 \/ 1 \div 0 = 0
Low == y <= 2
Both == x <= 4 /\ y <= 2
Inv == x # 4 \/ y # 3
Inv2 == x + y < 20
====
