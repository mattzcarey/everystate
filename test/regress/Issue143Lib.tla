---- MODULE Issue143Lib ----
\* issue 143: SANY makes an operator declared RECURSIVE when it reads the declaration, and never LOCAL;
\* a LOCAL on its definition is ignored, so F, G and f are exported. H is local.
EXTENDS Naturals
RECURSIVE F(_), G(_), f
LOCAL F(n) == IF n = 0 THEN 0 ELSE 1 + G(n - 1)
LOCAL G(n) == IF n = 0 THEN 0 ELSE 1 + F(n - 1)
LOCAL f[n \in 0..5] == IF n = 0 THEN 0 ELSE 1 + f[n - 1]
LOCAL H == 1
====
