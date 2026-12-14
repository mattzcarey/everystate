---
"everystate": patch
---

Large models take less memory: the fingerprint set grows when 3/4 full once it has 16M slots (half full below that, as before), gives the memory of the old table back a segment at a time as it grows instead of holding both tables at once, and has no id array when the search never asks for ids. A 10.3M-state TwoPhase peaks at 560 MB instead of 722 MB with one worker and at 859-894 MB instead of 994-1069 MB with four, in about the same time (2% slower with one worker, 24.0 s instead of 23.4 s, and as fast with four: medians of 10 interleaved runs); results are unchanged, and models of up to 1.7M states are as fast as before (within 2%, medians of 11 interleaved runs).
