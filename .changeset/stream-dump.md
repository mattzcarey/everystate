---
"everystate": patch
---

`-dump` and `-dump dot` write their file as the text is made instead of putting it together in memory first, and `-dump dot` no longer slows down with the square of the number of states in a level. The files are the same. While a dump is written it is called `NAME.part` (unless `NAME` is a symbolic link or a pipe, or cannot be renamed), so a run that is stopped meanwhile leaves no `NAME`.
