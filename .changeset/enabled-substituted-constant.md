---
"everystate": patch
---

`ENABLED`, `WF` and `SF` of an instantiated module whose variable is replaced by a constant (`INSTANCE M WITH v <- 0`, `v <- C` for a constant `C`, or a constant of the same name) give TLC's verdict. Inside such an `ENABLED` a primed `v` is the module's own variable, as it already was when an expression of the outer variables is substituted; for a constant it was the constant, so `ENABLED (v' = 1)` was false where TLC finds it true, and a violated `WF_v` or `SF_v` went unreported.
