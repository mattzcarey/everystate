---- MODULE QuickTests ----
(* The conditions an action starts with, which a compiled plan tests on the state before it runs       *)
(* (`Quick` in compile.rs): a mutual exclusion in the manner of Lamport's, whose actions start with a  *)
(* state of a process, a channel that is not empty and the type of its first message; and Odd, which   *)
(* the configuration replaces by one test of `o`, a value of the kind it chooses: where TLC compares   *)
(* the two the action is enabled or not, and where it refuses to, or the value has no such part, the   *)
(* error is TLC's.                                                                                     *)
EXTENDS Naturals, Sequences, FiniteSets
CONSTANTS Kind, a
VARIABLES net, ack, st, flag, o, n
vars == <<net, ack, st, flag, o, n>>
Proc == 1..2
Both == {2, 1}
Msg(t) == [type |-> t, from |-> 1]
Other == CASE Kind = "num" -> 0
           [] Kind = "str" -> "idle"
           [] Kind = "set" -> {1}
           [] Kind = "both" -> 1..2
           [] Kind = "none" -> 1..0
           [] Kind = "true" -> TRUE
           [] Kind = "false" -> FALSE
           [] Kind = "model" -> a
           [] Kind = "rec" -> [type |-> "req"]
           [] Kind = "rec2" -> [from |-> 1]
           [] Kind = "seq1" -> <<1>>
           [] Kind = "fcn" -> [i \in {3} |-> 1]
           [] OTHER -> <<>>
Init == /\ net = [p \in Proc |-> [q \in Proc |-> <<>>]]
        /\ ack = [p \in Proc |-> {}]
        /\ st = [p \in Proc |-> "idle"]
        /\ flag = FALSE
        /\ o = Other
        /\ n = 0
Is(m, t) == m.type = t
State(p, s) == st[p] = s
Send(p, q, t) == net' = [net EXCEPT ![p][q] = Append(@, Msg(t))]
Request(p) == /\ State(p, "idle")
              /\ n < 2
              /\ \E q \in Proc \ {p} : Send(p, q, "req")
              /\ st' = [st EXCEPT ![p] = "wait"]
              /\ ack' = [ack EXCEPT ![p] = {p}]
              /\ n' = n + 1
              /\ UNCHANGED <<flag, o>>
RcvReq(p, q) == /\ net[q][p] # <<>>
                /\ LET m == Head(net[q][p])
                   IN  /\ Is(m, "req")
                       /\ net' = [net EXCEPT ![q][p] = Tail(@), ![p][q] = Append(@, Msg("ack"))]
                /\ UNCHANGED <<ack, st, flag, o, n>>
RcvAck(p, q) == /\ net[q][p] # <<>>
                /\ LET m == Head(net[q][p])
                   IN  /\ m.type = "ack"
                       /\ ack' = [ack EXCEPT ![p] = @ \cup {q}]
                       /\ net' = [net EXCEPT ![q][p] = Tail(@)]
                /\ UNCHANGED <<st, flag, o, n>>
Enter(p) == /\ ack[p] = Both
            /\ ~flag
            /\ st[p] = "wait"
            /\ flag' = TRUE
            /\ st' = [st EXCEPT ![p] = "crit"]
            /\ UNCHANGED <<net, ack, o, n>>
Exit(p) == /\ flag
           /\ p \in ack[p]
           /\ 3 \notin ack[p]
           /\ State(p, "crit")
           /\ flag' = FALSE
           /\ st' = [st EXCEPT ![p] = "idle"]
           /\ ack' = [ack EXCEPT ![p] = {}]
           /\ UNCHANGED <<net, o, n>>
Then == /\ n < 3
        /\ n' = n + 1
        /\ UNCHANGED <<net, ack, st, flag, o>>
Odd == FALSE
OddStr == o = "idle" /\ Then
OddNotStr == o # "wait" /\ Then
OddNum == o = 0 /\ Then
OddTrue == o = TRUE /\ Then
OddBool == o /\ Then
OddNot == ~o /\ Then
OddIn == 1 \in o /\ Then
OddNotIn == 2 \notin o /\ Then
OddField == o.type = "req" /\ Then
OddHead == Head(o) = 1 /\ Then
OddElem == o[3] = 1 /\ Then
OddModel == o = a /\ Then
OddConst == o # Kind /\ Then
OddDef == o = Both /\ Then
OddNoElems == o = {} /\ Then
OddNoItems == o = <<>> /\ Then
\* (a condition that is false before the one TLC would refuse)
OddAfter == n = 7 /\ o = "idle" /\ Then
\* (and one that is true)
OddLater == n = 0 /\ ~o /\ Then
Next == \/ \E p \in Proc : Request(p) \/ Enter(p) \/ Exit(p)
        \/ \E p \in Proc : \E q \in Proc \ {p} : RcvReq(p, q) \/ RcvAck(p, q)
        \/ Odd
Spec == Init /\ [][Next]_vars
Inv == \A p \in Proc : st[p] = "crit" => flag
====
