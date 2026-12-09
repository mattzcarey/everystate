---
"everystate": patch
---

Sets and equalities that mix values of different kinds now give TLC's result in more cases. TLC keeps a set as written until something needs it sorted and until then finds an element by testing each in turn, so `1 \in {1, 2, <<3>>}` is TRUE and `a \in {a_1, a_2, b_1}` (an untyped model value among typed ones) is FALSE, where everystate stopped with an error; `4 \in {1, 2, <<3>>}` and `Cardinality({1, 2, <<3>>})` are errors in both. Membership, union, intersection and difference with such a set answer or fail as in TLC, and a state that holds one ends the run with TLC's exit status. Comparing a tuple or record with a function of another form fails only where TLC also fails for the two written over enumerated domains, so `(a :> 1) = (1 :> 1)` stays FALSE as in TLC (`(a :> 1) = <<1>>`, an error in TLC, is FALSE here as before). Models that do not mix kinds are unaffected.
