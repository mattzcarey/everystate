---- MODULE FnMemo ----
\* Functions applied many times in one state: G of the state, also while the initial states are built
\* and the state changes in place, and H of the next state, which changes between the choices of k.
\* Inv2 is broken in an initial state, after initial states in which its first conjuncts held.
EXTENDS Naturals
VARIABLES x, y
S == 0..3
G == [i \in S |-> (x + i) % 4]
H == [i \in S |-> (x' + i) % 4]
Init == x \in S /\ y \in {G[j] : j \in 0..1}
Next == \E k \in S : /\ x' = k
                     /\ H[1] = (k + 1) % 4
                     /\ y' = (G[y] + G[(y + 1) % 4] + G[k]) % 4
Inv == \A j \in S : G[j] = (x + j) % 4 /\ G[(j + y) % 4] = (x + j + y) % 4
Inv2 == x \in S /\ y \in S /\ ~(x = 3 /\ y = 0)
====
