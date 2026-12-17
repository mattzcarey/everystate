---- MODULE Past ----
EXTENDS Naturals, FiniteSets, TLC, TLCExt
CONSTANT P
VARIABLES x, s
Init == x = 0 /\ s = {}
Inits == (x \in 0..2 \/ x = 1) /\ s = {}
Inc == x < 2 /\ x' = x + 1 /\ UNCHANGED s
Wrap == x' = (x + 1) % 3 /\ UNCHANGED s
Add(p) == p \notin s /\ s' = s \cup {p} /\ UNCHANGED x
Bad == x = 2 /\ x' = (CHOOSE v \in {} : v > x) /\ UNCHANGED s
Grow == Inc \/ \E p \in P : Add(p)
Next == Grow \/ Wrap
Fails == Next \/ Bad
Spec == Init /\ [][Next]_<<x, s>> /\ WF_x(Wrap)

NotOne == x # 1
Low == NotOne /\ x < 2
Few == Cardinality(s) < 2
Loud == x = 1 => ~PrintT(s)
Up == [][x' > x]_x
Even == [][x' % 2 = 0]_x
Ratio == [][x' # x => 2 \div x' > 0]_x
Zero == x = 0
Often == []<>(x = 1)
Never == <>(x = 3)

Shallow == TLCGet("level") < 4
Sym == Permutations(P)
View == <<x, Cardinality(s)>>
Alias == [now |-> x, then |-> x']
Counts == [x |-> x, distinct |-> TLCGet("distinct")]
Post == PrintT(<<TLCGet("distinct"), CounterExample.state>>)
Small == TLCGet("distinct") < 3
====
