---
"everystate": patch
---

The WebAssembly fallback of the `everystate` command (platforms without a prebuilt binary) refuses the options it does not have, naming the option, with exit status 1. It used to go on without them: `everystate -simulate num=3 -depth 5 Spec.tla` ran the whole check and could report a violation that the simulation asked for does not find, and the value of an ignored option could be taken for the specification. `-json` is accepted, since JSON is what it prints.
