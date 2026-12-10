---- MODULE FnDense ----
\* Functions of the state over numbers in intervals, and over pairs of them, applied many times in one
\* state (kept in a table by argument): arguments inside and outside the domain, a domain that changes
\* with the state, and a tuple of another length.
EXTENDS Naturals
VARIABLES x, y
G == [i \in 0..3 |-> (x + i) % 4]
P[<<a, b>> \in (0..2) \X (1..3)] == (a * b + x) % 5
Q[a \in 0..2, b \in 1..3] == (a + b + y) % 5
R == [i \in 0..x |-> i + y]
RECURSIVE Sum(_, _)
Sum(f, S) == IF S = {} THEN 0 ELSE LET e == CHOOSE e \in S : TRUE IN f[e] + Sum(f, S \ {e})
Init == x \in 0..3 /\ y \in 0..3
Next == /\ x' = (G[y] + Sum(P, (0..2) \X (1..3)) + Sum(Q, (0..2) \X (1..3))) % 4
        /\ y' = (Sum(R, 0..x) + Sum(G, 0..3)) % 4
Inv == \A a \in 0..2, b \in 1..3 :
          /\ P[<<a, b>>] = (a * b + x) % 5
          /\ Q[a, b] = (a + b + y) % 5
          /\ R[x] = x + y
          /\ G[a] = (x + a) % 4
Out == \A a \in 0..2 : P[<<a, 1>>] < 5 /\ P[<<x, 1>>] < 5
Out2 == \A a \in 0..2 : Q[<<a, 1>>] < 5 /\ Q[<<a, a + 2>>] < 5
Out3 == \A a \in 0..x : R[a] >= 0 /\ R[x + y] >= 0
Out4 == \A a \in 0..3 : G[a] < 4 /\ G["a"] < 4
====
