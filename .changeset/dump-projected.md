---
"everystate": patch
---

New `-dump projected:VAR FILE`: writes the state graph merged on the values of one variable to `FILE.json` (`{"variable", "initial", "edges": [{"from", "to", "actions"}]}`), for diagrams of a lifecycle that follow the spec. Only steps that change the variable are edges, each with the actions that take it; a variable that holds a tuple in every state merges slot by slot; the output is sorted and the same with any number of workers. From JavaScript, `check({ ..., graph: 'lifecycle' })` returns the same object as `graph`. On a model of 1.33 million states the check takes 3.2 s, with `-dump projected:lifecycle` 7.6 s, and with `-dump dot,actionlabels` 3 min 5 s (a 1.5 GB file).
