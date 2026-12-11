---- MODULE MemberSetInner ----
\* Instantiated twice with different values for N: the set on the right of \in in Ok is another one in
\* each instance (test/regress/cases.mjs, `member-set-instance...`).
EXTENDS Naturals
CONSTANT N
VARIABLES x, v
Lim == 0..N
Ok == x \in 0..N
OkDef == x \in Lim \cup {N}
OkVar == x \in 0..v
====
