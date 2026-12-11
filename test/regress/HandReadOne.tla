---- MODULE HandReadOne ----
(* var[k] with k a constant of the action (Next is taken apart over P) or a number: a function over  *)
(* strings and a sequence. Such a read takes the element where the state has it only when the step   *)
(* cache does not note what the action reads, which it does for the first states of a run: hence a   *)
(* few thousand states. With Out not in P the last action reads cnt outside its domain, late in the  *)
(* search.                                                                                            *)
EXTENDS Naturals
CONSTANTS K, Out
VARIABLES cnt, sq
vars == <<cnt, sq>>
P == {"a", "b", "c", "d"}
Init == cnt = [p \in P |-> 0] /\ sq = <<0, 0>>
Inc(p) == /\ cnt[p] < K
          /\ cnt' = [cnt EXCEPT ![p] = @ + 1]
          /\ sq' = [sq EXCEPT ![1] = sq[2], ![2] = (cnt[p] + sq[1]) % 3]
Far(p) == /\ \A q \in P : cnt[q] >= K - 1
          /\ cnt[p] = K
          /\ sq[2] = 0
          /\ sq' = <<3, 3>>
          /\ UNCHANGED cnt
Next == \/ \E p \in P : Inc(p)
        \/ \E p \in P \cup {Out} : Far(p)
Spec == Init /\ [][Next]_vars
Inv == sq[1] <= 3 /\ \A p \in P : cnt[p] <= K
====
