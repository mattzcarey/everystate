---- MODULE Loaded ----
(* A turn passed among N processes, with fairness on a condition that is not an action of the model
   (so it is evaluated on the steps). Spread holds (Java TLC: no error, 576 distinct states for N = 6).
   Used by test/liveness.test.ts: a periodic check during a parallel search evaluates it on steps to
   states the search holds as values, and must not build another state in one of those. *)
EXTENDS Naturals
CONSTANT N
Proc == 1..N
VARIABLES pc, turn, t
vars == <<pc, turn, t>>
Init == pc = [p \in Proc |-> "ncs"] /\ turn = 1 /\ t = 0
Try(p) == pc[p] = "ncs" /\ pc' = [pc EXCEPT ![p] = "try"] /\ UNCHANGED turn /\ t' = (t + 1) % 2
Enter(p) == pc[p] = "try" /\ turn = p /\ pc' = [pc EXCEPT ![p] = "cs"] /\ UNCHANGED turn /\ t' = (t + 1) % 2
Pass(p) == pc[p] = "try" /\ turn # p /\ pc[turn] = "ncs" /\ turn' = p /\ UNCHANGED <<pc, t>>
Exit(p) == pc[p] = "cs" /\ pc' = [pc EXCEPT ![p] = "ncs"] /\ turn' = (p % N) + 1 /\ UNCHANGED t
P(p) == Try(p) \/ Enter(p) \/ Pass(p) \/ Exit(p)
Next == \E p \in Proc : P(p)
Spec == Init /\ [][Next]_vars /\ \A p \in Proc : WF_vars(pc[p] # "ncs" /\ P(p))
Spread == \A p \in Proc : (pc[p] = "cs") ~> (pc[p] = "ncs")
====
