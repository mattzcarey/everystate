---
"everystate": patch
---

WebAssembly: a check that the module gives up on (a trap, for example `unreachable` when an allocation of 2.3 GB fails) is reported as "The check was stopped by a WebAssembly trap (unreachable): it ran out of memory, or this is an internal error of everystate" and no longer as "Stack overflow ... Re-run with a larger stack", which is now said only when the JavaScript stack ran out; when the 64 MiB stack inside the module runs out (under `checkAsync`), the message says that. A check whose memory grows past 2 GiB keeps its verdict and its `Print` output: the wrapper read an address up there as a negative number and failed with a `RangeError`.
