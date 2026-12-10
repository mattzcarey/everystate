---- MODULE FnDenseReset ----
\* Functions of the state over a large interval, applied at a few places in each state, and over an
\* interval whose length changes with the state: no value of the state before may be found.
EXTENDS Naturals
VARIABLE x
f[i \in 1..3000] == i * 10 + x
g == [i \in 1..((x % 3) + 1) * 100 |-> i + x]
Init == x = 0
Next == x < 50 /\ x' = x + 1
Inv == \A k \in 1..4 : /\ f[1] = 10 + x
                       /\ x % 2 = 0 => f[2] = 20 + x
                       /\ g[100] = 100 + x
                       /\ x % 3 = 2 => g[300] = 300 + x
====
