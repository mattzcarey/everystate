---
"everystate": patch
---

The debugging variable EVERYSTATE_DEBUG_ASSUMES is removed. With it set, a false ASSUME was only listed on standard error and the run went on to "No error has been found" with exit status 0; a false assumption now always ends the run with status 10.
