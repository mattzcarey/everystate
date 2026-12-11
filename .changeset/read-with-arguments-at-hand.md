---
"everystate": patch
---

`var[a][b]` is read faster when the arguments are constants of the action or bound variables, as `p` and `q` are in `network[q][p]` under `\E p, q \in Proc`, and `var[a]` when `a` is such a constant: the element is taken where the state has it, without a call and a copy for each argument. MCLamportMutex with `maxClock = 4` (70,472 states) takes 7.5% fewer instructions with one worker (4.49 to 4.15 billion). With four workers, where the count varies by a few percent from run to run, this and the faster `x # <<>>` together take about a tenth fewer (6.6 to 6.9 billion before, 6.05 to 6.10 after).
