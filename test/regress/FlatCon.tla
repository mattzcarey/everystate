---- MODULE FlatCon ----
\* A CONSTRAINT that leaves states out again and again: x + y and the length of q grow past it from
\* many states, and states inside it are met many times. A state outside is not kept, so it is new
\* each time it is met; a state inside is in the fingerprint set and needs no second look.
EXTENDS Naturals, Sequences
VARIABLES x, y, q
Init == x = 0 /\ y = 0 /\ q = <<>>
Next == \/ x' = (x + 1) % 6 /\ y' = y /\ q' = Append(q, x)
        \/ y' = y + 1 /\ x' = x /\ q' = q
        \/ x' = x /\ y' = 0 /\ q' = IF q = <<>> THEN q ELSE Tail(q)
Con == x + y < 7 /\ Len(q) <= 3
Inv == TRUE
Inv2 == ~(x = 5 /\ y = 1 /\ Len(q) = 3)
====
