------------------------------ MODULE Refines ------------------------------
\* A token goes round a ring of N nodes and detects that all of them stopped
\* (Dijkstra's EWD 840). It refines RefinesAbs: `detected` is a predicate of
\* four variables here. Checking `Refinement` evaluates Abs!Next on every step.
EXTENDS Naturals
CONSTANT N
VARIABLES active, color, tpos, tcolor
vars == <<active, color, tpos, tcolor>>
Node == 0 .. N - 1
Init == /\ active \in [Node -> BOOLEAN]
        /\ color \in [Node -> {"white", "black"}]
        /\ tpos \in Node
        /\ tcolor = "black"
Probe == /\ tpos = 0
         /\ tcolor = "black" \/ color[0] = "black"
         /\ tpos' = N - 1
         /\ tcolor' = "white"
         /\ color' = [color EXCEPT ![0] = "white"]
         /\ UNCHANGED active
Pass(i) == /\ tpos = i
           /\ ~active[i] \/ color[i] = "black" \/ tcolor = "black"
           /\ tpos' = i - 1
           /\ tcolor' = IF color[i] = "black" THEN "black" ELSE tcolor
           /\ color' = [color EXCEPT ![i] = "white"]
           /\ UNCHANGED active
Send(i) == /\ active[i]
           /\ \E j \in Node \ {i} :
                /\ active' = [active EXCEPT ![j] = TRUE]
                /\ color' = [color EXCEPT ![i] = IF j > i THEN "black" ELSE @]
           /\ UNCHANGED <<tpos, tcolor>>
Stop(i) == /\ active[i]
           /\ active' = [active EXCEPT ![i] = FALSE]
           /\ UNCHANGED <<color, tpos, tcolor>>
System == Probe \/ \E i \in Node \ {0} : Pass(i)
Next == System \/ \E i \in Node : Send(i) \/ Stop(i)
Spec == Init /\ [][Next]_vars /\ WF_vars(System)
detected == tpos = 0 /\ tcolor = "white" /\ color[0] = "white" /\ ~active[0]
Abs == INSTANCE RefinesAbs
Refinement == Abs!Spec
Liveness == (\A i \in Node : ~active[i]) ~> detected
\* not satisfied: a step that detects termination is no Stop or Wake
NoDetect == [][\/ \E i \in Abs!Node : Abs!Stop(i)
               \/ \E i, j \in Abs!Node : Abs!Wake(i, j)]_Abs!vars
\* not satisfied: a node may stay active forever
StopFair == Abs!StopSpec
=============================================================================
