---- MODULE EnabledSubstMid ----
\* EnabledSubst through a second instance: its v is this module's a, for which a constant is substituted
\* in turn (issue 140). ENABLED written here cuts off a and so sees J!Step as a' = 1.
VARIABLE a
J == INSTANCE EnabledSubst WITH v <- a, w <- 0
CanJ == ENABLED J!Step /\ ENABLED (a' = 1)
FairJ == WF_a(J!Step)
====
