---
"everystate": patch
---

The graph a check of temporal properties keeps holds the action of each step in one byte where the specification has at most 255 actions (two up to 65,535) instead of four: on a model of 1.27 million states and 6.5 million steps, 276 MB to 258 MB resident at the peak with one worker.
