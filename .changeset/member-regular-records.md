---
"everystate": patch
---

Faster PaxosCommit: the step cache answers whether a message record is in the set of messages sent (of at most 128 records) by finding the record's interned node among the set's elements, where no comparison among them can fail, instead of searching the sorted set by comparing records. PaxosCommit (2 resource managers, 3 acceptors, ballots 0..1) with one worker: 24.2 s to 21.6 s (best of 7, interleaved); 12.5% fewer instructions on a smaller configuration. Sets or records of other kinds, and longer sets, are searched as before, so a comparison TLC refuses is still refused.
