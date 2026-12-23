//! Predicates and actions without instances: before it is compiled (`compile.rs`), an expression that
//! reaches an operator of an INSTANCE, or a constant that the configuration replaces by a definition, is
//! copied with what is substituted written in.
//!
//! The tree-walker evaluates such an operator in the instance's context, where a declared name stands for
//! what is substituted for it (`Evaluator::build_env`). The compiler knows no such contexts and used to
//! leave everything behind an instance to the tree-walker. In the copy there is none: a declared name is
//! the variable or constant it was replaced by, or a definition without parameters whose body is the
//! expression (`Def::subst`), and an operator is a copy of the definition for that instance.
//!
//! The copy is used by the compiler only. The model keeps the expression as written, and that is what
//! the tree-walker evaluates when a plan fails, so errors are worded and located as before. What is not
//! understood gives no copy (None), and the tree-walker keeps the whole expression as before: an instance
//! with parameters or in a LET, a LAMBDA substituted for an operator, and ENABLED inside an instance,
//! where TLC cuts the context off.
use crate::ast::*;
use crate::eval::*;
use crate::intern::*;
use crate::modules::*;
use crate::value::Value;
use std::cell::{Cell, OnceCell, RefCell};
use std::collections::{HashMap, HashSet};
use std::rc::Rc;

/// What the declared names of an instance stand for.
struct Env {
    id: usize,
    /// (kept, so that its address, `envs`' key, is not used again)
    _ctx: Rc<Ctx>,
    map: HashMap<Name, Res>,
}
type Env0 = Option<Rc<Env>>;

pub struct Special<'a> {
    ev: &'a Evaluator,
    /// the copies are entered as actions, where `UNCHANGED e` assigns by what `e` is written as
    actions: bool,
    envs: HashMap<usize, Option<Rc<Env>>>,
    /// the environments of instances inside instances, by the substitutions and the outer one
    inner: HashMap<(usize, usize), C>,
    /// the copies of definitions, by definition and environment
    defs: HashMap<(usize, usize), Option<&'static Def>>,
    /// whether a definition needs a copy, outside an instance and inside one (`needs`)
    needs: [HashMap<usize, bool>; 2],
}

impl<'a> Special<'a> {
    pub fn new(ev: &'a Evaluator, actions: bool) -> Special<'a> {
        Special { ev, actions, envs: HashMap::new(), inner: HashMap::new(), defs: HashMap::new(), needs: Default::default() }
    }

    /// `e` in `ctx` as an expression without instances, with its context. None: it reaches none, or
    /// something here is not understood.
    pub fn of(&mut self, e: N, ctx: &C) -> Option<(N, C)> {
        let env = match base_of(ctx) {
            None => None,
            Some(b) => Some(self.env(&b)?),
        };
        if env.is_none() && !self.node_needs(e, false) && !self.ctx_needs(ctx) {
            return None;
        }
        // the local names bound around it
        let mut locals = vec![];
        let mut c = ctx.as_ref();
        while let Some(x) = c.filter(|x| !x.env) {
            locals.push(x);
            c = x.next.as_ref();
        }
        let mut out: C = None;
        for x in locals.into_iter().rev() {
            let val = match &x.val {
                Bind::Val(Value::Thunk(_) | Value::Closure(_) | Value::DefRef(_) | Value::LazyFcn(_)) => return None,
                Bind::Val(v) => Bind::Val(v.clone()),
                Bind::LetLazy { d, .. } => {
                    let d = self.let_def(d, &env)?;
                    Bind::LetLazy { body: &d.body, v: RefCell::new(Value::Undef), st: Cell::new(0), d }
                }
                Bind::LetOp(d) => Bind::LetOp(self.let_def(d, &env)?),
                Bind::LetInst(_) => return None,
            };
            out = Some(Rc::new(Ctx { name: x.name, val, next: out, base: None, env: false, let_head: x.let_head }));
        }
        let n = leak(self.node(e, &env)?);
        Some((n, out))
    }

    fn ctx_needs(&mut self, ctx: &C) -> bool {
        let mut c = ctx.as_ref();
        while let Some(x) = c {
            if let Bind::LetLazy { d, .. } | Bind::LetOp(d) = &x.val {
                if self.node_needs(&d.body, false) {
                    return true;
                }
            }
            c = x.next.as_ref();
        }
        false
    }
    /// Does `n` reach an instance or a replaced constant, or (`inside` an instance) any declared name?
    fn node_needs(&mut self, n: N, inside: bool) -> bool {
        if let E::App { r, .. } = &n.e {
            match r.get() {
                Res::Def(d) if self.def_needs(d, inside) => return true,
                Res::Decl(d) if inside || d.subst.get().is_some() => return true,
                _ => {}
            }
        }
        // (an instance in a LET: found again, and refused, by `node`)
        if matches!(&n.e, E::Let { defs, .. } if defs.iter().any(|d| matches!(d, LetDef::Inst(_)))) {
            return true;
        }
        let mut hit = false;
        for_children(n, &mut |c| hit = hit || self.node_needs(c, inside));
        hit
    }
    fn def_needs(&mut self, d: &'static Def, inside: bool) -> bool {
        let d = d.resolved();
        if d.builtin.get().is_some() {
            return false;
        }
        if d.inst.is_some() {
            return true;
        }
        let id = d as *const Def as usize;
        if let Some(&x) = self.needs[inside as usize].get(&id) {
            return x;
        }
        // Everything reachable is walked, so that definitions that reach one another get one answer.
        let mut seen: HashSet<usize> = HashSet::new();
        let mut todo = vec![d];
        let mut hit = false;
        while let (Some(d), false) = (todo.pop(), hit) {
            if !seen.insert(d as *const Def as usize) {
                continue;
            }
            fn walk(n: N, inside: bool, todo: &mut Vec<&'static Def>) -> bool {
                match &n.e {
                    E::App { r, .. } => match r.get() {
                        Res::Def(d) => {
                            let d = d.resolved();
                            if d.builtin.get().is_none() {
                                if d.inst.is_some() {
                                    return true;
                                }
                                todo.push(d);
                            }
                        }
                        Res::Decl(d) if inside || d.subst.get().is_some() => return true,
                        _ => {}
                    },
                    E::Let { defs, .. } if defs.iter().any(|d| matches!(d, LetDef::Inst(_))) => return true,
                    _ => {}
                }
                let mut hit = false;
                for_children(n, &mut |c| hit = hit || walk(c, inside, todo));
                hit
            }
            hit = d.body.get().is_none_or(|b| walk(b, inside, &mut todo));
        }
        let map = &mut self.needs[inside as usize];
        if hit {
            map.insert(id, true);
        } else {
            // (none of what it reaches needs a copy either)
            map.extend(seen.into_iter().map(|x| (x, false)));
        }
        hit
    }

    /// The environment that starts at `head`, the first of an instance's substitutions.
    fn env(&mut self, head: &Rc<Ctx>) -> Option<Rc<Env>> {
        let id = Rc::as_ptr(head) as usize;
        if let Some(e) = self.envs.get(&id) {
            return e.clone();
        }
        let e = self.make_env(head, id).map(Rc::new);
        self.envs.insert(id, e.clone());
        e
    }
    fn make_env(&mut self, head: &Rc<Ctx>, id: usize) -> Option<Env> {
        let mut map = HashMap::new();
        let mut c = Some(head);
        while let Some(x) = c {
            if !x.env {
                return None;
            }
            if !map.contains_key(&x.name) {
                let Bind::Val(v) = &x.val else { return None };
                let r = match v {
                    Value::Thunk(lz) => self.substituted(x.name, lz.e, &lz.ctx)?,
                    Value::DefRef(d) if d.base.is_none() => Res::Def(self.def(d.def, &None)?),
                    Value::DefRef(_) | Value::Closure(_) | Value::LazyFcn(_) | Value::Undef => return None,
                    v => Res::Decl(leak(Decl { is_var: false, name: x.name, arity: 0, idx: Cell::new(-1), module: x.name, value: RefCell::new(Some(v.clone())), subst: Cell::new(None) })),
                };
                map.insert(x.name, r);
            }
            c = x.next.as_ref();
        }
        Some(Env { id, _ctx: head.clone(), map })
    }
    /// What `e`, substituted for the declared name `name`, is to the copies.
    fn substituted(&mut self, name: Name, e: N, ctx: &C) -> Option<Res> {
        let env = match ctx {
            None => None,
            // (an instance in an instance; a parameter of an instance is a local name)
            Some(c) if c.env => Some(self.env(c)?),
            Some(_) => return None,
        };
        let n = self.node(e, &env)?;
        if let E::App { args, r, .. } = &n.e {
            match r.get() {
                r @ Res::Decl(_) if args.is_empty() => return Some(r),
                r @ Res::Def(d) if args.is_empty() && !builds(d) => return Some(r),
                _ => {}
            }
        }
        if matches!(n.e, E::Lambda { .. }) {
            return None;
        }
        Some(Res::Def(wrapped(name, leak(n))))
    }

    /// The definition that `d` is in `env`: itself where nothing in it depends on that.
    fn def(&mut self, d: &'static Def, env: &Env0) -> Option<&'static Def> {
        let d = d.resolved();
        if !self.def_needs(d, env.is_some()) {
            return Some(d);
        }
        if let Some(inst) = &d.inst {
            // (as `Evaluator::expand_def_via`: the operator of an instance keeps its body when the
            // configuration replaces the original)
            if inst.nparams != 0 {
                return None;
            }
            let base: C = env.as_ref().map(|e| e._ctx.clone());
            let key = (Rc::as_ptr(&inst.substs) as usize, env.as_ref().map_or(0, |e| e.id));
            let head = match self.inner.get(&key) {
                Some(c) => c.clone(),
                None => {
                    let c = self.ev.build_env(d, &[], &base);
                    self.inner.insert(key, c.clone());
                    c
                }
            };
            let env = match &head {
                None => None,
                Some(h) => Some(self.env(h)?),
            };
            let orig = inst.orig;
            if orig.inst.is_some() {
                return self.def(orig, &env);
            }
            if orig.builtin.get().is_some() || orig.over.get().is_some_and(|o| o.builtin.get().is_some()) {
                return Some(orig.resolved());
            }
            return self.copy(orig, &env);
        }
        self.copy(d, env)
    }
    /// The copy of `d`, which is not instantiated, for `env`.
    fn copy(&mut self, d: &'static Def, env: &Env0) -> Option<&'static Def> {
        let key = (d as *const Def as usize, env.as_ref().map_or(0, |e| e.id));
        if let Some(c) = self.defs.get(&key) {
            return *c;
        }
        let body = d.body.get()?;
        let mut c = Def::new(d.name, d.params.clone(), None, d.module, d.loc);
        c.head = d.head;
        c.subst = d.subst;
        let c: &'static Def = leak(c);
        // (noted before its body is copied, which may name it again)
        self.defs.insert(key, Some(c));
        match self.node(body, env) {
            Some(b) => {
                c.body.set(Some(leak(b)));
                Some(c)
            }
            None => {
                self.defs.insert(key, None);
                None
            }
        }
    }
    fn let_def(&mut self, d: &'static DefNode, env: &Env0) -> Option<&'static DefNode> {
        self.def_node(d, env).map(|d| leak(d))
    }
    fn def_node(&mut self, d: &'static DefNode, env: &Env0) -> Option<DefNode> {
        Some(DefNode { name: d.name, params: d.params.clone(), body: self.node(&d.body, env)?, local: d.local, loc: d.loc, head: d.head, closed: Cell::new(-1), cval: RefCell::new(None), rec: d.rec.clone() })
    }

    fn nodes(&mut self, ns: &'static [Node], env: &Env0) -> Option<Vec<Node>> {
        ns.iter().map(|n| self.node(n, env)).collect()
    }
    fn boxed(&mut self, n: N, env: &Env0) -> Option<Box<Node>> {
        self.node(n, env).map(Box::new)
    }
    fn bound(&mut self, b: &'static Bound, env: &Env0) -> Option<Bound> {
        let set = match &b.set {
            Some(s) => Some(self.boxed(s, env)?),
            None => None,
        };
        Some(Bound { names: b.names.clone(), tuple: b.tuple.clone(), locs: b.locs.clone(), set })
    }
    fn bounds(&mut self, bs: &'static [Bound], env: &Env0) -> Option<Vec<Bound>> {
        bs.iter().map(|b| self.bound(b, env)).collect()
    }
    fn fields(&mut self, fs: &'static [(StrId, Node)], env: &Env0) -> Option<Vec<(StrId, Node)>> {
        fs.iter().map(|(f, e)| Some((*f, self.node(e, env)?))).collect()
    }
    /// Is there a name in `UNCHANGED e` that TLC does not look behind, so that it compares the value instead
    /// of assigning the variables in it (`Evaluator::enum_unchanged`): an operator of an instance, or a
    /// declared name with an expression substituted for it? One that is a variable is assigned.
    fn hides(&mut self, e: N, env: &Env0) -> bool {
        match &e.e {
            E::Op(K::Tuple, a) => a.iter().any(|x| self.hides(x, env)),
            E::App { args, r, .. } if args.is_empty() => match r.get() {
                Res::Def(d) if d.resolved().inst.is_none() => d.resolved().body.get().is_some_and(|b| matches!(b.e, E::Op(K::Tuple, _) | E::App { .. }) && self.hides(b, env)),
                Res::Def(_) | Res::Decl(_) => {
                    let mut n = match self.node(e, env) {
                        Some(n) => leak(n) as N,
                        None => return true,
                    };
                    while let E::App { args, r, .. } = &n.e {
                        match r.get() {
                            Res::Decl(d) => return !d.is_var,
                            Res::Def(d) if args.is_empty() => match d.resolved().body.get() {
                                Some(b) => n = b,
                                None => return true,
                            },
                            _ => return true,
                        }
                    }
                    true
                }
                _ => false,
            },
            _ => false,
        }
    }
    fn node(&mut self, n: N, env: &Env0) -> Option<Node> {
        check_stack().ok()?;
        let e = match &n.e {
            E::Num(v) => E::Num(*v),
            E::Str(s, id) => E::Str(s.clone(), id.clone()),
            E::Bool(b) => E::Bool(*b),
            E::At => E::At,
            E::StepRef | E::AssumeProve | E::TQuant { .. } => return None,
            E::App { name, args, r, .. } => {
                let r = match r.get() {
                    Res::None => return None,
                    Res::Local => Res::Local,
                    Res::Def(d) => Res::Def(self.def(d, env)?),
                    Res::Decl(d) => match (env.as_ref().and_then(|e| e.map.get(name)), d.subst.get()) {
                        (Some(r), _) => *r,
                        // (the definition is one of the root module: `eval_app`)
                        (None, Some(s)) => {
                            let s = self.def(s, &None)?;
                            if builds(s) {
                                let mut c = Node::new(n.loc, E::App { name: *name, args: vec![], sel: None, r: Cell::new(Res::Def(s)) });
                                c.module.set(n.module.get());
                                c.paren = n.paren;
                                Res::Def(wrapped(*name, leak(c)))
                            } else {
                                Res::Def(s)
                            }
                        }
                        (None, None) => Res::Decl(d),
                    },
                };
                E::App { name: *name, args: self.nodes(args, env)?, sel: None, r: Cell::new(r) }
            }
            E::Op(k, a) => {
                match k {
                    K::Always | K::Eventually | K::LeadsTo | K::Guarantee | K::Wf | K::Sf | K::Cdot => return None,
                    K::Enabled if env.is_some() => return None,
                    K::Unchanged if self.actions && self.hides(&a[0], env) => return None,
                    _ => {}
                }
                E::Op(*k, self.nodes(a, env)?)
            }
            E::Case { arms, other } => E::Case {
                arms: arms.iter().map(|(c, e)| Some((self.node(c, env)?, self.node(e, env)?))).collect::<Option<_>>()?,
                other: match other {
                    Some(o) => Some(self.boxed(o, env)?),
                    None => None,
                },
            },
            E::Let { defs, body } => {
                let mut out = Vec::with_capacity(defs.len());
                for d in defs.iter() {
                    match d {
                        LetDef::Def(d) => out.push(LetDef::Def(self.def_node(d, env)?)),
                        LetDef::Inst(_) => return None,
                    }
                }
                let out: &'static [LetDef] = Box::leak(out.into_boxed_slice());
                let body = leak(self.node(body, env)?);
                E::Let { defs: out, body }
            }
            E::Quant { forall, bounds, body } => E::Quant { forall: *forall, bounds: self.bounds(bounds, env)?, body: self.boxed(body, env)? },
            E::Choose { bound, body } => E::Choose { bound: self.bound(bound, env)?, body: self.boxed(body, env)? },
            E::SetFilter { bound, pred } => E::SetFilter { bound: self.bound(bound, env)?, pred: self.boxed(pred, env)? },
            E::SetMap { e, bounds } => E::SetMap { e: self.boxed(e, env)?, bounds: self.bounds(bounds, env)? },
            E::FnDef { bounds, body, recname, is_rec } => E::FnDef { bounds: self.bounds(bounds, env)?, body: self.boxed(body, env)?, recname: *recname, is_rec: is_rec.clone() },
            E::Rec(fs, _) => E::Rec(self.fields(fs, env)?, OnceCell::new()),
            E::RecSet(fs) => E::RecSet(self.fields(fs, env)?),
            E::Except { base, updates } => E::Except {
                base: self.boxed(base, env)?,
                updates: updates.iter().map(|(p, v)| Some((self.nodes(p, env)?, self.node(v, env)?))).collect::<Option<_>>()?,
            },
            E::FnApp { f, args } => E::FnApp { f: self.boxed(f, env)?, args: self.nodes(args, env)? },
            E::Dot { e, field } => E::Dot { e: self.boxed(e, env)?, field: *field },
            E::Lambda { params, body } => E::Lambda { params: params.clone(), body: self.boxed(body, env)? },
        };
        let mut c = Node::new(n.loc, e);
        c.module.set(n.module.get());
        c.op_arg.set(n.op_arg.get());
        // (still the LET definition as written: `tail_fn` asks only what form it has)
        c.ld.set(n.ld.get());
        c.junction = n.junction;
        c.paren = n.paren;
        Some(c)
    }
}

/// Is `d` a definition without parameters that can be a function constructor? A name for it that is
/// applied, `f[x]`, evaluates one point only; a declared name that it is substituted for builds the
/// function (`eval_fn_operand`), and so finds an error at another point.
fn builds(d: &'static Def) -> bool {
    d.builtin.get().is_none() && d.params.is_empty() && d.body.get().is_some_and(tail_fn)
}
/// The definition that a declared name is replaced by when an expression is substituted for it.
fn wrapped(name: Name, e: N) -> &'static Def {
    let mut d = Def::new(name, vec![], Some(e), e.module.get().unwrap_or(name), e.loc);
    d.subst = true;
    leak(d)
}
