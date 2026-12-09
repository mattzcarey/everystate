---- MODULE TLCCache ----
\* TLC scopes TLCCache by the level SANY gives the expression in its own module. A constant one keeps
\* its first value for the run, per value of the closure, whatever a parameter or a constant of an
\* instance in it stands for, and `2 * x` is constant to SANY (TLC's Naturals has a * b == TRUE).
\* Any other is evaluated where it is used: in each state, primed too, and in each step.
EXTENDS Naturals, TLCExt
VARIABLE x
Op(p) == TLCCache(p, {})
ByParam == Op(x)
C(k) == TLCCache(k * 10, k)
I == INSTANCE TLCCacheInner WITH c <- x
Twice == TLCCache(2 * x, {})
Map == TLCCache(x + x, {})
Init == x = 0
Next == x < 3 /\ x' = x + 1 /\ TLCCache(x', {}) = x + 1 /\ Map' = Map + 2
Inv == /\ ByParam = 0
       /\ I!Get = 0
       /\ C(x) = x * 10
       /\ Twice = 0
       /\ Map = 2 * x
       /\ LET y == x IN TLCCache(y, {}) = x
Prop == [][Map' = Map + 2]_Map
====
