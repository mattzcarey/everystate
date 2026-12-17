---
"everystate": patch
---

`-Xmx<size>`, which was ignored, now limits the memory of a check, on the command and in `everystate java`: a run that needs more ends with TLC's "Java ran out of memory" and exit status 255 instead of exhausting the machine. Without the option there is still no limit. **If you already pass `-Xmx`, check its size:** TLC moves states to disk and everystate does not, so a size that is enough for TLC can now stop a run that used to finish, and a size the JVM refuses (`-Xmx4gb`) is now refused too.
