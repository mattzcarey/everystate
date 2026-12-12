---- MODULE Uneven ----
EXTENDS Naturals
VARIABLES x, y, z
Init == x = 0 /\ y = 0 /\ z = <<>>
Fan == x = 0 /\ x' = 1 /\ y' \in 1..300 /\ z' = <<>>
Step == x >= 1 /\ x < 6 /\ x' = x + 1 /\ y' = y /\ z' = [i \in 1..3 |-> (y * i + x) % 7]
Next == Fan \/ Step
Inv == x < 5 \/ y # 250
Inv2 == x <= 6
====
