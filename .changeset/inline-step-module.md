---
"everystate": patch
---

A step written inline in `Spec` (such as `\E i \in S : x' = i` in `[][Up \/ \E i \in S : x' = i]_x`) is located in the module that defines `Spec`, as in TLC, when the root module extends that module: in the trace, in the `-coverage` report and in `TLCGet("spec").actions`. Before, the root module was named, with the line and columns of the other module.
