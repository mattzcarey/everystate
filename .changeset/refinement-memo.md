---
"everystate": patch
---

A refinement property (`PROPERTY TDSpec` with `TD == INSTANCE SyncTerminationDetection` and `TDSpec == TD!Spec`) is checked about as fast as its parts: the step memo of `[][TD!Next]_TD!vars` remembers what the instance substitutes for a variable by its value where that reads two variables or more, instead of by all the variables it reads, and it is asked also where the states are kept for the fairness of the instance, where the property was evaluated on every step. EWD840 with N = 7 (172,286 states) takes 1.9 s instead of 21.2 s with one worker and 1.7 s instead of 6.6 s with four, `[][TD!Next]_TD!vars` alone 1.6 s instead of 11.7 s (medians of 5 interleaved runs); results and output are unchanged.
