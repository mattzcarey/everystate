//! Finds the plans that a prime behind a local name would make wrong; `compile` drops them.
//!
//! The compiler goes by the text of an expression (`level_of`, `primeless`), where a parameter or a LET
//! name counts as a constant, also `a` in `LET a == x'`. Three things it does can then be wrong:
//! 1. It keeps a value that reads the next state, while the action goes on to choose another one:
//!    `LET a == x'  b == {a} \subseteq S IN x' \in T /\ y' = b`.
//! 2. It gives a fallback the value of a name that is then primed (`build`):
//!    `Op(q) == LET b == q' IN q > 0 /\ y' = ({b} \subseteq S)`.
//! 3. It takes `\A` for a condition, and the body assigns: `LET A(i) == x' = i IN \A i \in S : A(i)`.
//!
//! Nothing here changes a plan. A doubt counts against it, but a prime behind a name is not enough: the
//! tree-walker can be far slower, and keeps no value of a recursive function that reads the state.
use super::{primeless, ArgBd, Sc, ScK};
use crate::ast::*;
use crate::intern::Name;
use crate::modules::{for_children, level_of, Def};
use std::collections::HashSet;
use std::rc::Rc;

/// In how many ways a part of an action may assign variables, each time it is entered.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub(super) enum Assigns {
    Nothing,
    OneWay,
    ManyWays,
}
impl Assigns {
    /// For an assignment, or an action left to the tree-walker (`Evaluator::enumerate`).
    fn of(n: N, sc: &Rc<Sc>) -> Assigns {
        match &n.e {
            E::Op(K::Imp, a) => Assigns::of(&a[1], sc),
            E::Op(K::And, a) => a.iter().map(|c| Assigns::of(c, sc)).fold(Assigns::Nothing, Ord::max),
            E::Op(K::Not | K::Ne | K::NotIn | K::Eqv, _) => Assigns::Nothing,
            E::Op(K::Eq | K::In | K::Subseteq, a) if !assignable((&a[0], sc)) => Assigns::Nothing,
            E::Op(K::Eq | K::Unchanged, _) => Assigns::OneWay,
            E::App { r, .. } if matches!(r.get(), Res::Def(d) if d.resolved().builtin.get().is_some()) => Assigns::Nothing,
            _ if level([(n, sc)]) < 2 => Assigns::Nothing,
            _ => Assigns::ManyWays,
        }
    }
}

/// What is noted while one plan is compiled.
#[derive(Default)]
pub(super) struct Primes {
    /// the most that the parts so far of the action being compiled assign (None: it has no parts)
    pub parts: Option<Assigns>,
    /// the expressions the tree-walker may evaluate with values the plan has kept
    pub shared: Vec<(N, Rc<Sc>)>,
    /// the scopes of the actions that assign in many ways
    choosing: Vec<Rc<Sc>>,
    forall_assigns: bool,
}

impl Primes {
    /// The action `n` has been compiled. `before`: what was taken out of `parts` before it was.
    pub fn action(&mut self, n: N, sc: &Rc<Sc>, before: Option<Assigns>) {
        let assigns = match (self.parts, &n.e) {
            (None, _) => Assigns::of(n, sc),
            (Some(Assigns::Nothing), _) => Assigns::Nothing,
            (Some(_), E::Op(K::Or, _) | E::Quant { .. }) => {
                self.forall_assigns |= matches!(n.e, E::Quant { forall: true, .. });
                Assigns::ManyWays
            }
            (Some(most), _) => most,
        };
        if assigns == Assigns::ManyWays {
            self.choosing.push(sc.clone());
        }
        self.parts = before.max(Some(assigns));
    }

    /// May the plan be wrong? To be asked when it is complete and still held (see `Local::kept`).
    pub fn hazard(&self) -> bool {
        let mut seen = HashSet::new();
        let stale = level(self.choosing.iter().flat_map(locals).filter(|l| l.kept && seen.insert(l.id)).map(|l| l.expr)) >= 2;
        // (all of them together first: that is one walk, and nearly always the answer)
        let primed = primes_kept(&self.shared) && self.shared.chunks(1).any(primes_kept);
        stale || primed || self.forall_assigns
    }
}

/// An expression and its scope.
type Expr<'a> = (N, &'a Rc<Sc>);
/// A parameter of an inlined definition, or a LET definition: a name for an expression.
struct Local<'a> {
    id: *const Sc,
    name: Name,
    expr: Expr<'a>,
    param: bool,
    /// compiled code uses the name, and keeps its value in a slot
    kept: bool,
}
fn locals(sc: &Rc<Sc>) -> impl Iterator<Item = Local<'_>> {
    // (the scope of a LET's definitions; those the action starts from are taken as one LET)
    let (mut group, mut in_root) = (sc, false);
    std::iter::successors(Some(sc), |s| s.next.as_ref()).filter_map(move |s| match &s.k {
        // (every compiled use holds a reference to `ce`)
        ScK::Arg { name, node, sc, bd: ArgBd::ByName { ce, cache, .. } } => Some(Local { id: Rc::as_ptr(s), name: *name, expr: (node, sc), param: true, kept: cache.is_some() && Rc::strong_count(ce) > 1 }),
        ScK::OpArg { name, node, sc } => Some(Local { id: Rc::as_ptr(s), name: *name, expr: (node, sc), param: true, kept: false }),
        ScK::Let { d, ce, head, root, .. } => {
            if !in_root && (*head || *root) {
                (group, in_root) = (s, *root);
            }
            Some(Local { id: Rc::as_ptr(s), name: d.name, expr: (&d.body, group), param: false, kept: matches!(*ce.borrow(), Some((_, true, _))) })
        }
        _ => None,
    })
}
/// The local names that the expressions use, and those that these use. `enabled`: also inside ENABLED.
fn used_by<'a>(exprs: impl IntoIterator<Item = Expr<'a>>, enabled: bool) -> Vec<Local<'a>> {
    let mut todo = Vec::from_iter(exprs);
    let (mut used, mut seen) = (vec![], HashSet::new());
    while let Some((n, sc)) = todo.pop() {
        match &n.e {
            E::Op(K::Enabled, _) if !enabled => continue,
            E::App { name, r, .. } if matches!(r.get(), Res::Local) => {
                for l in locals(sc).filter(|l| l.name == *name && seen.insert(l.id)) {
                    todo.push(l.expr);
                    used.push(l);
                }
            }
            _ => {}
        }
        for_children(n, &mut |c| todo.push((c, sc)));
    }
    used
}
/// The highest level of the expressions and of what their local names stand for.
pub(super) fn level<'a>(exprs: impl IntoIterator<Item = Expr<'a>>) -> i8 {
    let mut own = 0;
    let used = used_by(exprs.into_iter().inspect(|e| own = own.max(level_of(e.0))), false);
    used.iter().map(|l| level_of(l.expr.0)).fold(own, i8::max)
}
/// Does a local name used in `e` stand for something that reads the next state?
pub(super) fn reads_next(e: N, sc: &Rc<Sc>) -> bool {
    used_by([(e, sc)], true).iter().any(|l| level_of(l.expr.0) >= 2)
}
/// May the left side `e` be a primed variable, or a name for one (`Evaluator::target_var`)?
pub(super) fn assignable(mut e: Expr) -> bool {
    for _ in 0..100 {
        match &e.0.e {
            E::App { name, args, r, .. } if args.is_empty() => match &Vec::from_iter(locals(e.1).filter(|l| l.name == *name))[..] {
                [] => return level_of(e.0) >= 2,
                [l] if matches!(r.get(), Res::Local) => e = l.expr,
                _ => return true,
            },
            other => return matches!(other, E::Op(K::Prime, _) | E::Let { .. }),
        }
    }
    true
}
/// May the tree-walker, evaluating `exprs`, take a value that the plan has kept for that in another state?
fn primes_kept(exprs: &[(N, Rc<Sc>)]) -> bool {
    let exprs = exprs.iter().map(|(n, sc)| (*n, sc));
    let used = used_by(exprs.clone(), true);
    let kept = |param| level(used.iter().filter(|l| l.kept && l.param == param).map(|l| l.expr));
    let mut seen = HashSet::new();
    // (the value of a LET definition is not used under a prime, but it is inside ENABLED, which has a
    // next state of its own)
    (kept(true) >= 1 || kept(false) >= 2) && exprs.chain(used.iter().map(|l| l.expr)).any(|(n, _)| primes_local(n, false, &mut seen))
}
/// Is there a local name under a prime or ENABLED, in `n` or in a definition it reaches? `under`: `n` is under one.
fn primes_local(n: N, under: bool, seen: &mut HashSet<*const Def>) -> bool {
    fn def(d: &'static Def, seen: &mut HashSet<*const Def>) -> bool {
        // (an instance keeps the body that the configuration replaces, and may prime its own parameters)
        seen.insert(d)
            && (d.over.get().is_some_and(|o| def(o, seen))
                || d.body.get().is_some_and(|b| primes_local(b, false, seen))
                || d.inst.as_ref().is_some_and(|i| {
                    let under = i.nparams > 0 && !i.orig.body.get().is_some_and(|b| primeless(b, &mut HashSet::new()));
                    def(i.orig, seen) || i.substs.iter().any(|s| primes_local(s.e, under, seen))
                }))
    }
    let mut found = match &n.e {
        E::App { r, .. } => match r.get() {
            Res::Def(d) => def(d, seen),
            Res::Decl(d) => d.subst.get().is_some_and(|d| def(d, seen)),
            Res::Local | Res::None => under,
        },
        _ => false,
    };
    let under = under || matches!(n.e, E::Op(K::Prime | K::Unchanged | K::Enabled | K::Cdot | K::BoxAct | K::AngleAct, _));
    for_children(n, &mut |c| found = found || primes_local(c, under, seen));
    found
}
