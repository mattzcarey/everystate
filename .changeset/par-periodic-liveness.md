---
"everystate": patch
---

With more than one worker, a liveness check made during the search could stop with "the identifier ... is either undefined" when a property had `<<A>>_v` (for example `[]<><<A>>_s`), where one worker reported the violation. The check now has every state its steps lead to.
