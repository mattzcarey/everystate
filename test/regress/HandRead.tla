---- MODULE HandRead ----
(* Reads of a variable at arguments that are at hand when the action runs: constants of the action   *)
(* (Next is taken apart over Proc), bound variables, numbers. A sequence of sequences, a function of  *)
(* functions over strings and numbers from 0, a record of sequences, a function over pairs (read the *)
(* general way). With Top above 2 or below 1, or Key not in Keys, a bound variable takes a value      *)
(* outside the domain that is read at it.                                                             *)
EXTENDS Naturals, Sequences
CONSTANTS Top, Key
VARIABLES net, tab, rec, cnt, grid
vars == <<net, tab, rec, cnt, grid>>
Proc == 1..2
Keys == {"a", "b"}
Init == /\ net = [p \in Proc |-> [q \in Proc |-> <<>>]]
        /\ tab = [k \in Keys |-> [i \in 0..1 |-> 0]]
        /\ rec = [a |-> <<0, 0>>, b |-> <<1, 1>>]
        /\ cnt = [p \in Proc |-> 0]
        /\ grid = [c \in Proc \X Proc |-> [d \in Proc |-> c[1] + d]]
Send(p, q) == /\ Len(net[p][q]) < 2
              /\ cnt[p] < 2
              /\ net' = [net EXCEPT ![p][q] = Append(@, cnt[p])]
              /\ cnt' = [cnt EXCEPT ![p] = @ + 1]
              /\ UNCHANGED <<tab, rec, grid>>
Recv(p, q) == /\ net[q][p] # <<>>
              /\ LET m == Head(net[q][p])
                 IN  /\ \E k \in Keys : /\ tab[k][m % 2] = 0
                                        /\ tab' = [tab EXCEPT ![k][m % 2] = 1]
                     /\ rec' = [rec EXCEPT !["a"][p] = rec["b"][q] + rec["a"][p]]
              /\ net' = [net EXCEPT ![q][p] = Tail(@)]
              /\ UNCHANGED <<cnt, grid>>
Lo == IF Top < 1 THEN Top ELSE 1
Hi == IF Top > 2 THEN Top ELSE 2
Idle(p) == /\ net[p][3 - p] = <<>>
           /\ \A i \in Lo..Hi : Len(net[i][1]) <= 2 /\ cnt[i] <= 3
           /\ \E k \in Keys \cup {Key} : tab[k][0] = 1
           /\ cnt[p] = 2
           /\ cnt' = [cnt EXCEPT ![p] = 3]
           /\ UNCHANGED <<net, tab, rec, grid>>
Next == \/ \E p \in Proc : \E q \in Proc \ {p} : Send(p, q) \/ Recv(p, q)
        \/ \E p \in Proc : Idle(p)
Spec == Init /\ [][Next]_vars
Bounded == \A p, q \in Proc : Len(net[p][q]) <= 2
Table == \A k \in Keys : \A i \in 0..1 : tab[k][i] \in 0..1
Rec == \A k \in Keys : \A i \in 1..Hi : rec[k][i] <= 4
Grid == \A c \in Proc \X Proc : \A d \in Proc : grid[c][d] = c[1] + d
Zero == \A p \in Proc : cnt[p] = 0 => \A q \in Proc : net[p][q] = <<>>
====
