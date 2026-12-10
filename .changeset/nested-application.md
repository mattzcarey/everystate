---
"everystate": patch
---

`var[a][b]`, such as MCLamportMutex's `clock[p][q]`, now reads the element where the state holds it instead of copying `var[a]` first. MCLamportMutex (724,274 states, one worker) runs with 6% fewer instructions (9.9 s to 8.9 s, with the change to the memos; 10.6 s before both); results are unchanged.
