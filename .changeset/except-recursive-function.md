---
"everystate": patch
---

`[f EXCEPT ![k] = v]` on a recursive function over a set that is not enumerated (`f[n \in Nat] == ...`) no longer changes what `f` calls inside its own definition. With `g == [f EXCEPT ![0] = 5]` and a factorial `f`, `g[3]` was 30 and then `f[3]` was 30 too if `g[3]` was evaluated first; both are 6, as in TLC.
