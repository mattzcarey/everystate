---
"everystate": patch
---

Faster search where most actions of a state are not enabled (a PlusCal algorithm, whose actions each start with `pc[self] = "lbl"`; message passing, whose actions start with a channel that is not empty and the type of its first message): the conditions an action starts with are tested on the state before the action's compiled plan is run. MCLamportMutex (724,274 states) with one worker: about 6.8 s to 5.6 s (best of 7, old and new in turn; between 17% and 29% over runs on a busy machine), and 24% fewer instructions with maxClock = 4 (4.15 to 3.16 billion); MCbtree 25% fewer instructions, MCBakery 12%. Queue takes 2% more instructions. Results are unchanged.
