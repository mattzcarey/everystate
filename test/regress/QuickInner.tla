---- MODULE QuickInner ----
(* Actions that start with a condition on a variable the instantiating module substitutes. *)
EXTENDS Naturals
VARIABLE v
Zero == v = 0
Step == v = 0 /\ v' = 1
Back == v # 0 /\ v' = 0
====
