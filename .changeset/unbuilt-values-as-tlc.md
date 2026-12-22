---
"everystate": patch
---

Function constructors and `UNION` are evaluated where TLC evaluates them:

- An error in the body of a function constructor is reported when only the `DOMAIN` of the function is needed (`DOMAIN [i \in S |-> e]`, `VariantTag`). It was missed.
- A function constructor in a tuple, record or set that an application does not reach is no longer an error: `<<1, [i \in S |-> e]>>[1]` is 1 whatever `e` is.
- `UNION` of a set that holds `Int` or another infinite set next to a finite one fails only where its elements are needed, and `UNION {{Int, {1}}}` fails at once.
- A function can be applied to `SUBSET Int` and `SUBSET Nat`.
