---
"everystate": patch
---

Less memory with one worker: at each level the search lets go of the values that no state still to expand is made of and keeps only the ids of their parts, four bytes each, building such a value again when it is needed. PaxosCommit (1,321,761 states) peaks at 320 MB instead of 452 MB (-29%), MCLamportMutex at 90 to 98 MB instead of 108 MB. Results are unchanged.
