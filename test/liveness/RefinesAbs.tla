---------------------------- MODULE RefinesAbs ----------------------------
\* Termination detection in the abstract: a node stops or wakes another, and
\* once no node is active that may be detected.
EXTENDS Naturals
CONSTANT N
VARIABLES active, detected
Node == 0 .. N - 1
terminated == \A n \in Node : ~active[n]
Init == /\ active \in [Node -> BOOLEAN]
        /\ detected \in {FALSE, terminated}
Stop(i) == /\ active[i]
           /\ active' = [active EXCEPT ![i] = FALSE]
           /\ detected' \in {detected, terminated'}
Wake(i, j) == /\ active[i]
              /\ active' = [active EXCEPT ![j] = TRUE]
              /\ UNCHANGED detected
Detect == /\ terminated
          /\ detected' = TRUE
          /\ UNCHANGED active
Next == \/ \E i \in Node : Stop(i)
        \/ \E i, j \in Node : Wake(i, j)
        \/ Detect
vars == <<active, detected>>
Spec == Init /\ [][Next]_vars /\ WF_vars(Detect)
StopSpec == Init /\ [][Next]_vars /\ WF_vars(\E i \in Node : Stop(i))
=============================================================================
