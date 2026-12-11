---
"everystate": patch
---

`Tail` and `SubSeq` treat a string as TLC does. `Tail("abc")` is `"bc"` (it was an error), and `SubSeq` of a string no longer clamps its bounds: `SubSeq("abc", 0, 2)` and `SubSeq("abc", 1, 4)` are the errors TLC reports. `SubSeq` also names the argument TLC names when the second one is past the end (`SubSeq(<<1, 2>>, 3, 5)`: the second argument, it said the third).
