---
"everystate": patch
---

A check of a small model starts and ends faster and takes less memory: the step cache's tables and the fingerprint set start small and grow as they fill (instead of 7 MB zeroed on every run), the process ends without tearing its memory down once its output is written. Counter takes 3.7 ms instead of 5.4 ms and 14 MB instead of 20 MB per process, TwoPhase 4.6 ms instead of 6.3 ms; results are unchanged, and larger models are as fast as before (within 2.5%, medians of 12 interleaved runs).
