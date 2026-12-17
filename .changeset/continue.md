---
"everystate": patch
---

`-continue` works as in TLC: every violation of an invariant or an action property is printed (with several workers, at the end of its level) and the search goes on, so `-dump` writes the whole graph (#145; thanks to @vinayshah1998). **If you pass `-continue` already, check your scripts.** It was ignored, so a violation ended the run with exit status 12 or 13. Now, as in TLC, a run that only has such violations ends with "No error has been found" and **exit status 0**, and one that only a violation used to stop (`-simulate` without `num=`, an infinite state space) does not end. To fail on a violation, drop the option, add `-json` (the result and the exit status are those of the first violation) or use `everystate test`.
