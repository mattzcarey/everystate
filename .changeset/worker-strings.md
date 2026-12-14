---
"everystate": patch
---

`-workers N` no longer crashes now and then (`index out of bounds` in a worker) on a specification that makes new strings during the search (`ToString`, `\o`): a worker that had made a string before the sequential search did kept using its own id for it, which reached the other workers. A worker that has made a string of its own now hands back everything else it evaluates in that level: the memo of a recursive function could give it its own id for a string, ordered differently from the sequential search, and a few states could be wrong (`CHOOSE` over such strings). The line "The search continues with 1 worker instead of N: ..." no longer depends on how long the search took: it is printed when the reason holds at a level of at least 512 states, and not for the smaller levels that go to the workers once the search has run for 50 ms.
