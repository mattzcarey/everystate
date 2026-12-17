---- MODULE MadeInOrder ----
\* Abs!Spec names v' first and evaluates w' first, so the string that the mapping makes for w is the older
\* one, and CHOOSE takes it. The configuration says how the strings are made.
EXTENDS Naturals, Sequences, SequencesExt, TLC, MadeInOrderLib
---- MODULE Abs ----
VARIABLES v, w
Spec == [][(FALSE /\ v' = v) \/ (w' # "" /\ v' # "")]_<<v, w>>
====
CONSTANT Make(_)
Texts == <<"-q1-", "-q2-", "-q3-", "-q4-", "-q5-", "-q6-", "-q7-", "-q8-">>
ByToString(n) == ToString(<<n>>)
ByConcat(n) == "-" \o Texts[n]
ByTail(n) == Tail(Texts[n])
BySubSeq(n) == SubSeq(Texts[n], 2, 3)
ByFront(n) == Front(Texts[n])
\* (Cut <- Other in the configuration leaves the body of L!Cut as it is)
L == INSTANCE MadeInOrderLib
Other(s) == s
ByInstance(n) == L!Cut(Texts[n])
VARIABLES x, y
Init == x = 0 /\ y = 1
Next == x < 3 /\ x' = x + 1 /\ y' = y
I == INSTANCE Abs WITH v <- Make(x + y), w <- Make(x + y + 4)
Refines == I!Spec
Inv == x = 3 => (CHOOSE s \in {Make(x), Make(x + 4)} : TRUE) = Make(x)
====
