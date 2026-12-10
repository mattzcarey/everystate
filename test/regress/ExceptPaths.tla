---- MODULE ExceptPaths ----
\* An EXCEPT with several paths into nested functions, records and sequences: the second and later
\* paths change what the first one made, while the value of the state they started from stays as it was.
EXTENDS Naturals, Sequences
VARIABLES f, g, s
Init == /\ f = [i \in {1, 2} |-> [j \in {"a", "b"} |-> [x |-> 0, y |-> 0]]]
        /\ g = f
        /\ s = <<<<0, 0>>, <<0>>>>
Next == /\ f[1]["a"].x < 3
        /\ f' = [f EXCEPT ![1]["a"].x = @ + 1, ![1]["a"].y = @ + f[1]["a"].x + 1, ![2] = f[1],
                          ![1]["b"] = [@ EXCEPT !.x = 7], ![1]["b"].y = @ + 1]
        /\ g' = f
        /\ s' = [s EXCEPT ![1][2] = @ + 1, ![1][1] = s[1][2], ![2] = Append(@, 1), ![2][1] = @ + 2]
Inv == /\ f = g \/ g[1]["a"].x + 1 = f[1]["a"].x
       /\ f[2] = g[1]
       /\ f = g \/ f[1]["a"].y = g[1]["a"].y + g[1]["a"].x + 1
       /\ f = g \/ f[1]["b"] = [x |-> 7, y |-> g[1]["b"].y + 1]
       /\ Len(s[2]) = f[1]["a"].x + 1
       /\ s[2][1] = 2 * f[1]["a"].x
       /\ s[1][1] + 1 = s[1][2] \/ s[1] = <<0, 0>>
====
