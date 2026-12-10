---- MODULE ConOut ----
\* A CONSTRAINT and an invariant that fails only in a state outside it, after many states
EXTENDS Naturals, Sequences
VARIABLES queue, received
Items == {"a", "b", "c"}
Init == queue = <<>> /\ received = <<>>
Produce(item) == Len(queue) < 3 /\ queue' = Append(queue, item) /\ UNCHANGED received
Consume == queue # <<>> /\ received' = Append(received, Head(queue)) /\ queue' = Tail(queue)
Next == (\E item \in Items : Produce(item)) \/ Consume
Bounded == Len(received) <= 4
Inv == Len(received) <= 4 \/ received[1] # "c" \/ Len(queue) < 2
Inv2 == Len(received) <= 5
====
