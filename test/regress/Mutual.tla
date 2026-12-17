---- MODULE Mutual ----
EXTENDS Naturals
CONSTANT K
RECURSIVE A(_), B(_)
A(n) == IF n = 0 THEN 0 ELSE B(n - 1) + K
B(n) == A(n)
====
