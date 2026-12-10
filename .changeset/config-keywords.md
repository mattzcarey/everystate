---
"everystate": patch
---

The configuration file is read more strictly, as TLC reads it: INIT, NEXT, SPECIFICATION, SYMMETRY, VIEW, ALIAS or CHECK_DEADLOCK given twice ("The keyword X appeared twice."), CHECK_DEADLOCK followed by anything but TRUE or FALSE, and a module name in `c = [M] v` that is not closed with `]` are errors with exit status 151. They used to be accepted: the last value won, and `CHECK_DEADLOCK true` silently turned deadlock checking off.
