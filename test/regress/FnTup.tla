---- MODULE FnTup ----
\* Functions of tuples of numbers applied as f[a, b] and as f[<<a, b>>]: a domain of pairs, one of
\* pairs and triples together, one of pairs with a string in them, and a pair outside the domain.
EXTENDS Integers
VARIABLES g, k
Pts == (0..2) \X (0..2)
Len3(t) == IF t \in Pts THEN 2 ELSE 3
Mixed == [t \in Pts \cup {<<0, 0, 0>>, <<2, 1, 0>>} |-> Len3(t)]
Named == [t \in {<<0, "a">>, <<1, "b">>, <<1, 2>>} |-> t[1]]
Init == g = [p \in Pts |-> p[1] * 3 + p[2]] /\ k = 0
Next == /\ k < 6
        /\ k' = k + 1
        /\ g' = [p \in Pts |-> (g[p[2], p[1]] + g[<<(p[1] + 1) % 3, p[2]>>] + Mixed[2, 1, 0] + Mixed[p]) % 9]
Inv == \A p \in Pts : g[p[1], p[2]] = g[p] /\ g[<<p[1], p[2]>>] = g[p] /\ Mixed[p[1], p[2]] = 2
NamedInv == Named[1, 2] = 1
Out == k < 3 \/ g[k, 0] >= 0
====
