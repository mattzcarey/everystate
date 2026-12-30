---
"everystate": patch
---

More models get TLC's verdict and exit status:

- A `CONSTRAINT` or `ACTION_CONSTRAINT` that is constantly `FALSE` is refused ("The constraint of Con is equal to FALSE", exit status 151). It was accepted, and cut the search to the initial states, which looked like a pass.
- `{} \subseteq 7`, `{} \cup 7`, `{} \cap 7` and `{} \ 7` are no longer errors: an empty set takes any value on the other side.
- An action can apply a function that a `LET` operator with arguments returns, `LET K(p) == [i \in S |-> p] IN K(x' = 1)[i]`. It stopped with a false error.
- In an initial predicate, a function that is applied as a condition is built first, so `[i \in {0} |-> y = i][0]` can no longer give `y` its value, and where a variable has no value yet an error for any element of the domain is reported.
- A function whose domain reads a variable, `[i \in 0..x |-> 0]`, is given the domain of the state it is applied in. A name or an argument kept the domain of the first state, which could give a false error or miss one.
- A filtered set that reads a primed variable inside an `EXCEPT` or in the domain of a function no longer gives a false error.
