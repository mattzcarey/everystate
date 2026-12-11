---
"everystate": patch
---

The message of a CHOOSE that finds no element (or has no set) ends with the line that says where the CHOOSE is, as TLC's does: `line 3, col 15 to line 3, col 36 of module M`. `TLCExt!AssertError` compares the whole message, so its verdict was the opposite of TLC's both ways: an expected string with the line was refused and one without it accepted. `Max` and `Min` of FiniteSetsExt on the empty set name the line of their definition, as in TLC. The upstream CommunityModules specs FiniteSetsExtTests, FunctionsTests and RelationTests now pass and are enforced by the test suite.
