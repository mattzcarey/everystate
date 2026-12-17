---- MODULE Mapped ----
\* f takes the same values in every turn, so a mapping of f is known long before the last one.
EXTENDS Naturals, FiniteSets, TLC
---- MODULE Inner ----
VARIABLE w
Val == w
====
---- MODULE Abs ----
VARIABLE v
Val == v
Both == <<v, v'>>
Step == v' = v + 1 \/ v' = 0
Safe == v = 0 /\ [][Step]_v
Reaches(n) == WF_v(v < n /\ v' = v + 1)
J == INSTANCE Inner WITH w <- v + 1
Above == [][J!Val = v + 1 /\ J!Val' = v' + 1]_v
====
VARIABLES f, turn, s
vars == <<f, turn, s>>
Init == f = <<0, 0>> /\ turn = 0 /\ s = {1, 2}
Set == \E i \in 1..2 : f[i] = 0 /\ f' = [f EXCEPT ![i] = 1] /\ UNCHANGED <<turn, s>>
Reset == f = <<1, 1>> /\ turn < 3 /\ f' = <<0, 0>> /\ turn' = turn + 1 /\ s' = IF turn = 1 THEN 1..2 ELSE {1, 2}
Spec == Init /\ [][Set \/ Reset]_vars /\ WF_vars(Set)

count == Cardinality({i \in 1..2 : f[i] = 1})
I == INSTANCE Abs WITH v <- count
Holds == I!Safe
Fair == I!Reaches(2)
Unfair == I!Reaches(3)
\* a second variable, read for some values of the first only
B == INSTANCE Abs WITH v <- IF count = 2 /\ turn = 3 THEN 3 ELSE count
Broken == B!Safe
E == INSTANCE Abs WITH v <- IF count = 2 /\ turn = 3 THEN f[3] ELSE count
Fails == E!Safe
RECURSIVE Sum(_, _)
Sum(g, n) == IF n = 0 THEN 0 ELSE Sum(g, n - 1) + g[n] * (1 + turn \div 3)
S == INSTANCE Abs WITH v <- Sum(f, 2)
Recursive == S!Safe
\* no function of the variables
L == INSTANCE Abs WITH v <- count + TLCGet("level")
Level == [](L!Val < 11)
\* a set that is filtered later, in the state it was made in
Z == INSTANCE Abs WITH v <- <<{t \in SUBSET {1, 2} : Cardinality(t) = count}>>
Lazy == [][({} \in Z!Both[2][1]) = (f' = <<0, 0>>)]_vars
\* equal values in two forms
F == INSTANCE Abs WITH v <- {ToString(x) : x \in {s}}
Form == [][F!Val' = F!Val]_vars
\* one expression in two contexts
P(k) == INSTANCE Abs WITH v <- count * k
Param == \A k \in 1..2 : P(k)!Safe
\* what is computed from a remembered value is no constant
Nested == I!Safe /\ I!Above /\ [][LET a == I!Val IN a # a']_vars
\* a variable that is read by a definition of the configuration
Source == f[1] * 0
Turn == turn
R == INSTANCE Abs WITH v <- count * (1 + Source \div 3)
Replaced == R!Safe
\* asked for while f changes in place and turn has no value yet
Partial == /\ f \in [1..2 -> 0..1] /\ (I!Val < 2 /\ B!Val = 1) = TRUE /\ turn = 0 /\ s = {}
           /\ [][f' \in [1..2 -> 0..1] /\ I!Val # I!Val' /\ turn' \in 2..3 /\ s' = {B!Val'}]_vars
====
