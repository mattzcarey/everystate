---
"everystate": patch
---

Temporal properties, assumptions and `DOMAIN` follow TLC in more cases, which changes the verdict or the exit status of some models:

- An `ASSUME` or `AXIOM` that is not of constant level (`ASSUME TRUE \/ x = 0` with a variable `x`) is refused when the modules are read (exit status 150), as by SANY. It was evaluated, and accepted where its value did not depend on the state.
- In a temporal property, `\E` over an empty set is `FALSE`, `\A` over one is `TRUE`, and an `IF` whose condition is constant is the branch it chooses, also where the formula has no temporal operator: `(\E q \in {} : x = q) ~> P` no longer evaluates `P`, which could stop with a false error.
- An evaluation error in a constant part of a property (`(x = 5 /\ Head(<<>>) = 1) ~> P`) is reported whether or not that part is reached. It could be missed.
- A property is no longer refused for an operator argument that is only passed on to operators that do not use it, or is used in a `LET` definition that is not.
- An error in the body of a function constructor is reported when the `DOMAIN` of the function is asked for through a parameter, a `LET` name or a constant definition (`[t \in S |-> VariantTag(v)][1]`). It was missed when the evaluation was repeated.
