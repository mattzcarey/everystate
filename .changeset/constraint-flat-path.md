---
"everystate": patch
---

Models with a `CONSTRAINT` check faster with one worker: a constraint that gives the same every time no longer keeps the search from finding successors as value ids and building a state only for a successor not seen before. MCLamportMutex (724,274 states): 12.4 s to 10.8 s and 125 to 107 MB (11 % fewer instructions with maxClock = 4). Results are unchanged.
