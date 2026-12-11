---- MODULE SetFoldMap ----
(* Recursive operators over a set whose item is `f[x]` with `f` a parameter: the loop reads the     *)
(* function once for the call and applies it to each element. `f` is a function in the state, a     *)
(* function of the state that is applied point by point, a constructor, one whose values are        *)
(* functions, and one whose application runs the same loop again.                                    *)
EXTENDS Integers, FiniteSets, Sequences
VARIABLES s, w, acc

RECURSIVE Sum(_, _), SumL(_, _), Cat(_, _), Diff(_, _)
Sum(f, S) == IF S = {} THEN 0 ELSE LET x == CHOOSE x \in S : TRUE IN f[x] + Sum(f, S \ {x})
SumL(f, S) == IF S = {} THEN 0 ELSE LET x == CHOOSE x \in S : TRUE IN SumL(f, S \ {x}) + f[x]
Cat(f, S) == IF S = {} THEN <<>> ELSE LET x == CHOOSE x \in S : TRUE IN f[x] \o Cat(f, S \ {x})
Diff(f, S) == IF S = {} THEN 0 ELSE LET x == CHOOSE x \in S : TRUE IN f[x] - Diff(f, S \ {x})

\* functions of the state
wt[i \in 1..4] == w[i] + Cardinality(s)
\* (its values are functions)
row[i \in 1..4] == [j \in 1..i |-> w[j]]
\* (an application runs the loop again, over a smaller set)
tri[i \in 0..4] == Sum(w, 1..i)
edge[<<i, j>> \in (0..5) \X (0..5)] == IF i = 0 \/ j = 0 \/ i > 4 \/ j > 4 \/ w[i] < w[j] THEN 0 ELSE 1

Around(i) == {<<i + a, i + b>> : <<a, b>> \in {<<-1, 0>>, <<0, 1>>, <<1, 0>>, <<1, 1>>}}
Values == <<Sum(w, s), SumL(w, s), Sum(wt, s), Cat(row, s), Sum(tri, s \cup {0}), Diff(w, s), Diff(tri, s),
            Sum([i \in s |-> w[i] * i], s), Sum(w, {}), Cat([i \in 1..4 |-> <<w, i>>], s),
            [i \in 1..4 |-> Sum(edge, Around(i))], SumL(edge, (s \X s) \cup {<<0, 5>>})>>

Init == /\ s = {}
        /\ w = [i \in 1..4 |-> 0]
        /\ acc = Values
Next == /\ \E i \in 1..4 : \/ s' = (IF i \in s THEN s \ {i} ELSE s \cup {i}) /\ w' = w
                           \/ w[i] < 1 /\ w' = [w EXCEPT ![i] = @ + i] /\ s' = s
        /\ acc' = Values
Spec == Init /\ [][Next]_<<s, w, acc>>

W(i) == IF i \in s THEN w[i] ELSE 0
N == Cardinality(s)
Tri(i) == IF i = 0 THEN 0 ELSE IF i = 1 THEN w[1] ELSE IF i = 2 THEN w[1] + w[2] ELSE IF i = 3 THEN w[1] + w[2] + w[3]
          ELSE w[1] + w[2] + w[3] + w[4]
T(i) == IF i \in s THEN Tri(i) ELSE 0
Inv == /\ Sum(w, s) = W(1) + W(2) + W(3) + W(4)
       /\ SumL(w, s) = Sum(w, s)
       /\ Sum(wt, s) = Sum(w, s) + N * N
       /\ Len(Cat(row, s)) = (IF 1 \in s THEN 1 ELSE 0) + (IF 2 \in s THEN 2 ELSE 0)
                              + (IF 3 \in s THEN 3 ELSE 0) + (IF 4 \in s THEN 4 ELSE 0)
       /\ \A k \in 1..Len(Cat(row, s)) : Cat(row, s)[k] \in {0, 1, 2, 3, 4}
       /\ Sum(tri, s \cup {0}) = T(1) + T(2) + T(3) + T(4)
       /\ Diff(tri, s) = Diff([i \in 0..4 |-> Tri(i)], s)
       /\ Len(Cat([i \in 1..4 |-> <<w, i>>], s)) = 2 * N
       /\ \A i \in 1..4 : Sum(edge, Around(i)) = SumL(edge, Around(i))
       /\ Sum(edge, Around(1)) <= 4
====
