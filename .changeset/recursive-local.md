---
"everystate": patch
---

An operator declared `RECURSIVE` and then defined `LOCAL` (`RECURSIVE F(_)` followed by `LOCAL F(n) == ...`) can be used by a module that extends or instantiates its module, as in SANY, which ignores the `LOCAL` of such a definition. Before, the extending module failed with `Unknown operator`.
