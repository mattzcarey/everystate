---
"everystate": patch
---

Checking is faster where the evaluation was still interpreted. Among the TLA+ Examples, 10 models run at least 1.4 times as fast as before, with the same results: Huang, SlidingPuzzles, MCFlashWithMutexLive and Disruptor 1.4 to 1.7 times, MCLiveWriteThroughCache and ReadersWriters about twice or more. Now compiled:

- `ENABLED`, and the conditions of fairness and temporal properties
- operators and `LAMBDA`s passed to operators, such as `FoldSet`, `FoldFunction` and `SelectSeq`
- the conditions of filters over large sets, `{t \in SUBSET S : ...}`
- the values of initial states, assumptions and constant definitions
- sets of records, functions of several names, and constants replaced by the configuration inside other expressions
