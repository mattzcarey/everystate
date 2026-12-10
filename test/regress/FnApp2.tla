---- MODULE FnApp2 ----
\* var[a][b] of tuples, records and functions, read where the state has them, and of an argument
\* outside the domain of var[a] (Out, Out2, and an action of NextOut: TLC's errors; in Out2 var[a] is
\* applied before b is evaluated, whose error is not the one reported)
EXTENDS Naturals
VARIABLES f, g, h
Init == f = <<<<1, 2>>, <<3>>>> /\ g = [a |-> [b |-> 1], c |-> <<2, 3>>] /\ h = [i \in 1..2 |-> [j \in {"u", "v"} |-> i]]
Next == \/ f[1][2] # 7 /\ f' = [f EXCEPT ![1][2] = (@ + 1) % 3] /\ UNCHANGED <<g, h>>
        \/ g["a"]["b"] < 2 /\ g' = [g EXCEPT !["a"]["b"] = @ + g["c"][1]] /\ UNCHANGED <<f, h>>
        \/ h' = [h EXCEPT ![2]["v"] = (@ + f[1][2]) % 3] /\ UNCHANGED <<f, g>>
Inv == f[1][2] + f[2][1] + g["a"]["b"] + g["c"][2] + h[2]["v"] < 14
Out == h[1]["v"] = 1 /\ f[2][2] = 0
Out2 == f[3][<<>>[1]] = 0
NextOut == Next \/ (f[1][2] = 0 /\ f[2][2] = 0 /\ UNCHANGED <<f, g, h>>)
====
