---
"everystate": patch
---

With more than 65,536 actions (for example `\E i \in 1..70000 : A(i)`), the step cache could give a state the successors of another action, which changed the states generated or reported a false deadlock. Each action's units are now numbered apart.
