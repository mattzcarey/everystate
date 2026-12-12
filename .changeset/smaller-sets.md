---
"everystate": patch
---

Less memory for explicit sets: what a set computes about itself on first use (the elements of a symbolic set, the shape of the functions over it) is allocated only when it is asked for, so a set takes 56 bytes instead of 88. PaxosCommit (1,321,761 states) with one worker peaks at 452 MB instead of 486 MB (-7%). Results are unchanged.
