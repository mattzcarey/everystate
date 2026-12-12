---
"everystate": patch
---

A check of temporal properties keeps each value of a predicate in a state or step in two bits instead of a byte: on a model of 1.27 million states and 6.5 million steps, 258-260 MB to 201-209 MB resident at the peak with one worker (`-lncheck final`), and EWD840 with N = 8 from 208 MB to 165 MB.
