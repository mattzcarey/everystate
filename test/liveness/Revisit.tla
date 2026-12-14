---- MODULE Revisit ----
\* 0 -> 1 -> 2 -> 1 with every action weakly fair (issue 226): []<>(x = 0) fails, and the only fair
\* counterexample loops 1 -> 2 -> 1, taking both Fwd and Back; a stutter at 2 would leave Back enabled.
VARIABLE x
Start == x = 0 /\ x' = 1
Fwd == x = 1 /\ x' = 2
Back == x = 2 /\ x' = 1
Spec == x = 0 /\ [][Start \/ Fwd \/ Back]_x /\ WF_x(Start) /\ WF_x(Fwd) /\ WF_x(Back)
Often == []<>(x = 0)
====
