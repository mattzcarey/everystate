---
"everystate": patch
---

In `\E m \in msgs : m.type = "phase2a" /\ ...` and `{m \in msgs : m.type = "phase2a" /\ ...}`, a message of another type is now passed over before it is bound, instead of the body being started for it. PaxosCommit runs with 5.5% to 7.7% fewer instructions on smaller configurations (67,000 and 101,437 states, one worker); results and error reports are unchanged.
