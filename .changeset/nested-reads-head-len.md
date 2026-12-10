---
"everystate": patch
---

Actions that read into nested functions and sequences evaluate faster: `var[a][b]` finds `var[a]` once, and `Head` and `Len` of a sequence are computed without a call of the operator. MCLamportMutex (724,274 states): 4% fewer instructions with one worker. Results and error messages are unchanged.
