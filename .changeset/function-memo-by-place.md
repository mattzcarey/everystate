---
"everystate": patch
---

A function of the state over an interval of numbers, or over tuples of numbers from intervals, that is applied many times in one state (GameOfLife's `sc[<<x, y>> \in (0..N+1) \X (0..N+1)]`) keeps its values for that state in a table by argument instead of a hash map. GameOfLife (65,536 states, one worker): 12.0 to 10.5 billion instructions, about 13% less.
