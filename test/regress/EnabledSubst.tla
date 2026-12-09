---- MODULE EnabledSubst ----
\* Instantiated with constants for its variables (issue 140). Inside an ENABLED of this module, and so in
\* its WF and SF, a primed variable stands for itself, as in TLC, whatever is substituted for it; unprimed
\* it is what is substituted.
EXTENDS Naturals
VARIABLES v, w
Step == v' = 1
Fair == WF_v(Step)
SFair == SF_v(Step)
A == v' = w + 1 /\ w' = w
FairA == WF_<<v, w>>(A)
Can == /\ ENABLED (v' = 1)
       /\ ENABLED <<Step>>_v
       /\ ~ENABLED (v' = 1 /\ v' = 2)
       /\ ENABLED A
       /\ ENABLED (UNCHANGED v /\ w' = 5)
       /\ ENABLED (\E k \in {1, 2} : v' = k /\ k > 1)
       /\ ~ENABLED (v' = 1 /\ v = 1)
====
