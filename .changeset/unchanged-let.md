---
"everystate": patch
---

`UNCHANGED` of an expression other than a variable or a tuple now gives what TLC gives: `UNCHANGED (LET y == x IN y)` keeps `x` as it is instead of stopping with "the identifier x is either undefined", and `UNCHANGED Op(x)` (an operator with arguments) or `UNCHANGED I!T` (an instance's tuple) is evaluated in the next state, which fails as in TLC where `x` has no value yet.
