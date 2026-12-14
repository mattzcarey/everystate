---------------------------- MODULE NativeDefsFixture ----------------------------
(* Fixture for the community operators that TLC evaluates from their TLA+ definitions and   *)
(* everystate computes natively (VectorClocks!IsCausalOrder, Bitwise!^^, SequencesExt!SubSeqs, *)
(* IndexFirstSubSeq and ReplaceSubSeqAt, and FiniteSetsExt!Quantify on an interval). Each is   *)
(* compared with a copy of its definition on every input of a small domain, and the errors     *)
(* and strings are those of the definition as everystate 0.4.11 evaluated it.                 *)
EXTENDS Integers, Sequences, FiniteSets, SequencesExt, FiniteSetsExt, Bitwise, VectorClocks, TLC, TLCExt
VARIABLE x
Init == x = 0
Next == x' = x

\* ---- IsCausalOrder ----
IsCausalOrderPure(log, clock(_)) ==
    LET concurrent(v1, v2) == \E i,j \in DOMAIN v1: i # j /\ v1[i] < v2[i] /\ v1[j] > v2[j]
        happenedBefore(v1, v2) == /\ \A i \in DOMAIN v1: v1[i] <= v2[i]
                                  /\ \E i \in DOMAIN v1: v1[i]  < v2[i]
    IN \A i \in 1..Len(log) :
        \A j \in 1..(i - 1) :
            LET Fill(c, D) == [ d \in D |-> IF d \in DOMAIN c THEN c[d] ELSE 0 ]
                D   == DOMAIN clock(log[i]) \cup DOMAIN clock(log[j])
                vci == Fill(clock(log[i]), D)
                vcj == Fill(clock(log[j]), D)
            IN happenedBefore(vcj, vci) \/ concurrent(vcj, vci)

IntClocks == {<<>>, <<0>>, <<1>>, <<0, 1>>, <<1, 0>>, <<1, 1>>, <<-1, 2>>, (2 :> 1)}
RecClocks == {<<>>, [p |-> 0], [p |-> 1], [q |-> 1], [p |-> 1, q |-> 0], [p |-> 0, q |-> 2]}
ASSUME \A log \in BoundedSeq(IntClocks, 3) :
          AssertEq(IsCausalOrder(log, LAMBDA l: l), IsCausalOrderPure(log, LAMBDA l: l))
ASSUME \A log \in BoundedSeq(RecClocks, 3) :
          AssertEq(IsCausalOrder(log, LAMBDA l: l), IsCausalOrderPure(log, LAMBDA l: l))
ASSUME LET log == <<[vc |-> <<0, 0>>], [vc |-> <<1, 0>>], [vc |-> <<1, 1>>], [vc |-> <<0, 2>>]>>
       IN /\ IsCausalOrder(log, LAMBDA l: l.vc)
          /\ ~IsCausalOrder(Reverse(log), LAMBDA l: l.vc)
ASSUME ~IsCausalOrder(<<"not", "clocks">>, LAMBDA l: <<>>)
ASSUME IsCausalOrder(<<1>>, LAMBDA l: l[1])
ASSUME AssertError("Attempted to compare string \"p\" with non-string:\n1",
                   IsCausalOrder(<<<<1, 2>>, [p |-> 1]>>, LAMBDA l: l))
ASSUME AssertError("The second argument of <= should be an integer, but instead it is:\n\"a\"",
                   IsCausalOrder(<<<<1>>, <<"a">> >>, LAMBDA l: l))
ASSUME AssertError("Attempted to apply tuple\n<<2>>\nto integer 2 which is out of domain.",
                   IsCausalOrder(<<<<1>>, <<2>> >>, LAMBDA l: l[2]))
ASSUME AssertError("The first argument of Len should be a sequence, but instead it is:\n5",
                   IsCausalOrder(5, LAMBDA l: l))

\* ---- ^^ ----
RECURSIVE XorPure(_, _)
XorPure(a, b) == IF a = 0 /\ b = 0 THEN 0 ELSE ((a + b) % 2) + 2 * XorPure(a \div 2, b \div 2)
ASSUME \A a, b \in 0..40 : AssertEq(a ^^ b, XorPure(a, b))
ASSUME AssertEq(1000 ^^ 999, XorPure(1000, 999))
ASSUME AssertError("The first argument of >= should be an integer, but instead it is:\n\"a\"", "a" ^^ 1)

\* ---- SubSeqs, IndexFirstSubSeq, ReplaceSubSeqAt ----
SubSeqsPure(s) == { SubSeq(s, i+1, j) : i, j \in 0..Len(s) }
IndexFirstSubSeqPure(s, t) ==
  LET last == CHOOSE i \in 0..Len(t) :
                /\ s \in SubSeqsPure(SubSeq(t, 1, i))
                /\ \A j \in 0..i-1 : s \notin SubSeqsPure(SubSeq(t, 1, j))
  IN last - (Len(s) - 1)
ReplaceSubSeqAtPure(i, r, s, t) ==
  LET prefix == SubSeq(t, 1, i - 1)
      suffix == SubSeq(t, i + Len(s), Len(t))
  IN prefix \o r \o suffix

ASSUME \A s \in BoundedSeq(1..3, 4) : AssertEq(SubSeqs(s), SubSeqsPure(s))
ASSUME \A s \in BoundedSeq({"a", "b"}, 3) : AssertEq(SubSeqs(s), SubSeqsPure(s))
ASSUME AssertEq(SubSeqs("abcab"), SubSeqsPure("abcab"))
ASSUME AssertEq(SubSeqs(""), {""})
ASSUME \A t \in BoundedSeq(1..2, 4) : \A s \in SubSeqsPure(t) :
          AssertEq(IndexFirstSubSeq(s, t), IndexFirstSubSeqPure(s, t))
ASSUME AssertEq(IndexFirstSubSeq("ca", "abcab"), 3)
ASSUME \A t \in BoundedSeq(1..2, 3), s \in BoundedSeq(1..2, 2), r \in {<<>>, <<9>>} :
          \A i \in 1..Len(t) + 1 :
             i + Len(s) - 1 <= Len(t) => AssertEq(ReplaceSubSeqAt(i, r, s, t), ReplaceSubSeqAtPure(i, r, s, t))
ASSUME AssertEq(ReplaceSubSeqAt(0, <<9>>, <<1>>, <<1, 2>>), <<9, 1, 2>>)
ASSUME AssertEq(ReplaceSubSeqAt(2, "yz", "b", "abc"), "ayzc")
ASSUME AssertError("The first argument of Len should be a sequence, but instead it is:\n5", SubSeqs(5))
ASSUME AssertError("Attempted to compute the value of an expression of form\nCHOOSE x \\in S: P, but no element of S satisfied P.\nline 487, col 15 to line 489, col 70 of module SequencesExt",
                   IndexFirstSubSeq(<<3>>, <<1, 2>>))
ASSUME AssertError("The third argument of SubSeq must be in the domain of its first argument:\n<<1, 2>>\n, but instead it is\n3",
                   ReplaceSubSeqAt(4, <<9>>, <<1>>, <<1, 2>>))
ASSUME AssertError("The second argument of \\o should be a sequence, but instead it is:\n\"x\"",
                   ReplaceSubSeqAt(1, "x", <<1>>, <<1, 2>>))
\* strings made are placed in TLC's order of strings as the definition makes them
ASSUME AssertEq(ToString(SubSeqs("cab")), "{\"c\", \"a\", \"b\", \"\", \"ca\", \"cab\", \"ab\"}")

\* ---- the depth at which a recursion stops: a call of the definition counts, as in TLC ----
RECURSIVE Down(_), DeepClock(_, _)
Down(n) == IF n = 0 THEN 1 ^^ 2 ELSE Down(n - 1)
DeepClock(l, n) == IF n = 0 THEN [p |-> l] ELSE DeepClock(l, n - 1)
ASSUME AssertEq(Down(5998), 3)
ASSUME AssertError("Evaluation of ^^ exceeded the maximum recursion depth; the definition is probably non-terminating.",
                   Down(5999))
ASSUME IsCausalOrder(<<1, 2>>, LAMBDA l: DeepClock(l, 5997))
ASSUME AssertError("Evaluation of DeepClock exceeded the maximum recursion depth; the definition is probably non-terminating.",
                   IsCausalOrder(<<1, 2>>, LAMBDA l: DeepClock(l, 5998)))

\* ---- Quantify on an interval ----
ASSUME \A lo, hi \in -2..4 : AssertEq(Quantify(lo..hi, LAMBDA e: e % 2 = 0), Cardinality({e \in lo..hi : e % 2 = 0}))
ASSUME AssertError("The second argument of Quantify should be a boolean-valued operator, but instead it is:\n<operator LAMBDA>",
                   Quantify(1..3, LAMBDA e: e))
=============================================================================
