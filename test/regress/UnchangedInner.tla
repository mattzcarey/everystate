---- MODULE UnchangedInner ----
VARIABLE w
V == w
T == <<w>>
N == UNCHANGED T
L == UNCHANGED (LET u == w IN u)
====
