---
"everystate": patch
---

A function of the state that is applied many times in one state, such as GameOfLife's `sc[<<x, y>> \in ..]`, is evaluated once per argument in that state. GameOfLife (65,536 states, one worker): 20.6 to 12.0 billion instructions, about 40% less time.
