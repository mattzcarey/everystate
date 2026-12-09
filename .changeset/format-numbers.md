---
"everystate": patch
---

A format with a width, precision or argument index too large for a Java int (`%18446744073709551615s` in an ALIAS `_format`, a `CSVWrite` template or an `IOExecTemplate` command) ends with the exception TLC reports, `IllegalFormatWidthException: -2147483648` and the like, and TLC's exit status. Before, everystate crashed with a capacity overflow.
