---
"everystate": patch
---

`[f |-> e, ...] \in S` with an explicit set now looks for the record by its field values without making it, as PaxosCommit's `Decide` does for every message it looks for. PaxosCommit runs with 2.7% to 5.4% fewer instructions on smaller configurations (67,000 to 315,845 states, one worker); results are unchanged.
