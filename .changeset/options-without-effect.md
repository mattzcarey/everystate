---
"everystate": patch
---

`-maxSetSize N` is no longer swallowed: its value is checked as TLC checks it (TLC's messages, exit status 1) and a warning says that it changes nothing here, where a model that TLC stops at the bound seemed to pass with it. With `-json` the warnings for unsupported options (`-continue`, `-maxSetSize`, ...) were not printed at all; they are now the array `warnings` of the result, which is absent when there is none. `-config` and `-dump` without a value are errors, as in TLC, instead of the default configuration and no dump.
