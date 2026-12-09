---
"everystate": patch
---

`<<A>>_v` in a temporal property, and the action of WF and SF, are evaluated as TLC evaluates them: `v` first, and `A` only on a step that changes `v`. A property such as `<>~<>(<<CASE b -> FALSE>>_b)` no longer stops with an error on a stuttering step where TLC finds none, and an error in `A` on a step that the check of the graph does not need is reported as TLC reports it.
