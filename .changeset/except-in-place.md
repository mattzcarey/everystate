---
"everystate": patch
---

An EXCEPT with several paths into the same element, such as PaxosCommit's `[aState EXCEPT ![m.ins][acc].mbal = m.bal, ![m.ins][acc].bal = m.bal, ...]`, now changes the copy its first path made in place instead of copying each level again for every path. PaxosCommit (1,321,761 states, one worker) runs with 3.5% fewer instructions; results are unchanged.
