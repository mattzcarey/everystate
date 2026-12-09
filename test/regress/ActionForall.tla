---- MODULE ActionForall ----
\* \A and LET operators in an action. TLC takes \A as the conjunction of its body over the bindings, so
\* the rest of the action follows once for each way of satisfying all of them, and a disjunction or \E in
\* the body counts every way: the states generated say how many. Once every variable is assigned, \A is a
\* plain condition. A LET operator in an action is entered as the enumerator enters it.
EXTENDS Naturals
VARIABLES x, y, msgs
vars == <<x, y, msgs>>
Ok(i) == i = 1 \/ i < 3 \/ TRUE
Many(i) == LET m == {k \in 1..3 : k >= i} IN \E k \in m : k > 0
Cardinality(S) == LET F[T \in SUBSET S] == IF T = {} THEN 0 ELSE 1 + F[T \ {CHOOSE e \in T : TRUE}] IN F[S]
Init == x = 0 /\ y = 0 /\ msgs = {}
Next ==
  LET Sent(t, v) == \E m \in msgs : m.type = t /\ m.val >= v
      Send(m) == msgs' = msgs \cup {m}
  IN
  \/ /\ x < 3
     /\ \A i \in {1, 2} : Ok(i)
     /\ x' = x + 1 /\ UNCHANGED <<y, msgs>>
  \/ /\ y < 2
     /\ \A i \in 1..2, j \in {3} : \E k \in 1..i : k <= j
     /\ y' = y + 1 /\ UNCHANGED <<x, msgs>>
  \/ /\ \A i \in {} : FALSE
     /\ UNCHANGED vars
  \/ /\ \A i \in {1, 2} : i = 1
     /\ x' = 9 /\ UNCHANGED <<y, msgs>>
  \/ /\ \A <<i, j>> \in {<<1, 2>>, <<2, 3>>} : IF i < j THEN Many(i) ELSE FALSE
     /\ x' = (x + 1) % 4 /\ UNCHANGED <<y, msgs>>
  \/ /\ y' = 2 /\ x' = x /\ msgs' = msgs
     /\ \A i \in {1, 2} : i > 0 \/ i > 1
  \/ /\ Cardinality(msgs) < 2
     /\ Send([type |-> "a", val |-> x])
     /\ UNCHANGED <<x, y>>
  \/ /\ \A t \in {"a"} : Sent(t, 0)
     /\ Sent("a", 1) \/ Sent("a", 0)
     /\ x' = 0 /\ UNCHANGED <<y, msgs>>
TypeOK == /\ x \in 0..9 /\ y \in 0..2
          /\ [a |-> x, b |-> y] \in [a : 0..9, b : 0..2]
          /\ [i \in {1, 2} |-> x] \in [{1, 2} -> 0..9]
          /\ msgs \in SUBSET [type : {"a"}, val : 0..3]
Small == msgs \in SUBSET [type : {"a"}, val : 0..1]
Spec == Init /\ [][Next]_vars
====
