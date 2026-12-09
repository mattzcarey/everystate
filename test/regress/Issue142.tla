---- MODULE Issue142 ----
\* SANY reads the longest backslash word the source starts with and leaves the letters after it to the
\* next token; with no word, the backslash alone is set difference
EXTENDS Naturals, Sequences
S == {1, 2}
T == {2}
foo == {1}
neq == {2}
a \oplus b == a + b
a \otimes b == a * b
a \doteq b == a = b
a \sqsubseteq b == a \subseteq b
VARIABLE x
Init == x \inS
Next == \Ey \inT : x' = y
Inv == /\ x \inS /\ \A y \inS : y \inS
       /\ \Ay, z \inS : y \notinfoo \/ z \in foo \/ z = 2
       /\ \forally \inS : \existsz \inT : y \leqz
       /\ S \cupT = S /\ S \capT = T /\ S \unionT = S /\ S \intersectT = T /\ T \subseteqS
       /\ \lnotFALSE /\ \negFALSE /\ TRUE \landTRUE /\ (FALSE \lorTRUE) /\ (TRUE \equivTRUE)
       /\ S \XT = S \X T /\ S \timesT = S \X T
       /\ 7 \div2 = 3 /\ 2 \oplus3 = 5 /\ 2 \otimes3 = 6 /\ 2 \doteq2 /\ T \sqsubseteqS
       /\ <<1>> \o<<2>> = <<1, 2>> /\ <<1>> \circ<<2>> = <<1, 2>>
       /\ \o17 = 15 /\ \hFF = 255 /\ \b101 = 5
       /\ S \foo = {2} /\ S \neq = {1}
====
