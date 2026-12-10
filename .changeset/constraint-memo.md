---
"everystate": patch
---

A CONSTRAINT is now known to hold, or not to, by the values it reads, as invariants already were: a successor whose constraints and invariants are known is not built as a state, and one outside a constraint, which is generated again and again, is no longer evaluated each time. Queue (44,044 states) runs with 7.8% fewer instructions with one worker and about 6% fewer with four, MCLamportMutex with 2.4% fewer; results are unchanged.
