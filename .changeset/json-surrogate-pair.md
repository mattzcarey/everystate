---
"everystate": patch
---

`JsonDeserialize` and `ndJsonDeserialize` read two `\u` escapes that are the halves of a pair (`"\ud83d\ude00"`) as the one character they stand for, as TLC does. Each half was read as U+FFFD, so the string was not equal to the same character written as it is. CONFORMANCE.md now lists the JSON that TLC's reader (Gson) accepts and everystate refuses: single quotes, names without quotes, `;`, `=`, `=>` and `NaN`.
