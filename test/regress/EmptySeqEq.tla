---- MODULE EmptySeqEq ----
(* x = <<>> and x # <<>> for a sequence, for a function with no argument (equal to <<>>), and for     *)
(* a value of another kind, chosen by the configuration, which TLC compares with <<>> or refuses to:  *)
(* as a definition (Other) and in a variable (o), which is compared when the action runs.             *)
EXTENDS Naturals, Sequences
CONSTANT Kind
VARIABLES q, f, o
vars == <<q, f, o>>
Other == CASE Kind = "set" -> {}
           [] Kind = "str" -> "a"
           [] Kind = "rec" -> [a |-> 1]
           [] Kind = "fcn" -> [i \in {0} |-> i]
           [] Kind = "num" -> 0
           [] OTHER -> <<>>
Init == q = <<>> /\ f = [i \in {} |-> i] /\ o = Other
Next == \/ /\ Len(q) = 1
           /\ o # <<>>
           /\ o' = <<>>
           /\ UNCHANGED <<q, f>>
        \/ /\ q = <<>>
           /\ q' = <<1>>
           /\ UNCHANGED <<f, o>>
        \/ /\ q # <<>>
           /\ Len(q) < 3
           /\ q' = Append(q, Len(q) + 1)
           /\ UNCHANGED <<f, o>>
        \/ /\ f = <<>>
           /\ q # <<>>
           /\ f' = [i \in 1..Len(q) |-> i]
           /\ UNCHANGED <<q, o>>
        \/ /\ f # <<>>
           /\ f' = [i \in {} |-> i]
           /\ q' = <<>>
           /\ UNCHANGED o
        \/ /\ Len(q) = 2
           /\ Other = <<>>
           /\ f # <<>>
           /\ q' = <<>>
           /\ UNCHANGED <<f, o>>
Spec == Init /\ [][Next]_vars
Inv == /\ (q = <<>>) = (Len(q) = 0)
       /\ (f # <<>>) = (DOMAIN f # {})
       /\ Tail(<<1>>) = <<>>
====
