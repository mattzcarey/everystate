---
"everystate": patch
---

Less memory for temporal properties that are checked on kept states (`P => F`, a property with an action, fairness with a `CONSTRAINT` or of an instance): the graph of steps is held once instead of twice (not with `-dump`, `TLCGet("level")` in a property, or a safety-shaped property without fairness). Results and output are unchanged.
