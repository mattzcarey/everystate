---
"everystate": patch
---

Where the interpreter evaluates `x \in S` and `S` is a constant set written in place (`args \in {<<k>> : k \in Keys} \union {<<k, v>> : k \in Keys, v \in Vals} \union {NIL}`), the set is built once and not in every state, as it already was when `S` had a definition of its own. This is what simulation and whatever is not compiled run on: kvstore with `-simulate num=2000 -depth 50` takes 1.65 G instructions where it took 3.99 G, and 0.18 s where it took 0.44 s. A set is kept only when it has no variable, no name bound around it and no operator with an effect such as `PrintT` or `RandomElement`, and when making it read no register (`TLCGet` in a definition) and left nothing in it to be evaluated later. Exhaustive checks on compiled plans are unchanged (MCBakery and GameOfLife within 0.001% of their instruction counts, MCLamportMutex 0.09% above: 43.73 G against 43.70 G).
