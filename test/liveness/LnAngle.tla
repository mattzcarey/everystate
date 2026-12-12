---- MODULE LnAngle ----
EXTENDS Naturals
VARIABLES s, b
vars == <<s, b>>
Init == s = 0 /\ b = 0
A == s < 30 /\ s' = s + 1 /\ b' = b
B == s < 30 /\ s' = s + 2 /\ b' = b
Next == A \/ B
Spec == Init /\ [][Next]_vars
Prop == []<><<A>>_s
====
