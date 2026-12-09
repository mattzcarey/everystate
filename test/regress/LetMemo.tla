---- MODULE LetMemo ----
\* LET definitions whose values are functions of a parameter or a bound variable (the neighbours of
\* a point, a row of a grid), met again and again with the same few values and now and then with a
\* new one: each must have the value of the names it is given this time, never one found before.
EXTENDS Integers, FiniteSets
VARIABLES g, n
Pts == (0..2) \X (0..2)
Nb(p) == LET around == {<<p[1] + a, p[2] + b>> : a \in {-1, 0, 1}, b \in {-1, 0, 1}} \ {p}
         IN Cardinality({q \in around : q \in Pts /\ g[q]})
Row(i) == LET r == {q \in Pts : q[1] = i} IN Cardinality({q \in r : g[q]})
Init == g \in [Pts -> BOOLEAN] /\ g[<<1, 1>>] /\ n = 0
Next == /\ g' = [p \in Pts |-> LET k == Nb(p) IN k = 3 \/ (g[p] /\ k = 2)]
        /\ n' = (n + 1) % 3
Inv == \A i \in 0..2 : LET m == i * n IN Row(i) <= 3 /\ m <= 4
Inv2 == ~(n = 2 /\ \E p \in Pts : Nb(p) = 4 /\ Row(p[1]) = 1)
====
